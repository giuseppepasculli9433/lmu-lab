package main

// Collegamento a LMU Lab: il programma manda la diretta e i giri al sito.
// Il pilota entra una volta sola con il suo nome utente e la sua password: il sito risponde con un
// gettone solo per questo PC, che resta salvato al posto della password (la password non si salva mai).

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// sito proposto nel programma (si può cambiare nella finestra Collega, sotto «Altro»):
// prima quello da cui è stato scaricato il programma, poi questi
var defaultServers = []string{"https://dark-haze-8383.giuseppe-pasculli.workers.dev"}

func proposedServers() []string {
	out := []string{}
	if o := downloadOrigin(); o != "" {
		out = append(out, o)
	}
	for _, s := range defaultServers {
		if len(out) == 0 || out[0] != s {
			out = append(out, s)
		}
	}
	return out
}

type TeamCfg struct {
	Server string `json:"s"`
	Token  string `json:"t,omitempty"` // accesso di questo PC (programma 2.6 e successivi)
	User   string `json:"u,omitempty"`
	Key    string `json:"k,omitempty"` // vecchio collegamento con il codice dell'ingegnere (2.5 e precedenti)
	Name   string `json:"n"`
}

// ---- campioni a 25 Hz e disegno della pista (riempiti dal campionatore a 50 Hz) ----

var (
	smu      sync.Mutex
	samples  [][]F // [tempo, distanza, km/h, gas, freno, sterzo, marcia, giri, delta, g laterale, g longitudinale]
	lastSamp = -1.0
	tb       trackBuilder
)

// trackBuilder: la forma della pista dalle posizioni di tutte le auto, un punto ogni 10 m del giro
type trackBuilder struct {
	name        string
	L           float64
	x, y, z     []float64
	cnt         []uint8
	filled, ver int
	done        bool
}

const tbStep = 10.0

func r1(v F) float64  { return math.Round(float64(v)*10) / 10 }
func r2(v F) float64  { return math.Round(float64(v)*100) / 100 }
func r3(v F) float64  { return math.Round(float64(v)*1000) / 1000 }
func finite(v F) bool { return !math.IsNaN(float64(v)) && !math.IsInf(float64(v), 0) }

// teamFrame: chiamata a ogni lettura del gioco (50 volte al secondo), non deve bloccare
func teamFrame(f *Frame) {
	smu.Lock()
	defer smu.Unlock()
	t := float64(f.Stamp)
	if t < lastSamp || t-lastSamp >= 0.035 {
		lastSamp = t
		if len(samples) < 200 {
			// F: un valore che manca (NaN) diventa null nel JSON invece di bloccare tutto il messaggio
			samples = append(samples, []F{F(r2(f.Stamp)), F(r1(f.LapDist)), F(r1(f.Speed)), F(r2(f.Thr)), F(r2(f.Brk)), F(r3(f.Steer)),
				F(f.Gear), F(math.Round(float64(f.Rpm))), F(r2(f.DeltaBest)), F(r2(f.LatG)), F(r2(f.LonG))})
		}
	}
	L := float64(f.TrackLen)
	if !finite(f.TrackLen) || L < 500 || L > 40000 {
		return
	}
	if tb.name != f.Track || math.Abs(tb.L-L) > 1 {
		n := int(math.Ceil(L / tbStep))
		tb = trackBuilder{name: f.Track, L: L, x: make([]float64, n), y: make([]float64, n), z: make([]float64, n), cnt: make([]uint8, n), ver: tb.ver}
	}
	if tb.done {
		return
	}
	n := len(tb.cnt)
	for _, c := range f.Standings {
		if c.Pit || !finite(c.Dist) || c.Dist < 0 || float64(c.Dist) >= L || (c.X == 0 && c.Z == 0) {
			continue
		}
		i := int(float64(c.Dist)/tbStep) % n
		k := float64(tb.cnt[i])
		if k >= 6 {
			continue
		}
		if k == 0 {
			tb.filled++
		}
		tb.x[i] = (tb.x[i]*k + float64(c.X)) / (k + 1)
		tb.y[i] = (tb.y[i]*k + float64(c.Y)) / (k + 1)
		tb.z[i] = (tb.z[i]*k + float64(c.Z)) / (k + 1)
		tb.cnt[i]++
	}
	if tb.filled*100 >= n*98 {
		// i pochi buchi rimasti: a metà tra i vicini
		for i := 0; i < n; i++ {
			if tb.cnt[i] > 0 {
				continue
			}
			a, b := i, i
			for tb.cnt[(a-1+n)%n] == 0 && a-i > -n {
				a--
			}
			for tb.cnt[(b+1)%n] == 0 && b-i < n {
				b++
			}
			pa, pb := (a-1+n)%n, (b+1)%n
			w := float64(i-a+1) / float64(b-a+2)
			tb.x[i] = tb.x[pa] + (tb.x[pb]-tb.x[pa])*w
			tb.y[i] = tb.y[pa] + (tb.y[pb]-tb.y[pa])*w
			tb.z[i] = tb.z[pa] + (tb.z[pb]-tb.z[pa])*w
		}
		tb.done = true
		tb.ver++
	}
}

// pista pronta da mandare (nil se non è ancora completa)
func trackMsg() (map[string]any, int) {
	smu.Lock()
	defer smu.Unlock()
	if !tb.done {
		return nil, 0
	}
	p := make([]int, 0, len(tb.x)*3)
	for i := range tb.x {
		p = append(p, int(math.Round(tb.x[i]*10)), int(math.Round(tb.y[i]*10)), int(math.Round(tb.z[i]*10)))
	}
	return map[string]any{"t": "track", "name": tb.name, "len": math.Round(tb.L*10) / 10, "step": tbStep, "p": p}, tb.ver
}

func takeSamples() [][]F {
	smu.Lock()
	defer smu.Unlock()
	q := samples
	samples = nil
	return q
}

// traccia del giro in forma compatta per il server (distanza, velocità, gas, freno, marcia, sterzo, x, z, tempo)
func traceJSON(tr [][]F) string {
	if len(tr) < 20 {
		return ""
	}
	cols := map[string][]F{"d": {}, "v": {}, "t": {}, "b": {}, "g": {}, "s": {}, "x": {}, "z": {}, "tm": {}}
	for _, r := range tr {
		if len(r) < 9 {
			return ""
		}
		cols["d"] = append(cols["d"], F(math.Round(float64(r[0]))))
		cols["v"] = append(cols["v"], F(r1(r[1])))
		cols["t"] = append(cols["t"], F(r2(r[2])))
		cols["b"] = append(cols["b"], F(r2(r[3])))
		cols["g"] = append(cols["g"], F(float64(r[4])))
		cols["s"] = append(cols["s"], F(r3(r[5])))
		cols["x"] = append(cols["x"], F(r1(r[6])))
		cols["z"] = append(cols["z"], F(r1(r[7])))
		cols["tm"] = append(cols["tm"], F(r3(r[8])))
	}
	b, err := json.Marshal(cols)
	if err != nil || len(b) > 380000 {
		return ""
	}
	return string(b)
}

type teamLap struct {
	T       string         `json:"t"`
	UID     string         `json:"uid"`
	SID     string         `json:"sid"`
	Track   string         `json:"track"`
	Car     string         `json:"car"`
	Cls     string         `json:"cls"`
	Started int64          `json:"started"`
	SType   int            `json:"stype"`
	Lap     map[string]any `json:"lap"`
	Trace   string         `json:"trace,omitempty"`
}

var (
	teamMu    sync.Mutex
	teamCfg   *TeamCfg
	teamState = "Non collegato a LMU Lab"
	teamLive  bool
	teamStop  chan struct{}
	lapQueue  = make(chan teamLap, 512)
)

func teamFile() string { return filepath.Join(exeDir(), "squadra.json") }

func setTeamState(s string, live bool) {
	teamMu.Lock()
	changed := s != teamState
	teamState, teamLive = s, live
	teamMu.Unlock()
	if changed {
		fmt.Println("  LMU Lab:", s)
	}
}

// TeamInfo per la pagina del programma
func TeamInfo() map[string]any {
	teamMu.Lock()
	defer teamMu.Unlock()
	out := map[string]any{"on": teamCfg != nil, "state": teamState, "live": teamLive, "defaultServer": proposedServers()[0]}
	if teamCfg != nil {
		out["name"], out["server"], out["user"] = teamCfg.Name, teamCfg.Server, teamCfg.User
		out["old"] = teamCfg.Token == "" // collegato ancora con il vecchio codice
	}
	return out
}

func serverURL(raw string) (string, error) {
	raw = strings.TrimRight(strings.TrimSpace(raw), "/")
	if raw == "" {
		raw = proposedServers()[0]
	}
	if !strings.Contains(raw, "://") {
		raw = "https://" + raw
	}
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.Host == "" {
		return "", errors.New("indirizzo del sito non valido")
	}
	return u.Scheme + "://" + u.Host, nil
}

var errNoServer = errors.New("sito non raggiungibile: controlla la connessione a internet")

// nome del PC, per il registro degli accessi dell'amministratore
func pcName() string {
	if h, err := os.Hostname(); err == nil && h != "" {
		if len(h) > 32 {
			h = h[:32]
		}
		return h
	}
	return pcUser()
}

// nome dell'utente di Windows (se il PC non ha un nome)
func pcUser() string {
	u := os.Getenv("USERNAME")
	if u == "" {
		u = os.Getenv("USER")
	}
	if i := strings.LastIndexAny(u, `\/`); i >= 0 {
		u = u[i+1:]
	}
	if len(u) > 32 {
		u = u[:32]
	}
	return u
}

// TeamLogin collega il PC con il nome utente e la password del pilota.
// Senza indirizzo scritto a mano prova i siti proposti, uno dopo l'altro.
func TeamLogin(server, user, pass string) error {
	user = strings.ToLower(strings.TrimSpace(user))
	if user == "" || pass == "" {
		return errors.New("scrivi il tuo nome utente e la password")
	}
	list := []string{server}
	if strings.TrimSpace(server) == "" {
		list = proposedServers()
	}
	teamMu.Lock()
	var old TeamCfg
	if teamCfg != nil {
		old = *teamCfg
	}
	teamMu.Unlock()
	var err error
	for _, s := range list {
		var srv string
		if srv, err = serverURL(s); err != nil {
			return err
		}
		body := map[string]string{"user": user, "pass": pass, "dev": pcName()}
		if old.Server == srv && old.Key != "" {
			body["prev"] = old.Key // stesso PC collegato con il vecchio codice: i suoi giri passano all'account
		}
		var r struct {
			Token string `json:"token"`
			Name  string `json:"name"`
			Login string `json:"login"`
		}
		if err = postJSON(srv+"/api/pc/login", body, &r); err == errNoServer {
			continue
		}
		if err != nil {
			return err
		}
		if r.Token == "" {
			return errors.New("risposta strana dal sito: controlla l'indirizzo")
		}
		if old.Token != "" && old.Server == srv {
			go teamLogout(srv, old.Token)
		}
		return saveTeam(&TeamCfg{Server: srv, Token: r.Token, User: r.Login, Name: r.Name})
	}
	return err
}

// teamLogout toglie dal sito l'accesso di questo PC (quando si scollega)
func teamLogout(srv, tok string) {
	var r struct{}
	postJSON(srv+"/api/pc/logout", map[string]string{"token": tok}, &r)
}

func postJSON(addr string, in, out any) error {
	cl := &http.Client{Timeout: 20 * time.Second}
	b, _ := json.Marshal(in)
	req, _ := http.NewRequest(http.MethodPost, addr, bytes.NewReader(b))
	req.Header.Set("Content-Type", "application/json")
	r, err := cl.Do(req)
	if err != nil {
		return errNoServer
	}
	defer r.Body.Close()
	data, _ := io.ReadAll(io.LimitReader(r.Body, 1<<16))
	if r.StatusCode != 200 {
		var e struct {
			Error string `json:"error"`
		}
		if json.Unmarshal(data, &e) == nil && e.Error != "" {
			return errors.New(e.Error)
		}
		if r.StatusCode == 404 || r.StatusCode >= 500 {
			return errNoServer // non è il sito di LMU Lab (o è giù): si prova il prossimo
		}
		return fmt.Errorf("il sito ha risposto %d", r.StatusCode)
	}
	if json.Unmarshal(data, out) != nil {
		return errNoServer
	}
	return nil
}

func loadTeam() {
	b, err := os.ReadFile(teamFile())
	if err != nil {
		return
	}
	var c TeamCfg
	if json.Unmarshal(b, &c) != nil || (c.Key == "" && c.Token == "") {
		return
	}
	if _, err := serverURL(c.Server); err == nil {
		startTeam(&c)
	}
}

// saveTeam ricorda il collegamento e lo avvia
func saveTeam(cfg *TeamCfg) error {
	b, _ := json.MarshalIndent(cfg, "", "  ")
	if err := os.WriteFile(teamFile(), b, 0o600); err != nil {
		return fmt.Errorf("non riesco a salvare il collegamento: %v", err)
	}
	startTeam(cfg)
	return nil
}

func StopTeam(forget bool) {
	teamMu.Lock()
	if teamStop != nil {
		close(teamStop)
		teamStop = nil
	}
	old := teamCfg
	teamCfg = nil
	teamMu.Unlock()
	if forget {
		os.Remove(teamFile())
		if old != nil && old.Token != "" {
			go teamLogout(old.Server, old.Token)
		}
	}
	setTeamState("Non collegato a LMU Lab", false)
}

func startTeam(cfg *TeamCfg) {
	StopTeam(false)
	stop := make(chan struct{})
	teamMu.Lock()
	teamCfg, teamStop = cfg, stop
	teamMu.Unlock()
	go teamLoop(cfg, stop)
}

// teamLapDone viene chiamata dall'ingegnere a fine giro (non deve bloccare)
func teamLapDone(l Lap, f *Frame, started time.Time, tr [][]F) {
	m := map[string]any{"lap": l.Lap, "time": l.Time, "fuel": l.Fuel, "ve": l.VE, "wear": l.Wear, "tyreAvg": l.TyreAvg, "pressAvg": l.PressAvg,
		"maxSpeed": l.MaxSpeed, "invalid": l.Invalid, "pit": l.Pit, "fuelLeft": l.FuelLeft, "veLeft": l.VELeft, "place": l.Place,
		"trackTemp": l.TrackTemp, "rain": l.Rain}
	if ok(f.LastS1) && f.LastS1 > 0 {
		m["s1"] = f.LastS1
		if ok(f.LastS2) && f.LastS2 > f.LastS1 {
			m["s2"] = f.LastS2 - f.LastS1
		}
	}
	sid := fmt.Sprintf("%d-%s", started.Unix(), safeName(f.Track))
	tl := teamLap{T: "lap", UID: fmt.Sprintf("%s-%d", sid, l.Lap), SID: sid, Track: f.Track, Car: f.Car, Cls: f.Cls,
		Started: started.UnixMilli(), SType: f.Session, Lap: m, Trace: traceJSON(tr)}
	select {
	case lapQueue <- tl:
	default:
	}
}

func teamLoop(cfg *TeamCfg, stop chan struct{}) {
	u, _ := url.Parse(cfg.Server)
	scheme := "wss"
	if u.Scheme == "http" {
		scheme = "ws"
	}
	// v=2: il programma sa mandare i dati veloci (solo i campioni) quando qualcuno guarda
	auth := "tok=" + url.QueryEscape(cfg.Token)
	if cfg.Token == "" {
		auth = "key=" + url.QueryEscape(cfg.Key) // vecchio collegamento con il codice
	}
	addr := scheme + "://" + u.Host + "/ws/agent?" + auth + "&v=2"
	outbox := []teamLap{}
	wait := 2 * time.Second
	for {
		select {
		case <-stop:
			return
		default:
		}
		setTeamState("Mi collego a LMU Lab…", false)
		c, err := wsDial(addr, 15*time.Second)
		if err != nil {
			var he *wsHTTPError
			if errors.As(err, &he) && (he.Code == 403 || he.Code == 401) {
				setTeamState("Accesso non valido: premi «Collega» ed entra di nuovo con utente e password", false)
				return
			}
			setTeamState("Sito non raggiungibile: riprovo tra poco", false)
			if !sleepOr(stop, wait) {
				return
			}
			wait = min(wait*2, 60*time.Second)
			continue
		}
		wait = 2 * time.Second
		code, again := teamSession(c, cfg, stop, &outbox)
		c.Close()
		switch {
		case !again:
			return
		case code == 4001:
			setTeamState("Il tuo account non è attivo: chiedi all'amministratore, poi premi «Collega» ed entra di nuovo", false)
			return
		case code == 4000:
			setTeamState("Lo stesso collegamento è in uso su un altro PC: riprovo tra un minuto", false)
			if !sleepOr(stop, 60*time.Second) {
				return
			}
		default:
			if !sleepOr(stop, 3*time.Second) {
				return
			}
		}
	}
}

func sleepOr(stop chan struct{}, d time.Duration) bool {
	select {
	case <-stop:
		return false
	case <-time.After(d):
		return true
	}
}

// teamSession: una connessione aperta. Restituisce il codice di chiusura e se riprovare.
func teamSession(c *wsConn, cfg *TeamCfg, stop chan struct{}, outbox *[]teamLap) (int, bool) {
	type msg struct {
		T      string `json:"t"`
		MS     int    `json:"ms"`
		UID    string `json:"uid"`
		ID     int    `json:"id"`
		Text   string `json:"text"`
		Lang   string `json:"lang"`
		Driver struct {
			Name string `json:"name"`
		} `json:"driver"`
	}
	in := make(chan msg, 16)
	dead := make(chan int, 1)
	done := make(chan struct{})
	defer close(done)
	go func() {
		for {
			b, err := c.ReadText()
			if err != nil {
				var wc *wsClosed
				if errors.As(err, &wc) {
					dead <- wc.Code
				} else {
					dead <- 0
				}
				return
			}
			if string(b) == "pong" {
				continue
			}
			var m msg
			if json.Unmarshal(b, &m) == nil {
				select {
				case in <- m:
				case <-done:
					return
				}
			}
		}
	}()
	every := time.Second
	tick := time.NewTimer(300 * time.Millisecond)
	ping := time.NewTicker(25 * time.Second)
	defer tick.Stop()
	defer ping.Stop()
	n := 0
	sentTrack := 0 // la pista si manda una volta per collegamento (quando è pronta)
	// quando qualcuno guarda il server chiede un messaggio ogni 250 ms: quelli veloci portano solo i campioni,
	// lo stato completo (gomme, benzina, auto in pista) parte al massimo una volta al secondo, la classifica ogni 5 secondi
	var lastFull, lastStand time.Time
	send := func(v any) bool {
		b, err := json.Marshal(v)
		if err != nil {
			return true
		}
		return c.WriteText(b) == nil
	}
	resend := func() bool {
		for _, l := range *outbox {
			if !send(l) {
				return false
			}
		}
		return true
	}
	setTeamState("Collegato a LMU Lab come "+cfg.Name, true)
	for {
		select {
		case <-stop:
			send(map[string]string{"t": "bye"})
			return 1000, false
		case code := <-dead:
			setTeamState("Collegamento interrotto: mi ricollego", false)
			return code, true
		case m := <-in:
			switch m.T {
			case "hello":
				if m.MS > 0 {
					every = time.Duration(m.MS) * time.Millisecond
				}
				name := cfg.Name
				if m.Driver.Name != "" {
					name = m.Driver.Name
				}
				setTeamState("Collegato a LMU Lab come "+name, true)
				if !resend() {
					return 0, true
				}
			case "radio":
				// messaggio dell'ingegnere: sullo schermo, a voce, e conferma che è arrivato
				if t := radioIn(m.Text, m.Lang); t != "" {
					if !send(map[string]any{"t": "radio_ok", "id": m.ID}) {
						return 0, true
					}
				}
			case "rate":
				if m.MS > 0 {
					nw := time.Duration(m.MS) * time.Millisecond
					// qualcuno ha appena aperto il sito: si parte subito, senza aspettare il giro lento
					if nw < every {
						tick.Reset(20 * time.Millisecond)
					}
					every = nw
				}
			case "ack":
				keep := (*outbox)[:0]
				for _, l := range *outbox {
					if l.UID != m.UID {
						keep = append(keep, l)
					}
				}
				*outbox = keep
			}
		case l := <-lapQueue:
			*outbox = append(*outbox, l)
			if len(*outbox) > 400 {
				*outbox = (*outbox)[len(*outbox)-400:]
			}
			if !send(l) {
				return 0, true
			}
		case <-ping.C:
			if c.WriteText([]byte("ping")) != nil {
				return 0, true
			}
		case <-tick.C:
			now := time.Now()
			full := now.Sub(lastFull) >= 950*time.Millisecond
			live := map[string]any{"t": "live"}
			idle := false
			if full {
				n++
				lastFull = now
				lv := eng.Live(getStatus())
				// gioco chiuso: niente da mostrare, un segnale ogni 10 secondi basta (il server conta i messaggi)
				if m, isMap := lv.(map[string]any); isMap {
					c, _ := m["connected"].(bool)
					idle = !c
				}
				live["s"] = lv
			}
			// campioni solo se qualcuno guarda (ritmo veloce) o con i server di prima: se no si buttano
			if q := takeSamples(); len(q) > 0 && !idle && every < 4*time.Second {
				live["q"] = q
			}
			if full && !idle {
				st := eng.StandingsOut()
				if now.Sub(lastStand) >= 4900*time.Millisecond {
					lastStand = now
					live["stand"] = st
				}
				c := make([][]F, 0, len(st))
				for _, r := range st {
					pit := F(0)
					if r.Pit {
						pit = 1
					}
					c = append(c, []F{F(r.ID), F(math.Round(float64(r.Dist))), F(math.Round(float64(r.Spd))), pit, F(r1(r.X)), F(r1(r.Z))})
				}
				live["c"] = c
				if m, ver := trackMsg(); m != nil && ver != sentTrack {
					sentTrack = ver
					if !send(m) {
						return 0, true
					}
				}
			}
			if full || live["q"] != nil {
				if !send(live) {
					return 0, true
				}
			}
			next := every
			if idle && next < 10*time.Second {
				next = 10 * time.Second
			}
			tick.Reset(next)
		}
	}
}

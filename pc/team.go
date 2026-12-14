package main

// Collegamento alla squadra: il programma manda la diretta e i giri al server della squadra.
// Il codice "LMU1-..." lo dà il sito (Collega il PC): dentro ci sono l'indirizzo del server,
// la chiave di questo PC e il nome del pilota. Si incolla una volta sola e resta salvato.

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// sito della squadra proposto nel programma (si può cambiare nella finestra Squadra):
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
	Key    string `json:"k"`
	Name   string `json:"n"`
	Code   string `json:"code"`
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
}

var (
	teamMu    sync.Mutex
	teamCfg   *TeamCfg
	teamState = "Non collegato alla squadra"
	teamLive  bool
	teamTeam  string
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
		fmt.Println("  Squadra:", s)
	}
}

// TeamInfo per la pagina del programma
func TeamInfo() map[string]any {
	teamMu.Lock()
	defer teamMu.Unlock()
	out := map[string]any{"on": teamCfg != nil, "state": teamState, "live": teamLive, "team": teamTeam, "defaultServer": proposedServers()[0]}
	if teamCfg != nil {
		out["name"], out["server"] = teamCfg.Name, teamCfg.Server
	}
	return out
}

// decodeTeamCode legge il codice "LMU1-..." dato dal sito
func decodeTeamCode(code string) (*TeamCfg, error) {
	code = strings.TrimSpace(code)
	if !strings.HasPrefix(strings.ToUpper(code), "LMU1-") {
		return nil, errors.New("il codice deve iniziare con LMU1-: copialo dal sito, pagina Collega il PC")
	}
	b, err := base64.RawURLEncoding.DecodeString(strings.TrimRight(code[5:], "="))
	if err != nil {
		return nil, errors.New("codice incompleto: copialo di nuovo tutto intero")
	}
	var c TeamCfg
	if err := json.Unmarshal(b, &c); err != nil || c.Server == "" || c.Key == "" {
		return nil, errors.New("codice non valido: copialo di nuovo dal sito")
	}
	u, err := url.Parse(c.Server)
	if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.Host == "" {
		return nil, errors.New("indirizzo del server non valido nel codice")
	}
	c.Code = code
	return &c, nil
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
		return "", errors.New("indirizzo del sito della squadra non valido")
	}
	return u.Scheme + "://" + u.Host, nil
}

var errNoServer = errors.New("sito della squadra non raggiungibile: controlla la connessione a internet")

// TeamJoin entra nella squadra con il codice pilota (es. K7M-42X) dato dall'ingegnere.
// Senza indirizzo scritto a mano prova i siti proposti, uno dopo l'altro.
func TeamJoin(server, code string) error {
	c := strings.ToUpper(strings.Map(func(r rune) rune {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') {
			return r
		}
		return -1
	}, code))
	if len(c) != 6 {
		return errors.New("il codice pilota ha 6 caratteri, per esempio K7M-42X: chiedilo all'ingegnere")
	}
	list := []string{server}
	if strings.TrimSpace(server) == "" {
		list = proposedServers()
	}
	var err error
	for _, s := range list {
		var srv string
		if srv, err = serverURL(s); err != nil {
			return err
		}
		if err = teamEnter(srv, "/api/join", map[string]string{"code": c}); err != errNoServer {
			return err
		}
	}
	return err
}

// TeamLogin entra nella squadra con nome e PIN e si fa dare il codice di questo PC
func TeamLogin(server, name, pin string) error {
	srv, err := serverURL(server)
	if err != nil {
		return err
	}
	if strings.TrimSpace(name) == "" || strings.TrimSpace(pin) == "" {
		return errors.New("scrivi nome e PIN")
	}
	return teamEnter(srv, "/api/login", map[string]string{"name": strings.TrimSpace(name), "pin": strings.TrimSpace(pin)})
}

// teamEnter: entra (codice o nome e PIN), si fa dare la chiave di questo PC e la salva
func teamEnter(srv, path string, cred map[string]string) error {
	cl := &http.Client{Timeout: 20 * time.Second}
	call := func(req *http.Request, out any) error {
		r, err := cl.Do(req)
		if err != nil {
			return errNoServer
		}
		defer r.Body.Close()
		var e struct {
			Error string `json:"error"`
		}
		b, _ := io.ReadAll(io.LimitReader(r.Body, 1<<16))
		if r.StatusCode != 200 {
			if json.Unmarshal(b, &e) == nil && e.Error != "" {
				return errors.New(e.Error)
			}
			if r.StatusCode == 404 || r.StatusCode >= 500 {
				return errNoServer // non è il sito della squadra (o è giù): si prova il prossimo
			}
			return fmt.Errorf("il sito della squadra ha risposto %d", r.StatusCode)
		}
		if json.Unmarshal(b, out) != nil {
			return errNoServer
		}
		return nil
	}
	body, _ := json.Marshal(cred)
	req, _ := http.NewRequest(http.MethodPost, srv+path, bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	var lg struct {
		Token string `json:"token"`
	}
	if err := call(req, &lg); err != nil {
		return err
	}
	if lg.Token == "" {
		return errors.New("accesso non riuscito")
	}
	req, _ = http.NewRequest(http.MethodGet, srv+"/api/pc-code", nil)
	req.Header.Set("Authorization", "Bearer "+lg.Token)
	var pc struct {
		Code string `json:"code"`
	}
	if err := call(req, &pc); err != nil {
		return err
	}
	return SetTeamCode(pc.Code)
}

func loadTeam() {
	b, err := os.ReadFile(teamFile())
	if err != nil {
		return
	}
	var c TeamCfg
	if json.Unmarshal(b, &c) == nil && c.Code != "" {
		if cfg, err := decodeTeamCode(c.Code); err == nil {
			startTeam(cfg)
		}
	}
}

// SetTeamCode salva il codice e (ri)avvia il collegamento
func SetTeamCode(code string) error {
	cfg, err := decodeTeamCode(code)
	if err != nil {
		return err
	}
	b, _ := json.MarshalIndent(cfg, "", "  ")
	if err := os.WriteFile(teamFile(), b, 0o600); err != nil {
		return fmt.Errorf("non riesco a salvare il codice: %v", err)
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
	teamCfg = nil
	teamTeam = ""
	teamMu.Unlock()
	if forget {
		os.Remove(teamFile())
	}
	setTeamState("Non collegato alla squadra", false)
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
func teamLapDone(l Lap, f *Frame, started time.Time) {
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
		Started: started.UnixMilli(), SType: f.Session, Lap: m}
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
	addr := scheme + "://" + u.Host + "/ws/agent?key=" + url.QueryEscape(cfg.Key)
	outbox := []teamLap{}
	wait := 2 * time.Second
	for {
		select {
		case <-stop:
			return
		default:
		}
		setTeamState("Mi collego alla squadra…", false)
		c, err := wsDial(addr, 15*time.Second)
		if err != nil {
			var he *wsHTTPError
			if errors.As(err, &he) && (he.Code == 403 || he.Code == 401) {
				setTeamState("Codice non valido: chiedi un nuovo codice nel sito (Collega il PC)", false)
				return
			}
			setTeamState("Server della squadra non raggiungibile: riprovo tra poco", false)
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
			setTeamState("Codice cambiato o pilota tolto dalla squadra: incolla il nuovo codice", false)
			return
		case code == 4000:
			setTeamState("Lo stesso codice è in uso su un altro PC: riprovo tra un minuto", false)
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
		Team   string `json:"team"`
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
	setTeamState("Collegato alla squadra come "+cfg.Name, true)
	for {
		select {
		case <-stop:
			send(map[string]string{"t": "bye"})
			return 1000, false
		case code := <-dead:
			setTeamState("Collegamento con la squadra interrotto: mi ricollego", false)
			return code, true
		case m := <-in:
			switch m.T {
			case "hello":
				if m.MS > 0 {
					every = time.Duration(m.MS) * time.Millisecond
				}
				teamMu.Lock()
				teamTeam = m.Team
				teamMu.Unlock()
				name := cfg.Name
				if m.Driver.Name != "" {
					name = m.Driver.Name
				}
				setTeamState("Collegato alla squadra "+m.Team+" come "+name, true)
				if !resend() {
					return 0, true
				}
			case "rate":
				if m.MS > 0 {
					every = time.Duration(m.MS) * time.Millisecond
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
			n++
			lv := eng.Live(getStatus())
			// gioco chiuso: niente da mostrare, un segnale ogni 10 secondi basta (il server conta i messaggi)
			idle := false
			if m, isMap := lv.(map[string]any); isMap {
				c, _ := m["connected"].(bool)
				idle = !c
			}
			live := map[string]any{"t": "live", "s": lv}
			if !idle && n%5 == 1 {
				live["stand"] = eng.StandingsOut()
			}
			if !send(live) {
				return 0, true
			}
			next := every
			if idle && next < 10*time.Second {
				next = 10 * time.Second
			}
			tick.Reset(next)
		}
	}
}

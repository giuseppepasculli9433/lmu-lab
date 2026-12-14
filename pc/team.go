package main

// Collegamento all'ingegnere: il programma manda la diretta e i giri al sito di LMU Lab.
// Il codice "LMU1-..." lo dà il sito (Collega il PC): dentro ci sono l'indirizzo del server,
// la chiave di questo PC e il nome del pilota. Si incolla una volta sola e resta salvato.

import (
	"bytes"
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
	Key    string `json:"k"`
	Name   string `json:"n"`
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
	teamState = "Non collegato all'ingegnere"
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
		fmt.Println("  Ingegnere:", s)
	}
}

// TeamInfo per la pagina del programma
func TeamInfo() map[string]any {
	teamMu.Lock()
	defer teamMu.Unlock()
	out := map[string]any{"on": teamCfg != nil, "state": teamState, "live": teamLive, "defaultServer": proposedServers()[0]}
	if teamCfg != nil {
		out["name"], out["server"] = teamCfg.Name, teamCfg.Server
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

// nome proposto prima di entrare in pista (poi il server usa quello del gioco)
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

// TeamJoin collega il PC con il codice dell'ingegnere (es. K7M-42X).
// Senza indirizzo scritto a mano prova i siti proposti, uno dopo l'altro.
func TeamJoin(server, code string) error {
	c := strings.ToUpper(strings.Map(func(r rune) rune {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') {
			return r
		}
		return -1
	}, code))
	if len(c) != 6 {
		return errors.New("il codice ha 6 caratteri, per esempio K7M-42X: chiedilo all'ingegnere")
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
		body := map[string]string{"code": c, "name": pcUser()}
		if old.Server == srv {
			body["prev"] = old.Key // stesso PC: tiene il suo posto
		}
		var r struct {
			Key  string `json:"key"`
			Name string `json:"name"`
		}
		if err = postJSON(srv+"/api/pilot/join", body, &r); err == errNoServer {
			continue
		}
		if err != nil {
			return err
		}
		if r.Key == "" {
			return errors.New("risposta strana dal sito: controlla l'indirizzo")
		}
		return saveTeam(&TeamCfg{Server: srv, Key: r.Key, Name: r.Name})
	}
	return err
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
	if json.Unmarshal(b, &c) != nil || c.Key == "" {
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
	teamCfg = nil
	teamMu.Unlock()
	if forget {
		os.Remove(teamFile())
	}
	setTeamState("Non collegato all'ingegnere", false)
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
		setTeamState("Mi collego all'ingegnere…", false)
		c, err := wsDial(addr, 15*time.Second)
		if err != nil {
			var he *wsHTTPError
			if errors.As(err, &he) && (he.Code == 403 || he.Code == 401) {
				setTeamState("Collegamento non valido: scrivi di nuovo il codice dell'ingegnere", false)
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
			setTeamState("L'ingegnere ti ha tolto: scrivi di nuovo il suo codice", false)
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
	setTeamState("Collegato all'ingegnere come "+cfg.Name, true)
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
				setTeamState("Collegato all'ingegnere come "+name, true)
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

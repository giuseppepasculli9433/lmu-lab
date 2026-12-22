package main

import (
	"embed"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"sync"
	"time"
)

//go:embed web
var webFS embed.FS

const version = "2.5"

var (
	eng       *Engineer
	statusMu  sync.Mutex
	statusTxt = "Avvio…"
	port      int
)

func setStatus(s string) { statusMu.Lock(); statusTxt = s; statusMu.Unlock() }
func getStatus() string  { statusMu.Lock(); defer statusMu.Unlock(); return statusTxt }

// localReq: richiesta fatta dalla pagina del programma aperta su questo PC
// (non da un altro dispositivo né da un altro sito aperto nel browser)
func localReq(r *http.Request) bool {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return false
	}
	if ip := net.ParseIP(host); ip == nil || !ip.IsLoopback() {
		return false
	}
	if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") && r.Method == http.MethodPost {
		return false
	}
	if o := r.Header.Get("Origin"); o != "" {
		u, err := url.Parse(o)
		if err != nil || (u.Hostname() != "localhost" && u.Hostname() != "127.0.0.1" && u.Hostname() != "::1") {
			return false
		}
	}
	return true
}

func exeDir() string {
	p, err := os.Executable()
	if err != nil {
		return "."
	}
	return filepath.Dir(p)
}

func sampler(src Source) {
	tick := time.NewTicker(20 * time.Millisecond) // 50 Hz
	var lastStamp F = -1
	lastChange := time.Now()
	lastLog := time.Time{}
	for range tick.C {
		f, err := src.Read()
		if err != nil {
			eng.Update(nil)
			if err == errNoCar {
				setStatus("Gioco aperto: entra in pista con l'auto")
			} else {
				setStatus("In attesa di Le Mans Ultimate (avvialo e attiva 'Enable Plugins')")
			}
			if time.Since(lastLog) > 20*time.Second {
				lastLog = time.Now()
				fmt.Println("  ...", getStatus())
			}
			continue
		}
		// dati fermi da troppo: il gioco e' in pausa o chiuso -> riapro la memoria
		if f.Stamp != lastStamp {
			lastStamp = f.Stamp
			lastChange = time.Now()
			setStatus("Collegato")
		} else if time.Since(lastChange) > 8*time.Second {
			if ls, okk := src.(*LMUSource); okk {
				ls.Reset()
				lastChange = time.Now()
			}
			setStatus("Gioco in pausa o in menu")
		}
		eng.Update(f)
	}
}

func lanIPs() []string {
	var ips []string
	ifaces, _ := net.Interfaces()
	for _, ifc := range ifaces {
		if ifc.Flags&net.FlagUp == 0 || ifc.Flags&net.FlagLoopback != 0 {
			continue
		}
		name := strings.ToLower(ifc.Name)
		if strings.Contains(name, "vmware") || strings.Contains(name, "virtualbox") || strings.Contains(name, "vethernet") || strings.Contains(name, "docker") {
			continue
		}
		addrs, _ := ifc.Addrs()
		for _, a := range addrs {
			ipn, okk := a.(*net.IPNet)
			if !okk || ipn.IP.To4() == nil || ipn.IP.IsLinkLocalUnicast() {
				continue
			}
			ips = append(ips, ipn.IP.String())
		}
	}
	// prima le reti di casa (192.168.x.x), poi 10.x, poi il resto
	rank := func(ip string) int {
		switch {
		case strings.HasPrefix(ip, "192.168."):
			return 0
		case strings.HasPrefix(ip, "10."):
			return 1
		case strings.HasPrefix(ip, "172."):
			return 2
		case strings.HasPrefix(ip, "100."):
			return 3 // Tailscale
		}
		return 4
	}
	sort.SliceStable(ips, func(a, b int) bool { return rank(ips[a]) < rank(ips[b]) })
	return ips
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	json.NewEncoder(w).Encode(v)
}

func routes() http.Handler {
	mux := http.NewServeMux()
	sub, _ := fs.Sub(webFS, "web")
	files := http.FileServer(http.FS(sub))
	mux.Handle("/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		files.ServeHTTP(w, r)
	}))
	mux.HandleFunc("/api/live", func(w http.ResponseWriter, r *http.Request) { writeJSON(w, eng.Live(getStatus())) })
	mux.HandleFunc("/api/standings", func(w http.ResponseWriter, r *http.Request) { writeJSON(w, eng.StandingsOut()) })
	mux.HandleFunc("/api/team", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && !localReq(r) {
			http.Error(w, "solo dal PC dove gira il programma", http.StatusForbidden)
			return
		}
		switch r.Method {
		case http.MethodPost:
			var b struct {
				Code   string `json:"code"`
				Server string `json:"server"`
			}
			json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&b)
			err := TeamJoin(b.Server, b.Code)
			if err != nil {
				w.Header().Set("Content-Type", "application/json; charset=utf-8")
				w.WriteHeader(400)
				json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
				return
			}
			time.Sleep(1500 * time.Millisecond)
		case http.MethodDelete:
			StopTeam(true)
		}
		writeJSON(w, TeamInfo())
	})
	// voce della radio sul PC: si legge da qualsiasi pagina, si cambia solo dal PC
	mux.HandleFunc("/api/voice", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			if !localReq(r) {
				http.Error(w, "solo dal PC dove gira il programma", http.StatusForbidden)
				return
			}
			var b struct {
				On bool `json:"on"`
			}
			json.NewDecoder(io.LimitReader(r.Body, 256)).Decode(&b)
			setVoice(b.On)
		}
		writeJSON(w, map[string]bool{"on": voiceOn()})
	})
	mux.HandleFunc("/api/laps", func(w http.ResponseWriter, r *http.Request) { writeJSON(w, eng.LapsOut()) })
	mux.HandleFunc("/api/traces", func(w http.ResponseWriter, r *http.Request) { writeJSON(w, eng.TracesOut()) })
	mux.HandleFunc("/api/info", func(w http.ResponseWriter, r *http.Request) {
		urls := []string{}
		for _, ip := range lanIPs() {
			urls = append(urls, fmt.Sprintf("http://%s:%d", ip, port))
		}
		writeJSON(w, map[string]any{"version": version, "urls": urls, "status": getStatus()})
	})
	mux.HandleFunc("/api/laps.csv", func(w http.ResponseWriter, r *http.Request) {
		p := eng.CSVPath()
		if p == "" {
			http.Error(w, "Nessun giro registrato", 404)
			return
		}
		if _, err := os.Stat(p); err != nil {
			http.Error(w, "Nessun giro registrato", 404)
			return
		}
		w.Header().Set("Content-Type", "text/csv; charset=utf-8")
		w.Header().Set("Content-Disposition", `attachment; filename="`+filepath.Base(p)+`"`)
		http.ServeFile(w, r, p)
	})
	mux.HandleFunc("/stream", func(w http.ResponseWriter, r *http.Request) {
		fl, okk := w.(http.Flusher)
		if !okk {
			http.Error(w, "stream non supportato", 500)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Connection", "keep-alive")
		w.Header().Set("X-Accel-Buffering", "no")
		t := time.NewTicker(100 * time.Millisecond)
		defer t.Stop()
		i := 0
		for {
			select {
			case <-r.Context().Done():
				return
			case <-t.C:
				b, _ := json.Marshal(eng.Live(getStatus()))
				fmt.Fprintf(w, "event: live\ndata: %s\n\n", b)
				if i%10 == 0 {
					b, _ = json.Marshal(eng.StandingsOut())
					fmt.Fprintf(w, "event: standings\ndata: %s\n\n", b)
				}
				i++
				fl.Flush()
			}
		}
	})
	return mux
}

// ---- avvio automatico con Windows ----
func startupFile() string {
	return filepath.Join(os.Getenv("APPDATA"), "Microsoft", "Windows", "Start Menu", "Programs", "Startup", "LMU_Ingegnere.bat")
}

func installAutostart() error {
	if runtime.GOOS != "windows" {
		return fmt.Errorf("solo su Windows")
	}
	exe, _ := os.Executable()
	content := fmt.Sprintf("@echo off\r\nstart \"LMU Ingegnere\" /min \"%s\" -nobrowser\r\n", exe)
	return os.WriteFile(startupFile(), []byte(content), 0o644)
}

func openBrowser(url string) {
	switch runtime.GOOS {
	case "windows":
		exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
	case "darwin":
		exec.Command("open", url).Start()
	}
}

func pause() {
	if runtime.GOOS == "windows" {
		fmt.Println("\nPremi Invio per chiudere…")
		var s string
		fmt.Scanln(&s)
	}
}

func main() {
	demo := flag.Bool("demo", false, "dati simulati, senza gioco")
	speed := flag.Float64("speed", 10, "accelerazione del tempo in demo")
	flag.IntVar(&port, "port", 8765, "porta web")
	noBrowser := flag.Bool("nobrowser", false, "non aprire il browser all'avvio")
	auto := flag.Bool("autostart", false, "avvia automaticamente con Windows")
	noAuto := flag.Bool("noautostart", false, "togli l'avvio automatico")
	codice := flag.String("codice", "", "codice dell'ingegnere (es. K7M-42X)")
	flag.Parse()

	if *auto {
		if err := installAutostart(); err != nil {
			fmt.Println("Errore:", err)
		} else {
			fmt.Println("Fatto: LMU Ingegnere partira' da solo all'accensione del PC (finestra ridotta a icona).")
		}
		pause()
		return
	}
	if *noAuto {
		os.Remove(startupFile())
		fmt.Println("Avvio automatico rimosso.")
		pause()
		return
	}
	// lanciato con doppio clic su "LMU_Ingegnere_DEMO.exe"? attiva la demo
	if strings.Contains(strings.ToLower(filepath.Base(os.Args[0])), "demo") {
		*demo = true
	}

	eng = NewEngineer(filepath.Join(exeDir(), "sessioni"))
	if *codice != "" {
		if err := TeamJoin("", *codice); err != nil {
			fmt.Println("Codice dell'ingegnere:", err)
		}
	} else {
		loadTeam()
		loadVoice()
	}
	var src Source
	if *demo {
		src = NewDemo(*speed)
	} else {
		src = &LMUSource{}
	}

	ln, err := net.Listen("tcp", fmt.Sprintf(":%d", port))
	if err != nil {
		fmt.Printf("\nLa porta %d e' gia' in uso: LMU Ingegnere e' probabilmente gia' aperto.\n", port)
		fmt.Printf("Apri http://localhost:%d nel browser, oppure chiudi l'altra finestra.\n", port)
		openBrowser(fmt.Sprintf("http://localhost:%d", port))
		pause()
		return
	}
	go sampler(src)

	line := strings.Repeat("=", 62)
	fmt.Println(line)
	title := " LMU INGEGNERE DI PISTA v" + version
	if *demo {
		title += "  (DEMO)"
	}
	fmt.Println(title)
	fmt.Println(line)
	fmt.Printf(" Su questo PC:  http://localhost:%d\n", port)
	for _, ip := range lanIPs() {
		fmt.Printf(" Dal telefono:  http://%s:%d\n", ip, port)
	}
	fmt.Println(" Telefono sulla stessa rete Wi-Fi del PC.")
	fmt.Println(" Sulla dashboard: pulsante 'Telefono' = QR code da inquadrare.")
	fmt.Println(" Lascia aperta questa finestra (puoi ridurla a icona).")
	if t := TeamInfo(); t["on"] == true {
		fmt.Printf(" Ingegnere: dati inviati a %v come %v\n", t["server"], t["name"])
	} else {
		fmt.Println(" Ingegnere: non collegato. Sulla dashboard premi 'Collega' e scrivi il codice dell'ingegnere.")
	}
	fmt.Println(line)
	if !*noBrowser {
		go func() { time.Sleep(600 * time.Millisecond); openBrowser(fmt.Sprintf("http://localhost:%d", port)) }()
	}
	srv := &http.Server{Handler: routes()}
	if err := srv.Serve(ln); err != nil {
		fmt.Println("Errore server:", err)
		pause()
	}
}

package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"unicode"
)

// radio: i messaggi che l'ingegnere manda dal sito arrivano dal server; il programma li mette
// tra i messaggi della radio e il PC li legge a voce (si può spegnere dalla pagina del programma)

var (
	radioMu   sync.Mutex
	radioOn   = true
	voiceQ    = make(chan voiceMsg, 8)
	voiceOnce sync.Once
)

func voiceFile() string { return filepath.Join(exeDir(), "voce.json") }

func loadVoice() {
	var v struct {
		On *bool `json:"on"`
	}
	if b, err := os.ReadFile(voiceFile()); err == nil && json.Unmarshal(b, &v) == nil && v.On != nil {
		radioMu.Lock()
		radioOn = *v.On
		radioMu.Unlock()
	}
}

func voiceOn() bool {
	radioMu.Lock()
	defer radioMu.Unlock()
	return radioOn
}

func setVoice(on bool) {
	radioMu.Lock()
	radioOn = on
	radioMu.Unlock()
	b, _ := json.Marshal(map[string]bool{"on": on})
	os.WriteFile(voiceFile(), b, 0o644)
}

// cleanRadio: solo testo semplice, una riga, al massimo 140 caratteri
func cleanRadio(s string) string {
	var b strings.Builder
	space := false
	n := 0
	for _, r := range s {
		if n >= 140 {
			break
		}
		switch {
		case r == '<' || r == '>' || r == '`':
			continue
		case unicode.IsSpace(r) || unicode.IsControl(r):
			if !space && b.Len() > 0 {
				b.WriteByte(' ')
				space = true
				n++
			}
			continue
		case !unicode.IsPrint(r):
			continue
		}
		b.WriteRune(r)
		space = false
		n++
	}
	return strings.TrimSpace(b.String())
}

type voiceMsg struct{ text, lang string }

// radioIn: un messaggio dell'ingegnere. Torna il testo pulito ("" se non c'è niente da dire).
func radioIn(text, lang string) string {
	t := cleanRadio(text)
	if t == "" {
		return ""
	}
	eng.Radio(t)
	if voiceOn() {
		voiceOnce.Do(func() { go voiceLoop() })
		select {
		case voiceQ <- voiceMsg{t, voiceLang(lang)}:
		default: // troppi messaggi in coda: questo si legge solo sullo schermo
		}
	}
	return t
}

func voiceLoop() {
	for m := range voiceQ {
		sayAloud(m.text, m.lang)
	}
}

// solo due lingue: la voce italiana o inglese di Windows, se c'è
func voiceLang(l string) string {
	if l == "en" {
		return "en"
	}
	return "it"
}

//go:build windows

package main

import (
	"encoding/base64"
	"fmt"
	"log"
	"os/exec"
	"syscall"
	"time"
	"unicode/utf16"
)

// Voce di Windows (System.Speech, la stessa sintesi vocale del sistema): per ogni messaggio parte una
// PowerShell nascosta che lo legge e si chiude. Il testo entra nel comando in base64, quindi accenti e
// simboli non creano problemi e niente del messaggio può diventare un comando. La lingua è solo "it" o "en".
const voiceScript = `Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.Rate = 1
$s.Volume = 100
try { foreach ($v in $s.GetInstalledVoices()) { if ($v.Enabled -and $v.VoiceInfo.Culture.TwoLetterISOLanguageName -eq '%s') { $s.SelectVoice($v.VoiceInfo.Name); break } } } catch {}
$s.Speak([System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('%s')))
`

func sayAloud(t, lang string) {
	if lang != "en" {
		lang = "it"
	}
	u := utf16.Encode([]rune(fmt.Sprintf(voiceScript, lang, base64.StdEncoding.EncodeToString([]byte(t)))))
	b := make([]byte, len(u)*2)
	for i, c := range u {
		b[i*2] = byte(c)
		b[i*2+1] = byte(c >> 8)
	}
	cmd := exec.Command("powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", base64.StdEncoding.EncodeToString(b))
	// nessuna finestra: il gioco a schermo intero non perde il fuoco
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	if err := cmd.Start(); err != nil {
		log.Printf("voce: %v", err)
		return
	}
	done := make(chan error, 1)
	go func() { done <- cmd.Wait() }()
	select {
	case err := <-done:
		if err != nil {
			log.Printf("voce: %v", err)
		}
	case <-time.After(30 * time.Second):
		cmd.Process.Kill()
		log.Printf("voce: troppo lenta, interrotta")
	}
}

//go:build windows

package main

import (
	"net/url"
	"os"
	"strings"
)

// downloadOrigin: il sito da cui è stato scaricato il programma.
// Quando un browser scarica un file, Windows ci annota l'indirizzo (Zone.Identifier, riga HostUrl):
// così il programma propone da solo il sito giusto, anche se l'indirizzo della squadra cambia.
func downloadOrigin() string {
	exe, err := os.Executable()
	if err != nil {
		return ""
	}
	b, err := os.ReadFile(exe + ":Zone.Identifier")
	if err != nil || len(b) > 8192 {
		return ""
	}
	txt := strings.ReplaceAll(strings.ReplaceAll(string(b), "\x00", ""), "\r", "")
	for _, line := range strings.Split(txt, "\n") {
		v, ok := strings.CutPrefix(strings.TrimSpace(line), "HostUrl=")
		if !ok {
			continue
		}
		u, err := url.Parse(strings.TrimSpace(v))
		if err == nil && u.Scheme == "https" && u.Host != "" && strings.Contains(u.Path, "/download/") && strings.HasSuffix(strings.ToLower(u.Path), ".exe") {
			return u.Scheme + "://" + u.Host
		}
	}
	return ""
}

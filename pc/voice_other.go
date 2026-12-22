//go:build !windows

package main

import "log"

// fuori da Windows (prove): il messaggio si scrive nel registro invece di leggerlo a voce
func sayAloud(t, lang string) { log.Printf("radio a voce (%s): %s", lang, t) }

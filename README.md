# LMU Lab

Telemetria e ingegneria di gara per Le Mans Ultimate: sito per telefono, tablet e PC (italiano e inglese), server su Cloudflare e programma per il PC che legge i dati del gioco.

Sito: l'indirizzo workers.dev del Worker, in Cloudflare, Workers & Pages
Ultimo aggiornamento: 22 dicembre 2026. Programma per il PC: versione 2.5. Server: versione 4.4.

## Cartelle

- `public/` il sito pronto: `index.html`, il volante 3D `wheel.json`, i file dell'app (`manifest.json`, `sw.js`, icone) e il programma per Windows in `download/`
- `src/` il server (Cloudflare Workers con un Durable Object SQLite): codici, piloti, giri e dati in diretta
- `wrangler.jsonc` le impostazioni per Cloudflare
- `sito/` i sorgenti del sito; `python3 sito/tools/build.py sito` rigenera `sito/index.html`; in `sito/static/` i file dell'app da copiare in `public/`
- `pc/` il programma per il PC (Go) che legge LMU e manda i dati al server; per rifare l'eseguibile: `cd pc && GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w" -o ../public/download/LMU_Ingegnere.exe .`

## Pubblicazione

Il Worker `dark-haze-8383` su Cloudflare è collegato a questo repository (Settings, Builds): ogni modifica su `main` viene pubblicata da sola.

## Come si collegano pilota e ingegnere

Niente squadre, nomi o PIN: basta un codice. Nel sito c'è la pagina **Pilota e ingegnere** (menu Altro).

1. **Ingegnere.** Sceglie «Sono l'ingegnere» e preme «Crea il mio codice»: esce subito un codice, per esempio K7M-42X. Con «Invia ai piloti» lo manda anche su WhatsApp, con il link del programma, i passaggi e un link diretto che apre il sito già collegato al codice (`/#c=CODICE`, anche con «Copia il link»). Lo stesso codice va bene per tutti i piloti.
2. **Pilota, sul PC dove gioca.** Scarica LMU Ingegnere dalla stessa pagina e lo apre. Se Windows avvisa: «Ulteriori informazioni», poi «Esegui comunque». In LMU: Impostazioni, Gameplay, «Enable Plugins» su ON.
3. Nel programma preme **Collega** e scrive il codice. Si fa una volta sola: il programma lo ricorda e parte con Windows. Il nome del pilota arriva dal gioco.
4. **Diretta.** Chi ha il codice vede i piloti in «Diretta dei piloti», dal telefono, dal tablet o dal PC. Il pilota può aprire il sito con «Sono il pilota» e lo stesso codice.

Solo il dispositivo che ha creato il codice può cambiarlo o togliere un pilota. Se quel dispositivo apre il link di un altro codice e poi torna al suo, resta ingegnere.

## Novità di dicembre 2026

- **Radio dall'ingegnere.** In Live, Radio e in Diretta l'ingegnere manda al pilota messaggi pronti («Box questo giro», «Spingi», «Bandiera gialla»…) o scritti da lui (fino a 140 caratteri). Il programma sul PC del pilota li legge a voce con le voci di Windows, in italiano o in inglese come la lingua del sito, e il sito mostra la spunta quando il messaggio è arrivato. La voce si spegne dalla pagina del programma. Serve il programma 2.5.
- **Distacchi che si avvicinano.** Nella pagina Pilota, sotto chi sta davanti e chi sta dietro, il ritmo degli ultimi minuti: quanto si recupera o si perde al giro e tra quanti giri si prende o si viene presi. In Classifica la colonna «Ritmo s/giro». Sotto il giro in corso, il tempo previsto del giro.
- **Fantasma del giro migliore.** Nella Mappa 3D un'auto chiara e trasparente rifà il giro migliore del pilota mentre guida; sulla mappa è il cerchio tratteggiato. Si spegne in «Livelli della mappa».
- **App sul telefono.** Il sito si installa come app (menu Altro, «Installa l'app»; su iPhone: Condividi, poi «Aggiungi alla schermata Home») e si apre a tutto schermo. La pagina arriva sempre fresca dalla rete; senza rete si apre l'ultima copia.
- **Avvisi importanti.** Sul telefono gli avvisi critici dell'ingegnere fanno vibrare.

## Dati veri in tutte le pagine

Il sito non ha più una gara simulata: Live, Auto, Mappa 3D, Volante, Analisi, Strategia e Squadra mostrano i dati del pilota che si guarda, con il codice.

- Il pilota si sceglie in «Diretta dei piloti» o in Squadra; se nessuno è scelto, il sito prende chi è in pista.
- Quando qualcuno guarda un pilota, il suo programma manda i dati 4 volte al secondo (25 campioni al secondo di velocità, pedali, sterzo, marcia e delta): il sito li mostra con circa mezzo secondo di ritardo, fluidi. Lo stato completo (gomme, benzina, auto in pista) arriva una volta al secondo, la classifica ogni 5 secondi.
- Quando nessuno guarda, il programma manda solo un aggiornamento ogni 5 secondi; anche il sito si stacca quando lo schermo è spento o l'app è in secondo piano. Così si resta nel piano gratuito di Cloudflare: se il budget del giorno si consuma, il server rallenta da solo (mezzo secondo, poi un secondo e oltre).
- Con il programma 2.3 o precedente il sito funziona lo stesso, con un aggiornamento al secondo e circa un secondo di ritardo.
- La pista della Mappa 3D e della mappa la disegna il programma dalle posizioni delle auto in gioco (un punto ogni 10 metri), di solito in meno di un giro, e il server la tiene per tutti.
- Analisi e micro errori usano i giri registrati con la traccia: ogni giro si confronta con il migliore del pilota, e si può confrontare anche con il migliore degli altri piloti con lo stesso codice.
- Senza codice o senza piloti in pista, le pagine dicono cosa fare al posto dei numeri. La Strategia funziona anche così, come calcolatore.

Per questo serve il programma 2.4 o più recente (per la radio il 2.5) su ogni PC dei piloti. Il programma propone da solo il sito da cui è stato scaricato, quindi segue anche un cambio di indirizzo.

## Crediti

- Volante 3D: «Race Steering wheel - Lamborghini Essenza SCV12» di SDC PERFORMANCE™ (https://sketchfab.com/Lambo_SC04), da Sketchfab, licenza CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modificato per LMU Lab: alleggerito, logo e schermo originali tolti, display e luci con i dati dal vivo.
- Caratteri Barlow Condensed, Inter e JetBrains Mono: SIL Open Font License 1.1 (testi in `LICENZE/`).
- Tracciati: dati aperti f1-circuits di Tomislav Bacinger, licenza MIT (testo in `LICENZE/`).
- Generatore di codici QR nel programma per il PC: Kazuhiko Arase, licenza MIT.

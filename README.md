# LMU Lab

Telemetria e ingegneria di gara per Le Mans Ultimate: sito per telefono, tablet e PC (italiano e inglese), server della squadra su Cloudflare e programma per il PC che legge i dati del gioco.

Sito: l'indirizzo workers.dev del Worker, in Cloudflare, Workers & Pages
Ultimo aggiornamento: 14 dicembre 2026, sera.

## Cartelle

- `public/` il sito pronto: `index.html`, il volante 3D `wheel.json` e il programma per Windows in `download/`
- `src/` il server della squadra (Cloudflare Workers con un Durable Object SQLite): piloti, giri e dati in diretta
- `wrangler.jsonc` le impostazioni per Cloudflare
- `sito/` i sorgenti del sito; `python3 sito/tools/build.py sito` rigenera `sito/index.html`
- `pc/` il programma per il PC (Go) che legge LMU e manda i dati al server; per rifare l'eseguibile: `cd pc && GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w" -o ../public/download/LMU_Ingegnere.exe .`

## Pubblicazione

Il Worker `dark-haze-8383` su Cloudflare è collegato a questo repository (Settings, Builds): ogni modifica su `main` viene pubblicata da sola.
Il segreto `SETUP_CODE` è facoltativo: senza, la squadra la crea chi apre per primo la pagina Collega il PC e ne diventa l'amministratore.

## Come si collegano pilota e ingegnere

Niente squadre, nomi o PIN: basta un codice. Nel sito c'è la pagina **Pilota e ingegnere** (menu Altro).

1. **Ingegnere.** Sceglie «Sono l'ingegnere» e preme «Crea il mio codice»: esce subito un codice, per esempio K7M-42X. Con «Invia ai piloti» lo manda anche su WhatsApp, con il link del programma e i passaggi. Lo stesso codice va bene per tutti i piloti.
2. **Pilota, sul PC dove gioca.** Scarica LMU Ingegnere dalla stessa pagina e lo apre. Se Windows avvisa: «Ulteriori informazioni», poi «Esegui comunque». In LMU: Impostazioni, Gameplay, «Enable Plugins» su ON.
3. Nel programma preme **Collega** e scrive il codice. Si fa una volta sola: il programma lo ricorda e parte con Windows. Il nome del pilota arriva dal gioco.
4. **Diretta.** Chi ha il codice vede i piloti in «Diretta dei piloti», dal telefono, dal tablet o dal PC. Il pilota può aprire il sito con «Sono il pilota» e lo stesso codice.

Solo il dispositivo che ha creato il codice può cambiarlo o togliere un pilota. Il programma propone da solo il sito da cui è stato scaricato, quindi segue anche un cambio di indirizzo.

## Crediti

- Volante 3D: «Race Steering wheel - Lamborghini Essenza SCV12» di SDC PERFORMANCE™ (https://sketchfab.com/Lambo_SC04), da Sketchfab, licenza CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modificato per LMU Lab: alleggerito, logo e schermo originali tolti, display e luci con i dati dal vivo.
- Caratteri Barlow Condensed, Inter e JetBrains Mono: SIL Open Font License 1.1 (testi in `LICENZE/`).
- Tracciati: dati aperti f1-circuits di Tomislav Bacinger, licenza MIT (testo in `LICENZE/`).
- Generatore di codici QR nel programma per il PC: Kazuhiko Arase, licenza MIT.

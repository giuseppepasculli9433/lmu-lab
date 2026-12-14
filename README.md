# LMU Lab

Telemetria e ingegneria di gara per Le Mans Ultimate: sito per telefono, tablet e PC (italiano e inglese), server della squadra su Cloudflare e programma per il PC che legge i dati del gioco.

Sito: https://dark-haze-8383.giuseppe-pasculli.workers.dev/
Ultimo aggiornamento: 14 dicembre 2026.

## Cartelle

- `public/` il sito pronto: `index.html`, il volante 3D `wheel.json` e il programma per Windows in `download/`
- `src/` il server della squadra (Cloudflare Workers con un Durable Object SQLite): piloti, giri e dati in diretta
- `wrangler.jsonc` le impostazioni per Cloudflare
- `sito/` i sorgenti del sito; `python3 sito/tools/build.py sito` rigenera `sito/index.html`
- `pc/` il programma per il PC (Go) che legge LMU e manda i dati al server; per rifare l'eseguibile: `cd pc && GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w" -o ../public/download/LMU_Ingegnere.exe .`

## Pubblicazione

Il Worker `dark-haze-8383` su Cloudflare è collegato a questo repository (Settings, Builds): ogni modifica su `main` viene pubblicata da sola.
Il segreto `SETUP_CODE` è facoltativo: senza, la squadra la crea chi apre per primo la pagina Collega il PC e ne diventa l'amministratore.

## Come si collegano i piloti

1. L'amministratore apre il sito, pagina **Collega il PC**, ed entra con nome e PIN. In «Aggiungi un pilota» scrive il nome: il sito mostra il PIN da mandare al pilota.
2. Il pilota, sul PC dove gioca, scarica **LMU Ingegnere** dalla stessa pagina e lo apre. Se Windows avvisa: «Ulteriori informazioni», poi «Esegui comunque».
3. In LMU: Impostazioni, Gameplay, «Enable Plugins» su ON (una volta sola).
4. Nella pagina del programma che si apre nel browser preme **Squadra** e scrive nome e PIN. Si fa una volta sola: il programma lo ricorda e parte con Windows.
5. Tutti, dal telefono, dal tablet o dal PC: sito, Altro, **Diretta della squadra**, con nome e PIN. Si vede chi sta guidando, con tempi, gomme, carburante, classifica e messaggi dell'ingegnere; i giri finiti restano salvati sul server.

## Crediti

- Volante 3D: «Race Steering wheel - Lamborghini Essenza SCV12» di SDC PERFORMANCE™ (https://sketchfab.com/Lambo_SC04), da Sketchfab, licenza CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modificato per LMU Lab: alleggerito, logo e schermo originali tolti, display e luci con i dati dal vivo.
- Caratteri Barlow Condensed, Inter e JetBrains Mono: SIL Open Font License 1.1 (testi in `LICENZE/`).
- Tracciati: dati aperti f1-circuits di Tomislav Bacinger, licenza MIT (testo in `LICENZE/`).
- Generatore di codici QR nel programma per il PC: Kazuhiko Arase, licenza MIT.

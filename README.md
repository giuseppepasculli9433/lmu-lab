# LMU Lab

Telemetria e ingegneria di gara per Le Mans Ultimate: sito per telefono, tablet e PC (italiano e inglese), server della squadra su Cloudflare e programma per il PC che legge i dati del gioco.

Sito: https://dark-haze-8383.giuseppe-pasculli.workers.dev/
Ultimo aggiornamento: 9 dicembre 2026.

## Cartelle

- `public/` il sito pronto: `index.html` e il volante 3D `wheel.json`
- `src/` il server della squadra (Cloudflare Workers con un Durable Object SQLite): piloti, giri e dati in diretta
- `wrangler.jsonc` le impostazioni per Cloudflare
- `sito/` i sorgenti del sito; `python3 sito/tools/build.py sito` rigenera `sito/index.html`
- `pc/` il programma per il PC (Go) che legge LMU e manda i dati al server

## Pubblicazione

Il Worker `dark-haze-8383` su Cloudflare è collegato a questo repository (Settings, Builds): ogni modifica su `main` viene pubblicata da sola.
Il server chiede un segreto `SETUP_CODE` (Cloudflare, Settings, Variables and Secrets): è il codice per creare la squadra la prima volta.

## Crediti

- Volante 3D: «Race Steering wheel - Lamborghini Essenza SCV12» di SDC PERFORMANCE™ (https://sketchfab.com/Lambo_SC04), da Sketchfab, licenza CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modificato per LMU Lab: alleggerito, logo e schermo originali tolti, display e luci con i dati dal vivo.
- Caratteri Barlow Condensed, Inter e JetBrains Mono: SIL Open Font License 1.1 (testi in `LICENZE/`).
- Tracciati: dati aperti f1-circuits di Tomislav Bacinger, licenza MIT (testo in `LICENZE/`).
- Generatore di codici QR nel programma per il PC: Kazuhiko Arase, licenza MIT.

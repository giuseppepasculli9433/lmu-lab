# LMU Lab

Telemetria e ingegneria di gara per Le Mans Ultimate: sito per telefono, tablet e PC (italiano e inglese), server su Cloudflare e programma per il PC che legge i dati del gioco.

Sito: l'indirizzo workers.dev del Worker, in Cloudflare, Workers & Pages
Ultimo aggiornamento: 23 dicembre 2026. Programma per il PC: versione 2.6. Server: versione 5.0.

## Cartelle

- `public/` il sito pronto: `index.html`, il volante 3D `wheel.json`, i file dell'app (`manifest.json`, `sw.js`, icone) e il programma per Windows in `download/`
- `src/` il server (Cloudflare Workers con un Durable Object SQLite): account, piloti, giri, registro degli accessi e dati in diretta
- `wrangler.jsonc` le impostazioni per Cloudflare
- `sito/` i sorgenti del sito; `python3 sito/tools/build.py sito` rigenera `sito/index.html`; in `sito/static/` i file dell'app da copiare in `public/`
- `pc/` il programma per il PC (Go) che legge LMU e manda i dati al server; per rifare l'eseguibile: `cd pc && GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w" -o ../public/download/LMU_Ingegnere.exe .`

## Pubblicazione

Il Worker `dark-haze-8383` su Cloudflare è collegato a questo repository (Settings, Builds): ogni modifica su `main` viene pubblicata da sola.

## Account: ognuno con il suo utente e la sua password

Il sito si apre solo dopo l'accesso. Ci sono tre ruoli:

- **Pilota**: vede i suoi dati e collega il suo PC.
- **Ingegnere**: vede i piloti che l'amministratore gli assegna e parla con loro alla radio.
- **Amministratore** (uno solo): vede tutto e gestisce account, giri, sessioni e registro degli accessi nella pagina **Amministrazione**.

Come entra una persona:

1. L'amministratore, in Amministrazione, scrive nome, nome utente e ruolo e preme «Crea l'account». Esce un link (`/#invito=…`) da mandare, anche su WhatsApp con «Invia il link». Vale 7 giorni e si usa una volta.
2. La persona apre il link e sceglie la sua password: nessun altro la vede, nemmeno l'amministratore.
3. **Pilota, sul PC dove gioca.** Scarica LMU Ingegnere (pagina Account) e lo apre. Se Windows avvisa: «Ulteriori informazioni», poi «Esegui comunque». In LMU: Impostazioni, Gameplay, «Enable Plugins» su ON.
4. Nel programma preme **Collega** e scrive nome utente e password. Si fa una volta sola: il programma tiene solo un suo accesso, la password non resta sul PC.

Password dimenticata: l'amministratore preme «Nuova password» sull'account e manda il link nuovo. «Blocca» chiude subito tutti gli accessi della persona, telefono e PC compresi.

### Primo amministratore

La prima volta non c'è nessun amministratore. Sul sito, sotto «Entra», c'è «Primo accesso dell'amministratore»: si scelgono nome, utente e password e il sito mostra un codice di conferma (per esempio ADM-7Q4KZ2). La richiesta vale solo quando quel codice viene scritto in `wrangler.jsonc`, nelle variabili:

```
"vars": { "ADMIN_CLAIM": "ADM-7Q4KZ2" }
```

e la modifica viene pubblicata. Così nessun altro può diventare amministratore, nemmeno chi apre il sito per primo. Per riprendere l'accesso da amministratore si apre `/#admin-nuovo`, si rifà la richiesta con lo stesso nome utente e si conferma il nuovo codice nello stesso modo.

### Sicurezza

- Password salvate solo come impronta PBKDF2-SHA256 con sale; minimo 8 caratteri, senza il nome utente dentro.
- Accesso dal sito con un cookie HttpOnly (60 giorni dall'ultimo uso), richieste e diretta accettate solo dal sito stesso.
- Dopo 5 password sbagliate l'utente resta chiuso 5 minuti; anche per indirizzo e per i link d'invito ci sono limiti.
- Registro degli accessi (riusciti e no, dispositivo, paese) per 180 giorni, con esportazione in Excel insieme a account, sessioni e giri.

### Dati del vecchio codice

I PC collegati con il vecchio codice continuano a mandare i dati: l'amministratore li vede come «senza account» e li collega a un account (nel modulo del nuovo account o con «Collega i dati del vecchio codice»). Quando il pilota entra con utente e password nel programma 2.6, i giri del suo PC passano da soli al suo account.

## Novità di dicembre 2026

- **Radio dall'ingegnere.** In Live, Radio e in Diretta l'ingegnere manda al pilota messaggi pronti («Box questo giro», «Spingi», «Bandiera gialla»…) o scritti da lui (fino a 140 caratteri). Il programma sul PC del pilota li legge a voce con le voci di Windows, in italiano o in inglese come la lingua del sito, e il sito mostra la spunta quando il messaggio è arrivato. La voce si spegne dalla pagina del programma. Serve il programma 2.5 o più recente; i piloti non usano la radio.
- **Distacchi che si avvicinano.** Nella pagina Pilota, sotto chi sta davanti e chi sta dietro, il ritmo degli ultimi minuti: quanto si recupera o si perde al giro e tra quanti giri si prende o si viene presi. In Classifica la colonna «Ritmo s/giro». Sotto il giro in corso, il tempo previsto del giro.
- **Fantasma del giro migliore.** Nella Mappa 3D un'auto chiara e trasparente rifà il giro migliore del pilota mentre guida; sulla mappa è il cerchio tratteggiato. Si spegne in «Livelli della mappa».
- **App sul telefono.** Il sito si installa come app (menu Altro, «Installa l'app»; su iPhone: Condividi, poi «Aggiungi alla schermata Home») e si apre a tutto schermo. La pagina arriva sempre fresca dalla rete; senza rete si apre l'ultima copia.
- **Avvisi importanti.** Sul telefono gli avvisi critici dell'ingegnere fanno vibrare.

## Dati veri in tutte le pagine

Il sito non ha più una gara simulata: Live, Auto, Mappa 3D, Volante, Analisi, Strategia e Squadra mostrano i dati del pilota che si guarda, tra quelli che il proprio account può vedere.

- Il pilota si sceglie in «Diretta dei piloti» o in Squadra; se nessuno è scelto, il sito prende chi è in pista.
- Quando qualcuno guarda un pilota, il suo programma manda i dati 4 volte al secondo (25 campioni al secondo di velocità, pedali, sterzo, marcia e delta): il sito li mostra con circa mezzo secondo di ritardo, fluidi. Lo stato completo (gomme, benzina, auto in pista) arriva una volta al secondo, la classifica ogni 5 secondi.
- Quando nessuno guarda, il programma manda solo un aggiornamento ogni 5 secondi; anche il sito si stacca quando lo schermo è spento o l'app è in secondo piano. Così si resta nel piano gratuito di Cloudflare: se il budget del giorno si consuma, il server rallenta da solo (mezzo secondo, poi un secondo e oltre).
- Con il programma 2.3 o precedente il sito funziona lo stesso, con un aggiornamento al secondo e circa un secondo di ritardo.
- La pista della Mappa 3D e della mappa la disegna il programma dalle posizioni delle auto in gioco (un punto ogni 10 metri), di solito in meno di un giro, e il server la tiene per tutti.
- Analisi e micro errori usano i giri registrati con la traccia: ogni giro si confronta con il migliore del pilota, e si può confrontare anche con il migliore degli altri piloti che si possono vedere.
- Senza piloti in pista, le pagine dicono cosa fare al posto dei numeri. La Strategia funziona anche così, come calcolatore.

Per questo serve il programma 2.4 o più recente su ogni PC dei piloti (per la radio il 2.5, per entrare con utente e password il 2.6). Il programma propone da solo il sito da cui è stato scaricato, quindi segue anche un cambio di indirizzo.

## Crediti

- Volante 3D: «Race Steering wheel - Lamborghini Essenza SCV12» di SDC PERFORMANCE™ (https://sketchfab.com/Lambo_SC04), da Sketchfab, licenza CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modificato per LMU Lab: alleggerito, logo e schermo originali tolti, display e luci con i dati dal vivo.
- Caratteri Barlow Condensed, Inter e JetBrains Mono: SIL Open Font License 1.1 (testi in `LICENZE/`).
- Tracciati: dati aperti f1-circuits di Tomislav Bacinger, licenza MIT (testo in `LICENZE/`).
- Generatore di codici QR nel programma per il PC: Kazuhiko Arase, licenza MIT.

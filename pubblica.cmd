@echo off
chcp 65001 >nul
title LMU Lab - pubblica su Cloudflare
cd /d "%~dp0"
echo.
echo  LMU Lab - pubblica il sito e il server della squadra su Cloudflare
echo  ------------------------------------------------------------------
where node >nul 2>nul
if errorlevel 1 (
  echo  Manca Node.js. Scaricalo da https://nodejs.org ^(versione LTS^), installalo e riapri questo file.
  pause
  exit /b 1
)
echo.
echo  1/3  Si apre il browser: entra con il tuo account Cloudflare e premi "Allow".
call npx --yes wrangler@4 login
if errorlevel 1 goto err
echo.
echo  2/3  Pubblico sito e server. La prima volta Cloudflare puo' chiederti un nome per l'indirizzo workers.dev.
call npx --yes wrangler@4 deploy
if errorlevel 1 goto err
set CODE=%RANDOM%%RANDOM%%RANDOM%
echo.
echo  3/3  Imposto il codice di attivazione della squadra...
echo %CODE%| npx --yes wrangler@4 secret put SETUP_CODE
if errorlevel 1 goto err
echo.
echo  FATTO. L'indirizzo del sito e' quello scritto sopra: finisce con .workers.dev
echo  Codice di attivazione della squadra: %CODE%
echo  Tienilo per te: servira' una sola volta, per creare la squadra.
echo.
pause
exit /b 0
:err
echo.
echo  Qualcosa non e' andato: leggi il messaggio qui sopra e riprova.
pause
exit /b 1

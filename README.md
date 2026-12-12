# SBIRULAPP

App di casa per iPhone (PWA, niente build): dispensa con foto e prezzi, lista spesa, ricette e dieta, calendario e faccende, raccolta differenziata, cose da fare, spese divise, scontrini e documenti, chat di casa con Cheddy.

## Installare
Apri il sito in Safari sull'iPhone → Condividi → "Aggiungi alla schermata Home".

## Account e casa condivisa
- Al primo avvio l'app è vuota: si crea un account (username, email, password) o si accede con username/email.
- Poi si crea una casa oppure si entra in quella dei familiari con il link o il QR code di invito (menu profilo → Condividi la casa).
- Ogni casa vede solo i suoi dati: il database accetta letture e scritture solo dai membri, e i dati viaggiano cifrati con la chiave della casa.
- Password dimenticata: email con link per sceglierne una nuova.
- L'app funziona offline; le modifiche partono appena torna la rete.

## Server (Supabase)
1. SQL Editor → incolla `supabase.sql` → Run.
2. Authentication → Sign In / Providers → Email: disattiva "Confirm email".
3. Authentication → URL Configuration: Site URL = indirizzo dell'app.
4. Per mandare le email di recupero a tutti serve un SMTP personalizzato (es. Brevo, gratis).
5. Project URL e chiave publishable in `config.js`.

## Ricette da un link
Il pulsante **Da link** nel ricettario usa la funzione Supabase `import-recipe` (gratuita, nel piano free).
Per attivarla, una volta sola:
1. supabase.com → il tuo progetto → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Nome della funzione: `import-recipe` (esatto).
3. Cancella il codice di esempio e incolla tutto `supabase/functions/import-recipe/index.ts`.
4. **Deploy function**. Lascia attivo "Verify JWT": l'app manda la chiave publishable.

La funzione apre la pagina, legge la scheda ricetta (schema.org Recipe) e restituisce nome, tempi, porzioni, kcal, ingredienti, passaggi e foto. Non salva nulla.

## Alexa
Menu profilo → Alexa: la skill "Cheddy" risponde su calendario, pasti, dispensa, faccende, promemoria e scadenze. Istruzioni in `alexa/README.md`.

## File
`index.html`, `styles.css`, `app.js` e un file per sezione, `db.js` (IndexedDB), `auth.js` (account e accesso), `sync.js` (casa condivisa), `qrcode.js` (QR code), `config.js` (server), `sw.js` (offline), `supabase.sql` (database), `alexa.js` + `alexa/` + `supabase/functions/alexa` (skill Alexa).

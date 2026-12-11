# SBIRULAPP

App di casa per iPhone (PWA, niente build): dispensa con foto e prezzi, lista spesa, ricette e dieta, calendario e faccende, raccolta differenziata, cose da fare, spese divise, scontrini e documenti, chat di casa con Cheddy.

## Installare
Apri il sito in Safari sull'iPhone → Condividi → "Aggiungi alla schermata Home".

## Casa condivisa (sincronizzazione)
- Tocca la tua foto in alto → **Casa condivisa** → **Crea la casa**. Invia il codice agli altri.
- Sugli altri telefoni: stessa schermata → incolla il codice → **Entra nella casa**.
- Ogni casa è separata dal suo codice segreto. Il telefono cifra i dati (AES-GCM) con una chiave ricavata dal codice: il server Supabase conserva solo dati illeggibili.
- L'app funziona offline; le modifiche partono appena torna la rete (controllo ogni 20 secondi ad app aperta).

## Server
1. Progetto gratuito su supabase.com.
2. SQL Editor → incolla `supabase.sql` → Run.
3. Metti Project URL e chiave publishable in `config.js`.

## File
`index.html`, `styles.css`, `app.js` e un file per sezione, `db.js` (IndexedDB), `sync.js` (casa condivisa), `config.js` (server), `sw.js` (offline), `supabase.sql` (database).

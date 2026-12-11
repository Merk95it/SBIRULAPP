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

## Ricette da un link
Il pulsante **Da link** nel ricettario usa la funzione Supabase `import-recipe` (gratuita, nel piano free).
Per attivarla, una volta sola:
1. supabase.com → il tuo progetto → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Nome della funzione: `import-recipe` (esatto).
3. Cancella il codice di esempio e incolla tutto `supabase/functions/import-recipe/index.ts`.
4. **Deploy function**. Lascia attivo "Verify JWT": l'app manda la chiave publishable.

La funzione apre la pagina, legge la scheda ricetta (schema.org Recipe) e restituisce nome, tempi, porzioni, kcal, ingredienti, passaggi e foto. Non salva nulla.

## File
`index.html`, `styles.css`, `app.js` e un file per sezione, `db.js` (IndexedDB), `sync.js` (casa condivisa), `config.js` (server), `sw.js` (offline), `supabase.sql` (database).

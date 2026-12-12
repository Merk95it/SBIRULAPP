# Skill Alexa "Cheddy"

Alexa risponde sulle cose di casa: "Alexa, chiedi a cheddy cosa si mangia stasera".

## Cosa può leggere Alexa
Solo una copia che i telefoni preparano con le sezioni accese nel menu profilo → Alexa:
calendario, faccende e raccolta, pasti e dieta, dispensa e lista spesa, promemoria e cose da fare di casa,
scadenze delle bollette (solo cosa e quando), conti di casa (chi deve quanto a chi).

Mai: documenti e file, importi delle bollette, scontrini, chat, spese nascoste, cose da fare personali.
La chiave della casa non lascia mai i telefoni: la copia per Alexa è un'altra cosa e si cancella spegnendo Alexa.

## Cosa si può chiedere
- "cosa c'è oggi" / "com'è la giornata domani" (riepilogo)
- "che impegni abbiamo sabato", "quando è il prossimo compleanno"
- "cosa si mangia stasera", "cosa mangiamo domani a pranzo", "cosa dice la dieta"
- "cosa manca in dispensa", "abbiamo il latte", "cosa c'è nella lista della spesa"
- "che sacco porto fuori stasera", "a chi tocca il bagno", "che faccende ci sono oggi"
- "quali promemoria ci sono", "cosa c'è da fare"
- "quando scade la bolletta della luce", "ci sono bollette da pagare"
- "chi deve soldi a chi"

## Attivazione (una volta sola)

### 1. Supabase
1. SQL Editor → incolla di nuovo tutto `supabase.sql` → Run (aggiunge le tabelle per Alexa).
2. Edge Functions → Deploy a new function → Via Editor → nome `alexa` → incolla `supabase/functions/alexa/index.ts` → Deploy.
   La funzione contiene tutto: la skill, il collegamento account e la lettura dei dati. Niente AWS.
3. Nei dettagli della funzione `alexa` **disattiva "Verify JWT"** (Amazon non manda la chiave di Supabase; la funzione controlla da sola la firma di Amazon e i gettoni).
4. Edge Functions → Secrets → aggiungi `ALEXA_CLIENT_ID` (es. `casa-cheddy`) e `ALEXA_CLIENT_SECRET` (una password lunga inventata).

### 2. Console Alexa (developer.amazon.com, stesso account Amazon dell'Echo)
1. Create Skill → nome "Cheddy", lingua **Italian (IT)**, tipo **Other → Custom**, hosting **Provision your own**, template "Start from Scratch".
2. Build → Interaction Model → **JSON Editor** → incolla `alexa/skill-package/interactionModels/custom/it-IT.json` → Save → Build skill.
3. Build → **Endpoint** → **HTTPS**, Default Region:
   - `https://demzwayuqsadonlejmkf.supabase.co/functions/v1/alexa/skill`
   - certificato: "My development endpoint is a sub-domain of a domain that has a wildcard certificate from a certificate authority"
   - Save.
4. Copia l'ID della skill (amzn1.ask.skill....) e aggiungilo nei Secrets di Supabase come `ALEXA_SKILL_ID`.
5. Build → Tools → **Account Linking**: attiva "Do you allow users to link..." e compila:
   - Authorization Grant Type: **Auth Code Grant**
   - Your Web Authorization URI: `https://merk95it.github.io/SBIRULAPP/`
   - Access Token URI: `https://demzwayuqsadonlejmkf.supabase.co/functions/v1/alexa/token`
   - Your Client ID / Your Secret: gli stessi messi nei Secrets di Supabase
   - Your Authentication Scheme: **HTTP Basic**
   - Scope: `casa`
   - Save.
6. In SBIRULAPP: menu profilo → Alexa → accendi "Alexa può rispondere".
7. App Alexa sul telefono → Altro → Skill e giochi → Le tue skill → Sviluppatore → Cheddy → Attiva → accedi con l'account SBIRULAPP → Collega.
8. Console → **Test** → "Development" → prova a scrivere "chiedi a cheddy cosa si mangia stasera".

Finché la skill è in prova funziona sugli Echo collegati al tuo account Amazon.

### 3. Per tutti (più avanti)
Distribution → compila descrizione, icone, privacy policy → Certification → Submit.
Amazon la controlla (di solito pochi giorni). Poi chiunque la trova nello store delle skill e la collega al proprio account SBIRULAPP:
ogni famiglia sente solo i dati della sua casa.

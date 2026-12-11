// Collegamento al server di sincronizzazione (Supabase).
// Queste due chiavi sono pubbliche per natura: da sole non permettono di leggere i dati,
// che restano cifrati con il codice segreto di ogni casa.
window.SBIRULAPP_CONFIG = {
  supabaseUrl: '',   // es. https://abcdefghijklm.supabase.co
  supabaseKey: ''    // chiave "publishable" (sb_publishable_...) oppure "anon"
};

// Tema chiaro / scuro / automatico: caricato nella <head> per evitare il lampo bianco.
const THEMES = [['light', 'Chiaro'], ['dark', 'Scuro'], ['auto', 'Auto']];
function themePref() { try { return localStorage.getItem('sbirulapp-theme') || 'light'; } catch (e) { return 'light'; } }
function applyTheme(pref = themePref()) {
  const dark = pref === 'dark' || (pref === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = dark ? '#000000' : '#f4f3f8';
  const sb = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]'); if (sb) sb.content = dark ? 'black' : 'default';
}
function setTheme(pref) { try { localStorage.setItem('sbirulapp-theme', pref); } catch (e) { /* ignora */ } applyTheme(pref); }
applyTheme();
if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (themePref() === 'auto') applyTheme(); });

// Sezioni visibili su questo telefono (si nascondono, i dati restano)
const SECTIONS = [['list', 'Lista spesa', 'Prodotti da comprare e carrello; la dispensa resta'], ['recipes', 'Ricette e dieta', 'Ricettario, piano pasti e calorie'], ['calendar', 'Calendario e faccende', 'Impegni, faccende a turno e raccolta differenziata'], ['todo', 'Cose da fare', 'Lista personale e di casa, con foto e scadenze'], ['more', 'Spese', 'Spese divise, budget e scontrini']];
function sectionPrefs() { try { return JSON.parse(localStorage.getItem('sbirulapp-sections') || '{}'); } catch (e) { return {}; } }
const sectionOn = k => sectionPrefs()[k] !== false;
function applySections() {
  const p = sectionPrefs();
  for (const [k] of SECTIONS) document.documentElement.classList.toggle('hide-' + k, p[k] === false);
}
function setSection(k, on) {
  const p = sectionPrefs(); p[k] = !!on;
  try { localStorage.setItem('sbirulapp-sections', JSON.stringify(p)); } catch (e) { /* ignora */ }
  applySections();
}
applySections();

// SBIRULAPP: importa una ricetta da un link (GialloZafferano, Cucchiaio d'Argento, Fatto in casa da Benedetta, ...).
// Scarica la pagina, cerca la scheda "Recipe" di schema.org (JSON-LD) che quasi tutti i siti di ricette pubblicano
// per Google, e restituisce solo i dati della ricetta, già puliti. Nessun dato viene salvato.
//
// Chiamata: POST { "url": "https://..." }  con header apikey = chiave publishable del progetto.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const MAX_HTML = 4 * 1024 * 1024;
const MAX_IMG = 3 * 1024 * 1024;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

// ---------- sicurezza: solo siti pubblici ----------
function publicUrl(raw) {
  let u;
  try { u = new URL(String(raw || '').trim()); } catch (_) { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== '80' && u.port !== '443') return null;
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h.includes('.') || h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.localhost')) return null;
  if (/^[\d.]+$/.test(h) || h.includes(':')) return null; // niente indirizzi IP diretti
  return u;
}

async function fetchLimited(url, accept, max) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    let current = url;
    for (let hop = 0; hop < 5; hop++) {
      const res = await fetch(current, { redirect: 'manual', signal: ctrl.signal, headers: { 'User-Agent': UA, 'Accept': accept, 'Accept-Language': 'it-IT,it;q=0.9' } });
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        const next = publicUrl(new URL(res.headers.get('location'), current).href);
        if (!next) throw new Error('redirect');
        current = next.href; continue;
      }
      if (!res.ok || !res.body) throw new Error('http ' + res.status);
      const reader = res.body.getReader();
      const chunks = []; let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > max) { await reader.cancel(); throw new Error('too big'); }
        chunks.push(value);
      }
      const buf = new Uint8Array(size); let o = 0;
      for (const c of chunks) { buf.set(c, o); o += c.length; }
      return { buf, type: res.headers.get('content-type') || '', url: current };
    }
    throw new Error('too many redirects');
  } finally { clearTimeout(t); }
}

// ---------- pulizia testo ----------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', egrave: 'è', eacute: 'é', agrave: 'à', igrave: 'ì', ograve: 'ò', ugrave: 'ù', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', deg: '°', frac12: '½', frac14: '¼', frac34: '¾' };
function decode(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
    return ENT[e.toLowerCase()] ?? m;
  });
}
const clean = s => decode(decode(String(s ?? '')).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

// ---------- trovare la ricetta nel JSON-LD ----------
function jsonLdBlocks(html) {
  const out = [];
  const re = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    const txt = m[1].trim().replace(/^<!--|-->$/g, '');
    try { out.push(JSON.parse(txt)); } catch (_) {
      try { out.push(JSON.parse(txt.replace(/[\u0000-\u001f]+/g, ' '))); } catch (_) { /* blocco rotto */ }
    }
  }
  return out;
}
const isRecipe = o => o && typeof o === 'object' && [].concat(o['@type'] || []).some(t => String(t).toLowerCase().endsWith('recipe'));
function findRecipe(node, depth = 0) {
  if (!node || depth > 8) return null;
  if (Array.isArray(node)) { for (const x of node) { const r = findRecipe(x, depth + 1); if (r) return r; } return null; }
  if (typeof node !== 'object') return null;
  if (isRecipe(node)) return node;
  for (const k of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
    if (node[k]) { const r = findRecipe(node[k], depth + 1); if (r) return r; }
  }
  return null;
}

// "PT1H30M" → 90
function isoMinutes(v) {
  if (!v) return 0;
  const m = String(v).match(/P(?:(\d+)D)?T?(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?/i);
  if (!m) return 0;
  return Math.round((Number(m[1] || 0) * 1440) + (Number(m[2] || 0) * 60) + Number(m[3] || 0));
}
function firstNumber(v) {
  for (const x of [].concat(v ?? [])) { const m = String(x).match(/\d+(?:[.,]\d+)?/); if (m) return Number(m[0].replace(',', '.')); }
  return 0;
}
function imageUrl(img) {
  for (const x of [].concat(img ?? [])) {
    if (typeof x === 'string' && x) return x;
    if (x && typeof x === 'object') { const u = x.url || x.contentUrl || x['@id']; if (u) return String(u); }
  }
  return '';
}
function steps(ins) {
  const out = [];
  const walk = x => {
    if (!x) return;
    if (typeof x === 'string') { clean(x).split(/\n+/).forEach(s => s && out.push(s)); return; }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (typeof x === 'object') {
      if (x.itemListElement) { walk(x.itemListElement); return; }
      const t = x.text || x.name || x.description; if (t) walk(String(t));
    }
  };
  walk(ins);
  // GialloZafferano mette nel testo i numeri delle foto ("tagliatelo a fette 1 e poi ... 2 3 .")
  return out.map(s => s.replace(/^\d+[.)]\s+/, '').replace(/(?:\s\d{1,2})+\s+(?=[.,;:!])/g, '').replace(/\s\d{1,2}(?=\s+(?:e|ed|poi|quindi)\s)/g, '').replace(/\s+([.,;:])/g, '$1').trim()).filter((s, i, a) => s.length > 1 && a.indexOf(s) === i);
}

// "Spaghetti 320 g" / "320 g di spaghetti" / "Sale fino q.b." → { name, qty }
const UNIT = '(?:kg|g|gr|grammi|mg|l|lt|litri?|dl|cl|ml|cucchia(?:i|io|ini|ino)|tazz(?:a|e|ina|ine)|bicchier(?:e|i)|spicch(?:io|i)|fett(?:a|e)|foglie?|rametti?|mazzett[oi]|pizzic(?:o|hi)|pz|pezzi|vasett[oi]|lattin(?:a|e)|confezion(?:e|i)|bustin(?:a|e)|cubett[oi]|noce|ciuff(?:o|i)|gambi?|cespi?|fogli)\\.?(?:\\s+(?:medi[aoie]|grand[ei]|piccol[aoie]))?|(?:medi[aoie]|grand[ei]|piccol[aoie])';
const NUM = '(?:\\d+(?:[.,]\\d+)?(?:\\s*[-/]\\s*\\d+(?:[.,]\\d+)?)?|[½¼¾⅓⅔]|mezz[oa]|un[oa]?)';
function splitIngredient(raw) {
  const s = clean(raw).replace(/\s+/g, ' ').replace(/\s*\(\s*\)\s*/g, ' ').trim();
  if (!s) return null;
  let m = s.match(new RegExp(`^(.+?)[\\s,:]+(${NUM}\\s*(?:${UNIT})?|q\\.?\\s?b\\.?|quanto basta)$`, 'i'));
  if (m && !/^\d/.test(m[1])) return { name: m[1].trim(), qty: m[2].trim() };
  m = s.match(new RegExp(`^(${NUM}\\s*(?:${UNIT})?)\\s+(?:di\\s+|d['’]\\s*)?(.+)$`, 'i'));
  if (m) return { name: m[2].replace(/\s*,?\s*(q\.?\s?b\.?|quanto basta)$/i, '').trim(), qty: m[1].trim() };
  m = s.match(/^(.+?)[\s,]+(q\.?\s?b\.?|quanto basta)$/i);
  if (m) return { name: m[1].trim(), qty: 'q.b.' };
  return { name: s, qty: '' };
}

const DIETS = { vegetarian: 'vegetariana', vegan: 'vegana', glutenfree: 'senzaglutine', lowlactose: 'senzalattosio', lowcalorie: 'leggera', lowfat: 'leggera' };
function dietTags(v) {
  const out = new Set();
  for (const x of [].concat(v ?? [])) { const k = String(x).split('/').pop().toLowerCase().replace(/diet$/, ''); if (DIETS[k]) out.add(DIETS[k]); }
  return [...out];
}
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

function normalize(r, pageUrl) {
  const ingredients = [].concat(r.recipeIngredient || r.ingredients || []).map(splitIngredient).filter(Boolean).map(g => ({ ...g, name: cap(g.name) }));
  const total = isoMinutes(r.totalTime) || (isoMinutes(r.prepTime) + isoMinutes(r.cookTime));
  const servings = Math.round(firstNumber(r.recipeYield)) || 0;
  let kcal = Math.round(firstNumber(r.nutrition && r.nutrition.calories)) || 0;
  if (kcal > 3000 && servings > 1) kcal = Math.round(kcal / servings); // alcuni siti danno il totale
  const img = imageUrl(r.image);
  return {
    name: clean(r.name || r.headline || ''),
    minutes: total,
    servings,
    kcal,
    tags: dietTags(r.suitableForDiet),
    ingredients,
    steps: steps(r.recipeInstructions).map(cap),
    imageUrl: img ? new URL(img, pageUrl).href : '',
    source: pageUrl,
    site: new URL(pageUrl).hostname.replace(/^www\./, '')
  };
}

function metaContent(html, prop) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, 'i');
  const tag = html.match(re); if (!tag) return '';
  const c = tag[0].match(/content=["']([^"']*)["']/i);
  return c ? clean(c[1]) : '';
}

function b64(buf) {
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

export function extract(html, pageUrl) {
  for (const block of jsonLdBlocks(html)) {
    const r = findRecipe(block);
    if (r) { const out = normalize(r, pageUrl); if (out.name || out.ingredients.length) return out; }
  }
  return null;
}

if (typeof Deno !== 'undefined') Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Usa POST' }, 405);
  let body;
  try { body = await req.json(); } catch (_) { return json({ error: 'Richiesta non valida' }, 400); }
  const u = publicUrl(body && body.url);
  if (!u) return json({ error: 'Link non valido' }, 400);

  let page;
  try { page = await fetchLimited(u.href, 'text/html,application/xhtml+xml', MAX_HTML); }
  catch (_) { return json({ error: 'Non riesco ad aprire la pagina' }, 502); }
  if (page.type && !/html|xml/i.test(page.type)) return json({ error: 'Il link non è una pagina web' }, 422);
  const html = new TextDecoder('utf-8').decode(page.buf);

  const recipe = extract(html, page.url);
  if (!recipe) {
    return json({ error: 'In questa pagina non ho trovato una ricetta leggibile', partial: { name: metaContent(html, 'og:title'), imageUrl: metaContent(html, 'og:image'), source: page.url } }, 404);
  }

  // la foto viene passata già pronta, così l'app non ha problemi di permessi tra siti
  if (recipe.imageUrl && body.photo !== false) {
    const iu = publicUrl(recipe.imageUrl);
    if (iu) {
      try {
        const img = await fetchLimited(iu.href, 'image/avif,image/webp,image/jpeg,image/png,image/*', MAX_IMG);
        const type = (img.type.split(';')[0] || '').trim();
        if (/^image\/(jpeg|png|webp|gif|avif)$/.test(type)) recipe.photo = `data:${type};base64,${b64(img.buf)}`;
      } catch (_) { /* senza foto va bene lo stesso */ }
    }
  }
  return json({ recipe });
});

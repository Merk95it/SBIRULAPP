// Account (Supabase Auth) e schermate di accesso.
// Senza librerie esterne: poche chiamate REST, sessione salvata sul telefono così l'app si apre anche offline.
'use strict';

const Auth = (() => {
  const K = 'sbirulapp-auth';
  let s = read();
  function read() { try { return JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { return null; } }
  function save(v) { s = v; try { if (v) localStorage.setItem(K, JSON.stringify(v)); else localStorage.removeItem(K); } catch (e) { /* ignora */ } }
  const cfg = () => window.SBIRULAPP_CONFIG || {};
  const configured = () => !!(cfg().supabaseUrl && cfg().supabaseKey);
  const base = () => cfg().supabaseUrl.replace(/\/+$/, '');

  const MSG = {
    invalid_credentials: 'Username, email o password sbagliati',
    user_already_exists: 'Esiste già un account con questa email',
    email_exists: 'Esiste già un account con questa email',
    weak_password: 'Password troppo debole: usa almeno 8 caratteri',
    email_not_confirmed: 'Prima conferma l’email: guarda nella posta',
    over_email_send_rate_limit: 'Troppe email inviate: riprova tra un’ora',
    over_request_rate_limit: 'Troppi tentativi: riprova tra qualche minuto',
    email_address_invalid: 'Questa email non è valida',
    validation_failed: 'Controlla email e password',
    signup_disabled: 'Le iscrizioni sono chiuse',
    same_password: 'La nuova password deve essere diversa dalla vecchia'
  };
  function itMsg(d, status) {
    const code = d && (d.error_code || d.code || d.error);
    const text = d && (d.msg || d.message || d.error_description || '');
    if (MSG[code]) return MSG[code];
    if (/already registered/i.test(text)) return MSG.user_already_exists;
    if (/Database error saving new user/i.test(text)) return 'Questo username è già usato';
    if (/invalid login/i.test(text)) return MSG.invalid_credentials;
    if (/non sei in questa casa/i.test(text)) return 'Non fai più parte di questa casa';
    if (/invito non valido/i.test(text)) return 'Invito non valido o scaduto';
    if (/troppe case/i.test(text)) return 'Hai già creato troppe case';
    if (status === 401 || /JWT/i.test(text)) return 'Accedi di nuovo';
    return text || `Errore del server (${status})`;
  }

  async function call(path, opt = {}) {
    const k = cfg().supabaseKey;
    const h = { 'Content-Type': 'application/json', apikey: k };
    if (opt.token) h.Authorization = 'Bearer ' + opt.token;
    else if (!k.startsWith('sb_')) h.Authorization = 'Bearer ' + k;
    let res;
    try { res = await fetch(base() + path, { method: opt.method || 'POST', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined }); }
    catch (e) { const er = new Error('Serve internet: controlla la connessione'); er.offline = true; throw er; }
    let d = null; try { d = await res.json(); } catch (e) { /* vuota */ }
    if (!res.ok) { const er = new Error(itMsg(d, res.status)); er.status = res.status; throw er; }
    return d;
  }

  function setSession(d) {
    save({
      access_token: d.access_token, refresh_token: d.refresh_token,
      expires_at: d.expires_at || Math.floor(Date.now() / 1000) + (+d.expires_in || 3600),
      user: d.user || (s && s.user) || null
    });
  }

  let refreshing = null;
  async function token() {
    if (!s) throw Object.assign(new Error('Accedi di nuovo'), { status: 401 });
    if (s.expires_at * 1000 - Date.now() > 60000) return s.access_token;
    if (!refreshing) refreshing = (async () => {
      try { setSession(await call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: s.refresh_token } })); }
      catch (e) { if (e.status === 400 || e.status === 401) { const u = s && s.user; save({ expired: true, user: u }); } throw e; }
      finally { refreshing = null; }
    })();
    await refreshing;
    return s.access_token;
  }

  async function rpc(fn, body, anon) {
    return call('/rest/v1/rpc/' + fn, { body: body || {}, token: anon ? null : await token() });
  }

  const cleanUser = u => String(u || '').trim().toLowerCase();
  async function emailOf(login) {
    login = String(login || '').trim();
    if (login.includes('@')) return login;
    const e = await rpc('sbirulapp_email_for', { p_username: login }, true);
    if (!e) throw new Error('Nessun account con questo username');
    return e;
  }

  async function signUp(username, email, password) {
    username = cleanUser(username);
    if (!/^[a-z0-9._-]{3,20}$/.test(username)) throw new Error('Username: da 3 a 20 tra lettere, numeri, punto, trattino');
    if (password.length < 8) throw new Error(MSG.weak_password);
    if (!(await rpc('sbirulapp_username_free', { p_username: username }, true))) throw new Error('Questo username è già usato');
    const d = await call('/auth/v1/signup', { body: { email: email.trim(), password, data: { username } } });
    if (d && d.access_token) { setSession(d); return { ok: true }; }
    return { confirm: true };
  }
  async function signIn(login, password) {
    const email = await emailOf(login);
    setSession(await call('/auth/v1/token?grant_type=password', { body: { email, password } }));
  }
  async function recover(login) {
    const email = await emailOf(login);
    const back = location.origin + location.pathname;
    await call('/auth/v1/recover?redirect_to=' + encodeURIComponent(back), { body: { email } });
    return email;
  }
  async function newPassword(pw) {
    if (pw.length < 8) throw new Error(MSG.weak_password);
    const u = await call('/auth/v1/user', { method: 'PUT', body: { password: pw }, token: await token() });
    if (u && u.id) save({ ...s, user: u });
  }
  // Ritorno dal link dell'email (recupero password o conferma): i dati sono dopo il #
  async function fromLink() {
    const h = new URLSearchParams(location.hash.slice(1));
    if (!h.get('access_token') && !h.get('error_description')) return null;
    history.replaceState(null, '', location.pathname + location.search);
    if (h.get('error_description')) return { error: h.get('error_description').replace(/\+/g, ' ') };
    setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_at: +h.get('expires_at') || 0, expires_in: h.get('expires_in') });
    try { const u = await call('/auth/v1/user', { method: 'GET', token: s.access_token }); save({ ...s, user: u }); } catch (e) { /* riprovo dopo */ }
    return { type: h.get('type') };
  }
  async function signOut() {
    try { if (s && s.access_token && !s.expired) await call('/auth/v1/logout', { token: s.access_token }); } catch (e) { /* ignora */ }
    save(null);
  }

  return {
    configured, rpc, signUp, signIn, recover, newPassword, fromLink, signOut, token,
    session: () => (s && !s.expired && s.access_token ? s : null),
    expired: () => !!(s && s.expired),
    user: () => (s && s.user) || null,
    uid: () => (s && s.user && s.user.id) || null,
    username: () => { const u = s && s.user; return u ? ((u.user_metadata && u.user_metadata.username) || (u.email || '').split('@')[0]) : ''; },
    email: () => (s && s.user && s.user.email) || ''
  };
})();

// ---------- Schermate di accesso ----------
const Gate = (() => {
  const K_INV = 'sbirulapp-invite';
  let el = null;

  function css() {
    if (document.getElementById('gate-css')) return;
    const st = document.createElement('style'); st.id = 'gate-css';
    st.textContent = `
      #gate { position: fixed; inset: 0; z-index: 90; overflow-y: auto; -webkit-overflow-scrolling: touch;
        background: var(--bg, #f6f5fb); padding: calc(env(safe-area-inset-top) + 18px) 18px calc(env(safe-area-inset-bottom) + 24px); }
      #gate .g-wrap { max-width: 440px; margin: 0 auto; }
      #gate .g-hero { display: flex; align-items: center; gap: 10px; margin: 4px 0 14px; }
      #gate .g-hero h1 { font-size: 30px; line-height: 1.05; margin: 0; letter-spacing: -.5px; }
      #gate .g-hero p { margin: 6px 0 0; color: var(--muted); }
      #gate .g-link { background: none; border: 0; color: var(--ink); text-decoration: underline; font: inherit; font-size: 14.5px; padding: 10px 4px; display: block; margin: 4px auto 0; }
      #gate .g-err { background: var(--rosso); color: #7a1620; border-radius: 14px; padding: 10px 14px; margin: 0 0 12px; font-size: 14.5px; }
      #gate .g-ok { background: var(--verde, #d9f2e3); border-radius: 14px; padding: 10px 14px; margin: 0 0 12px; font-size: 14.5px; }
      #gate .g-pick { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; }
      #gate .g-pw { position: relative; } #gate .g-pw button { position: absolute; right: 8px; bottom: 9px; background: none; border: 0; font: inherit; font-size: 13px; color: var(--muted); padding: 6px; }
      .share-qr { display: grid; place-items: center; background: #fff; border-radius: 22px; padding: 14px; margin: 0 auto 12px; width: 220px; }
      .share-qr svg { width: 192px; height: 192px; display: block; }
      .share-link { font-size: 13.5px; word-break: break-all; background: var(--surface); border-radius: 12px; padding: 10px 12px; margin: 0 0 10px; user-select: all; -webkit-user-select: all; }
    `;
    document.head.appendChild(st);
  }

  function show(html, bind) {
    css();
    if (!el) { el = document.createElement('div'); el.id = 'gate'; document.body.appendChild(el); }
    el.innerHTML = `<div class="g-wrap">${html}</div>`;
    el.scrollTop = 0;
    if (typeof bindPhotoPicker === 'function') bindPhotoPicker(el);
    bind(el);
  }
  function close() { if (el) { el.remove(); el = null; } }
  const hero = (title, sub, mood = 'happy') => `<div class="g-hero"><div style="flex:1"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${typeof ch === 'function' ? ch(mood, 'none', 96) : ''}</div>`;
  const err = (root, msg) => { const e = root.querySelector('.g-err'); if (e) { e.textContent = msg; e.hidden = !msg; } };
  const pwField = (id, label, auto) => `<label class="f g-pw"><span>${label}</span><input id="${id}" type="password" autocomplete="${auto}" minlength="8"><button type="button" data-eye="${id}">Mostra</button></label>`;
  function eyes(root) {
    root.querySelectorAll('[data-eye]').forEach(b => b.onclick = () => {
      const i = root.querySelector('#' + b.dataset.eye); const show = i.type === 'password';
      i.type = show ? 'text' : 'password'; b.textContent = show ? 'Nascondi' : 'Mostra';
    });
  }
  // Pulsante occupato mentre aspetta il server
  async function busy(btn, label, fn) {
    const old = btn.textContent; btn.disabled = true; btn.textContent = label;
    try { return await fn(); } finally { btn.disabled = false; btn.textContent = old; }
  }

  const pendingInvite = () => { try { return localStorage.getItem(K_INV); } catch (e) { return null; } };
  const setInvite = v => { try { if (v) localStorage.setItem(K_INV, v); else localStorage.removeItem(K_INV); } catch (e) { /* ignora */ } };

  // ----- Benvenuto, accesso, registrazione -----
  function welcome(done, msg) {
    const inv = pendingInvite();
    show(`${hero('Benvenuto in SBIRULAPP', inv ? 'Ti hanno invitato in una casa: accedi o crea il tuo account per entrare.' : 'Dispensa, spesa, ricette, calendario e spese di casa, condivisi con chi vive con te.', 'excited')}
      ${msg ? `<div class="g-ok">${esc(msg)}</div>` : ''}
      <button class="btn dark block" id="g-new">Crea un account</button>
      <button class="btn line block" id="g-in" style="margin-top:10px">Ho già un account</button>`, r => {
      r.querySelector('#g-new').onclick = () => signup(done);
      r.querySelector('#g-in').onclick = () => login(done);
    });
  }

  function login(done, msg) {
    show(`${hero('Accedi', 'Con il tuo username o la tua email.')}
      ${msg ? `<div class="g-ok">${esc(msg)}</div>` : ''}
      <div class="g-err" hidden></div>
      <form id="g-form">
        <label class="f"><span>Username o email</span><input id="g-user" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
        ${pwField('g-pass', 'Password', 'current-password')}
        <button class="btn dark block" id="g-go">Accedi</button>
      </form>
      <button class="g-link" id="g-forgot">Password dimenticata?</button>
      <button class="g-link" id="g-back">Non hai un account? Crealo</button>`, r => {
      eyes(r);
      r.querySelector('#g-form').onsubmit = async e => {
        e.preventDefault();
        const u = r.querySelector('#g-user').value, p = r.querySelector('#g-pass').value;
        if (!u || !p) return err(r, 'Scrivi username (o email) e password');
        try { await busy(r.querySelector('#g-go'), 'Accedo…', () => Auth.signIn(u, p)); done(); }
        catch (x) { err(r, x.message); }
      };
      r.querySelector('#g-forgot').onclick = () => forgot(done, r.querySelector('#g-user').value);
      r.querySelector('#g-back').onclick = () => signup(done);
    });
  }

  function signup(done) {
    show(`${hero('Crea il tuo account', 'L’email serve solo per recuperare la password.')}
      <div class="g-err" hidden></div>
      <form id="g-form">
        <label class="f"><span>Username</span><input id="g-user" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="es. merk"></label>
        <label class="f"><span>Email</span><input id="g-mail" type="email" autocomplete="email" autocapitalize="none" placeholder="nome@esempio.it"></label>
        ${pwField('g-pass', 'Password (almeno 8 caratteri)', 'new-password')}
        <button class="btn dark block" id="g-go">Crea account</button>
      </form>
      <button class="g-link" id="g-back">Hai già un account? Accedi</button>`, r => {
      eyes(r);
      r.querySelector('#g-form').onsubmit = async e => {
        e.preventDefault();
        const u = r.querySelector('#g-user').value, m = r.querySelector('#g-mail').value, p = r.querySelector('#g-pass').value;
        if (!u || !m || !p) return err(r, 'Compila username, email e password');
        try {
          const res = await busy(r.querySelector('#g-go'), 'Creo l’account…', () => Auth.signUp(u, m, p));
          if (res.confirm) login(done, 'Account creato. Ti abbiamo mandato un’email: conferma e poi accedi.');
          else done();
        } catch (x) { err(r, x.message); }
      };
      r.querySelector('#g-back').onclick = () => login(done);
    });
  }

  function forgot(done, prefill) {
    show(`${hero('Password dimenticata', 'Ti mandiamo un’email con il link per sceglierne una nuova.', 'thinking')}
      <div class="g-err" hidden></div>
      <form id="g-form">
        <label class="f"><span>Username o email</span><input id="g-user" value="${esc(prefill || '')}" autocapitalize="none" spellcheck="false"></label>
        <button class="btn dark block" id="g-go">Mandami l’email</button>
      </form>
      <button class="g-link" id="g-back">Torna all’accesso</button>`, r => {
      r.querySelector('#g-form').onsubmit = async e => {
        e.preventDefault();
        const u = r.querySelector('#g-user').value;
        if (!u) return err(r, 'Scrivi username o email');
        try {
          await busy(r.querySelector('#g-go'), 'Invio…', () => Auth.recover(u));
          login(done, 'Email inviata. Apri il link dall’iPhone, scegli la nuova password e poi accedi qui.');
        } catch (x) { err(r, x.message); }
      };
      r.querySelector('#g-back').onclick = () => login(done);
    });
  }

  function newPass(done) {
    show(`${hero('Nuova password', 'Scegline una nuova per il tuo account.', 'wink')}
      <div class="g-err" hidden></div>
      <form id="g-form">${pwField('g-pass', 'Nuova password (almeno 8 caratteri)', 'new-password')}
        <button class="btn dark block" id="g-go">Salva password</button></form>`, r => {
      eyes(r);
      r.querySelector('#g-form').onsubmit = async e => {
        e.preventDefault();
        try { await busy(r.querySelector('#g-go'), 'Salvo…', () => Auth.newPassword(r.querySelector('#g-pass').value)); done(); }
        catch (x) { err(r, x.message); }
      };
    });
  }

  // ----- Casa -----
  function offline(retry) {
    show(`${hero('Serve internet', 'Per il primo accesso il telefono deve essere collegato. Dopo, l’app funziona anche offline.', 'worried')}
      <button class="btn dark block" id="g-retry">Riprova</button>`, r => { r.querySelector('#g-retry').onclick = retry; });
  }

  async function localCount() {
    let n = 0;
    for (const st of DB.stores) if (st !== 'settings') n += (await DB.all(st)).length;
    return n;
  }
  // Se il telefono ha già dei dati (es. versione senza account), chiedo cosa farne
  async function chooseMode() {
    if (!(await localCount())) return 'replace';
    return new Promise(res => show(`${hero('Dati già presenti', 'Su questo telefono ci sono già dei dati. Cosa ne faccio?', 'thinking')}
      <button class="btn dark block" id="g-rep">Usa solo i dati della casa</button>
      <p class="vmeta" style="margin:6px 6px 14px">Consigliato se ti stai unendo a una casa che esiste già.</p>
      <button class="btn line block" id="g-mer">Porta anche i miei nella casa</button>
      <p class="vmeta" style="margin:6px 6px 14px">Aggiunge alla casa tutto quello che hai già inserito qui.</p>`, r => {
      r.querySelector('#g-rep').onclick = () => res('replace');
      r.querySelector('#g-mer').onclick = () => res('merge');
    }));
  }

  function house(done) {
    const inv = pendingInvite();
    show(`${hero(`Ciao ${esc(Auth.username().replace(/^./, c => c.toUpperCase()))}!`, 'Ora serve una casa: creane una nuova oppure entra in quella dei tuoi familiari.', 'excited')}
      <div class="g-err" hidden></div>
      <div class="card"><h4>Crea la tua casa</h4>
        <label class="f"><span>Nome della casa</span><input id="g-name" placeholder="es. Casa Rossi" value=""></label>
        <button class="btn dark block" id="g-create">Crea la casa</button></div>
      <div class="card"><h4>Ti hanno invitato?</h4>
        <p class="vmeta" style="margin-top:0">Apri il link o inquadra il QR code che ti hanno mandato, oppure scrivi qui il codice invito.</p>
        <label class="f"><span>Codice invito</span><input id="g-inv" value="${esc(inv || '')}" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>
        <button class="btn line block" id="g-join">Entra nella casa</button></div>
      <button class="g-link" id="g-out">Esci dall’account</button>`, r => {
      r.querySelector('#g-create').onclick = async e => {
        try {
          const mode = await localCount() ? 'merge' : 'replace';
          await busy(e.target, 'Creo la casa…', () => Sync.createHouse(r.querySelector('#g-name').value.trim() || `Casa di ${Auth.username()}`, mode));
          done();
        } catch (x) { err(r, x.message); }
      };
      r.querySelector('#g-join').onclick = async e => {
        const code = r.querySelector('#g-inv').value.trim();
        if (!code) return err(r, 'Scrivi il codice invito');
        try { await busy(e.target, 'Controllo…', () => invite(code, done)); } catch (x) { err(r, x.message); }
      };
      r.querySelector('#g-out').onclick = () => logout();
    });
  }

  async function invite(code, done) {
    const name = await Auth.rpc('sbirulapp_invite_info', { p_invite: code });
    if (!name) { setInvite(null); throw new Error('Invito non valido o scaduto'); }
    show(`${hero(`Entra in ${esc(name)}`, 'Vedrai dispensa, lista, calendario, spese e chat di questa casa, e loro vedranno quello che aggiungi tu.', 'excited')}
      <div class="g-err" hidden></div>
      <button class="btn dark block" id="g-yes">Entra nella casa</button>
      <button class="btn line block" id="g-no" style="margin-top:10px">Non ora</button>`, r => {
      r.querySelector('#g-yes').onclick = async e => {
        try {
          const mode = await chooseMode();
          show(`${hero('Un attimo…', `Scarico i dati di ${esc(name)}.`, 'happy')}`, () => {});
          await Sync.joinHouse(code, mode); setInvite(null); done();
        } catch (x) { invite(code, done).catch(() => house(done)); setTimeout(() => toast(x.message, 'worried'), 300); }
      };
      r.querySelector('#g-no').onclick = () => { setInvite(null); done(); };
    });
  }

  // ----- Profilo nella casa -----
  async function profile(done) {
    const uid = Auth.uid();
    const ps = (await DB.all('profiles')).sort((a, b) => (a.order || 0) - (b.order || 0));
    const mine = ps.find(p => p.userId === uid);
    if (mine) { try { localStorage.setItem('sbirulapp-me', mine.id); } catch (e) { /* ignora */ } return done(); }
    const free = ps.filter(p => !p.userId);
    show(`${hero('Il tuo profilo', free.length ? 'Sei già tra le persone della casa? Toccati. Altrimenti crea il tuo profilo.' : 'Come ti chiami in casa? Il nome e la foto si vedono in calendario, faccende e spese.', 'wink')}
      ${free.length ? `<div class="sub">Sono io</div>${free.map(p => `<button class="variant g-pick" data-p="${p.id}"><div class="pm-av">${typeof avatarHTML === 'function' ? avatarHTML(p, 52) : ''}</div><div class="vname">${esc(p.name)}</div></button>`).join('')}<div class="sub">Oppure nuovo profilo</div>` : ''}
      <div class="g-err" hidden></div>
      <label class="photo-pick round-pick"><div class="pp-inner"><div class="pp">${icon('camera', 'style="width:28px;height:28px"')}<span>Foto profilo</span></div></div><input type="file" accept="image/*" aria-label="Foto profilo"></label>
      <label class="f"><span>Nome</span><input id="g-pname" value="${esc(Auth.username().replace(/^./, c => c.toUpperCase()))}"></label>
      <button class="btn dark block" id="g-psave">Salva profilo</button>`, r => {
      const pick = async id => {
        const p = ps.find(x => x.id === id);
        await DB.put('profiles', { ...p, userId: uid });
        try { localStorage.setItem('sbirulapp-me', id); } catch (e) { /* ignora */ }
        done();
      };
      r.querySelectorAll('[data-p]').forEach(b => b.onclick = () => pick(b.dataset.p));
      r.querySelector('#g-psave').onclick = async () => {
        const name = r.querySelector('#g-pname').value.trim();
        if (!name) return err(r, 'Scrivi il tuo nome');
        const photo = r.querySelector('.photo-pick').dataset.photo || null;
        const p = { id: DB.uid(), userId: uid, name, kcal: 2000, prefs: [], photo, order: Math.max(-1, ...ps.map(x => x.order || 0)) + 1 };
        await DB.put('profiles', p);
        try { localStorage.setItem('sbirulapp-me', p.id); } catch (e) { /* ignora */ }
        done();
      };
    });
  }

  // Al primo avvio niente dati di prova: l'app parte vuota.
  async function fresh() {
    let seeded = null; try { seeded = localStorage.getItem('sbirulapp-seed'); } catch (e) { /* ignora */ }
    if (seeded) return;
    for (const [k, v] of [['sbirulapp-seed', 'v2'], ['sbirulapp-recipes', 'v1'], ['sbirulapp-home', 'v1'], ['sbirulapp-notes', 'v1'], ['sbirulapp-todos', 'v1']]) {
      try { localStorage.setItem(k, v); } catch (e) { /* ignora */ }
    }
  }
  async function emptyWaste() {
    if (!(await DB.get('settings', 'waste'))) await DB.put('settings', { id: 'waste', days: {}, when: 'sera' });
  }

  // Avvio: risolve quando c'è un account e una casa (o se si lavora senza server).
  async function ready() {
    await fresh();
    if (!Auth.configured()) return;
    const q = new URLSearchParams(location.search);
    if (q.get('invito')) { setInvite(q.get('invito').trim().toUpperCase()); history.replaceState(null, '', location.pathname + location.hash); }
    const link = await Auth.fromLink();
    await new Promise(async resolve => {
      const step = async () => {
        try {
          if (!Auth.session()) return welcome(step, link && link.error ? 'Il link non è più valido: chiedine uno nuovo.' : Auth.expired() ? 'Accedi di nuovo per continuare.' : '');
          if (link && link.type === 'recovery') { link.type = null; return newPass(step); }
          const inv = pendingInvite();
          if (Sync.hasHouse() && !inv) return profile(finish);
          if (inv && Sync.hasHouse()) {
            // già in una casa: il link porta in un'altra
            const name = await Auth.rpc('sbirulapp_invite_info', { p_invite: inv }).catch(() => null);
            if (!name || name === Sync.houseName()) { setInvite(null); return step(); }
            return invite(inv, async () => { setInvite(null); step(); });
          }
          const houses = await Auth.rpc('sbirulapp_my_houses');
          if (inv) return invite(inv, step);
          if (houses.length) {
            const mode = await chooseMode();
            show(`${hero('Un attimo…', 'Scarico i dati della tua casa.', 'happy')}`, () => {});
            await Sync.attach(houses[0], mode);
            return step();
          }
          return house(step);
        } catch (x) {
          if (x.offline) return Sync.hasHouse() ? finish() : offline(step);
          if (x.status === 401) return welcome(step, 'Accedi di nuovo per continuare.');
          show(`${hero('Qualcosa non va', esc(x.message), 'worried')}<button class="btn dark block" id="g-retry">Riprova</button><button class="g-link" id="g-out">Esci dall’account</button>`, r => {
            r.querySelector('#g-retry').onclick = step; r.querySelector('#g-out').onclick = () => logout();
          });
        }
      };
      const finish = async () => { await emptyWaste(); close(); resolve(); };
      step();
    });
  }

  async function logout(ask_) {
    if (ask_ && typeof ask === 'function') {
      const pend = typeof Sync !== 'undefined' ? Sync.pending() : 0;
      if (pend) { try { await Sync.now(); } catch (e) { /* ignora */ } }
      const left = typeof Sync !== 'undefined' ? Sync.pending() : 0;
      const msg = left ? `Ci sono ${left} modifiche non ancora inviate (serve internet): uscendo le perdi. Uscire lo stesso?` : 'Uscire dall’account? I dati restano al sicuro nella casa e tornano quando accedi di nuovo.';
      if (!(await ask(msg, 'Esci', true, 'worried'))) return;
    }
    if (typeof Sync !== 'undefined') await Sync.forget();
    await Auth.signOut();
    try { localStorage.removeItem('sbirulapp-me'); } catch (e) { /* ignora */ }
    location.reload();
  }

  return { ready, logout };
})();

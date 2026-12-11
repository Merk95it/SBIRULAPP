// Archivio locale su IndexedDB: tutto resta sul telefono e funziona offline.
// Tabelle:
//  items    { id, name, category, status: 'ok'|'low'|'out', productId, updatedAt }
//           un "bisogno" della casa (es. Latte); productId = prodotto preferito
//  products { id, itemId, brand, photo (dataURL), size, unit, shop, prices: [{date, price, shop}], createdAt }
//           una variante concreta (marca/formato) con il suo storico prezzi
//  extras   { id, name, done, createdAt }   voci libere aggiunte alla lista
//  trips    { id, date, total, lines: [{itemId, name, brand, price}] }  spese concluse
//  recipes  { id, name, photo, minutes, servings, kcal, tags[], ingredients: [{name, qty, itemId}], steps }
//  plan     { id: 'YYYY-MM-DD|pranzo', date, meal, recipeId }
//  profiles { id, name, kcal, prefs[] }   dieta di ciascuno (e le due persone della casa)
//  events   { id, title, date, start, end, who: profileId|'both', repeat: none|weekly|monthly, notes }
//  chores   { id, name, every (giorni), turn: [profileId...], next: indice, due: YYYY-MM-DD }
//  expenses { id, date, title, amount, category, paidBy, split: half|<profileId>, source, tripId, photo }
//  fixed    { id, title, amount, category, day, paidBy, split, lastMonth }
//  budgets  { id: categoria, amount }
//  docs     { id, folder, title, name, type, data (Blob), size, date, tag, amount }  documenti in cartelle
//  cards    { id, shop, number, code: bar|qr|none, tint, photo, codePhoto, owner, notes }  carte fedeltà
//  settings { id, ... }   impostazioni condivise (es. 'waste' = calendario raccolta)
const DB = (() => {
  const NAME = 'sbirulapp';
  const VERSION = 9;
  const STORES = ['items', 'products', 'extras', 'trips', 'cart', 'recipes', 'plan', 'profiles', 'events', 'chores', 'expenses', 'fixed', 'budgets', 'settings', 'notes', 'messages', 'receipts', 'todos', 'docs', 'cards'];
  let dbp;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }

  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const s = t.objectStore(store);
      let result;
      Promise.resolve(fn(s)).then(r => { result = r; });
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  const wrap = req => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

  return {
    all: store => tx(store, 'readonly', s => wrap(s.getAll())),
    get: (store, id) => tx(store, 'readonly', s => wrap(s.get(id))),
    put: (store, obj) => tx(store, 'readwrite', s => { s.put(obj); return obj; }),
    del: (store, id) => tx(store, 'readwrite', s => { s.delete(id); }),
    clear: store => tx(store, 'readwrite', s => { s.clear(); }),
    stores: STORES,
    uid: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  };
})();

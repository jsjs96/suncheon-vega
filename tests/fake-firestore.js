// In-memory Firestore stand-in for local tests (never touches the real database)
const store = window.__FAKE = window.__FAKE || {};
const subs = [];
let auto = 0;
export class FieldPath { constructor(...p) { this.p = p; } }
const DEL = { __del: true };
export const deleteField = () => DEL;
export const serverTimestamp = () => ({ toDate: () => new Date(), seconds: Date.now() / 1000 });
export const documentId = () => '__id';
export const initializeFirestore = () => ({}); export const getFirestore = () => ({});
export const persistentLocalCache = () => ({}); export const persistentMultipleTabManager = () => ({});
export const collection = (db, c) => ({ type: 'col', c, cons: [] });
export const doc = (a, c, id) => a && a.type === 'col' ? { type: 'doc', c: a.c, id: c || ('auto' + (++auto)) } : { type: 'doc', c, id: String(id) };
export const query = (col, ...cons) => ({ type: 'col', c: col.c, cons: [...col.cons, ...cons] });
export const where = (f, op, v) => ({ k: 'where', f, op, v });
export const orderBy = (f, d) => ({ k: 'order', f, d });
export const limit = (n) => ({ k: 'limit', n });
const coll = (c) => (store[c] = store[c] || {});
const clone = (o) => JSON.parse(JSON.stringify(o));
function mkDoc(c, id, data) { return { id, ref: { type: 'doc', c, id }, exists: () => !!data, data: () => data ? clone(data) : undefined }; }
function run(q) {
  let rows = Object.entries(coll(q.c)).map(([id, d]) => ({ id, d }));
  for (const x of q.cons) {
    if (x.k === 'where') rows = rows.filter(({ id, d }) => { const a = x.f === '__id' ? id : d[x.f]; if (a === undefined) return false;
      return x.op === '>=' ? a >= x.v : x.op === '<' ? a < x.v : x.op === '==' ? a === x.v : x.op === '>' ? a > x.v : x.op === '<=' ? a <= x.v : true; });
    if (x.k === 'order') rows.sort((p, r) => (p.d[x.f] > r.d[x.f] ? 1 : -1) * (x.d === 'desc' ? -1 : 1));
    if (x.k === 'limit') rows = rows.slice(0, x.n);
  }
  const docs = rows.map(r => mkDoc(q.c, r.id, r.d));
  return { docs, empty: !docs.length, size: docs.length, forEach: (f) => docs.forEach(f) };
}
window.__fsReads = 0;
function failIfAsked() { const c = window.__FAKE_FAIL; if (c) { const e = new Error('fake ' + c); e.name = 'FirebaseError'; e.code = c; throw e; } }
function fire() { setTimeout(() => subs.forEach(s => s()), 0); }
export function onSnapshot(q, cb, err) {
  let last = null;
  const f = () => { const key = JSON.stringify(q.type === 'doc' ? coll(q.c)[q.id] : run(q).docs.map(d => [d.id, d.data()])); if (key === last) return; last = key;
    if (q.type === 'doc') { window.__fsReads++; cb(mkDoc(q.c, q.id, coll(q.c)[q.id])); } else { const r = run(q); window.__fsReads += r.size || 1; cb(r); } };
  subs.push(f); setTimeout(f, 0); return () => { const i = subs.indexOf(f); if (i >= 0) subs.splice(i, 1); };
}
export async function getDocs(q) { return run(q); }
export async function getDoc(d) { return mkDoc(d.c, d.id, coll(d.c)[d.id]); }
function setPath(o, path, v) { let t = o; for (let i = 0; i < path.length - 1; i++) t = t[path[i]] = t[path[i]] || {}; const k = path[path.length - 1]; if (v === DEL) delete t[k]; else t[k] = v; }
function strip(o) { if (o && typeof o === 'object' && !Array.isArray(o)) { if (o.toDate) return o.toDate().toISOString(); const r = {}; for (const k in o) if (o[k] !== DEL) r[k] = strip(o[k]); return r; } return o; }
export async function setDoc(d, data, opt) { failIfAsked(); const c = coll(d.c); c[d.id] = opt && opt.merge ? { ...(c[d.id] || {}), ...strip(data) } : strip(data); fire(); }
export async function addDoc(col, data) { failIfAsked(); const id = 'auto' + (++auto); coll(col.c)[id] = strip(data); fire(); return { id }; }
export async function updateDoc(d, ...a) { failIfAsked(); const c = coll(d.c); if (!c[d.id]) throw new Error('no doc'); const o = c[d.id];
  if (a[0] instanceof FieldPath || typeof a[0] === 'string') { for (let i = 0; i < a.length; i += 2) setPath(o, a[i] instanceof FieldPath ? a[i].p : a[i].split('.'), a[i + 1] === DEL ? DEL : strip(a[i + 1])); }
  else for (const k in a[0]) setPath(o, k.split('.'), a[0][k] === DEL ? DEL : strip(a[0][k])); fire(); }
export async function deleteDoc(d) { failIfAsked(); delete coll(d.c)[d.id]; fire(); }
export const writeBatch = () => { const ops = []; return { set: (d, v, o) => ops.push(() => setDoc(d, v, o)), update: (d, v) => ops.push(() => updateDoc(d, v)), delete: (d) => ops.push(() => deleteDoc(d)), commit: async () => { for (const f of ops) await f(); } }; };

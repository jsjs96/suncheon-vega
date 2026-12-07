/* 백업 암호화 · 풀기, Firestore 값 변환 (backup.mjs, restore.mjs가 같이 씀) */
import crypto from 'node:crypto';
import admin from 'firebase-admin';

const MAGIC = Buffer.from('VEGABK1');

/* 암호 키: BACKUP_KEY가 있으면 그걸, 없으면 서비스 계정의 비밀 키에서 만들어요 */
function keyOf(backupKey, sa) {
  const secret = (backupKey || '').trim() || (sa && sa.private_key);
  if (!secret) throw new Error('암호 키를 만들 수 없어요 (BACKUP_KEY 또는 FIREBASE_SERVICE_ACCOUNT 필요)');
  return crypto.createHash('sha256').update('vega-backup:' + secret).digest();
}

export function encrypt(text, backupKey, sa) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyOf(backupKey, sa), iv);
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([MAGIC, iv, c.getAuthTag(), body]);
}

export function decrypt(buf, backupKey, sa) {
  if (!buf.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('VEGA 백업 파일이 아니에요');
  const p = MAGIC.length, iv = buf.subarray(p, p + 12), tag = buf.subarray(p + 12, p + 28), body = buf.subarray(p + 28);
  const d = crypto.createDecipheriv('aes-256-gcm', keyOf(backupKey, sa), iv);
  d.setAuthTag(tag);
  try { return Buffer.concat([d.update(body), d.final()]).toString('utf8'); }
  catch (e) { throw new Error('백업 파일을 열 수 없어요. 암호 키(BACKUP_KEY 또는 서비스 계정 키)가 백업할 때와 달라요.'); }
}

/* Firestore 날짜(Timestamp)는 JSON에 그대로 못 넣어서 표시를 붙여 저장했다가 되살릴 때 다시 바꿔요 */
export function encodeValue(v) {
  if (v instanceof admin.firestore.Timestamp) return { __vegaTs: v.toDate().toISOString() };
  if (Array.isArray(v)) return v.map(encodeValue);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encodeValue(x)]));
  return v;
}
export function decodeValue(v) {
  if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 && typeof v.__vegaTs === 'string') return admin.firestore.Timestamp.fromDate(new Date(v.__vegaTs));
  if (Array.isArray(v)) return v.map(decodeValue);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decodeValue(x)]));
  return v;
}

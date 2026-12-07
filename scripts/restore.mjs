/* VEGA 데이터 되살리기 (GitHub Actions '데이터 되살리기'에서 실행)
   - 암호화된 백업 파일을 풀어서 Firebase 데이터베이스에 다시 써요.
   - 백업에 있는 문서는 백업 때 내용으로 덮어써요. 백업 뒤에 새로 생긴 문서는 지우지 않고 그대로 둬요.
   - COLLECTIONS 에 이름을 쉼표로 적으면 그 모음만 되살려요 (예: posts,comments). 비우면 전부.
   - DRY_RUN=1 이면 실제로 쓰지 않고 무엇을 되살릴지 개수만 보여 줘요. */
import admin from 'firebase-admin';
import fs from 'node:fs';
import { decrypt, decodeValue } from './backup-lib.mjs';

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) { console.error('FIREBASE_SERVICE_ACCOUNT 비밀값이 없어요.'); process.exit(1); }
const sa = JSON.parse(raw);
const file = process.argv[2];
if (!file || !fs.existsSync(file)) { console.error('백업 파일을 찾을 수 없어요: ' + file); process.exit(1); }

const data = JSON.parse(decrypt(fs.readFileSync(file), process.env.BACKUP_KEY, sa));
const only = (process.env.COLLECTIONS || '').split(',').map(s => s.trim()).filter(Boolean);
const dry = process.env.DRY_RUN === '1' || process.env.DRY_RUN === 'true';
const names = Object.keys(data.collections).filter(c => !only.length || only.includes(c));
const missing = only.filter(c => !(c in data.collections));
if (missing.length) { console.error('백업에 없는 모음 이름: ' + missing.join(', ') + ' (있는 것: ' + Object.keys(data.collections).join(', ') + ')'); process.exit(1); }
if (data.project && data.project !== sa.project_id) { console.error(`다른 Firebase 프로젝트(${data.project})의 백업이에요. 멈춰요.`); process.exit(1); }

console.log(`백업 시각: ${data.exportedAt}${dry ? '  (연습 실행: 실제로 쓰지 않아요)' : ''}`);
admin.initializeApp({ credential: admin.credential.cert(sa) });
const db = admin.firestore();
let total = 0;
for (const c of names) {
  const docs = Object.entries(data.collections[c]);
  if (!dry) {
    for (let i = 0; i < docs.length; i += 400) {   /* 한 번에 최대 500개까지 쓸 수 있어서 400개씩 */
      const batch = db.batch();
      for (const [id, d] of docs.slice(i, i + 400)) batch.set(db.collection(c).doc(id), decodeValue(d));
      await batch.commit();
    }
  }
  total += docs.length;
  console.log(`${c}: ${docs.length}개 ${dry ? '되살릴 예정' : '되살림'}`);
}
if (!dry && names.includes('members')) {   /* 휴대폰들이 회원 명단을 새로 받도록 표시 바꾸기 */
  await db.collection('meta').doc('members').set({ v: Date.now().toString(36) + 'r' }, { merge: true });
}
console.log(`${dry ? '연습 끝' : '되살리기 끝'}: 문서 ${total}개`);

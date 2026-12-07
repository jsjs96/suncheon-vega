/* VEGA 자동 백업 (GitHub Actions에서 매일 실행)
   - Firebase 데이터베이스의 모든 모음(회원, 일정, 투표, 게시글, 댓글 …)을 한 파일로 저장해요.
   - 이 저장소는 공개라서, 파일은 꼭 암호화해서 저장해요. 암호를 모르면 아무도 열 수 없어요.
     암호: 저장소 Secrets의 BACKUP_KEY (없으면 FIREBASE_SERVICE_ACCOUNT 안의 비밀 키로 만든 값)
     → 서비스 계정 키를 새로 바꾸면 예전 백업은 열 수 없으니, 바꾸기 전에 BACKUP_KEY를 따로 넣어 두세요.
   - 되살리기: Actions 탭 → '데이터 되살리기' (scripts/restore.mjs) */
import admin from 'firebase-admin';
import fs from 'node:fs';
import { encrypt, encodeValue } from './backup-lib.mjs';

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) { console.error('FIREBASE_SERVICE_ACCOUNT 비밀값이 없어요. 저장소 Settings → Secrets and variables → Actions 에 추가해 주세요.'); process.exit(1); }
const sa = JSON.parse(raw);
admin.initializeApp({ credential: admin.credential.cert(sa) });
const db = admin.firestore();

const kstToday = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const out = { exportedAt: new Date().toISOString(), project: sa.project_id, collections: {} };
let total = 0;
for (const col of await db.listCollections()) {
  const snap = await col.get();
  out.collections[col.id] = Object.fromEntries(snap.docs.map(d => [d.id, encodeValue(d.data())]));
  total += snap.size;
  console.log(`${col.id}: ${snap.size}개`);
}

const outDir = process.env.BACKUP_DIR || 'backup-out';
fs.mkdirSync(outDir, { recursive: true });
const file = `${outDir}/vega-backup-${kstToday}.enc`;
fs.writeFileSync(file, encrypt(JSON.stringify(out), process.env.BACKUP_KEY, sa));
console.log(`백업 완료: 문서 ${total}개 → ${file} (암호화됨)`);

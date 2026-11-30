/* VEGA 정기운동 투표 알림 보내기 (GitHub Actions에서 실행)
   - 오늘(한국 날짜) 정기운동이 있으면, 아직 투표하지 않은 운영진·일반회원 중 '투표 알림'을 켠 기기에만 알림을 보냅니다.
   - 필요한 것: 저장소 Settings → Secrets → FIREBASE_SERVICE_ACCOUNT (Firebase 서비스 계정 키 JSON 전체)
   - 시험 발송: Actions 탭에서 수동 실행할 때 test_name에 이름을 넣으면 그 사람에게만 시험 알림을 보냅니다. */
import admin from 'firebase-admin';

const APP_URL = 'https://jsjs96.github.io/suncheon-vega/';

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) { console.error('FIREBASE_SERVICE_ACCOUNT 비밀값이 없어요. 저장소 Settings → Secrets and variables → Actions 에 추가해 주세요.'); process.exit(1); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
const db = admin.firestore();

const kstToday = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const date = (process.env.FORCE_DATE || '').trim() || kstToday;
const testName = (process.env.TEST_NAME || '').trim();

const [evSnap, voteSnap, memSnap, tokSnap] = await Promise.all([
  db.collection('events').where('date', '==', date).get(),
  db.collection('regularVotes').doc(date).get(),
  db.collection('members').get(),
  db.collection('pushTokens').get()
]);
const evt = evSnap.docs.map(d => d.data()).find(e => e.type === 'regular');
if (!evt && !testName) { console.log(`${date}: 정기운동이 없어서 보내지 않아요.`); process.exit(0); }

const votes = (voteSnap.exists && voteSnap.data().votes) || {};
const attend = Object.values(votes).filter(v => v === '참가').length;
const targets = testName ? [testName]
  : memSnap.docs.map(d => d.data()).filter(m => (m.role === 'admin' || m.role === 'member') && !votes[m.name]).map(m => m.name);
const tokens = tokSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(t => targets.includes(t.name));

const time = (evt && evt.time) || '';
const title = testName ? 'VEGA 알림 시험이에요' : `오늘${time ? ' ' + time : ''} 정기운동, 투표해 주세요`;
const body = testName ? '이 알림이 보이면 투표 알림이 잘 설정된 거예요.' : `지금 ${attend}명 참가 예정이에요. 참가 · 불참만 눌러 주세요.`;

console.log(`${date}: 미투표 ${testName ? '(시험) ' : ''}${targets.length}명, 알림 켠 기기 ${tokens.length}개`);
let ok = 0, gone = 0, fail = 0;
for (const t of tokens) {
  try {
    await admin.messaging().send({
      token: t.token,
      data: { title, body, url: APP_URL, tag: 'vote-' + date },
      webpush: { headers: { Urgency: 'high', TTL: String(4 * 3600) } }
    });
    ok++;
  } catch (e) {
    const code = (e && (e.code || (e.errorInfo && e.errorInfo.code))) || '';
    if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(code)) { await db.collection('pushTokens').doc(t.id).delete().catch(() => {}); gone++; }
    else { fail++; console.error(t.name, code || e.message); }
  }
}
console.log(`보냄 ${ok} · 만료되어 정리 ${gone} · 실패 ${fail}`);
if (fail && !ok) process.exit(1);

/* VEGA 정기운동 투표 알림 보내기 (GitHub Actions에서 실행)
   - 오늘(한국 날짜) 정기운동이 있으면, 아직 투표하지 않은 임원진·정회원 중 '투표 알림'을 켠 기기에 알림을 보냅니다.
   - 필요한 것: 저장소 Settings → Secrets → FIREBASE_SERVICE_ACCOUNT (Firebase 서비스 계정 키 JSON 전체)
   - 시험 발송: Actions 탭에서 수동 실행할 때 test_name에 이름을 넣으면 그 사람에게만 시험 알림을 보냅니다.
   - [수정] GitHub 예약 실행은 몇 시간씩 늦게 시작될 때가 있어요. 그래서
       · 오후 3시 20분~4시 20분 사이에 여러 번 실행되게 예약하고, 그날 처음 도착한 실행만 보내요 (meta/voteReminder에 보낸 날짜 기록).
       · GitHub 예약은 한국 시간 오후 3시 20분~6시 사이가 아니거나 운동 시작 30분 전이 지났으면 보내지 않아요 (늦은 밤·다음 날 잘못 보내기 방지).
       · Actions 탭에서 직접 실행하면 시간 제한 없이 바로 보내요.
   - [추가] GitHub 예약 실행이 10시간 넘게 늦어서, 바깥 예약 서비스(cron-job.org)가 매일 정해진 시각에 이 작업을 실행해요.
       그때는 auto=yes 가 붙어서 오고, 예약 실행과 똑같이 시간 확인 · 하루 한 번만 보내기가 적용돼요.
   - [추가] 코치 탭에서 그날 훈련 계획(trainingPlans/{날짜})을 적어 두면
       · 이미 '참가'를 누른 회원과 코치에게: 훈련 계획 알림
       · 아직 투표 안 한 임원진·정회원에게: 투표 알림 끝에 훈련 계획 첫 줄을 붙여서
       한 사람에게 알림은 하나만 가요. */
import admin from 'firebase-admin';

const APP_URL = 'https://jsjs96.github.io/suncheon-vega/';

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) { console.error('FIREBASE_SERVICE_ACCOUNT 비밀값이 없어요. 저장소 Settings → Secrets and variables → Actions 에 추가해 주세요.'); process.exit(1); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
const db = admin.firestore();

const kstNow = new Date(Date.now() + 9 * 3600e3);   /* 한국 시간 (UTC 기준 값으로 읽음) */
const kstToday = kstNow.toISOString().slice(0, 10);
const kstMin = kstNow.getUTCHours() * 60 + kstNow.getUTCMinutes();
const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const date = (process.env.FORCE_DATE || '').trim() || kstToday;
const testName = (process.env.TEST_NAME || '').trim();
const auto = (process.env.AUTO_RUN || '').trim().toLowerCase() === 'yes';   /* 바깥 예약 서비스가 보낸 실행 */
const manual = !auto && (process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' || !!(process.env.FORCE_DATE || '').trim());
console.log(`실행 방식: ${auto ? '바깥 예약 (cron-job.org)' : manual ? '직접 실행' : 'GitHub 예약'} · 한국 시간 ${kstToday} ${String(Math.floor(kstMin / 60)).padStart(2, '0')}:${String(kstMin % 60).padStart(2, '0')}`);
/* [수정] GitHub 예약은 예비용이라 오후 3시 20분부터만 보내요.
   예전엔 낮 12시부터 보낼 수 있어서, GitHub 예약이 엉뚱하게 12시 27분에 먼저 보내 버리고
   3시 정식 실행(cron-job.org)은 '이미 보냄'으로 건너뛴 날이 있었어요 (2026-12-15). */
const SEND_FROM = auto ? 12 * 60 : 15 * 60 + 20, SEND_UNTIL = 18 * 60, BEFORE_START = 30;
if (!manual && !testName && (kstMin < SEND_FROM || kstMin >= SEND_UNTIL)) {
  console.log(`지금 한국 시간 ${hm(kstMin)}: 보내는 시간(${hm(SEND_FROM)}~${hm(SEND_UNTIL)})이 아니라서 보내지 않아요.${auto ? '' : ' (GitHub 예약은 오후 3시 정식 알림이 안 갔을 때만 대신 보내요)'}`);
  process.exit(0);
}

const [evSnap, voteSnap, memSnap, tokSnap, planSnap] = await Promise.all([
  db.collection('events').where('date', '==', date).get(),
  db.collection('regularVotes').doc(date).get(),
  db.collection('members').get(),
  db.collection('pushTokens').get(),
  db.collection('trainingPlans').doc(date).get()
]);
const evt = evSnap.docs.map(d => d.data()).find(e => e.type === 'regular');
if (!evt && !testName) { console.log(`${date}: 정기운동이 없어서 보내지 않아요.`); process.exit(0); }

/* 운동 시작 30분 전이 지났으면 보내지 않음 (예약 실행이 늦게 시작된 경우) */
const startM = (() => { const m = /^(\d{1,2}):(\d{2})/.exec((evt && evt.time) || ''); return m ? +m[1] * 60 + +m[2] : null; })();
if (!manual && !testName && startM != null && kstMin >= startM - BEFORE_START) {
  console.log(`${date}: 운동 시작(${evt.time}) 30분 전이 지나서 보내지 않아요. 지금 ${hm(kstMin)}`);
  process.exit(0);
}

/* 하루에 한 번만: 여러 번 예약된 실행 중 먼저 온 것만 보내요 */
const markRef = db.collection('meta').doc('voteReminder');
if (!testName) {
  const claimed = await db.runTransaction(async (tx) => {
    const m = await tx.get(markRef);
    if (!manual && m.exists && m.data().lastDate === date) return false;
    tx.set(markRef, { lastDate: date, at: admin.firestore.FieldValue.serverTimestamp(), by: manual ? 'manual' : auto ? 'external' : 'schedule' }, { merge: true });
    return true;
  });
  if (!claimed) { console.log(`${date}: 오늘 알림은 이미 보냈어요. 건너뛰어요.`); process.exit(0); }
}

const votes = (voteSnap.exists && voteSnap.data().votes) || {};
const attend = Object.values(votes).filter(v => v === '참가').length;
const members = memSnap.docs.map(d => d.data());
const plan = testName ? '' : String((planSnap.exists && planSnap.data().text) || '').trim();
const planFirst = plan.split(/\r?\n/).map(x => x.trim()).find(Boolean) || '';
const cut = (t, n) => t.length > n ? t.slice(0, n - 1) + '…' : t;
const voteTargets = testName ? [testName]
  : members.filter(m => (m.role === 'admin' || m.role === 'member') && !votes[m.name]).map(m => m.name);
const planTargets = plan ? members.filter(m => !voteTargets.includes(m.name) && (votes[m.name] === '참가' || m.role === 'coach')).map(m => m.name) : [];
const allTokens = tokSnap.docs.map(d => ({ id: d.id, ...d.data() }));
const time = (evt && evt.time) || '';
const msgFor = (name) => voteTargets.includes(name)
  ? (testName ? { title: 'VEGA 알림 시험이에요', body: '이 알림이 보이면 투표 알림이 잘 설정된 거예요.', tag: 'vote-' + date }
    : { title: `오늘${time ? ' ' + time : ''} 정기운동, 투표해 주세요`, body: `지금 ${attend}명 참가 예정이에요. 참가 · 불참만 눌러 주세요.${planFirst ? `\n🏋️ 오늘 훈련: ${cut(planFirst, 40)}` : ''}`, tag: 'vote-' + date })
  : { title: `오늘${time ? ' ' + time : ''} 정기운동 훈련 계획`, body: cut(plan.replace(/\s*\r?\n\s*/g, ' · '), 150), tag: 'plan-' + date };
const tokens = allTokens.filter(t => voteTargets.includes(t.name) || planTargets.includes(t.name));

console.log(`${date}: 미투표 ${testName ? '(시험) ' : ''}${voteTargets.length}명${plan ? ` · 훈련 계획 받을 사람 ${planTargets.length}명` : ' · 훈련 계획 없음'}, 알림 켠 기기 ${tokens.length}개`);
let ok = 0, gone = 0, fail = 0;
for (const t of tokens) {
  const { title, body, tag } = msgFor(t.name);
  try {
    await admin.messaging().send({
      token: t.token,
      data: { title, body, url: APP_URL, tag },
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
if (fail && !ok) {
  /* 하나도 못 보냈으면 '보냈음' 표시를 지워서 다음 예약 실행이 다시 시도하게 */
  if (!testName) await markRef.set({ lastDate: '' }, { merge: true }).catch(() => {});
  process.exit(1);
}

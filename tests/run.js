/* VEGA 자동 시험
   - 실제 Firebase에는 절대 접속하지 않아요. 가짜 저장소(fake-firestore.js)에서 앱을 띄워요.
   - 실행: tests 폴더에서 npm install → npx playwright install chromium → npm test
   - GitHub에 파일을 올리면 Actions의 '앱 자동 시험'이 알아서 돌아요. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const FC = path.join(__dirname, 'node_modules', 'fullcalendar', 'index.global.min.js');
const ds = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const seed = () => ({
  members: Object.fromEntries([['최지상', 'admin'], ['김민수', 'member'], ['박준영', 'member'], ['이도현', 'member'], ['코치님', 'coach'], ['한지민', 'rest']].map(([n, r]) => [n, { name: n, role: r, password: '1', number: 1, joinDate: '2025-01-01' }])),
  meta: { members: { v: 'a1' } },
  events: {
    e1: { type: 'regular', title: '정기운동', date: ds(2), time: '18:30', location: '순천 조례초' },
    e2: { type: 'match', title: '전남 생활체육 배구대회', date: ds(13), time: '09:00', location: '목포 실내체육관', description: '9인제' },
    e3: { type: 'friendly', title: '광양 클럽 친선전', date: ds(20), time: '19:00', location: '광양' },
    e0: { type: 'regular', title: '정기운동', date: ds(-5), time: '18:30', location: '순천 조례초' }
  },
  regularVotes: { [ds(-5)]: { votes: { '최지상': '참가', '김민수': '참가' } } },
  posts: Object.assign({
    p1: { title: '사진 있는 글', content: '내용', category: '자유게시판', type: '자유', author: '김민수', date: ds(-1), image: 'https://firebasestorage.googleapis.com/v0/b/x/o/posts%2Fa.jpg' },
    p2: { title: '다른 글', content: '내용', category: '자유게시판', type: '자유', author: '김민수', date: ds(-2) }
  }, Object.fromEntries(Array.from({ length: 25 }, (_, i) => ['v' + i, { title: '옛 영상 ' + i, category: '영상게시판', type: '영상', author: '코치님', date: ds(-400 - i), videoUrl: 'https://youtu.be/x' + i }]))),
  comments: { c1: { postId: 'p1', author: '최지상', text: '댓글1', date: ds(-1) }, c2: { postId: 'p1', author: '김민수', text: '댓글2', date: ds(-1) }, c3: { postId: 'p2', author: '최지상', text: '남을 댓글', date: ds(-1) } },
  polls: { old1: { kind: 'free', title: '지난 유니폼 색 투표', options: ['빨강', '검정'], multi: false, showNames: true, date: ds(-30), closed: false, createdBy: '최지상', createdAt: 1, votes: { '김민수': ['빨강'] } } }
});
const TYPES = { js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', html: 'text/html', json: 'application/json', png: 'image/png' };
let fails = 0;
const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fails++; };
const errors = [];

(async () => {
  const browser = await chromium.launch();
  async function open(user, opts = {}) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: opts.vp || { width: 390, height: 844 } });
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      if (u.includes('firebase-firestore.js')) return route.fulfill({ contentType: TYPES.js, body: fs.readFileSync(path.join(__dirname, 'fake-firestore.js'), 'utf8') });
      if (u.includes('firebase-app.js')) return route.fulfill({ contentType: TYPES.js, body: fs.readFileSync(path.join(__dirname, 'fake-app.js'), 'utf8') });
      if (u.includes('firebase-storage.js')) return route.fulfill({ contentType: TYPES.js, body: fs.readFileSync(path.join(__dirname, 'fake-storage.js'), 'utf8') });
      if (u.includes('gstatic.com/firebasejs')) return route.fulfill({ contentType: TYPES.js, body: 'export {}' });
      if (u.includes('fullcalendar')) return route.fulfill({ contentType: TYPES.js, body: fs.readFileSync(FC) });
      if (u.startsWith('http://vega.test/')) {
        const p = decodeURIComponent(new URL(u).pathname.slice(1)) || 'index.html';
        const f = path.join(ROOT, p);
        if (fs.existsSync(f) && fs.statSync(f).isFile()) return route.fulfill({ body: fs.readFileSync(f), contentType: TYPES[p.split('.').pop()] || 'application/octet-stream' });
        return route.fulfill({ status: 404, body: '' });
      }
      return route.abort();   /* 글꼴 등 바깥 주소는 막음 (시험에는 필요 없음) */
    });
    const data = seed(); Object.assign(data.polls, opts.polls || {}); Object.assign(data.members, opts.members || {}); Object.assign(data.regularVotes, opts.votes || {}); for (const k in (opts.extra || {})) data[k] = Object.assign(data[k] || {}, opts.extra[k]);
    await ctx.addInitScript(([data, user, dark]) => {
      window.__FAKE = JSON.parse(data);
      localStorage.setItem('vxDark', dark ? '1' : '0');
      if (user) { localStorage.setItem('vega_user', JSON.stringify(user)); localStorage.setItem('vxOnboard_' + user.name, '1'); }
    }, [JSON.stringify(data), user, !!opts.dark]);
    const pg = await ctx.newPage();
    const who = user ? user.name : '손님';
    pg.on('pageerror', e => errors.push(who + ': ' + e.message));
    pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|FirebaseError: (fake|x)/.test(m.text())) errors.push(who + ': ' + m.text()); });
    pg.on('dialog', d => (d.type() === 'prompt' ? d.accept(d.defaultValue()) : d.accept()));
    await pg.goto('http://vega.test/index.html', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await pg.waitForTimeout(2500);
    await pg.evaluate(() => document.querySelectorAll('.vx-ob-wrap').forEach(e => e.remove()));
    return pg;
  }
  const shot = (pg, n) => process.env.SHOTS ? pg.screenshot({ path: path.join(__dirname, 'shots', n + '.png') }) : null;
  if (process.env.SHOTS) fs.mkdirSync(path.join(__dirname, 'shots'), { recursive: true });

  /* ---------- 버전 숫자 ---------- */
  const a = await open({ name: '최지상', role: 'admin' });
  const V = await a.evaluate(() => window.VEGA_V);
  ok(/^\d+$/.test(V || ''), `버전 숫자 읽힘 (${V})`);
  const hrefs = await a.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.getAttribute('href')).filter(h => h.startsWith('vega-')));
  ok(hrefs.length === 2 && hrefs.every(h => h.endsWith('?v=' + V)), 'CSS 2개가 같은 버전으로 불러와짐');
  const css = await a.evaluate(() => getComputedStyle(document.body).backgroundColor);
  ok(css && css !== 'rgba(0, 0, 0, 0)', '디자인(CSS) 적용됨');

  /* ---------- 홈 ---------- */
  ok(await a.locator('[data-pc="vote"]').count() === 1, '홈: 정기운동 투표 카드');
  ok(await a.locator('#vpHome').count() === 1, '홈: 진행 중인 투표 카드');
  ok((await a.locator('#vpHome').textContent()).includes('진행 중인 투표가 없어요'), '홈: 투표 없을 때 안내');

  /* ---------- 자유 투표 만들기 · 투표 ---------- */
  await a.click('#vpHome >> text=+ 투표 만들기');
  ok(await a.locator('#vpCreateModal .vp-seg').count() === 1, '운영진은 일정 참가 투표도 고를 수 있음');
  await a.fill('#vpTitle', '송년회 메뉴 정하기');
  const ins = a.locator('#vpCreateModal input[aria-label^="선택지"]');
  await ins.nth(0).fill('삼겹살'); await ins.nth(1).fill('회');
  await a.click('text=+ 선택지 추가');
  ok((await a.inputValue('#vpTitle')) === '송년회 메뉴 정하기', '선택지 추가해도 적던 제목 유지');
  await a.locator('#vpCreateModal input[aria-label="선택지 3"]').fill('치킨');
  await a.locator('#vpCreateModal label:has-text("여러 개") input').check();
  await a.click('#vpCreateModal >> text=투표 올리기'); await a.waitForTimeout(400);
  ok((await a.locator('#vpHome').textContent()).includes('송년회 메뉴 정하기'), '자유 투표가 홈에 나옴');
  await a.click('#vpHome >> text=송년회 메뉴 정하기');
  await a.click('#vpPollModal .vp-opt >> nth=0'); await a.waitForTimeout(250);
  await a.click('#vpPollModal .vp-opt >> nth=2'); await a.waitForTimeout(250);
  const poll = () => a.evaluate(() => Object.values(window.__FAKE.polls).find(p => p.title === '송년회 메뉴 정하기'));
  ok(JSON.stringify((await poll()).votes) === JSON.stringify({ '최지상': ['삼겹살', '치킨'] }), '여러 개 고르기 저장');
  await shot(a, 'free-poll');
  await a.click('#vpPollModal .vp-opt >> nth=0'); await a.waitForTimeout(250);
  ok(JSON.stringify((await poll()).votes) === JSON.stringify({ '최지상': ['치킨'] }), '다시 누르면 취소');
  await a.click('#vpPollModal [aria-label="닫기"]');
  ok((await a.locator('#vpHome').textContent()).includes('내 선택: 치킨'), '홈에 내 선택 표시');

  /* ---------- 일정 참가 투표 ---------- */
  await a.evaluate(() => window.openEventDetail('e2'));
  await a.click('#vpEvtBox >> text=참가 투표 받기');
  ok(await a.locator('#vpCreateModal .vp-seg button.is-on:has-text("일정 참가 투표")').count() === 1, '참가 투표 받기 → 만들기 창이 일정 투표로 열림');
  ok((await a.inputValue('#vpEvSel')) === 'e2', '누른 일정이 골라져 있음');
  ok((await a.inputValue('#vpEvDl')) === ds(12), '마감일 기본값: 일정 전날 (달력에서 고름)');
  await shot(a, 'event-create');
  await a.click('#vpCreateModal >> text=투표 올리기'); await a.waitForTimeout(400);
  ok(await a.locator('#vpEvtBox .vx-board').count() === 1, '일정 상세에 참가 투표판');
  await a.click('#vpEvtBox >> button.vx-vote-btn:has-text("참가")'); await a.waitForTimeout(300);
  ok((await a.locator('#vpEvtBox .vx-stat-n').first().textContent()) === '1', '참가 1명');
  await shot(a, 'event-poll');
  await a.evaluate(() => window.closeEventDetailModal());
  await a.click('#vpHome >> text=+ 투표 만들기');
  await a.click('#vpCreateModal >> text=일정 참가 투표');
  ok((await a.locator('#vpEvSel option').count()) === 1, '이미 투표가 있는 일정은 목록에서 빠짐');
  await a.click('#vpCreateModal >> text=투표 올리기'); await a.waitForTimeout(300);
  await a.click('#vpHome >> text=광양 클럽 친선전 참가');
  ok(await a.locator('#eventDetailModal:not(.hidden) #vpEvtBox .vx-board').count() === 1, '홈에서 누르면 일정 상세가 열림');
  await a.evaluate(() => window.closeEventDetailModal());
  await shot(a, 'home');

  /* ---------- 같은 내용이면 홈을 다시 그리지 않음 ---------- */
  await a.evaluate(() => window.__vega.refresh()); await a.waitForTimeout(300);
  await a.evaluate(() => { document.querySelector('[data-pc="vote"]').dataset.mark = '1'; window.__vega.refresh(); }); await a.waitForTimeout(300);
  ok(await a.locator('[data-pc="vote"][data-mark="1"]').count() === 1, '내용이 같으면 홈 화면을 그대로 둠');

  /* ---------- 기존 정기운동 투표 ---------- */
  await a.click('[data-pc="vote"] .vx-vote-btn:has-text("불참")'); await a.waitForTimeout(300);
  const rv = await a.evaluate((d) => window.__FAKE.regularVotes[d], ds(2));
  ok(rv && rv.votes && rv.votes['최지상'] === '불참', '정기운동 투표 저장 (기존 기능)');
  ok(await a.locator('[data-pc="vote"] .vx-vote-btn.is-no').count() === 1 && await a.locator('[data-pc="vote"][data-mark="1"]').count() === 0, '내용이 바뀌면 홈 화면을 새로 그림');

  /* ---------- 마감 · 지난 투표 ---------- */
  await a.click('#vpHome >> text=송년회 메뉴 정하기');
  await a.click('#vpPollModal >> text=지금 마감'); await a.waitForTimeout(200);
  ok(await a.locator('.vxd').count() === 1 && (await a.locator('.vxd').textContent()).includes('마감할까요'), '확인 창이 앱 디자인으로 뜸');
  await shot(a, 'dialog');
  await a.click('.vxd .is-ok'); await a.waitForTimeout(300);
  ok((await a.locator('#vpPollModal').textContent()).includes('마감됨'), '투표 마감');
  await a.click('#vpPollModal [aria-label="닫기"]');
  await a.click('#vpHome >> text=지난 투표 보기'); await a.waitForTimeout(300);
  const past = await a.locator('#vpPastModal').textContent();
  ok(past.includes('송년회') && past.includes('유니폼'), '지난 투표 목록');
  const shared = await a.evaluate(() => window.__FAKE.polls);

  /* ---------- 확인 창: 취소 · 알림 창 ---------- */
  await a.evaluate(() => window.vpCloseModal('vpPastModal'));
  const cancelled = await a.evaluate(async () => { const p = window.vxConfirm('시험: 삭제할까요?'); setTimeout(() => document.querySelector('.vxd-row button').click(), 50); return await p; });
  ok(cancelled === false && await a.locator('.vxd').count() === 0, '확인 창에서 취소 누르면 아무것도 안 함');
  await a.evaluate(() => { alert('첫 번째 안내'); alert('두 번째 안내'); }); await a.waitForTimeout(100);
  ok((await a.locator('.vxd').textContent()).includes('첫 번째'), '알림 창이 앱 디자인으로 뜸');
  await a.click('.vxd .is-ok'); await a.waitForTimeout(100);
  ok((await a.locator('.vxd').textContent()).includes('두 번째'), '알림이 여러 개면 차례로 뜸');
  await a.click('.vxd .is-ok'); await a.waitForTimeout(100);
  const typed = await a.evaluate(async () => { const p = window.vxPrompt('입력 시험', ''); setTimeout(() => { const i = document.querySelector('.vxd input'); i.value = '초기화'; document.querySelector('.vxd .is-ok').click(); }, 50); return await p; });
  ok(typed === '초기화', '입력 창 동작');

  /* ---------- 다른 탭 ---------- */
  for (const t of ['calendar', 'board', 'myinfo', 'coach', 'home']) { await a.evaluate((t) => window.switchTab(t), t); await a.waitForTimeout(300); }
  ok(await a.locator('.fc').count() >= 0 && await a.locator('#vpHome').count() === 1, '탭을 옮겨 다녀도 투표 카드 유지');
  await a.evaluate(() => window.switchTab('calendar')); await a.waitForTimeout(500);
  ok(await a.locator('.fc').count() > 0, '캘린더 화면 그려짐');

  /* ---------- 글 삭제: 댓글·사진도 같이 ---------- */
  await a.evaluate(() => window.switchTab('home')); await a.waitForTimeout(300);
  await a.evaluate(() => { window.deletePostByAdmin('p1', '자유게시판'); }); await a.waitForTimeout(150);
  await a.click('.vxd .is-ok'); await a.waitForTimeout(400);
  const after = await a.evaluate(() => ({ post: !!window.__FAKE.posts.p1, cs: Object.keys(window.__FAKE.comments), img: window.__deletedImages }));
  ok(!after.post, '글 삭제됨');
  ok(after.cs.length === 1 && after.cs[0] === 'c3', '그 글의 댓글만 같이 지워짐 (다른 글 댓글은 남음)');
  ok(after.img.some(u => u.includes('posts%2Fa.jpg')), '그 글의 사진도 같이 지워짐');
  if (await a.locator('.vxd').count()) await a.click('.vxd .is-ok');

  /* ---------- 저장 실패 안내 ---------- */
  await a.evaluate(() => { window.__FAKE_FAIL = 'permission-denied'; });
  await a.click('[data-pc="vote"] .vx-vote-btn:has-text("참가")'); await a.waitForTimeout(400);
  ok((await a.locator('.vxd').textContent()).includes('투표 저장에 실패') && (await a.locator('.vxd').textContent()).includes('보안 규칙'), '투표 저장 실패 안내');
  await a.click('.vxd .is-ok');
  await a.evaluate(() => { window.deletePostByAdmin('p2', '자유게시판'); }); await a.waitForTimeout(150);
  await a.click('.vxd .is-ok'); await a.waitForTimeout(300);
  ok((await a.locator('.vxd').textContent()).includes('삭제에 실패'), '글 삭제 실패 안내');
  await a.click('.vxd .is-ok');
  await a.evaluate(() => { window.__FAKE_FAIL = ''; const e = new Error('x'); e.name = 'FirebaseError'; e.code = 'unavailable'; Promise.reject(e); }); await a.waitForTimeout(300);
  ok((await a.locator('.vxd').textContent()).includes('인터넷 연결'), '따로 처리 안 한 저장 실패도 안내');
  await a.click('.vxd .is-ok');
  await a.context().setOffline(true); await a.waitForTimeout(200);
  ok(await a.locator('#vxOffline').count() === 1, '인터넷 끊기면 안내 띠');
  await shot(a, 'offline');
  await a.context().setOffline(false); await a.waitForTimeout(200);
  ok(await a.locator('#vxOffline').count() === 0, '다시 연결되면 안내 띠 사라짐');

  /* ---------- 영상게시판: 최근 20개 + 더보기 ---------- */
  await a.evaluate(() => window.switchTab('board', '영상게시판')); await a.waitForTimeout(500);
  const vids = () => a.evaluate(() => window.__vega.sampleData.boardPosts.filter(p => p.category === '영상게시판').length);
  ok(await vids() === 20, '영상은 처음에 20개만 받음');
  ok(await a.locator('text=이전 영상 더보기').count() === 1, '이전 영상 더보기 버튼');
  await a.click('text=이전 영상 더보기'); await a.waitForTimeout(400);
  ok(await vids() === 25 && await a.locator('text=이전 영상 더보기').count() === 0, '더보기 누르면 나머지까지 받고 버튼 사라짐');
  await a.evaluate(() => window.switchTab('home')); await a.waitForTimeout(300);

  /* ---------- 관리자 페이지 (운영진만 받는 vega-admin.js) ---------- */
  ok(await a.evaluate(() => typeof window.vxEnhanceAdmin === 'function' && typeof window.memberExcelDownload === 'function'), '운영진은 관리자 코드를 받음');
  await a.evaluate(() => window.switchTab('admin')); await a.waitForTimeout(600);
  ok(await a.locator('#vxAdmTop').count() === 1 && await a.locator('#vxAdmDash').count() === 1, '관리자 페이지 열림 (한눈에)');
  for (const sec of ['run', 'members', 'schedule', 'more', 'home']) { await a.evaluate((s) => window.vxAdmGo(s), sec); await a.waitForTimeout(250); }
  ok(await a.locator('#vxAdmBar button').count() === 5, '관리자 메뉴 5개 전환');
  await a.evaluate(() => window.vxAdmGo('members')); await a.waitForTimeout(300);
  ok((await a.locator('#vxAdmDash').textContent()).includes('김민수'), '관리자 회원 목록');
  await a.evaluate(() => window.openAddEventModal()); await a.waitForTimeout(200);
  ok(await a.locator('#addEventModal:not(.hidden)').count() === 1, '일정 추가 창 열림 (옮긴 코드)');
  await a.evaluate(() => window.closeAddEventModal());
  await a.evaluate(() => window.vxAdmBack()); await a.waitForTimeout(400);
  ok(await a.evaluate(() => window.__vega.tab()) !== 'admin' && await a.locator('#vxAdmTop').count() === 0, '관리자 페이지에서 앱으로 돌아옴');
  await a.evaluate(() => window.switchTab('home')); await a.waitForTimeout(300);

  /* ---------- 일반 회원 ---------- */
  const m = await open({ name: '김민수', role: 'member' }, { polls: shared });
  ok((await m.locator('#vpHome .vp-row').count()) === 3, '회원도 진행 중인 투표 3개를 봄');
  ok(await m.evaluate(() => typeof window.vxEnhanceAdmin === 'undefined' && typeof window.memberExcelDownload === 'undefined'), '일반 회원은 관리자 코드를 받지 않음');
  await m.click('#vpHome >> text=+ 투표 만들기');
  ok(await m.locator('#vpCreateModal .vp-seg').count() === 0, '회원은 자유 투표만 만들 수 있음');
  await m.fill('#vpTitle', '회원 투표');
  const mi = m.locator('#vpCreateModal input[aria-label^="선택지"]'); await mi.nth(0).fill('A'); await mi.nth(1).fill('B');
  await m.click('#vpCreateModal >> text=투표 올리기'); await m.waitForTimeout(300);
  await m.click('#vpHome >> text=회원 투표');
  ok(await m.locator('#vpPollModal .vp-staff').count() === 1, '만든 회원은 자기 투표를 마감·삭제 가능');
  await m.click('#vpPollModal [aria-label="닫기"]');
  await m.evaluate(() => window.openEventDetail('e2'));
  ok(await m.locator('#vpEvtBox .vp-staff').count() === 0, '회원에게는 일정 투표 관리 버튼이 안 보임');
  ok(await m.locator('#vpEvtBox .vx-needvote').count() === 1, '안 한 투표는 노란 테두리');
  await shot(m, 'member-event');

  /* ---------- PC · 다크 모드 ---------- */
  const pc = await open({ name: '최지상', role: 'admin' }, { vp: { width: 1366, height: 900 }, polls: shared });
  ok(await pc.locator('#vpHome').count() === 1, 'PC 화면에도 투표 카드');
  await shot(pc, 'pc');
  const dk = await open({ name: '김민수', role: 'member' }, { dark: true, polls: shared });
  ok(await dk.evaluate(() => document.documentElement.classList.contains('dark')) && await dk.locator('#vpHome').count() === 1, '다크 모드에서도 투표 카드');
  await shot(dk, 'dark');

  /* ---------- 로그인 안 한 사람 ---------- */
  const g = await open(null, { polls: shared });
  ok(await g.locator('[data-pc="vote"]').count() === 1, '로그인 전 홈 정상');

  /* ---------- 보안: 로그인 · 비밀번호 · 이상한 이름 ---------- */
  ok(await g.evaluate(() => window.__vega.sampleData.members.length > 0 && window.__vega.sampleData.members.every(m => !('password' in m))), '휴대폰 명단에는 비밀번호가 없음');
  ok(await g.evaluate(() => !(localStorage.getItem('vxMem2') || '').includes('password') && !localStorage.getItem('vxMem1')), '휴대폰 저장본에도 비밀번호가 없음');
  const tryLogin = async (pg, name, pass) => { await pg.evaluate(() => window.openLoginModal()); await pg.fill('#loginName', name); await pg.fill('#loginPass', pass); await pg.click('#loginModal button[type=submit]'); await pg.waitForTimeout(400); };
  await tryLogin(g, '운영진', '0000');
  ok(await g.evaluate(() => !window.__FAKE.members['운영진'] && !window.__vega.user()), "'운영진' 이름으로 관리자가 저절로 생기지 않음");
  ok((await g.locator('.vxd').textContent()).includes('등록되지 않은'), '없는 이름은 등록 안 됐다고 안내');
  await g.click('.vxd .is-ok'); await g.waitForTimeout(100);
  await tryLogin(g, '김민수', '9999');
  ok(await g.evaluate(() => !window.__vega.user()), '비밀번호가 틀리면 로그인 안 됨');
  await g.click('.vxd .is-ok'); await g.waitForTimeout(100);
  await tryLogin(g, '김민수', '1');
  ok(await g.evaluate(() => (window.__vega.user() || {}).name === '김민수'), '등록된 회원은 로그인 됨');
  ok(await g.evaluate(async () => Object.keys(await window.__vega.loadMemberPw()).length === 0), '일반 회원은 비밀번호 목록을 받지 않음');

  const EVIL = "악당');window.__pwned=1;('\"<img src=x onerror=window.__pwned=2>";
  const x = await open({ name: '최지상', role: 'admin' }, { members: { [EVIL]: { name: EVIL, role: 'member', password: '1234', number: 9, joinDate: '2025-01-01' } } });
  const pw = await x.evaluate(() => window.__vega.loadMemberPw());
  ok(pw['김민수'] === '1' && pw[EVIL] === '1234', '운영진은 비밀번호를 볼 수 있음');
  for (const t of ['home', 'calendar', 'board', 'myinfo', 'admin']) { await x.evaluate((s) => window.switchTab(s), t); await x.waitForTimeout(250); }
  await x.evaluate(() => window.vxAdmGo('members')); await x.waitForTimeout(300);
  const clicked = await x.evaluate(() => { const b = [...document.querySelectorAll('button[onclick*="openEditMemberModal"]')].find(b => b.getAttribute('onclick').includes('악당')); if (b) b.click(); return !!b; });
  ok(clicked && (await x.inputValue('#editMemberName')) === EVIL, '따옴표 들어간 이름도 정보 수정 창에 그대로 열림');
  ok(await x.evaluate(() => window.__pwned === undefined), '이상한 이름이 코드로 실행되지 않음');

  /* ---------- 회원 구분 · 정기운동 투표 대상 · 게스트 ---------- */
  const more = {
    '준회원A': { name: '준회원A', role: 'associate', password: '1', joinDate: '2025-01-01' },
    '명예B': { name: '명예B', role: 'honorary', password: '1', joinDate: '2025-01-01' }
  };
  const gv = (id, name) => ({ id, name, by: '김민수', status: 'approved' });
  const votes = {
    [ds(-30)]: { votes: { '준회원A': '참가', '코치님': '참가' }, guests: [gv('g1', '손님갑'), gv('h1', '손님을')] },
    [ds(-20)]: { votes: {}, guests: [gv('g2', '손님갑')] },
    [ds(2)]: { votes: { '명예B': '참가' }, guests: [gv('g3', '손님갑')] }
  };
  const r1 = await open({ name: '최지상', role: 'admin' }, { members: more, votes, vp: { width: 1366, height: 900 } });
  const names = await r1.locator('[data-pc="names"]').textContent();
  ok(names.includes('김민수') && !['준회원A', '코치님', '한지민'].some(n => names.includes(n)), '투표 명단: 임원진 · 정회원 + 투표한 쉼·명예회원만 (투표 안 한 쉼회원 · 준회원 · 코치는 안 보임)');
  ok(await r1.locator('[data-pc="names"] .vx-extra-tag').count() === 1 && names.includes('명예B'), '투표한 명예회원은 명단에 · 명예 표시와 함께 나옴');
  const stat = await r1.locator('[data-pc="vote"] .vx-stat-n').allTextContents();
  ok(stat[0] === '1' && stat[3] === '4', `참가 수에는 명예회원도 더하고, 미정은 임원진 · 정회원만 (참가 ${stat[0]}, 미정 ${stat[3]})`);
  const rk = await r1.evaluate(() => window.__vega.rank().rows.map(r => r.name));
  ok(rk.length === 4 && !rk.includes('준회원A') && !rk.includes('명예B'), '출석률 순위도 임원진 · 정회원만');
  await shot(r1, 'roles-vote-card');
  ok(await r1.locator('[data-pc="vote"] .vx-join-hint:has-text("3회째")').count() >= 1, '게스트 3번째 참가에 가입 권유 표시');
  ok((await r1.locator('[data-pc="vote"]').textContent()).includes('손님갑') && await r1.locator('.vx-join-hint:has-text("손님을")').count() === 0, '1번 온 게스트는 표시 없음');
  const opts = await r1.evaluate(() => [...document.querySelectorAll('#addMemberRole option')].map(o => o.textContent.trim()));
  ok(JSON.stringify(opts) === JSON.stringify(['임원진', '정회원', '준회원', '쉼회원', '명예회원', '코치']) && await r1.inputValue('#addMemberRole') === 'member', '회원 구분 6가지, 새 회원 기본은 정회원');
  await r1.evaluate(() => window.switchTab('admin')); await r1.waitForTimeout(400);
  await r1.evaluate(() => window.vxAdmGo('more')); await r1.waitForTimeout(300);
  ok(await r1.evaluate(() => { const b = [...document.querySelectorAll('button[onclick*="updateAdminMemberAttendance"]')].map(x => x.getAttribute('onclick')); return b.some(x => x.includes('김민수')) && b.some(x => x.includes('한지민')) && !b.some(x => /준회원A|코치님/.test(x)); }), '참가 명단 수정: 투표할 수 있는 회원만 (준회원 · 코치 제외)');
  await r1.evaluate(() => window.changeAdminRegularVotesPage(2)); await r1.waitForTimeout(200);
  ok(await r1.evaluate(() => [...document.querySelectorAll('button[onclick*="updateAdminMemberAttendance"]')].some(x => x.getAttribute('onclick').includes('명예B'))), '참가 명단 수정 2쪽에 명예회원');
  await r1.evaluate(() => window.vxAdmGo('more', '게스트 참가 기록')); await r1.waitForTimeout(400);
  ok(await r1.locator('[data-guest-row="손님갑"]').isVisible(), '관리자 더보기에서 게스트 기록 카드가 열림'); await shot(r1, 'guest-history');
  ok(await r1.locator('[data-guest-row="손님갑"] .vx-join-hint').count() === 1, '게스트 기록에도 가입 권유');
  await r1.evaluate(() => window.openGuestEdit('손님갑')); await r1.waitForTimeout(100);
  await shot(r1, 'guest-edit');
  await r1.fill('#vxGeName', '손님갑순'); await r1.fill('#vxGeMemo', '직장 동료');
  await r1.click('#vxGuestEdit >> text=저장'); await r1.waitForTimeout(400);
  const gname = (d) => r1.evaluate((d) => (window.__FAKE.regularVotes[d].guests || []).map(g => g.name + (g.joined ? '*' : '') + (g.memo ? '+' : '')).join(','), d);
  ok(await gname(ds(-30)) === '손님갑순+,손님을' && await gname(ds(-20)) === '손님갑순+' && await gname(ds(2)) === '손님갑순+', '임원진이 게스트 이름 · 메모를 모든 날짜에서 고침');
  await r1.evaluate(() => window.openGuestEdit('손님갑순')); await r1.waitForTimeout(100);
  await r1.click('#vxGuestEdit >> text=회원으로 가입함'); await r1.waitForTimeout(150);
  await r1.click('.vxd .is-ok'); await r1.waitForTimeout(400);
  ok(await gname(ds(-30)) === '손님갑순*+,손님을' && await gname(ds(2)) === '', '회원으로 가입함: 지난 기록은 표시만, 앞으로 잡힌 신청은 지움');
  ok(await r1.locator('[data-guest-row="손님갑순"]').count() === 0, '가입한 사람은 게스트 기록에서 빠짐');
  await r1.evaluate(() => window.openGuestEdit('손님을')); await r1.waitForTimeout(100);
  await r1.click('#vxGuestEdit >> text=기록 삭제'); await r1.waitForTimeout(150);
  await r1.click('.vxd .is-ok'); await r1.waitForTimeout(400);
  ok(await gname(ds(-30)) === '손님갑순*+', '게스트 기록 삭제');

  const as = await open({ name: '준회원A', role: 'associate' }, { members: more, votes });
  ok(await as.locator('[data-pc="vote"] .vx-vote-btn').count() === 0 && (await as.locator('[data-pc="vote"]').textContent()).includes('정기운동 투표는 임원진'), '준회원에게는 투표 버튼 대신 안내');
  await as.locator('[data-pc="vote"]').scrollIntoViewIfNeeded(); await shot(as, 'associate-home');
  ok((await as.locator('[data-pc="att"]').textContent()).includes('집계해요'), '준회원은 출석률 대신 안내');
  await as.evaluate(() => window.updateHomeAttendance(Object.keys(window.__FAKE.regularVotes).sort().pop(), '참가')); await as.waitForTimeout(200);
  await as.click('.vxd .is-ok'); await as.waitForTimeout(100);
  ok(await as.evaluate(() => !Object.values(window.__FAKE.regularVotes).some(v => v.votes && v.votes['준회원A'] && v.votes['준회원A'] !== '참가' ) && window.__FAKE.regularVotes[Object.keys(window.__FAKE.regularVotes).sort().pop()].votes['준회원A'] === undefined), '준회원은 투표를 저장할 수 없음');
  await as.evaluate(() => window.switchTab('myinfo')); await as.waitForTimeout(300);
  ok((await as.locator('.v2-plate .v2-tag').first().textContent()).trim() === '준회원', '나의 정보에 회원 구분 표시');
  await shot(as, 'associate-myinfo');

  /* 쉼회원: 투표는 되지만 집계에는 안 들어감 */
  const rs = await open({ name: '한지민', role: 'rest' }, { members: more, votes });
  ok(await rs.locator('[data-pc="vote"] .vx-vote-btn').count() === 3, '쉼회원에게는 투표 버튼이 보임');
  await rs.click('[data-pc="vote"] .vx-vote-btn:has-text("참가")'); await rs.waitForTimeout(300);
  ok(await rs.evaluate((d) => window.__FAKE.regularVotes[d].votes['한지민'] === '참가', ds(2)), '쉼회원 투표가 저장됨');
  ok((await rs.locator('[data-pc="vote"] .vx-stat-n').first().textContent()) === '2', '쉼회원 참가도 인원 수에 더해짐');
  ok(await rs.evaluate(() => !window.__vega.rank().rows.some(r => r.name === '한지민')) && (await rs.locator('[data-pc="att"]').textContent()).includes('집계해요'), '쉼회원은 출석률 · 순위 집계에 안 들어감');
  await shot(rs, 'rest-voted');

  /* 준회원 · 쉼회원은 관리자 회원 목록에서 흐릿하게 */
  const dm = await open({ name: '최지상', role: 'admin' }, { members: more, votes });
  await dm.evaluate(() => window.switchTab('admin')); await dm.waitForTimeout(500);
  await dm.evaluate(() => window.vxAdmGo('members')); await dm.waitForTimeout(300);
  const dimTxt = await dm.locator('#vxAdmDash .is-rest').allTextContents();
  ok(dimTxt.some(t => t.includes('준회원A')) && dimTxt.some(t => t.includes('한지민')) && !dimTxt.some(t => t.includes('명예B') || t.includes('김민수')), '준회원 · 쉼회원만 흐릿하게 표시');
  await shot(dm, 'associate-dim');

  /* ---------- 코치 탭 (다시 짠 화면) ---------- */
  const cv = { [ds(2)]: { votes: { '최지상': '참가', '김민수': '참가', '박준영': '불참' }, guests: [{ id: 'g1', name: '게스트철수', by: '최지상', at: 1, status: 'approved' }] } };
  const co = await open({ name: '코치님', role: 'coach' }, { votes: cv });
  await co.evaluate(() => window.switchTab('coach')); await co.waitForTimeout(400);
  ok(await co.locator('.vc-seg [role=tab]').count() === 5, '코치는 작은 탭 5개 (일지 포함)');
  ok((await co.locator('.vc-plate').textContent()).includes('다음 정기운동') && (await co.locator('[aria-label="참가 예정 명단"]').textContent()).includes('게스트철수'), '운동날: 다음 운동 요약 + 참가 명단(게스트 포함)');
  await co.evaluate(() => window.vxCoachSub('plan')); await co.waitForTimeout(200);
  await co.fill('#vxPlanInput', '리시브 집중\n6:6 게임'); await co.evaluate(() => window.vxPlanInput(document.getElementById('vxPlanInput')));
  await co.evaluate(() => window.vxPlanSave()); await co.waitForTimeout(300);
  ok(await co.evaluate((d) => (window.__FAKE.trainingPlans || {})[d] && window.__FAKE.trainingPlans[d].text === '리시브 집중\n6:6 게임', ds(2)), '훈련 계획이 운동 날짜로 저장됨');
  await co.evaluate(() => { window.vxPlanLine(); window.vxPlanQuick('서브'); window.vxPlanQuick('10분'); });
  ok((await co.inputValue('#vxPlanInput')).endsWith('\n1. 서브 10분') && await co.locator('#vxPlanDirty:not([hidden])').count() === 1, '훈련 계획: 순서 · 자주 쓰는 말 넣기 + 저장 안 됨 표시');
  await co.evaluate(() => window.vxPlanSave()); await co.waitForTimeout(300);
  await co.evaluate(() => window.vxCoachSub('players')); await co.waitForTimeout(200);
  ok(await co.locator('.vc-ptable tbody tr').count() === 4, '선수 현황: 임원진 · 정회원만 (4명)');
  await co.evaluate(() => window.vxCoachSub('journal')); await co.waitForTimeout(200);
  ok(await co.locator('[aria-label="회원 일지"]').count() === 1, '코치는 회원 일지 탭');
  await co.evaluate(() => window.switchTab('home')); await co.waitForTimeout(300);
  ok((await co.locator('[data-plan-card]').textContent()).includes('리시브 집중'), '홈에 다음 운동 훈련 계획이 보임');
  const ca = await open({ name: '최지상', role: 'admin' }, { votes: cv });
  await ca.evaluate(() => window.switchTab('coach')); await ca.waitForTimeout(400);
  ok(await ca.locator('.vc-seg [role=tab]').count() === 4 && await ca.evaluate(() => { window.vxCoachSub('journal'); return !document.querySelector('[aria-label="회원 일지"]'); }), '임원진은 일지 없이 4개');
  await shot(co, 'coach-home-plan');

  /* 훈련 신청: 임원진 · 정회원이 신청, 이름은 코치 · 임원진만 */
  const rq0 = { r1: { by: '박준영', skills: ['리시브'], note: '플로터', date: ds(-2), likes: [], status: 'open' } };
  const rm = await open({ name: '김민수', role: 'member' }, { votes: cv, extra: { trainingRequests: rq0 } });
  await rm.evaluate(() => window.vxReqOpen()); await rm.waitForTimeout(150);
  await rm.click('.vr-chips button:text-is("서브")'); await rm.evaluate(() => window.vxReqSend()); await rm.waitForTimeout(300);
  await rm.click('.vr-like:not(.is-static)'); await rm.waitForTimeout(300);
  ok(await rm.evaluate(() => { const v = Object.values(window.__FAKE.trainingRequests); return v.some(r => r.by === '김민수' && r.skills[0] === '서브' && r.status === 'open') && window.__FAKE.trainingRequests.r1.likes.includes('김민수'); }), '정회원: 훈련 신청 + 나도 👍');
  ok(!(await rm.locator('#vxModal').textContent()).includes('박준영'), '회원 화면에는 다른 신청자 이름이 안 보임');
  const rqF = await rm.evaluate(() => window.__FAKE.trainingRequests), myId = Object.keys(rqF).find(k => rqF[k].by === '김민수');
  const rc = await open({ name: '코치님', role: 'coach' }, { votes: cv, extra: { trainingRequests: rqF } });
  await rc.evaluate(() => { window.switchTab('coach'); window.vxCoachSub('plan'); }); await rc.waitForTimeout(300);
  ok((await rc.locator('[aria-label="회원 훈련 신청"]').textContent()).includes('박준영'), '코치는 신청자 이름을 봄');
  await rc.evaluate((id) => window.vxReqToPlan(id), myId); await rc.evaluate(() => window.vxPlanSave()); await rc.waitForTimeout(400);
  ok(await rc.evaluate(([id, d]) => window.__FAKE.trainingRequests[id].status === 'planned' && window.__FAKE.trainingRequests[id].plannedFor === d && window.__FAKE.trainingPlans[d].text.includes('서브'), [myId, ds(2)]), '계획에 넣고 저장하면 신청이 반영됨');
  const ra = await open({ name: '준회원A', role: 'associate' }, { members: more, votes: cv, extra: { trainingRequests: rqF } });
  ok(await ra.evaluate(() => window.__vega.sampleData.trainingRequests.length === 0) && await ra.locator('[data-plan-card] .vr-home').count() === 0, '준회원은 훈련 신청이 안 보임');

  /* 가능한 포지션 · 수준: 코치 · 임원진만 */
  const ps = await open({ name: '코치님', role: 'coach' }, { votes: cv });
  await ps.evaluate(() => { window.switchTab('coach'); window.vxCoachSub('players'); }); await ps.waitForTimeout(300);
  await ps.evaluate(() => window.vxPosEdit('김민수')); await ps.waitForTimeout(150);
  await ps.click('.vpo-erow:has(span:text-is("세터")) .vpo-lv button:nth-child(6)');
  await ps.click('.vpo-erow:has(span:text-is("레프트백")) .vpo-lv button:nth-child(2)');
  await ps.fill('#vpMemo', '왼손잡이'); await ps.evaluate(() => window.vxPosSave()); await ps.waitForTimeout(300);
  ok(await ps.evaluate(() => { const n = (window.__FAKE.playerNotes || {})['김민수']; return !!n && n.pos['세터'] === 5 && n.pos['레프트백'] === 1 && n.memo === '왼손잡이'; }), '포지션 여러 개 + 수준(1~5) + 메모 저장');
  await ps.evaluate(() => window.vxPlayerPos('세터')); await ps.waitForTimeout(200);
  ok(await ps.locator('.vc-ptable tbody tr').count() === 1 && (await ps.locator('.vc-ptable').textContent()).includes('세터5'), '선수 탭: 세터로 거르면 그 사람만');
  const evId = await ps.evaluate((d) => window.__vega.sampleData.events.find(e => e.date === d).id, ds(2));
  await ps.evaluate((id) => window.openLineupEditor(id), evId); await ps.waitForTimeout(300);
  await ps.evaluate(() => window.lineupPosFilter('세터')); await ps.waitForTimeout(200);
  ok(await ps.locator('#lineupRoster .lineup-chip').count() === 1 && (await ps.locator('#lineupRoster .lineup-chip').textContent()).includes('김민수'), '엔트리 명단: 세터로 거르면 할 수 있는 사람만');
  await ps.evaluate(() => window.closeLineupModal());
  const pm = await open({ name: '김민수', role: 'member' }, { votes: cv });
  await pm.evaluate(() => { window.__FAKE.playerNotes = { '김민수': { name: '김민수', pos: { 세터: 3 } } }; }); await pm.waitForTimeout(300);
  ok(await pm.evaluate(() => Object.keys(window.__vega.sampleData.playerNotes || {}).length === 0 && !document.querySelector('.vpo-tag')), '일반 회원은 포지션 정보를 받지도 보지도 않음');
  for (const [u, label] of [[{ name: '김민수', role: 'member' }, '정회원'], [{ name: '준회원A', role: 'associate' }, '준회원'], [{ name: '한지민', role: 'rest' }, '쉼회원']]) {
    const nm = await open(u, { members: more, votes: cv });
    await nm.evaluate(() => window.switchTab('coach')); await nm.waitForTimeout(300);
    const before = await nm.evaluate((d) => JSON.stringify((window.__FAKE.trainingPlans || {})[d] || null), ds(2));
    await nm.evaluate(() => window.vxPlanSave && window.vxPlanSave());
    ok(await nm.locator('#nav-coach').count() === 0 && await nm.locator('.vc-seg').count() === 0 && (await nm.evaluate((d) => JSON.stringify((window.__FAKE.trainingPlans || {})[d] || null), ds(2))) === before, label + '에게는 코치 탭이 없고 훈련 계획도 못 바꿈');
  }

  /* ---------- 로그인 유지: 휴대폰이 저장값을 지워도 다시 살아남 ---------- */
  const lg = await open(null);
  await lg.evaluate(() => { document.cookie = 'vega_user=' + encodeURIComponent(JSON.stringify({ name: '김민수', role: 'member' })) + '; path=/'; });
  await lg.reload({ waitUntil: 'domcontentloaded' }); await lg.waitForTimeout(2000);
  ok(await lg.evaluate(() => (window.__vega.user() || {}).name === '김민수' && JSON.parse(localStorage.getItem('vega_user')).name === '김민수'), '저장값이 지워져도 쿠키로 로그인 되살림');
  await lg.evaluate(() => { localStorage.removeItem('vega_user'); document.cookie = 'vega_user=; max-age=0; path=/'; });
  await lg.reload({ waitUntil: 'domcontentloaded' }); await lg.waitForTimeout(2000);
  ok(await lg.evaluate(() => (window.__vega.user() || {}).name === '김민수' && document.cookie.includes('vega_user')), '저장값·쿠키가 다 지워져도 IndexedDB로 로그인 되살림');
  /* 투표 알림 켜짐 표시도 지워졌을 때 되살아남 */
  await lg.evaluate(() => { document.cookie = 'vxPush=1; path=/'; localStorage.removeItem('vxPush'); });
  await lg.reload({ waitUntil: 'domcontentloaded' }); await lg.waitForTimeout(2000);
  ok(await lg.evaluate(() => localStorage.getItem('vxPush') === '1'), '알림 켜짐 표시가 지워져도 쿠키로 되살림');
  await lg.evaluate(() => { localStorage.removeItem('vxPush'); document.cookie = 'vxPush=; max-age=0; path=/'; });
  await lg.reload({ waitUntil: 'domcontentloaded' }); await lg.waitForTimeout(2000);
  ok(await lg.evaluate(() => localStorage.getItem('vxPush') === '1' && document.cookie.includes('vxPush=1')), '알림 켜짐 표시가 다 지워져도 IndexedDB로 되살림');
  await lg.evaluate(() => { window.handleLogout(); }); await lg.waitForTimeout(300);
  await lg.click('.vxd .is-ok', { timeout: 5000 }); await lg.waitForTimeout(300);
  await lg.reload({ waitUntil: 'domcontentloaded' }); await lg.waitForTimeout(2000);
  ok(await lg.evaluate(() => !window.__vega.user() && !document.cookie.includes('vega_user') && !localStorage.getItem('vega_user')), '로그아웃하면 세 곳 모두 지워져서 다시 로그인 안 됨');

  ok(errors.length === 0, '화면 오류 없음' + (errors.length ? '\n   ' + errors.join('\n   ') : ''));
  await browser.close();
  console.log(fails ? `\n❌ ${fails}개 실패` : '\n✅ 모두 통과');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('❌ 시험 도중 멈춤:', e.message); process.exit(1); });

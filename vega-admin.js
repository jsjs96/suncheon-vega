/* VEGA 관리자 페이지 모듈 (임원진만 받아요)
   vega-more.js 에서 나눠 온 코드: 임원진 탭 카드 접기 + 관리자 페이지(한눈에 · 정기운동 · 회원 · 일정 · 더보기).
   임원진으로 로그인했을 때만 vega-more.js 가 이 파일을 불러와요.
   index.html 에서 옮겨 온 코드: 회원 명단 엑셀, 회원·일정 추가/수정/삭제, 건의사항 삭제. */
import { collection, doc, setDoc, addDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";
const V = window.__vega;
/* ---------- 임원진 탭 접기 ---------- */
let vxAdminOpen = {};
try { vxAdminOpen = JSON.parse(localStorage.getItem('vxAdminOpen2') || '{}'); } catch (e) {}
const vxDefaultOpen = (key) => !(window.vxAdmSecOf && vxAdmSecOf(key) === 'more') && !/동호회 회원 명단 관리/.test(key);
const vxIsOpen = (key) => (key in vxAdminOpen ? vxAdminOpen[key] : vxDefaultOpen(key));
function vxSaveOpen() { try { localStorage.setItem('vxAdminOpen2', JSON.stringify(vxAdminOpen)); } catch (e) {} }
const vxCardKey = (h) => h.textContent.replace(/\(.*?\)/g, '').replace(/[0-9/·:]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 30);

window.vxToggleCard = (key, force) => {
  /* [수정] 누른 메뉴 제목은 화면에서 제자리에 두고, 내용만 아래로 펼치거나 접음 */
  const card = [...document.querySelectorAll('[data-vx-key]')].find(c => c.dataset.vxKey === key);
  const before = card ? card.getBoundingClientRect().top : null;
  vxAdminOpen[key] = typeof force === 'boolean' ? force : !vxIsOpen(key);
  vxSaveOpen(); window.vxEnhance();
  if (card && before !== null) {
    const after = card.getBoundingClientRect().top;
    if (Math.abs(after - before) > 1) window.scrollBy(0, after - before);
  }
};
window.vxJumpCard = (key) => {
  if (window.vxAdmSecOf) vxAdmSec = vxAdmSecOf(key);
  vxAdminOpen[key] = true; vxSaveOpen(); window.vxEnhance();
  const card = [...document.querySelectorAll('[data-vx-key]')].find(c => c.dataset.vxKey === key);
  if (card) {
    const y = card.getBoundingClientRect().top + window.scrollY - (window.innerWidth >= 1024 ? 24 : 76);
    window.scrollTo({ top: y, behavior: 'smooth' });
  }
};
window.vxAllCards = (open) => {
  document.querySelectorAll('[data-vx-key]').forEach(c => { vxAdminOpen[c.dataset.vxKey] = open; });
  vxSaveOpen(); window.vxEnhance();
};

function vxEnhanceAdmin(app) {
  const root = app.firstElementChild;
  if (!root || !root.classList.contains('space-y-4')) return;
  const header = root.firstElementChild;
  const cards = [];
  [...root.children].forEach(c => {
    if (c === header || c.id === 'vxAdminNav' || c.id === 'vxAdmDash' || c.classList.contains('v2-glabel')) return;
    if (c.classList.contains('v2-group')) { const bx = c.querySelector(':scope > .v2-gbox'); if (bx) cards.push(...bx.children); return; }
    if (c.classList.contains('v2-gbox')) cards.push(...c.children); else cards.push(c);
  });
  const keys = [];
  cards.forEach(card => {
    /* 바깥 상자가 한 겹 더 있는 카드(앱 설치 현황 등)는 안쪽 카드로 내려감 */
    while (card.children.length === 1 && card.firstElementChild.querySelector('h2, h3')) card = card.firstElementChild;
    const h = card.querySelector('h2, h3');
    if (!h) return;
    let head = h;
    while (head.parentElement && head.parentElement !== card) head = head.parentElement;
    if (head === card) return;
    const key = card.dataset.vxKey || vxCardKey(h);
    if (!key) return;
    card.dataset.vxKey = key;
    keys.push(key);
    head.classList.add('vx-head');
    if (!h.querySelector('.vx-fold-chev')) {
      h.classList.add('vx-fold-title');
      h.setAttribute('role', 'button'); h.setAttribute('tabindex', '0');
      h.insertAdjacentHTML('beforeend', '<svg class="vx-fold-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');
      h.addEventListener('click', () => window.vxToggleCard(card.dataset.vxKey));
      h.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.vxToggleCard(card.dataset.vxKey); } });
    }
    const open = vxIsOpen(key);
    card.classList.toggle('vx-collapsed', !open);
    h.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  vxAdmLayout(root, cards);
}

/* =====================================================================
   [관리자 페이지] 아래 메뉴 '관리자'를 누르면 앱 안에서 관리자 페이지로 전환
   - 모바일: 위쪽 '← 앱으로' + 아래쪽 관리자 메뉴(한눈에 · 정기운동 · 회원 · 일정 · 더보기)
   - PC(1024px 이상): 왼쪽 검은 메뉴 + 넓은 작업 화면
   - 기존 임원진 카드는 그대로 쓰고, 메뉴에 맞는 카드만 보여 줌
   ===================================================================== */
const VX_ADM_SECS = [
  { id: 'home', name: '한눈에', pc: '한눈에 보기', ico: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.8V20h13V9.8"/>', cards: ['게스트 승인 요청'] },
  { id: 'run', name: '정기운동', pc: '정기운동', ico: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5c3 3 3 14 0 17M3.5 12h17"/>', cards: ['오늘의 정기운동', '투표 독려 문구 복사', '정기운동 참가 명단 수동 수정', '월별 정기 운동일 생성'] },
  { id: 'members', name: '회원', pc: '회원', ico: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c.7-3.4 3.2-5.2 6-5.2s5.3 1.8 6 5.2M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.6.6 2.6 2.4 3 5.2"/>', cards: ['동호회 회원 명단 관리'] },
  { id: 'schedule', name: '일정', pc: '일정', ico: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', cards: ['일정 관리'] },
  { id: 'more', name: '더보기', pc: '기록 · 소통 · 앱', ico: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>', cards: ['회원 출석률 순위', '게스트 참가 기록', '운동 만족도 기록', '익명 건의사항 목록', '앱 설치 현황', '데이터 보관'] }
];
const vxAdmLabel = { '게스트 승인 요청': '게스트 승인', '오늘의 정기운동': '오늘의 정기운동', '투표 독려 문구 복사': '투표 독려', '정기운동 참가 명단 수동 수정': '참가 명단 수정', '월별 정기 운동일 생성': '운동일 만들기', '동호회 회원 명단 관리': '명단 표 · 비밀번호', '일정 관리': '일정 관리', '회원 출석률 순위': '출석률 순위', '게스트 참가 기록': '게스트 기록', '운동 만족도 기록': '운동 만족도', '익명 건의사항 목록': '익명 건의사항', '앱 설치 현황': '앱 설치 · 알림', '데이터 보관': '데이터 보관' };
window.vxAdmSecOf = (key) => { const k = String(key || ''); const s = VX_ADM_SECS.find(x => x.cards.some(c => k.startsWith(c) || c.startsWith(k))); return s ? s.id : 'more'; };
let vxAdmSec = (() => { try { return sessionStorage.getItem('vxAdmSec') || 'home'; } catch (e) { return 'home'; } })();
let vxAdmPrev = 'home', vxAdmQ = '', vxAdmF = 'all', vxAdmOpenRow = '';
const vxAdmIco = (p, sz) => `<svg width="${sz || 22}" height="${sz || 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const vxAdmIsOn = () => { const V = window.__vega, u = V && V.user(); return !!(u && u.role === 'admin' && V.tab() === 'admin'); };
const vxAdmPC = () => window.innerWidth >= 1024;

window.vxAdmGo = (sec, cardKey) => {
  vxAdmSec = sec; try { sessionStorage.setItem('vxAdmSec', sec); } catch (e) {}
  if (cardKey) { window.vxJumpCard(cardKey); vxAdmChrome(); return; }
  window.vxEnhance(); vxAdmChrome();
  window.scrollTo({ top: 0 });
};
window.vxAdmBack = () => {
  if (history.state && history.state.vxAdm) history.back();
  else window.switchTab(vxAdmPrev && vxAdmPrev !== 'admin' ? vxAdmPrev : 'home');
};
window.addEventListener('popstate', () => {
  const V = window.__vega;
  if (V && V.tab() === 'admin') window.switchTab(vxAdmPrev && vxAdmPrev !== 'admin' ? vxAdmPrev : 'home');
});
/* 탭 전환 감시: 관리자 페이지에 들어오고 나갈 때 */
(() => {
  const orig = window.switchTab;
  if (typeof orig !== 'function') return;
  window.switchTab = (tab, cat) => {
    const V = window.__vega, prev = V ? V.tab() : '';
    if (tab === 'admin' && prev !== 'admin') vxAdmPrev = prev || 'home';
    orig(tab, cat);
    vxAdmSync(prev);
  };
})();
function vxAdmSync(prev) {
  const on = vxAdmIsOn();
  document.body.classList.toggle('vx-adm', on);
  if (on) {
    if (!(history.state && history.state.vxAdm)) { try { history.pushState({ vxAdm: 1 }, ''); } catch (e) {} }
    if (window.__vegaHistoryLive) window.__vegaHistoryLive(true);
  } else {
    if (window.__vegaHistoryLive) window.__vegaHistoryLive(false);
    if (prev === 'admin' && history.state && history.state.vxAdm) { try { history.back(); } catch (e) {} }
  }
  vxAdmChrome();
}
window.addEventListener('vega:render', () => vxAdmSync(''));

/* 아래 메뉴에서 '관리자'를 항상 맨 오른쪽에 */
function vxNavOrder() {
  const nav = document.querySelector('body > nav'), a = document.getElementById('nav-admin');
  if (nav && a && nav.lastElementChild !== a) nav.appendChild(a);
}
(() => { const nav = document.querySelector('body > nav'); if (nav) new MutationObserver(vxNavOrder).observe(nav, { childList: true }); vxNavOrder(); })();

/* 바깥 틀: 모바일 위·아래 막대, PC 왼쪽 메뉴 */
function vxAdmChrome() {
  const on = vxAdmIsOn();
  let top = document.getElementById('vxAdmTop'), bar = document.getElementById('vxAdmBar'), side = document.getElementById('vxAdmSide');
  if (!on) { [top, bar, side].forEach(x => x && x.remove()); return; }
  const V = window.__vega, u = V.user();
  const cur = VX_ADM_SECS.find(s => s.id === vxAdmSec) || VX_ADM_SECS[0];
  const back = `<button type="button" class="vx-adm-back" onclick="vxAdmBack()">${vxAdmIco('<path d="M15 5l-7 7 7 7"/>', 20)}앱으로</button>`;
  const brand = '<span class="vx-adm-brand"><b>VEGA</b><span>관리자</span></span>';
  if (!top) { top = document.createElement('header'); top.id = 'vxAdmTop'; document.body.appendChild(top); }
  const topHtml = `${back}${brand}<span class="vx-adm-who">${V.esc(u.name)}</span>`;
  if (top.dataset.h !== topHtml) { top.dataset.h = topHtml; top.innerHTML = topHtml; }
  const pend = V.pendingGuests ? V.pendingGuests() : 0;
  if (!bar) { bar = document.createElement('nav'); bar.id = 'vxAdmBar'; bar.setAttribute('aria-label', '관리자 메뉴'); document.body.appendChild(bar); }
  const barHtml = VX_ADM_SECS.map(s => `<button type="button" class="${s.id === cur.id ? 'is-on' : ''}" ${s.id === cur.id ? 'aria-current="page"' : ''} onclick="vxAdmGo('${vxJ(s.id)}')">${s.id === 'home' && pend ? '<span class="vx-adm-dot" aria-hidden="true"></span>' : ''}${vxAdmIco(s.ico)}${s.name}</button>`).join('');
  if (bar.dataset.h !== barHtml) { bar.dataset.h = barHtml; bar.innerHTML = barHtml; }
  if (!side) { side = document.createElement('aside'); side.id = 'vxAdmSide'; side.setAttribute('aria-label', '관리자 메뉴'); document.body.appendChild(side); }
  const sideHtml = `<div class="vx-adm-sbrand"><b>VEGA</b><span>관리자</span></div>${back}
    ${VX_ADM_SECS.map(s => `<p class="vx-adm-sh">${s.pc}</p>
      <button type="button" class="vx-adm-si ${s.id === cur.id ? 'is-on' : ''}" onclick="vxAdmGo('${vxJ(s.id)}')">${s.id === 'home' ? '요약 · 할 일' : s.id === 'members' ? '회원 명단' : s.id === 'more' ? '전체 보기' : s.id === 'run' ? '전체 보기' : '일정 관리'}${s.id === 'home' && pend ? `<span class="vx-adm-n">${pend}</span>` : ''}</button>
      ${s.id === 'home' || s.id === 'schedule' || s.id === 'members' ? '' : s.cards.map(c => `<button type="button" class="vx-adm-si is-sub" onclick="vxAdmGo('${vxJ(s.id)}', '${vxJ(c)}')">${vxAdmLabel[c] || c}</button>`).join('')}`).join('')}`;
  if (side.dataset.h !== sideHtml) { side.dataset.h = sideHtml; side.innerHTML = sideHtml; }
}
window.addEventListener('resize', () => { if (vxAdmIsOn()) vxAdmChrome(); });

/* ---------- 데이터 도우미 ---------- */
const VX_CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const vxCho = (str) => [...String(str)].map(ch => { const c = ch.charCodeAt(0) - 0xAC00; return (c >= 0 && c <= 11171) ? VX_CHO[Math.floor(c / 588)] : ch; }).join('');
const vxRoleName = { admin: '임원진', member: '정회원', associate: '준회원', rest: '쉼', honorary: '명예', coach: '코치' };
function vxAdmMembers() {
  const V = window.__vega, sd = V.sampleData;
  const st = sd.appStatus || {}, po = sd.pushOn || {};
  const rank = {}; try { (V.rank().rows || []).forEach(r => { rank[r.name] = r.rate; }); } catch (e) {}
  const ms = (x) => (x && (x.toMillis ? x.toMillis() : x.seconds ? x.seconds * 1000 : 0)) || 0;
  return V.sortMembers(sd.members).map(m => {
    const s = st[m.name] || null;
    const inst = s && s.standaloneAt ? 'app' : s && s.browserAt ? 'web' : 'none';
    const seen = s ? ms(s.lastSeen) : 0;
    const days = seen ? Math.floor((Date.now() - seen) / 864e5) : null;
    const target = m.role === 'admin' || m.role === 'member';
    const dim = m.role === 'rest' || m.role === 'associate';   /* 쉼회원 · 준회원: 흐릿하게, 앱 설치 집계 제외 */
    return { m, name: m.name, role: m.role, no: (m.number !== undefined && m.number !== null && m.number !== '') ? String(m.number) : '',
      inst, push: !!po[m.name], target, dim, days, rate: rank[m.name] };
  });
}
const vxAdmFilters = [
  ['all', '전체', () => true],
  ['push', '알림 꺼짐', r => r.target && !r.push],
  ['inst', '앱 미설치', r => !r.dim && r.inst !== 'app'],
  ['away', '2주 미접속', r => !r.dim && (r.days === null || r.days > 14)],
  ['rest', '쉼', r => r.role === 'rest'],
  ['nonvote', '투표 제외', r => !r.target]   /* 준회원 · 쉼회원 · 명예회원 · 코치 */
];
const vxAgo = (d) => d === null ? '기록 없음' : d <= 0 ? '오늘' : d === 1 ? '어제' : d + '일 전';
function vxNextReg() {
  const V = window.__vega, sd = V.sampleData;
  const ev = sd.events.filter(e => e.type === 'regular' && !V.isEventPast(e)).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!ev) return null;
  const votes = sd.regularVotesByDate[ev.date] || {};
  const voters = sd.members.filter(m => (m.role === 'admin' || m.role === 'member') && (!m.joinDate || ev.date >= m.joinDate));
  const extra = sd.members.filter(m => V.mayVote(m) && !V.isVoter(m));   /* 쉼회원 · 명예회원: 수에만 더함 */
  const yes = [...voters, ...extra].filter(m => votes[m.name] === '참가').length, no = [...voters, ...extra].filter(m => votes[m.name] === '불참').length;
  const undecided = voters.filter(m => !votes[m.name] || votes[m.name] === '미정').map(m => m.name);
  return { ev, yes, no, undecided, total: voters.length };
}
const vxDay = (d) => { const x = new Date(d + 'T00:00:00'); return `${x.getMonth() + 1}월 ${x.getDate()}일 (${'일월화수목금토'[x.getDay()]})`; };

/* ---------- 한눈에 ---------- */
function vxAdmDashHTML() {
  const V = window.__vega, rows = vxAdmMembers(), nx = vxNextReg(), pend = V.pendingGuests ? V.pendingGuests() : 0;
  const targets = rows.filter(r => r.target), pushOn = targets.filter(r => r.push).length, active = rows.filter(r => !r.dim);
  const appN = active.filter(r => r.inst === 'app').length;
  const pushLoaded = !!V.sampleData.pushOn;
  const todos = [];
  if (pend) todos.push({ n: pend, cls: 'is-amber', t: '게스트 승인 대기', s: '승인하거나 거절해 주세요', b: '확인하기', on: "vxAdmGo('home','게스트 승인 요청')", bc: 'is-ink' });
  if (nx && nx.undecided.length) todos.push({ n: nx.undecided.length, cls: 'is-ink', t: `${+nx.ev.date.slice(5, 7)}/${+nx.ev.date.slice(8, 10)}(${'일월화수목금토'[new Date(nx.ev.date + 'T00:00:00').getDay()]}) 운동 미투표`, s: nx.undecided.slice(0, 2).join(', ') + (nx.undecided.length > 2 ? ` 외 ${nx.undecided.length - 2}명` : ''), b: '독려 복사', on: 'vxRemindCopy()', bc: 'is-red' });
  const pushOff = targets.length - pushOn;
  if (pushLoaded && pushOff > 0) todos.push({ n: pushOff, cls: 'is-pink', t: '투표 알림 꺼짐', s: '켜 달라는 안내를 보내요', b: '안내 복사', on: "vxAdmCopyPush()", bc: '' });
  const todoHTML = todos.length ? todos.map(x => `<div class="vx-adm-todo"><span class="vx-adm-cnt ${x.cls}">${x.n}</span><div class="min-w-0"><p class="vx-adm-tt">${x.t}</p><p class="vx-adm-ts">${V.esc(x.s)}</p></div><button type="button" class="v2-btn ${x.bc}" onclick="${x.on}">${x.b}</button></div>`).join('')
    : '<p class="vx-adm-empty">지금 처리할 일이 없어요.</p>';
  const tiles = [
    ['참가 명단 수정', '<path d="M4 6h16M4 12h16M4 18h10"/>', "vxAdmGo('run','정기운동 참가 명단 수동 수정')"],
    ['공지 쓰기', '<path d="M4 5h16v11H9l-5 4z"/>', "openWritePostModal('공지사항')"],
    ['일정 추가', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M12 13v5M9.5 15.5h5"/>', 'openAddEventModal()'],
    ['운동일 만들기', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', "vxAdmGo('run','월별 정기 운동일 생성')"]
  ];
  const nextHTML = nx ? `<section class="v2-card vx-adm-next" aria-label="다음 정기운동">
      <div class="flex justify-between items-start gap-3">
        <div><p class="vx-adm-kicker">다음 정기운동</p><h2 class="vx-adm-h">${vxDay(nx.ev.date)} ${V.esc(nx.ev.time || '')}</h2>${nx.ev.location ? `<p class="vx-adm-ts">${V.esc(nx.ev.location)}</p>` : ''}</div>
        <div class="text-right shrink-0"><p class="vx-adm-big">${nx.yes}<small>명</small></p><p class="vx-adm-ts">참가 예정</p></div>
      </div>
      <div class="vx-adm-bar" aria-hidden="true"><span style="width:${nx.total ? nx.yes / nx.total * 100 : 0}%;background:var(--vg-red)"></span><span style="width:${nx.total ? nx.no / nx.total * 100 : 0}%;background:var(--vg-text)"></span></div>
      <p class="vx-adm-votes">참가 ${nx.yes} · 불참 ${nx.no} · <b>미정 ${nx.undecided.length}</b></p>
      ${vxAdmPC() && nx.undecided.length ? `<p class="vx-adm-ts" style="margin-top:6px">미정: ${nx.undecided.map(V.esc).join(', ')}</p>` : ''}
      <button type="button" class="v2-btn w-full" style="margin-top:12px" onclick="vxAdmGo('run','정기운동 참가 명단 수동 수정')">참가 명단 수정</button>
    </section>` : `<section class="v2-card vx-adm-next"><p class="vx-adm-kicker">다음 정기운동</p><p class="vx-adm-ts" style="margin-top:6px">예정된 정기운동이 없어요.</p><button type="button" class="v2-btn is-red w-full" style="margin-top:12px" onclick="vxAdmGo('run','월별 정기 운동일 생성')">운동일 만들기</button></section>`;
  const stat = (label, val, of, dark) => `<div class="vx-adm-stat ${dark ? 'is-dark' : ''}"><p>${label}</p><b>${val}${of !== undefined ? `<small> / ${of}</small>` : ''}</b></div>`;
  return `<div class="vx-adm-title"><div><p class="vx-adm-ts">${vxDay(V.getTodayString())}</p><h1>${vxAdmPC() ? '한눈에 보기' : '지금 할 일 ' + (todos.length ? `<span style="color:var(--vg-red)">${todos.length}</span>` : '')}</h1></div>
      <div class="vx-adm-pconly" style="gap:8px"><button type="button" class="v2-btn" onclick="openWritePostModal('공지사항')">공지 쓰기</button>${nx && nx.undecided.length ? '<button type="button" class="v2-btn is-red" onclick="vxRemindCopy()">투표 독려 문구 복사</button>' : ''}</div></div>
    <section class="vx-adm-stats vx-adm-pconly" aria-label="요약">${stat('게스트 대기', pend, undefined, true)}${stat('다음 운동 미투표', nx ? nx.undecided.length : '-', nx ? nx.total : undefined)}${stat('투표 알림 켬', pushLoaded ? pushOn : '-', targets.length)}${stat('앱 설치', appN, active.length)}</section>
    <div class="vx-adm-grid">
      <div class="vx-adm-col">
        <section class="v2-card vx-adm-todos" aria-label="지금 할 일">${vxAdmPC() ? '<h2 class="vx-adm-h" style="padding:14px 14px 4px">지금 할 일</h2>' : ''}${todoHTML}</section>
        ${vxAdmPC() ? `<section class="v2-card" aria-label="회원 미리보기" style="padding:0;overflow:hidden"><div class="flex justify-between items-center" style="padding:14px 16px 6px"><h2 class="vx-adm-h">회원 <span class="vx-adm-ts">${rows.length}명</span></h2><button type="button" class="v2-btn is-sm" onclick="vxAdmGo('members')">전체 보기</button></div>${vxAdmTable(rows.filter(r => !r.dim).sort((a, b) => (a.push - b.push) || (a.inst === 'app') - (b.inst === 'app')).slice(0, 8), true)}</section>` : ''}
      </div>
      <div class="vx-adm-col">
        ${nextHTML}
        <section aria-label="자주 쓰는 것"><h2 class="vx-adm-gl">자주 쓰는 것</h2><div class="vx-adm-tiles">${tiles.map(t => `<button type="button" class="vx-adm-tile" onclick="${t[2]}">${vxAdmIco(t[1], 24)}<span>${t[0]}</span></button>`).join('')}</div></section>
      </div>
    </div>
    ${vxAdmPC() ? '' : '<p class="vx-adm-ts" style="margin:4px 4px 0">출석률 · 만족도 · 건의사항 · 데이터 보관은 아래 <b>더보기</b>에 있어요.</p>'}`;
}
window.vxAdmCopyPush = async () => {
  const V = window.__vega;
  const names = vxAdmMembers().filter(r => r.target && !r.push).map(r => r.name);
  if (!names.length) { V.showToast('모두 알림을 켰어요'); return; }
  const text = `[순천 VEGA 앱 안내]\n🔔 투표 알림을 켜 주세요:\n${names.join(', ')}\n\n앱 → 나의 정보 → 투표 알림 받기 켜기\n(아이폰은 홈 화면에 추가한 앱에서만 돼요)`;
  try { await navigator.clipboard.writeText(text); V.showToast('안내 문구를 복사했어요. 단톡방에 붙여넣으세요', 3500); }
  catch (e) { vxPrompt('아래 문구를 복사해 주세요', text); }
};

/* ---------- 회원 ---------- */
function vxAdmPills(r) {
  const p = [];
  if (r.target) p.push(r.push ? '<span class="vx-pill is-ok">알림</span>' : '<span class="vx-pill is-bad">알림 꺼짐</span>');
  if (!r.dim) p.push(r.inst === 'app' ? '<span class="vx-pill is-ok">앱</span>' : r.inst === 'web' ? '<span class="vx-pill is-bad">브라우저</span>' : '<span class="vx-pill is-mute">기록 없음</span>');
  else p.push(`<span class="vx-pill is-mute">${vxAgo(r.days)}</span>`);
  return p.join('');
}
const vxEsq = (s) => window.vxJ(s);   /* 따옴표·꺾쇠까지 막는 공용 함수 사용 */
function vxAdmActs(r) {
  const n = vxEsq(r.name), id = vxEsq(r.m.id);
  return `${r.target && !r.push ? `<button type="button" class="v2-btn is-red is-sm" onclick="vxAdmCopyOne('${n}')">알림 안내 복사</button>` : ''}
    <button type="button" class="v2-btn is-sm" onclick="openEditMemberModal('${id}','${n}','${vxJ(r.role)}')">정보 수정</button>
    <button type="button" class="v2-btn is-sm" onclick="handleResetPassword('${n}')">비밀번호 초기화</button>
    <button type="button" class="v2-btn is-sm vx-adm-del" onclick="handleDeleteMember('${n}')">삭제</button>`;
}
function vxAdmTable(rows, compact) {
  const V = window.__vega;
  return `<div class="vx-adm-tw"><table class="vx-adm-table"><thead><tr><th>배번</th><th>이름</th><th>역할</th><th>앱</th><th>투표 알림</th><th>출석률</th><th>마지막 접속</th>${compact ? '' : '<th><span class="sr-only">관리</span></th>'}</tr></thead><tbody>
    ${rows.map(r => `<tr class="${(r.target && !r.push) || (!r.dim && r.inst !== 'app') ? 'is-warn' : ''} ${r.dim ? 'is-rest' : ''}">
      <td>${r.no ? V.esc(r.no) : '-'}</td><td><b>${V.esc(r.name)}</b></td><td><span class="vx-pill is-mute">${vxRoleName[r.role] || r.role}</span></td>
      <td>${r.dim ? '-' : r.inst === 'app' ? '<span class="vx-ok">설치 앱</span>' : r.inst === 'web' ? '<span class="vx-bad">브라우저만</span>' : '<span class="vx-mute">기록 없음</span>'}</td>
      <td>${!r.target ? '<span class="vx-mute">대상 아님</span>' : r.push ? '<span class="vx-ok">켬</span>' : '<span class="vx-bad">꺼짐</span>'}</td>
      <td>${r.rate === undefined ? '-' : Math.round(r.rate) + '%'}</td><td>${vxAgo(r.days)}</td>
      ${compact ? '' : `<td class="vx-adm-tact">${vxAdmActs(r)}</td>`}</tr>`).join('') || `<tr><td colspan="8" class="vx-adm-empty">해당하는 회원이 없어요.</td></tr>`}
    </tbody></table></div>`;
}
function vxAdmMemberRows() {
  const all = vxAdmMembers(), f = vxAdmFilters.find(x => x[0] === vxAdmF) || vxAdmFilters[0];
  const q = vxAdmQ.trim(), qc = vxCho(q);
  return { all, rows: all.filter(f[2]).filter(r => !q || r.name.includes(q) || vxCho(r.name).includes(qc) || (r.no && r.no === q)) };
}
function vxAdmListHTML() {
  const V = window.__vega, { all, rows } = vxAdmMemberRows();
  const chips = vxAdmFilters.map(([id, label, fn]) => { const n = all.filter(fn).length; return `<button type="button" class="vx-adm-f ${vxAdmF === id ? 'is-on' : ''}" aria-pressed="${vxAdmF === id}" onclick="vxAdmFilter('${id}')">${label}${id === 'all' ? '' : ' ' + n}</button>`; }).join('');
  if (vxAdmPC()) return `<div class="vx-adm-chips" data-noswipe>${chips}</div><section class="v2-card" style="padding:0;overflow:hidden">${vxAdmTable(rows)}</section>`;
  const list = rows.map(r => {
    const open = vxAdmOpenRow === r.name;
    return `<div class="vx-adm-mrow ${open ? 'is-open' : ''} ${r.dim ? 'is-rest' : ''}">
      <button type="button" class="vx-adm-mbtn" aria-expanded="${open}" onclick="vxAdmRow('${vxJ(r.name)}')"><span class="vx-adm-no ${r.no ? '' : 'is-none'}">${r.no ? V.esc(r.no) : r.role === 'coach' ? 'C' : '-'}</span><span class="vx-adm-nm">${V.esc(r.name)}<small>${vxRoleName[r.role] || ''}</small></span><span class="vx-adm-pills">${vxAdmPills(r)}</span></button>
      ${open ? `<div class="vx-adm-detail"><dl><div><dt>출석률</dt><dd>${r.rate === undefined ? '-' : Math.round(r.rate) + '%'}</dd></div><div><dt>마지막 접속</dt><dd>${vxAgo(r.days)}</dd></div><div><dt>가입</dt><dd>${r.m.joinDate ? V.esc(r.m.joinDate.slice(2, 7).replace('-', '.')) : '-'}</dd></div></dl><div class="vx-adm-acts">${vxAdmActs(r)}</div></div>` : ''}
    </div>`;
  }).join('') || '<p class="vx-adm-empty">해당하는 회원이 없어요.</p>';
  return `<div class="vx-adm-chips" data-noswipe>${chips}</div><section class="v2-card vx-adm-mlist" aria-label="회원 목록">${list}</section>
    <p class="vx-adm-ts" style="margin:8px 4px 0">이름을 누르면 그 자리에서 펼쳐져요.</p>`;
}
function vxAdmMembersHTML() {
  const V = window.__vega;
  return `<div class="vx-adm-title"><h1>회원 <span class="vx-adm-ts" style="font-size:15px">${V.sampleData.members.length}명</span></h1>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="v2-btn is-sm" onclick="memberExcelDownload()">엑셀 받기</button><button type="button" class="v2-btn is-sm" onclick="document.getElementById('memberExcelInput').click()">엑셀 올리기</button><button type="button" class="v2-btn is-red is-sm vx-adm-pconly" onclick="openAddMemberModal()">회원 추가</button></div></div>
    <label class="vx-adm-search"><span class="sr-only">회원 찾기</span>${vxAdmIco('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>', 18)}<input type="search" id="vxAdmQ" placeholder="이름 · 초성 · 배번으로 찾기" autocomplete="off" value="${V.esc(vxAdmQ)}" oninput="vxAdmSearch(this, event)" oncompositionend="vxAdmSearch(this)"></label>
    <div id="vxAdmList">${vxAdmListHTML()}</div>
    <button type="button" class="vx-adm-fab" onclick="openAddMemberModal()">${vxAdmIco('<path d="M12 5v14M5 12h14"/>', 20)}회원 추가</button>`;
}
const vxAdmRelist = () => { const el = document.getElementById('vxAdmList'); if (el) el.innerHTML = vxAdmListHTML(); };
window.vxAdmSearch = (el, e) => { if (e && e.isComposing) { vxAdmQ = el.value; return; } vxAdmQ = el.value; vxAdmRelist(); };
window.vxAdmFilter = (id) => { vxAdmF = id; vxAdmRelist(); };
window.vxAdmRow = (name) => { vxAdmOpenRow = vxAdmOpenRow === name ? '' : name; vxAdmRelist(); };
window.vxAdmCopyOne = async (name) => {
  const V = window.__vega;
  const text = `${name}님, 순천 VEGA 앱에서 투표 알림을 켜 주세요 🙏\n앱 → 나의 정보 → 투표 알림 받기\n정기운동 날 투표를 안 했을 때만 알려 드려요.`;
  try { await navigator.clipboard.writeText(text); V.showToast('안내 문구를 복사했어요', 2500); } catch (e) { vxPrompt('아래 문구를 복사해 주세요', text); }
};

/* ---------- 카드 배치 ---------- */
function vxAdmLayout(root, cards) {
  if (!vxAdmIsOn()) return;
  const keyOf = (el) => el.dataset.vxKey || (el.querySelector('[data-vx-key]') || { dataset: {} }).dataset.vxKey || '';
  const head = root.firstElementChild;
  if (head && head.classList.contains('v2-plate')) head.classList.add('vx-adm-hide');
  /* 예전 묶음(.v2-group)이 남아 있으면 풀어서 카드만 남김 */
  root.querySelectorAll(':scope > .v2-group, :scope > .v2-gbox, :scope > .v2-glabel, #vxAdminNav').forEach(x => { if (x.id === 'vxAdminNav' || x.classList.contains('v2-glabel')) x.remove(); });
  /* 전용 화면 자리 */
  let dash = document.getElementById('vxAdmDash');
  if (!dash || dash.parentElement !== root) { dash = document.createElement('div'); dash.id = 'vxAdmDash'; dash.className = 'vx-adm-view'; root.insertBefore(dash, head ? head.nextSibling : root.firstChild); }
  let moreBox = root.querySelector(':scope > .vx-adm-more');
  if (!moreBox) { moreBox = document.createElement('section'); moreBox.className = 'v2-group vx-adm-more'; moreBox.innerHTML = '<div class="v2-gbox"></div>'; root.appendChild(moreBox); }
  const box = moreBox.firstElementChild;
  const sec = vxAdmSec;
  cards.forEach(el => {
    const k = keyOf(el); if (!k) return;
    const s = vxAdmSecOf(k);
    if (s === 'more') { if (el.parentElement !== box) box.appendChild(el); }
    else if (el.parentElement !== root || el.compareDocumentPosition(moreBox) & Node.DOCUMENT_POSITION_PRECEDING) root.insertBefore(el, moreBox);
    el.classList.toggle('vx-adm-hide', s !== sec);
  });
  /* 같은 화면 안 카드 순서 */
  const order = (VX_ADM_SECS.find(x => x.id === sec) || {}).cards || [];
  const mine = cards.filter(el => vxAdmSecOf(keyOf(el)) === sec && sec !== 'more');
  mine.sort((a, b) => { const ia = order.findIndex(c => keyOf(a).startsWith(c)), ib = order.findIndex(c => keyOf(b).startsWith(c)); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
  /* 순서가 다를 때만 옮김 (옮기면 화면 감시가 다시 돌기 때문) */
  const now = [...root.children].filter(el => mine.includes(el));
  if (now.some((el, i) => el !== mine[i])) mine.forEach(el => root.insertBefore(el, moreBox));
  const mo = VX_ADM_SECS[4].cards, mk = (el) => { const i = mo.findIndex(c => keyOf(el).startsWith(c)); return i < 0 ? 99 : i; };
  const mcur = [...box.children], msorted = [...mcur].sort((a, b) => mk(a) - mk(b));
  if (mcur.some((el, i) => el !== msorted[i])) msorted.forEach(el => box.appendChild(el));
  moreBox.classList.toggle('vx-adm-hide', sec !== 'more');
  const html = sec === 'home' ? vxAdmDashHTML() : sec === 'members' ? vxAdmMembersHTML() : sec === 'more' ? `<div class="vx-adm-title"><h1>${vxAdmPC() ? '기록 · 소통 · 앱' : '더보기'}</h1></div>` : `<div class="vx-adm-title"><h1>${(VX_ADM_SECS.find(x => x.id === sec) || {}).name || ''}</h1></div>`;
  if (dash.dataset.h !== html) {
    const q = document.activeElement && document.activeElement.id === 'vxAdmQ';
    if (q) return;   /* 검색어 입력 중에는 다시 그리지 않음 */
    dash.dataset.h = html; dash.innerHTML = html;
    if (sec === 'members' && dash.querySelector('.vx-adm-fab')) {
      /* 회원 표(비밀번호)는 맨 아래로 */
    }
  }
  root.classList.add('vx-adm-root');
}


/* =====================================================================
   index.html 에서 옮겨 온 임원진 기능 (회원 · 일정 · 엑셀 · 건의사항)
   ===================================================================== */
{
  const { db, sampleData, showToast, getTodayString, sortMembers, bumpMembers, roleLabels } = V;
  const escH = V.esc;
    /* ==================== [추가] 회원 명단 엑셀로 받기 · 올리기 ==================== */
    const XL_COLS = ['이름', '역할', '배번', '가입일', '비밀번호'];
    const XL_ROLE_IN = { '임원진': 'admin', '임원': 'admin', '운영진': 'admin', 'admin': 'admin', '정회원': 'member', '일반회원': 'member', '회원': 'member', '일반': 'member', 'member': 'member', '준회원': 'associate', 'associate': 'associate', '쉼회원': 'rest', '휴식': 'rest', '쉼': 'rest', 'rest': 'rest', '명예회원': 'honorary', '명예': 'honorary', 'honorary': 'honorary', '코치': 'coach', 'coach': 'coach' };
    let xlPending = null;
    const xlLib = () => import(`./vega-xlsx.js?v=${window.VEGA_V}`);
    function xlDate(v) {
      if (v && typeof v === 'object' && 'n' in v) {   /* 엑셀 날짜 숫자 → 2026-08-09 */
        const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v.n) * 86400000);
        return isNaN(d) ? '' : d.toISOString().slice(0, 10);
      }
      const t = String(v || '').trim();
      if (!t) return '';
      const m = /^(\d{4})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})/.exec(t);
      return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null;   /* null = 알아볼 수 없는 날짜 */
    }
    const xlText = (v) => (v && typeof v === 'object' && 'n' in v) ? String(v.n) : String(v == null ? '' : v).trim();

    window.memberExcelDownload = async () => {
      if (!V.user() || V.user().role !== 'admin') return;
      try {
        const [{ writeXlsx }, pw] = await Promise.all([xlLib(), V.loadMemberPw()]);   /* 비밀번호는 휴대폰에 저장하지 않아서 이때 받아 와요 */
        const rows = [XL_COLS, ...sortMembers(sampleData.members).map(m => [m.name, roleLabels[m.role] || '정회원', m.number != null ? String(m.number) : '', m.joinDate || '', pw[m.id] || '0000'])];
        const blob = writeXlsx(rows, { sheet: '회원명단', widths: [14, 10, 8, 14, 10] });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `VEGA_회원명단_${getTodayString().replace(/-/g, '')}.xlsx`;
        document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        showToast(`회원 ${rows.length - 1}명을 엑셀로 받았어요`);
      } catch (e) { console.error(e); alert('엑셀 파일을 만들지 못했어요. 다시 시도해 주세요.'); }
    };

    window.memberExcelUpload = async (input) => {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file || !V.user() || V.user().role !== 'admin') return;
      let rows, pw;
      try {
        pw = await V.loadMemberPw(true);
      } catch (e) { console.error(e); return alert('회원 정보를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.'); }
      try {
        const lib = await xlLib();
        rows = /\.csv$/i.test(file.name) ? await lib.readCsv(file) : await lib.readXlsx(file);
      } catch (e) {
        console.error(e);
        return alert(e && e.message === 'NO_DECOMPRESS' ? '이 브라우저에서는 엑셀 파일을 읽을 수 없어요. 크롬이나 최신 사파리에서 해 주세요.' : '파일을 읽지 못했어요. "엑셀로 받기"로 받은 파일 형식(xlsx)인지 확인해 주세요.');
      }
      /* 제목줄 찾기: '이름' 칸이 있는 줄 */
      const hi = rows.findIndex(r => r.some(c => xlText(c) === '이름'));
      if (hi < 0) return alert('첫 줄에 "이름" 제목이 있어야 해요. "엑셀로 받기"로 받은 양식을 써 주세요.');
      const head = rows[hi].map(xlText);
      const col = (name) => head.indexOf(name);
      const ci = { name: col('이름'), role: col('역할'), number: col('배번'), join: col('가입일'), pass: col('비밀번호') };
      const adds = [], changes = [], same = [], errors = [], seen = new Set();
      rows.slice(hi + 1).forEach((r, k) => {
        const line = hi + k + 2;
        const name = xlText(r[ci.name]);
        if (!name) { if (r.some(c => xlText(c))) errors.push(`${line}줄: 이름이 비어 있어요`); return; }
        if (/[\/.#$\[\]]/.test(name)) { errors.push(`${line}줄 ${name}: 이름에 / . # $ [ ] 는 쓸 수 없어요`); return; }
        if (seen.has(name)) { errors.push(`${line}줄 ${name}: 같은 이름이 두 번 있어요`); return; }
        seen.add(name);
        const ex = sampleData.members.find(m => m.name === name);
        const roleTxt = ci.role >= 0 ? xlText(r[ci.role]) : '';
        const role = roleTxt ? XL_ROLE_IN[roleTxt] : (ex ? ex.role : 'member');
        if (!role) { errors.push(`${line}줄 ${name}: 역할 "${roleTxt}"을 모르겠어요 (임원진 · 정회원 · 준회원 · 쉼회원 · 명예회원 · 코치)`); return; }
        const number = ci.number >= 0 ? xlText(r[ci.number]) : (ex && ex.number != null ? String(ex.number) : '');
        const join = ci.join >= 0 ? xlDate(r[ci.join]) : (ex ? ex.joinDate || '' : '');
        if (join === null) { errors.push(`${line}줄 ${name}: 가입일 "${xlText(r[ci.join])}"을 알아볼 수 없어요 (예: 2026-08-09)`); return; }
        let pass = ci.pass >= 0 ? xlText(r[ci.pass]) : '';
        if (/^\d{1,3}$/.test(pass)) pass = pass.padStart(4, '0');   /* 엑셀이 0000 → 0 으로 바꾼 경우 */
        if (pass && !/^\d{4}$/.test(pass)) { errors.push(`${line}줄 ${name}: 비밀번호는 숫자 4자리여야 해요`); return; }
        const data = { name, role, number, joinDate: join };
        if (!ex) { data.password = pass || '0000'; adds.push(data); return; }
        if (pass && pass !== (pw[ex.id] || '0000')) data.password = pass;
        const diff = [];
        if (role !== ex.role) diff.push(`역할 ${roleLabels[ex.role] || ex.role} → ${roleLabels[role]}`);
        if (number !== (ex.number != null ? String(ex.number) : '')) diff.push(`배번 ${ex.number || '-'} → ${number || '-'}`);
        if (join !== (ex.joinDate || '')) diff.push(`가입일 ${ex.joinDate || '-'} → ${join || '-'}`);
        if (data.password) diff.push('비밀번호 변경');
        if (diff.length) changes.push({ id: ex.id, data, diff }); else same.push(name);
      });
      xlPending = { adds, changes };
      xlShowPreview(adds, changes, same, errors, file.name);
    };

    function xlShowPreview(adds, changes, same, errors, fname) {
      let m = document.getElementById('xlPreview');
      if (!m) { m = document.createElement('div'); m.id = 'xlPreview'; m.className = 'fixed inset-0 bg-black/60 z-[90] flex items-center justify-center p-3'; document.body.appendChild(m); }
      const li = (t) => `<li>${escH(t)}</li>`;
      const total = adds.length + changes.length;
      m.innerHTML = `<div class="v2-card w-full max-w-md max-h-[86vh] overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="xlT" style="padding:20px">
        <h3 id="xlT" class="v2-h" style="font-size:20px">엑셀 올리기 확인</h3>
        <p class="text-xs v2-mut mt-1 mb-3">${escH(fname)}</p>
        <div class="v2-duo" style="grid-template-columns:repeat(3,minmax(0,1fr))">
          <div><p>새로 추가</p><span class="v2-num" style="color:#D91920">${adds.length}<small>명</small></span></div>
          <div><p>바뀜</p><span class="v2-num">${changes.length}<small>명</small></span></div>
          <div><p>그대로</p><span class="v2-num v2-mut">${same.length}<small>명</small></span></div>
        </div>
        ${adds.length ? `<p class="v2-llab" style="margin:14px 0 6px">새로 추가</p><ul class="v2-xllist">${adds.map(a => li(`${a.name} · ${roleLabels[a.role]}${a.number ? ' · ' + a.number + '번' : ''}${a.joinDate ? ' · ' + a.joinDate : ''} · 비밀번호 ${a.password}`)).join('')}</ul>` : ''}
        ${changes.length ? `<p class="v2-llab" style="margin:14px 0 6px">바뀌는 회원</p><ul class="v2-xllist">${changes.map(c => li(`${c.data.name}: ${c.diff.join(', ')}`)).join('')}</ul>` : ''}
        ${errors.length ? `<p class="v2-llab" style="margin:14px 0 6px;color:var(--vg-red-text)">반영하지 않는 줄 ${errors.length}개</p><ul class="v2-xllist is-err">${errors.map(li).join('')}</ul>` : ''}
        <p class="text-xs v2-mut mt-3 mb-0">파일에 없는 회원은 지우지 않고 그대로 둬요. 이름은 바꿀 수 없어요 (다른 이름은 새 회원으로 추가돼요).</p>
        <div class="grid grid-cols-2 gap-2 mt-4">
          <button type="button" onclick="window.xlClose()" class="v2-btn">취소</button>
          <button type="button" id="xlApplyBtn" onclick="window.xlApply()" class="v2-btn is-red" ${total ? '' : 'disabled style="opacity:.5"'}>${total ? `${total}명 반영하기` : '바뀐 내용 없음'}</button>
        </div>
      </div>`;
      m.classList.remove('hidden');
    }
    window.xlClose = () => { const m = document.getElementById('xlPreview'); if (m) m.remove(); xlPending = null; };
    window.xlApply = async () => {
      if (!xlPending) return;
      const btn = document.getElementById('xlApplyBtn'); if (btn) { btn.disabled = true; btn.textContent = '반영하는 중…'; }
      const { adds, changes } = xlPending;
      let ok = 0, fail = 0;
      for (const a of adds) { try { await setDoc(doc(db, "members", a.name), a); ok++; } catch (e) { console.error(e); fail++; } }
      for (const c of changes) { try { await setDoc(doc(db, "members", c.id), c.data, { merge: true }); ok++; } catch (e) { console.error(e); fail++; } }
      if (ok) bumpMembers();
      window.xlClose();
      if (fail) alert(`${ok}명 반영했고, ${fail}명은 저장에 실패했어요. 인터넷 연결을 확인하고 다시 올려 주세요.`);
      else showToast(`회원 ${ok}명을 반영했어요`);
    };

    window.handleCreateMember = async (e) => {
      e.preventDefault();
      const name = document.getElementById('addMemberName').value.trim();
      const role = document.getElementById('addMemberRole').value;
      const pass = document.getElementById('addMemberPassword').value.trim();
      if (!name) return alert('이름을 입력해 주세요.');
      if (/[\/.#$\[\]]/.test(name)) return alert('이름에 / . # $ [ ] 는 쓸 수 없어요.');
      if (!/^\d{4}$/.test(pass)) return alert('비밀번호는 숫자 4자리여야 해요.');
      if (sampleData.members.some(m => m.name === name)) return alert('이미 같은 이름의 회원이 있어요.');

      try {
        await setDoc(doc(db, "members", name), { name, role, password: pass, joinDate: document.getElementById('addMemberJoinDate').value || '', number: (document.getElementById('addMemberNumber').value || '').trim() }); bumpMembers();
      } catch (err) { console.error(err); return alert('회원을 등록하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.'); }
      alert('새 회원이 등록되었습니다.');
      window.closeAddMemberModal();
    };

    window.openEditMemberModal = (id, name, role) => {
      document.getElementById('editMemberDocId').value = id;
      document.getElementById('editMemberName').value = name;
      document.getElementById('editMemberRole').value = role;
      const _jm = sampleData.members.find(m => String(m.id) === String(id));
      document.getElementById('editMemberJoinDate').value = (_jm && _jm.joinDate) || '';
      document.getElementById('editMemberNumber').value = (_jm && _jm.number != null) ? _jm.number : '';
      document.getElementById('editMemberModal').classList.remove('hidden');
    };
    window.closeEditMemberModal = () => document.getElementById('editMemberModal').classList.add('hidden');

    window.handleSaveEditMember = async (e) => {
      e.preventDefault();
      const id = document.getElementById('editMemberDocId').value;
      const name = document.getElementById('editMemberName').value.trim();
      const role = document.getElementById('editMemberRole').value;

      await setDoc(doc(db, "members", id), { name, role, joinDate: document.getElementById('editMemberJoinDate').value || '', number: (document.getElementById('editMemberNumber').value || '').trim() }, { merge: true }); bumpMembers();
      alert('회원 정보가 수정되었습니다.');
      window.closeEditMemberModal();
    };

    /* [수정] 회원 비밀번호 초기화 (임원진 전용) - 초기 비밀번호 0000으로 되돌림.
       초기화된 회원은 다음 로그인 시 비밀번호 변경 창이 강제로 표시됩니다. */
    window.handleResetPassword = async (name) => {
      if (!V.user() || V.user().role !== 'admin') return alert('비밀번호 초기화는 임원진만 가능합니다.');
      if (!await vxConfirm(`'${name}' 회원의 비밀번호를 초기값(0000)으로 초기화하시겠습니까?`)) return;

      const member = sampleData.members.find(m => m.name === name);
      const docId = member ? member.id : name;

      try {
        await setDoc(doc(db, "members", String(docId)), { password: "0000" }, { merge: true });
        bumpMembers();
        alert(`'${name}' 회원의 비밀번호가 0000으로 초기화되었습니다.\n다음 로그인 시 새 비밀번호로 변경해야 합니다.`);
      } catch (err) {
        console.error(err);
        alert('비밀번호 초기화 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      }
    };

    window.handleDeleteMember = async (id) => {
      if(await vxConfirm('이 회원을 삭제하시겠습니까?')) {
        await deleteDoc(doc(db, "members", id));
        bumpMembers();
        alert('삭제되었습니다.');
      }
    };

    /* 1. 일정 추가 및 수정 모달 열기 구현 */
    window.openAddEventModal = () => {
      if (!V.user() || V.user().role !== 'admin') return alert('일정 등록은 임원진만 가능합니다.');
      document.getElementById('editEventId').value = '';
      document.getElementById('eventModalTitle').innerText = '📅 새 일정 추가';
      document.getElementById('newEventTitle').value = '';
      document.getElementById('newEventDate').value = getTodayString();
      document.getElementById('newEventTime').value = '19:30';
      document.getElementById('newEventLocation').value = '순천 조례초';
      document.getElementById('newEventDesc').value = '';
      document.getElementById('newEventCategory').value = 'regular';
      document.getElementById('eventSubmitBtn').innerText = '일정 등록';
      document.getElementById('addEventModal').classList.remove('hidden');
    };

    window.openEditEventModal = (eventId) => {
      if (!V.user() || V.user().role !== 'admin') return alert('일정 수정은 임원진만 가능합니다.');
      const evt = sampleData.events.find(e => String(e.id) === String(eventId));
      if(!evt) return;

      document.getElementById('editEventId').value = evt.id;
      document.getElementById('eventModalTitle').innerText = '✏️ 일정 수정';
      document.getElementById('newEventTitle').value = evt.title || '';
      document.getElementById('newEventDate').value = evt.date || getTodayString();
      document.getElementById('newEventTime').value = evt.time || '19:30';
      document.getElementById('newEventLocation').value = evt.location || '';
      document.getElementById('newEventDesc').value = evt.description || '';
      document.getElementById('newEventCategory').value = evt.type || 'regular';
      document.getElementById('eventSubmitBtn').innerText = '수정 완료';
      document.getElementById('addEventModal').classList.remove('hidden');
    };

    window.closeAddEventModal = () => document.getElementById('addEventModal').classList.add('hidden');

    window.handleCreateEvent = async (e) => {
      e.preventDefault();
      if (!V.user() || V.user().role !== 'admin') return alert('일정 저장은 임원진만 가능합니다.');

      const editId = document.getElementById('editEventId').value;
      const title = document.getElementById('newEventTitle').value.trim();
      const date = document.getElementById('newEventDate').value;
      const time = document.getElementById('newEventTime').value;
      const location = document.getElementById('newEventLocation').value.trim();
      const desc = document.getElementById('newEventDesc').value.trim();
      const type = document.getElementById('newEventCategory').value;

      const eventData = {
        title: title,
        date: date,
        time: time,
        location: location,
        description: desc,
        type: type
      };

      if (editId) {
        await setDoc(doc(db, "events", String(editId)), eventData, { merge: true });
        alert('일정이 성공적으로 수정되었습니다.');
      } else {
        await addDoc(collection(db, "events"), eventData);
        alert('새 일정이 추가되었습니다.');
      }

      window.closeAddEventModal();
    };

    window.handleDeleteEvent = async (id) => {
      if(await vxConfirm('이 일정을 삭제하시겠습니까?')) {
        await deleteDoc(doc(db, "events", String(id)));
        alert('삭제되었습니다.');
      }
    };

    window.deleteSuggestion = async (id) => {
      if(await vxConfirm('건의사항을 삭제하시겠습니까?')) {
        await deleteDoc(doc(db, "suggestions", String(id)));
        alert('삭제되었습니다.');
      }
    };
  
}

window.vxEnhanceAdmin = vxEnhanceAdmin;
/* 불러온 즉시 지금 화면에 반영 */
window.vxEnhance(); vxAdmSync('');

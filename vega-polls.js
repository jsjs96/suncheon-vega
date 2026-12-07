/* VEGA 투표 모듈: 일정 참가 투표(대회·친선전·회식·기타) + 자유 투표
   - 일정 참가 투표: 운영진만 만들 수 있어요. 일정 상세 창에 참가·불참·미정 버튼이 나와요.
   - 자유 투표: 모든 회원이 만들 수 있어요. 선택지 2~8개, 여러 개 고르기, 이름 공개, 마감일.
   - 데이터: Firestore 'polls' 컬렉션. 문서 하나 = 투표 하나.
     { kind: 'event'|'free', title, desc, options[], multi, showNames, date(마감일 YYYY-MM-DD),
       eventId, createdBy, createdAt, closed, votes: { 이름: [고른 선택지] } }
   [읽기 절약] 마감일이 7일 안 지난 투표만 실시간으로 받아요 (보통 1~5개 문서).
   지난 투표는 '지난 투표 보기'를 눌렀을 때만 한 번 받아요. */
import { collection, onSnapshot, doc, addDoc, updateDoc, deleteDoc, getDocs, query, where, orderBy, limit, deleteField, FieldPath } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";
const V = window.__vega, db = V.db, S = V.sampleData;
const U = () => V.user();
const esc = (s) => V.esc(s);
const dstr = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dayShift = (base, n) => { const d = base ? new Date(base + 'T00:00:00') : new Date(); d.setDate(d.getDate() + n); return dstr(d); };
const today = () => V.getTodayString();
const md = (s) => { if (!s) return ''; const d = new Date(s + 'T00:00:00'); return `${d.getMonth() + 1}/${d.getDate()}(${'일월화수목금토'[d.getDay()]})`; };
const isAdmin = () => !!(U() && U().role === 'admin');
const EVT_OPTS = ['참가', '불참', '미정'];
const TYPE_NAME = { match: '대회', friendly: '친선전', dinner: '회식', etc: '기타', regular: '정기운동' };
const KEEP_DAYS = 7;

let polls = [], pastPolls = null, pollsReady = false;
const isOpen = (p) => !p.closed && String(p.date || '') >= today();
const canManage = (p) => !!U() && (isAdmin() || (p.kind === 'free' && p.createdBy === U().name));
const myPick = (p) => { const u = U(); const v = u && p.votes ? p.votes[u.name] : null; return Array.isArray(v) ? v : (v ? [v] : []); };
const voters = () => (S.members || []).filter(m => m.role === 'admin' || m.role === 'member');
const evOf = (p) => p.eventId ? (S.events || []).find(e => String(e.id) === String(p.eventId)) : null;
const pollOfEvent = (id) => [...polls, ...(pastPolls || [])].find(p => p.kind === 'event' && String(p.eventId) === String(id));
const findPoll = (id) => polls.find(p => p.id === id) || (pastPolls || []).find(p => p.id === id);
const tally = (p) => { const c = {}; (p.options || []).forEach(o => { c[o] = []; }); Object.entries(p.votes || {}).forEach(([n, v]) => (Array.isArray(v) ? v : [v]).forEach(o => { if (c[o]) c[o].push(n); })); return c; };
const notVoted = (p) => voters().filter(m => !myPickOf(p, m.name).length).map(m => m.name);
const myPickOf = (p, n) => { const v = p.votes ? p.votes[n] : null; return Array.isArray(v) ? v : (v ? [v] : []); };
const needMe = (p) => { const u = U(); return !!(u && (u.role === 'admin' || u.role === 'member') && isOpen(p) && !myPick(p).length); };

onSnapshot(query(collection(db, 'polls'), where('date', '>=', dayShift(null, -KEEP_DAYS))), (s) => {
  polls = s.docs.map(d => ({ id: d.id, ...d.data() }));
  pollsReady = true;
  paintAll();
}, (e) => console.warn('투표 불러오기 실패', e));

/* ---------- 스타일 (다크 모드 변수 사용) ---------- */
const st = document.createElement('style');
st.textContent = `
.vp-card{background:var(--vg-surface,#fff);border:1px solid var(--vg-line,#e3e3e6);border-radius:1rem;padding:14px;margin-bottom:1.25rem;color:var(--vg-text,#111113)}
.vp-card.is-need{border:2px solid #FFB61E}
.vp-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
.vp-h{margin:0;font-size:15px;font-weight:900;display:flex;align-items:center;gap:6px}
.vp-pill{font-size:11px;font-weight:900;background:#FFB61E;color:#111113;border-radius:999px;padding:3px 9px;white-space:nowrap}
.vp-row{display:flex;gap:10px;align-items:center;width:100%;text-align:left;padding:11px 10px;border-radius:12px;border:1px solid var(--vg-line,#e3e3e6);background:transparent;color:inherit;margin-bottom:8px;min-height:56px}
.vp-row.is-need{background:rgba(255,182,30,.12);border-color:#FFB61E}
.vp-row.is-done{opacity:.7}
.vp-tag{flex:none;font-size:10px;font-weight:900;border-radius:6px;padding:3px 6px;background:#111113;color:#fff}
html.dark .vp-tag{background:#3f3f46}
html .vp-tag.t-match{background:#FFB61E;color:#111113}html .vp-tag.t-friendly{background:#3f3f46;color:#fff}html .vp-tag.t-dinner{background:#71717a;color:#fff}html .vp-tag.t-end{background:var(--vg-line,#e3e3e6);color:var(--vg-text,#111113)}
.vp-main{flex:1;min-width:0}.vp-t{display:block;font-size:14px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vp-s{display:block;font-size:11px;color:var(--vg-faint,#6f6f78);margin-top:2px}
.vp-act{flex:none;font-size:11px;font-weight:700;color:var(--vg-faint,#6f6f78);max-width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vp-act.is-go{color:#D91920;font-weight:900}
.vp-foot{display:flex;gap:8px;margin-top:4px}
.vp-btn{flex:1;min-height:44px;border-radius:12px;border:1px solid var(--vg-line-2,#d0d0d5);background:transparent;color:var(--vg-text,#111113);font-weight:700;font-size:13px}
.vp-btn.is-red{background:#D91920;border-color:#D91920;color:#fff;font-weight:900}
.vp-btn.is-ink{background:#111113;border-color:#111113;color:#fff}
html.dark .vp-btn.is-ink{background:#f4f4f5;border-color:#f4f4f5;color:#111113}
.vp-btn.is-line-red{border-color:#D91920;color:#D91920}
.vp-staff{border:1px dashed var(--vg-line-2,#d0d0d5);border-radius:12px;padding:10px;margin-top:12px}
.vp-staff>p{margin:0 0 8px;font-size:11px;font-weight:900;color:var(--vg-faint,#6f6f78)}
.vp-modal{position:fixed;inset:0;z-index:60;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:12px}
.vp-sheet{background:var(--vg-surface,#fff);color:var(--vg-text,#111113);border-radius:18px;padding:16px;width:100%;max-width:400px;max-height:92vh;overflow-y:auto}
.vp-x{border:0;background:transparent;font-size:22px;color:var(--vg-faint,#6f6f78);width:44px;height:36px}
.vp-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.vp-chip{font-size:11px;font-weight:700;border:1px solid var(--vg-line-2,#d0d0d5);border-radius:999px;padding:2px 8px}
.vp-chip.is-y{background:rgba(255,182,30,.15);border-color:#FFB61E}
.vp-opt{display:flex;flex-direction:column;gap:6px;width:100%;text-align:left;border:1px solid var(--vg-line,#e3e3e6);background:transparent;color:inherit;border-radius:12px;padding:10px 12px;margin-bottom:8px}
.vp-opt.is-on{border:2px solid #D91920}
.vp-opt-top{display:flex;justify-content:space-between;width:100%;font-size:14px;font-weight:700;gap:8px}
.vp-bar{display:block;height:8px;border-radius:4px;background:var(--vg-surface-3,#e8e8ea);width:100%}
.vp-bar>span{display:block;height:8px;border-radius:4px;background:#111113}
html.dark .vp-bar>span{background:#a1a1aa}
.vp-opt.is-on .vp-bar>span{background:#D91920}
.vp-names{font-size:11px;color:var(--vg-faint,#6f6f78);line-height:1.5}
.vp-note{margin:0 0 10px;font-size:12px;background:var(--vg-surface-2,#f5f5f6);border-radius:10px;padding:8px 10px}
.vp-field{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;margin-bottom:10px}
.vp-in{min-height:42px;border:1px solid var(--vg-line-2,#d0d0d5);border-radius:10px;padding:0 10px;font-size:14px;background:var(--vg-surface,#fff);color:var(--vg-text,#111113);width:100%;box-sizing:border-box}
.vp-seg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;background:var(--vg-surface-3,#e8e8ea);border-radius:12px;padding:4px;margin-bottom:10px}
.vp-seg button{min-height:40px;border:0;border-radius:9px;background:transparent;color:var(--vg-faint,#6f6f78);font-weight:700;font-size:13px}
.vp-seg button.is-on{background:#111113;color:#fff;font-weight:900}
.vp-chk{display:flex;align-items:center;gap:8px;font-size:13px;min-height:36px}
.vp-chk input{width:18px;height:18px;accent-color:#D91920}
.vp-evt{margin:12px 0}
`;
document.head.appendChild(st);

/* ---------- 홈: 진행 중인 투표 카드 ---------- */
function rowHTML(p) {
  const ev = evOf(p), open = isOpen(p), need = needMe(p), mine = myPick(p);
  const tagCls = !open ? 't-end' : (p.kind === 'event' && ev ? 't-' + ev.type : '');
  const tag = !open ? '마감' : (p.kind === 'event' ? (TYPE_NAME[ev && ev.type] || '일정') : '투표');
  const t = tally(p);
  const cnt = Object.values(p.votes || {}).filter(v => (Array.isArray(v) ? v.length : !!v)).length;
  const sub = p.kind === 'event'
    ? `${ev ? md(ev.date) + ' · ' : ''}참가 ${(t['참가'] || []).length}명 · ${open ? '마감 ' + md(p.date) : '마감됨'}`
    : `${cnt}명 참여 · ${open ? '마감 ' + md(p.date) : '마감됨'}`;
  const act = need ? '<span class="vp-act is-go">투표하기</span>' : (mine.length ? `<span class="vp-act">내 선택: ${esc(mine.join(', '))}</span>` : (open ? '<span class="vp-act">보기</span>' : '<span class="vp-act">결과 보기</span>'));
  return `<button class="vp-row ${need ? 'is-need' : ''} ${open ? '' : 'is-done'}" onclick="vpOpen('${p.id}')">
    <span class="vp-tag ${tagCls}">${tag}</span>
    <span class="vp-main"><span class="vp-t">${esc(p.title)}</span><span class="vp-s">${sub}</span></span>${act}</button>`;
}
function homeCardHTML() {
  const list = polls.slice().sort((a, b) => (isOpen(b) - isOpen(a)) || String(a.date).localeCompare(String(b.date)));
  const need = list.filter(needMe).length;
  return `<section id="vpHome" class="vp-card ${need ? 'is-need' : ''}" aria-label="진행 중인 투표">
    <div class="vp-head"><h2 class="vp-h"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D91920" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/></svg>진행 중인 투표</h2>
      ${need ? `<span class="vp-pill">안 한 투표 ${need}</span>` : ''}</div>
    ${list.length ? list.map(rowHTML).join('') : '<p class="vp-note">지금 진행 중인 투표가 없어요.</p>'}
    <div class="vp-foot">
      ${U() ? '<button class="vp-btn is-red" onclick="vpCreate()">+ 투표 만들기</button>' : ''}
      <button class="vp-btn" onclick="vpPast()">지난 투표 보기</button>
    </div>
  </section>`;
}
function injectHome() {
  if (V.tab() !== 'home') return;
  const app = document.getElementById('app'); if (!app) return;
  const anchor = app.querySelector('[data-pc="vote"]');
  let el = document.getElementById('vpHome');
  const html = homeCardHTML();
  if (el) { if (el.dataset.h !== String(html.length) + '|' + hash(html)) { el.outerHTML = html; tagHome(html); } return; }
  if (!pollsReady && !polls.length) return;
  if (anchor) anchor.insertAdjacentHTML('afterend', html);
  else { const root = app.firstElementChild; if (root) root.insertAdjacentHTML('afterbegin', html); }
  tagHome(html);
}
/* 같은 내용이면 다시 그리지 않음 (카드를 바꿔 끼우는 것 자체가 화면 변화 감지를 다시 부르므로) */
const hash = (t) => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h; };
const tagHome = (html) => { const el = document.getElementById('vpHome'); if (el) el.dataset.h = String(html.length) + '|' + hash(html); };
/* 홈이 새로 그려져 카드가 사라졌을 때만 다시 넣기 */
new MutationObserver(() => { if (!document.getElementById('vpHome')) injectHome(); }).observe(document.getElementById('app'), { childList: true });

/* ---------- 일정 상세 창: 참가 투표 ---------- */
let viewingEvent = null;
function eventBoxHTML(evt) {
  const p = pollOfEvent(evt.id);
  if (!p) {
    if (!isAdmin() || evt.type === 'regular' || V.isPast(evt)) return '';
    return `<div class="vp-evt"><button class="vp-btn is-ink" style="width:100%" onclick="vpEventPoll('${evt.id}')">참가 투표 받기</button></div>`;
  }
  const t = tally(p), open = isOpen(p), mine = myPick(p)[0] || '', u = U();
  const nv = notVoted(p);
  const need = needMe(p);
  return `<section class="vx-board vp-evt ${need ? 'vx-needvote' : ''}" aria-label="참가 투표">
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
      <h4 class="vx-board-title" style="font-size:20px">참가 투표</h4>
      <span style="font-size:11px;color:#FFB61E;font-weight:700">${open ? '마감 ' + md(p.date) : '마감됨'}</span></div>
    <div class="vx-stats" style="grid-template-columns:repeat(3,minmax(0,1fr))">
      <div class="vx-stat"><span class="vx-stat-n is-hot">${t['참가'].length}</span><span class="vx-stat-l">참가</span></div>
      <div class="vx-stat"><span class="vx-stat-n">${t['불참'].length}</span><span class="vx-stat-l">불참</span></div>
      <div class="vx-stat"><span class="vx-stat-n">${nv.length}</span><span class="vx-stat-l">미투표</span></div>
    </div>
    ${need ? `<p class="vx-board-nudge" style="margin-top:12px">아직 투표 안 하셨어요. 지금 ${t['참가'].length}명이 참가를 눌렀어요.</p>` : '<div style="height:12px"></div>'}
    ${u && open ? `<div class="vx-vote-row">${EVT_OPTS.map(o => `<button onclick="vpVote('${p.id}','${o}')" aria-pressed="${mine === o}" class="vx-vote-btn ${mine === o ? 'is-on is-' + ({ '참가': 'yes', '불참': 'no', '미정': 'maybe' })[o] : ''}">${o}</button>`).join('')}</div>`
      : (!u ? '<button onclick="window.openLoginModal()" class="vx-vote-btn is-on is-yes" style="width:100%">로그인하고 투표하기</button>' : '')}
    <div style="margin-top:12px;font-size:12px;line-height:1.7">
      ${EVT_OPTS.map(o => t[o].length ? `<p style="margin:0;color:#a1a1aa">${o} (${t[o].length})</p><p style="margin:0 0 6px;color:#e4e4e7">${t[o].map(esc).join(' · ')}</p>` : '').join('')}
    </div>
  </section>
  ${isAdmin() ? staffHTML(p) : ''}`;
}
function staffHTML(p) {
  return `<div class="vp-staff"><p>${isAdmin() ? '운영진' : '만든 사람'}에게만 보여요</p>
    <div style="display:flex;gap:8px">
      ${isOpen(p) ? `<button class="vp-btn is-ink" onclick="vpNudge('${p.id}')">독려 복사</button>` : ''}
      <button class="vp-btn is-line-red" onclick="vpClose('${p.id}', ${p.closed ? 'false' : 'true'})">${p.closed ? '다시 열기' : '지금 마감'}</button>
      <button class="vp-btn" onclick="vpDelete('${p.id}')">삭제</button>
    </div></div>`;
}
function paintEvent() {
  const m = document.getElementById('eventDetailModal');
  if (!viewingEvent || !m || m.classList.contains('hidden')) return;
  const evt = (S.events || []).find(e => String(e.id) === String(viewingEvent));
  let box = document.getElementById('vpEvtBox');
  if (!box) {
    const anchor = document.getElementById('eventDetailAdminActions'); if (!anchor) return;
    box = document.createElement('div'); box.id = 'vpEvtBox';
    anchor.parentNode.insertBefore(box, anchor);
    const sheet = anchor.parentNode; sheet.style.maxHeight = '92vh'; sheet.style.overflowY = 'auto';
  }
  box.innerHTML = evt ? eventBoxHTML(evt) : '';
}
const _detail = window.openEventDetail;
window.openEventDetail = (id) => { _detail(id); viewingEvent = id; paintEvent(); };
const _closeDetail = window.closeEventDetailModal;
window.closeEventDetailModal = () => { viewingEvent = null; if (_closeDetail) _closeDetail(); };

/* ---------- 투표 상세 창 (자유 투표 / 일정이 지워진 일정 투표) ---------- */
let viewingPoll = null;
function modal(id, inner) {
  let m = document.getElementById(id);
  if (!m) { m = document.createElement('div'); m.id = id; m.className = 'vp-modal'; m.addEventListener('click', (e) => { if (e.target === m) closeModal(id); }); document.body.appendChild(m); }
  m.innerHTML = `<div class="vp-sheet" role="dialog" aria-modal="true">${inner}</div>`;
  m.style.display = 'flex';
  return m;
}
function closeModal(id) { const m = document.getElementById(id); if (m) m.style.display = 'none'; if (id === 'vpPollModal') viewingPoll = null; }
window.vpCloseModal = closeModal;
function pollHTML(p) {
  const t = tally(p), open = isOpen(p), mine = myPick(p), u = U();
  const total = Math.max(1, ...Object.values(t).map(a => a.length));
  const cnt = Object.values(p.votes || {}).filter(v => (Array.isArray(v) ? v.length : !!v)).length;
  const nv = notVoted(p).length;
  const names = (arr) => !p.showNames ? '' : (arr.length ? `<span class="vp-names">${arr.slice(0, 6).map(esc).join(' · ')}${arr.length > 6 ? ` 외 ${arr.length - 6}명` : ''}</span>` : '');
  const ev = evOf(p);
  return `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--vg-line,#e3e3e6);padding-bottom:6px;margin-bottom:10px">
      <span class="vp-tag">${p.kind === 'event' ? '참가 투표' : '투표'}</span>
      <button class="vp-x" aria-label="닫기" onclick="vpCloseModal('vpPollModal')">×</button></div>
    <h3 style="margin:0;font-size:18px;font-weight:900;word-break:keep-all">${esc(p.title)}</h3>
    ${p.desc ? `<p style="margin:6px 0 0;font-size:13px;color:var(--vg-muted,#505058);white-space:pre-line">${esc(p.desc)}</p>` : ''}
    ${ev ? `<p style="margin:6px 0 0;font-size:12px;color:var(--vg-faint,#6f6f78)">${esc(ev.date)} ${esc(ev.time || '')} · ${esc(ev.location || '')}</p>` : ''}
    <div class="vp-chips">
      ${p.multi ? '<span class="vp-chip">여러 개 선택</span>' : '<span class="vp-chip">하나만 선택</span>'}
      <span class="vp-chip">${p.showNames ? '이름 공개' : '이름 비공개'}</span>
      <span class="vp-chip is-y">${open ? '마감 ' + md(p.date) : '마감됨'}</span>
      ${p.createdBy ? `<span class="vp-chip">만든 사람 ${esc(p.createdBy)}</span>` : ''}
    </div>
    <div style="margin-top:12px">
      ${(p.options || []).map((o, i) => {
        const on = mine.includes(o), n = t[o].length;
        const inner = `<span class="vp-opt-top"><span>${on ? '✓ ' : ''}${esc(o)}</span><span>${n}표</span></span>
          <span class="vp-bar"><span style="width:${Math.round(n / total * 100)}%"></span></span>${names(t[o])}`;
        return (u && open) ? `<button class="vp-opt ${on ? 'is-on' : ''}" aria-pressed="${on}" onclick="vpVote('${p.id}', ${i})">${inner}</button>`
          : `<div class="vp-opt ${on ? 'is-on' : ''}">${inner}</div>`;
      }).join('')}
    </div>
    <p class="vp-note">${cnt}명 참여${open ? ` · ${nv}명 아직 안 함` : ''}.${u && open ? ' 선택지를 다시 누르면 바꾸거나 취소할 수 있어요.' : ''}${!u ? ' 로그인하면 투표할 수 있어요.' : ''}</p>
    ${canManage(p) ? staffHTML(p) : ''}`;
}
function paintPoll() {
  if (!viewingPoll) return;
  const m = document.getElementById('vpPollModal');
  if (!m || m.style.display === 'none') return;
  const p = findPoll(viewingPoll);
  if (!p) { closeModal('vpPollModal'); return; }
  const y = m.firstElementChild ? m.firstElementChild.scrollTop : 0;
  m.firstElementChild.innerHTML = pollHTML(p);
  m.firstElementChild.scrollTop = y;
}
window.vpOpen = (id) => {
  const p = findPoll(id); if (!p) return;
  closeModal('vpPastModal');
  if (p.kind === 'event' && evOf(p)) return window.openEventDetail(p.eventId);
  viewingPoll = id; modal('vpPollModal', pollHTML(p));
};

/* ---------- 투표하기 ---------- */
window.vpVote = async (id, opt) => {
  const u = U(); if (!u) return window.openLoginModal && window.openLoginModal();
  const p = findPoll(id); if (!p) return;
  if (!isOpen(p)) return V.showToast('마감된 투표예요');
  const o = typeof opt === 'number' ? p.options[opt] : opt;
  let cur = myPick(p), next;
  if (p.kind === 'event') next = [o];
  else if (p.multi) next = cur.includes(o) ? cur.filter(x => x !== o) : [...cur, o];
  else next = cur.includes(o) ? [] : [o];
  const old = p.votes ? p.votes[u.name] : undefined;
  p.votes = { ...(p.votes || {}) };
  if (next.length) p.votes[u.name] = next; else delete p.votes[u.name];
  paintAll();
  try {
    await updateDoc(doc(db, 'polls', id), new FieldPath('votes', u.name), next.length ? next : deleteField());
    if (p.kind === 'event') V.showToast(`'${o}'(으)로 투표했어요`);
  } catch (e) {
    console.error(e);
    p.votes = { ...(p.votes || {}) }; if (old === undefined) delete p.votes[u.name]; else p.votes[u.name] = old;
    paintAll(); alert('투표를 저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
  }
};

/* ---------- 운영진·만든 사람: 독려 · 마감 · 삭제 ---------- */
window.vpNudge = async (id) => {
  const p = findPoll(id); if (!p) return;
  const nv = notVoted(p);
  if (!nv.length) return V.showToast('모두 투표했어요 👍');
  const text = `[VEGA 투표] ${p.title}\n마감 ${md(p.date)}까지 투표 부탁드려요!\n아직 안 하신 분: ${nv.join(', ')}\n${location.origin}${location.pathname}`;
  try { await navigator.clipboard.writeText(text); V.showToast('독려 문구를 복사했어요. 단톡방에 붙여 넣어 주세요'); }
  catch (e) { prompt('아래 문구를 복사해 주세요', text); }
};
window.vpClose = async (id, close) => {
  const p = findPoll(id); if (!p || !canManage(p)) return;
  if (!close && String(p.date) < today()) return alert('마감일이 지난 투표예요. 다시 열 수 없어요.');
  if (close && !confirm('이 투표를 지금 마감할까요? 마감하면 더 이상 투표할 수 없어요.')) return;
  try { await updateDoc(doc(db, 'polls', id), { closed: !!close }); p.closed = !!close; paintAll(); V.showToast(close ? '투표를 마감했어요' : '투표를 다시 열었어요'); }
  catch (e) { console.error(e); alert('저장하지 못했어요. 잠시 후 다시 시도해 주세요.'); }
};
window.vpDelete = async (id) => {
  const p = findPoll(id); if (!p || !canManage(p)) return;
  if (!confirm(`'${p.title}' 투표를 삭제할까요? 투표 결과도 함께 지워져요.`)) return;
  try {
    await deleteDoc(doc(db, 'polls', id));
    polls = polls.filter(x => x.id !== id); if (pastPolls) pastPolls = pastPolls.filter(x => x.id !== id);
    closeModal('vpPollModal'); paintAll(); V.showToast('투표를 삭제했어요');
  } catch (e) { console.error(e); alert('삭제하지 못했어요. 잠시 후 다시 시도해 주세요.'); }
};

/* ---------- 일정 참가 투표 만들기 (운영진) ---------- */
async function addEventPoll(evt, deadline) {
  if (pollOfEvent(evt.id)) return V.showToast('이미 참가 투표가 있어요');
  await addDoc(collection(db, 'polls'), {
    kind: 'event', eventId: String(evt.id), title: `${evt.title || TYPE_NAME[evt.type] || '일정'} 참가`, desc: '',
    options: EVT_OPTS, multi: false, showNames: true, date: deadline, closed: false,
    createdBy: U().name, createdAt: Date.now(), votes: {}
  });
}
const defaultDeadline = (evt) => { const d = dayShift(evt.date, -1); return d < today() ? evt.date : d; };
window.vpEventPoll = async (eventId) => {
  if (!isAdmin()) return;
  const evt = (S.events || []).find(e => String(e.id) === String(eventId)); if (!evt) return;
  const dl = prompt(`참가 투표 마감일을 적어 주세요 (예: ${defaultDeadline(evt)})\n마감일 밤 12시까지 투표할 수 있어요.`, defaultDeadline(evt));
  if (dl === null) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dl.trim())) return alert('마감일을 2026-12-20 같은 모양으로 적어 주세요.');
  try { await addEventPoll(evt, dl.trim()); V.showToast('참가 투표를 열었어요'); }
  catch (e) { console.error(e); alert('투표를 만들지 못했어요. 잠시 후 다시 시도해 주세요.'); }
};

/* ---------- 새 투표 만들기 창 ---------- */
let draft = null;
const evChoices = () => (S.events || []).filter(e => e.type !== 'regular' && !V.isPast(e) && !pollOfEvent(e.id)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
function createHTML() {
  const d = draft, admin = isAdmin(), evs = evChoices();
  const head = `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--vg-line,#e3e3e6);padding-bottom:6px;margin-bottom:12px">
      <h3 style="margin:0;font-size:16px;font-weight:900">새 투표 만들기</h3>
      <button class="vp-x" aria-label="닫기" onclick="vpCloseModal('vpCreateModal')">×</button></div>
    ${admin ? `<div class="vp-seg" role="group" aria-label="투표 종류">
      <button class="${d.kind === 'event' ? 'is-on' : ''}" aria-pressed="${d.kind === 'event'}" onclick="vpDraft('kind','event')">일정 참가 투표</button>
      <button class="${d.kind === 'free' ? 'is-on' : ''}" aria-pressed="${d.kind === 'free'}" onclick="vpDraft('kind','free')">자유 투표</button></div>` : ''}`;
  if (d.kind === 'event') {
    return head + `<p class="vp-note">대회·친선전·회식 같은 일정을 고르면 참가·불참·미정 투표가 만들어져요. 일정 상세 창에서 투표하고 명단을 볼 수 있어요.</p>
      ${evs.length ? `<label class="vp-field">일정
        <select id="vpEvSel" class="vp-in" onchange="vpDraft('eventId', this.value)">${evs.map(e => `<option value="${e.id}" ${String(d.eventId) === String(e.id) ? 'selected' : ''}>${md(e.date)} ${esc(TYPE_NAME[e.type] || '')} · ${esc(e.title || '')}</option>`).join('')}</select></label>
      <label class="vp-field">마감일 <input type="date" id="vpEvDl" class="vp-in" value="${esc(d.evDeadline || '')}" onchange="vpDraft('evDeadline', this.value)"></label>
      <button class="vp-btn is-red" style="width:100%;min-height:48px;font-size:15px" onclick="vpSubmit()">투표 올리기</button>`
      : '<p class="vp-note">투표를 열 수 있는 일정이 없어요. 캘린더에서 대회·친선전 같은 일정을 먼저 추가해 주세요.</p>'}`;
  }
  return head + `<label class="vp-field">제목 <input id="vpTitle" class="vp-in" maxlength="60" value="${esc(d.title)}" oninput="vpDraftQuiet('title', this.value)" placeholder="예: 송년회 메뉴 정하기"></label>
    <label class="vp-field">설명 (선택) <input id="vpDesc" class="vp-in" maxlength="200" value="${esc(d.desc)}" oninput="vpDraftQuiet('desc', this.value)" placeholder="예: 두 개까지 골라 주세요"></label>
    <div class="vp-field">선택지 (2~8개)
      ${d.options.map((o, i) => `<div style="display:flex;gap:6px"><input class="vp-in" aria-label="선택지 ${i + 1}" maxlength="40" value="${esc(o)}" oninput="vpOptQuiet(${i}, this.value)" placeholder="선택지 ${i + 1}">
        ${d.options.length > 2 ? `<button class="vp-btn" style="flex:none;width:42px" aria-label="선택지 ${i + 1} 지우기" onclick="vpOptDel(${i})">×</button>` : ''}</div>`).join('')}
      ${d.options.length < 8 ? '<button class="vp-btn is-line-red" style="border-style:dashed" onclick="vpOptAdd()">+ 선택지 추가</button>' : ''}
    </div>
    <div class="vp-note" style="display:flex;flex-direction:column;gap:2px">
      <label class="vp-chk"><input type="checkbox" ${d.multi ? 'checked' : ''} onchange="vpDraftQuiet('multi', this.checked)"> 여러 개 고를 수 있게</label>
      <label class="vp-chk"><input type="checkbox" ${d.showNames ? 'checked' : ''} onchange="vpDraftQuiet('showNames', this.checked)"> 누가 뭘 골랐는지 보이기</label>
      <label class="vp-chk">마감일 <input type="date" class="vp-in" style="width:auto;min-height:36px" value="${esc(d.deadline)}" onchange="vpDraftQuiet('deadline', this.value)"></label>
    </div>
    <button class="vp-btn is-red" style="width:100%;min-height:48px;font-size:15px" onclick="vpSubmit()">투표 올리기</button>`;
}
const paintCreate = () => { const m = document.getElementById('vpCreateModal'); if (m && m.style.display !== 'none') m.firstElementChild.innerHTML = createHTML(); };
window.vpCreate = () => {
  if (!U()) return window.openLoginModal && window.openLoginModal();
  const evs = evChoices();
  draft = { kind: 'free', title: '', desc: '', options: ['', ''], multi: false, showNames: true, deadline: dayShift(null, 7),
    eventId: evs[0] ? String(evs[0].id) : '', evDeadline: evs[0] ? defaultDeadline(evs[0]) : '' };
  modal('vpCreateModal', createHTML());
};
window.vpDraft = (k, v) => {
  draft[k] = v;
  if (k === 'eventId') { const e = (S.events || []).find(x => String(x.id) === String(v)); if (e) draft.evDeadline = defaultDeadline(e); }
  paintCreate();
};
window.vpDraftQuiet = (k, v) => { draft[k] = v; };
window.vpOptQuiet = (i, v) => { draft.options[i] = v; };
window.vpOptAdd = () => { if (draft.options.length < 8) draft.options.push(''); paintCreate(); };
window.vpOptDel = (i) => { if (draft.options.length > 2) draft.options.splice(i, 1); paintCreate(); };
let submitting = false;
window.vpSubmit = async () => {
  const u = U(); if (!u || !draft || submitting) return;
  const d = draft;
  try {
    submitting = true;
    if (d.kind === 'event') {
      if (!isAdmin()) return;
      const evt = (S.events || []).find(e => String(e.id) === String(d.eventId));
      if (!evt) return alert('일정을 골라 주세요.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.evDeadline || '')) return alert('마감일을 골라 주세요.');
      await addEventPoll(evt, d.evDeadline);
    } else {
      const title = (d.title || '').trim();
      const opts = [...new Set(d.options.map(o => (o || '').trim()).filter(Boolean))];
      if (!title) return alert('제목을 적어 주세요.');
      if (opts.length < 2) return alert('선택지를 두 개 이상 적어 주세요. (같은 선택지는 하나로 합쳐져요)');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.deadline || '') || d.deadline < today()) return alert('마감일을 오늘이나 그 뒤로 골라 주세요.');
      await addDoc(collection(db, 'polls'), {
        kind: 'free', title, desc: (d.desc || '').trim(), options: opts, multi: !!d.multi, showNames: !!d.showNames,
        date: d.deadline, closed: false, createdBy: u.name, createdAt: Date.now(), votes: {}
      });
    }
    closeModal('vpCreateModal'); draft = null;
    V.showToast('투표를 올렸어요');
  } catch (e) { console.error(e); alert('투표를 올리지 못했어요. 잠시 후 다시 시도해 주세요.'); }
  finally { submitting = false; }
};

/* ---------- 지난 투표 (누를 때만 한 번 받기) ---------- */
function pastHTML() {
  const list = pastPolls || [];
  return `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--vg-line,#e3e3e6);padding-bottom:6px;margin-bottom:12px">
      <h3 style="margin:0;font-size:16px;font-weight:900">지난 투표</h3>
      <button class="vp-x" aria-label="닫기" onclick="vpCloseModal('vpPastModal')">×</button></div>
    ${pastPolls === null ? '<p class="vp-note">불러오는 중이에요...</p>' : (list.length ? list.map(rowHTML).join('') : '<p class="vp-note">지난 투표가 없어요.</p>')}`;
}
window.vpPast = async () => {
  modal('vpPastModal', pastHTML());
  if (pastPolls !== null) return;
  try {
    const s = await getDocs(query(collection(db, 'polls'), orderBy('date', 'desc'), limit(30)));
    pastPolls = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => !isOpen(p));
  } catch (e) { console.error(e); pastPolls = []; }
  const m = document.getElementById('vpPastModal'); if (m && m.style.display !== 'none') m.firstElementChild.innerHTML = pastHTML();
};

function paintAll() { injectHome(); paintEvent(); paintPoll(); }
window.addEventListener('vega:render', () => { injectHome(); paintEvent(); });
injectHome();

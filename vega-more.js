/* VEGA 추가 기능: 월간 리포트 · 연말 결산 · 칭호 축하 팝업 · 다크모드 */
const V = window.__vega, S = V.sampleData, U = () => V.user(), esc = V.esc, toast = V.showToast;
const t0 = Date.now();
/* ---------- 공통 모달 ---------- */
const close = window.vmClose = () => { const m = document.getElementById('vmModal'); if (m) m.remove(); };
function modal(html) {
  let m = document.getElementById('vmModal');
  if (!m) { m = document.createElement('div'); m.id = 'vmModal'; m.className = 'fixed inset-0 z-[250] bg-black/50 flex items-end sm:items-center justify-center p-3'; m.addEventListener('click', (e) => { if (e.target === m) close(); }); document.body.appendChild(m); }
  m.innerHTML = `<div class="bg-white rounded-2xl w-full max-w-md max-h-[88vh] overflow-y-auto p-4 shadow-2xl">${html}</div>`;
}
const hd = (t) => `<div class="flex justify-between items-center mb-3"><h3 class="text-sm font-black text-gray-900">${t}</h3><button onclick="vmClose()" class="text-gray-400 text-lg px-2">✕</button></div>`;
const btn = 'bg-indigo-950 text-white text-xs font-bold px-3 py-2 rounded-xl';
const copy = async (text) => { try { await navigator.clipboard.writeText(text); toast('복사했어요. 단톡방에 붙여넣으세요', 3000); } catch (e) { prompt('아래 문구를 복사해 주세요', text); } };

/* ---------- 월간 리포트 · 연말 결산 ---------- */
const POSITIVE = ['🔥', '😆', '💪'];
function stats(name, key) {
  const ev = V.past().filter((e) => e.date.startsWith(key)), mine = ev.filter((e) => V.eligible(name, e));
  const votes = (e) => S.regularVotesByDate[e.date] || {}, att = (e) => votes(e)[name] === '참가';
  const n = mine.length, c = mine.filter(att).length;
  let best = 0, run = 0; mine.forEach((e) => { run = att(e) ? run + 1 : 0; best = Math.max(best, run); });
  let tot = 0, hit = 0; const mem = S.members.filter((m) => m.role === 'admin' || m.role === 'member');
  ev.forEach((e) => mem.forEach((m) => { if (V.eligible(m.name, e)) { tot++; if (votes(e)[m.name] === '참가') hit++; } }));
  const R = V.reactions(), rd = Object.keys(R).filter((d) => d.startsWith(key)); let pos = 0, all = 0;
  rd.forEach((d) => Object.values(R[d]).forEach((e) => { all++; if (POSITIVE.includes(e)) pos++; }));
  const months = {}; mine.forEach((e) => { const k = e.date.substring(0, 7); months[k] = months[k] || { n: 0, c: 0 }; months[k].n++; if (att(e)) months[k].c++; });
  const top = Object.entries(months).sort((a, b) => b[1].c - a[1].c)[0];
  return { n, c, rate: n ? Math.round(c / n * 100) : 0, team: tot ? Math.round(hit / tot * 100) : 0, best, mineR: rd.filter((d) => R[d][name]).length, posPct: all ? Math.round(pos / all * 100) : null,
    perfect: Object.values(months).filter((m) => m.n >= 2 && m.c === m.n).length, topMonth: top && top[1].c ? top[0] : null, sessions: ev.length };
}
let rp = { mode: 'month', key: null };
window.vmReport = (mode) => { if (!U()) return; if (mode) { rp.mode = mode; rp.key = null; } paintReport(); };
window.vmRpKey = (v) => { rp.key = v; paintReport(); };
function reportLines(st, name) {
  const month = rp.mode === 'month', L = [['출석', `${st.c} / ${st.n}회`], ['출석률', `${st.rate}%  (팀 평균 ${st.team}%)`], ['최고 연속 출석', `${st.best}회`]];
  if (!month) { L.push(['개근한 달', `${st.perfect}번`]); if (st.topMonth) L.push(['가장 많이 나온 달', `${+st.topMonth.slice(5)}월`]); L.push(['올해 정기운동', `${st.sessions}회`]); }
  L.push(['소감·만족도 참여', `${st.mineR}회`]); if (st.posPct !== null) L.push(['팀 만족도(긍정)', `${st.posPct}%`]);
  L.push(['보유 칭호', `${V.badges(name).filter((b) => b.earned).length}개`]); return L;
}
function paintReport() {
  const ks = [...new Set(V.past().map((e) => e.date.substring(0, rp.mode === 'month' ? 7 : 4)))].sort().reverse();
  const tabs = `<div class="grid grid-cols-2 gap-1.5 mb-3">${[['month', '월간 리포트'], ['year', '연말 결산']].map(([m, l]) => `<button onclick="vmReport('${m}')" class="py-2 rounded-xl text-xs font-bold ${rp.mode === m ? 'bg-indigo-950 text-white' : 'bg-gray-100 text-gray-600'}">${l}</button>`).join('')}</div>`;
  if (!ks.length) return modal(hd('📊 리포트') + tabs + '<p class="text-xs text-gray-500 py-5 text-center">아직 집계된 정기운동이 없어요.</p>');
  if (!ks.includes(rp.key)) rp.key = ks[0];
  const name = U().name, st = stats(name, rp.key), month = rp.mode === 'month', L = reportLines(st, name);
  const title = month ? `${rp.key.slice(0, 4)}년 ${+rp.key.slice(5)}월 리포트` : `${rp.key}년 VEGA 결산`;
  const msg = st.n === 0 ? '이 기간에는 집계된 운동이 없어요.' : st.rate >= 90 ? '코트의 주인공이에요! 정말 대단해요 👏' : st.rate >= 70 ? '꾸준함이 실력이에요. 멋져요 💪' : st.rate >= 40 ? '함께 뛰어서 즐거웠어요. 다음에도 코트에서 만나요 🏐' : '언제든 편하게 돌아오세요. 코트가 기다리고 있어요 🙌';
  modal(hd('📊 리포트') + tabs + `<select onchange="vmRpKey(this.value)" class="w-full p-2 border border-gray-300 rounded-xl text-xs font-bold bg-gray-50 mb-3">${ks.map((k) => `<option value="${k}" ${k === rp.key ? 'selected' : ''}>${month ? k.slice(0, 4) + '년 ' + +k.slice(5) + '월' : k + '년'}</option>`).join('')}</select>
    <div class="bg-gradient-to-br from-indigo-950 to-indigo-800 text-white rounded-2xl p-4 vm-keep-bg"><p class="text-[10px] text-indigo-200 font-bold">🏐 순천 VEGA</p><h4 class="text-base font-black mb-0.5">${title}</h4><p class="text-xs text-amber-300 font-bold mb-3">${esc(name)}님</p>
    <div class="space-y-1.5">${L.map(([k, v]) => `<div class="flex justify-between text-xs bg-white/10 rounded-lg px-3 py-1.5"><span class="text-indigo-100">${k}</span><b>${v}</b></div>`).join('')}</div><p class="text-[11px] text-indigo-100 mt-3 leading-relaxed">${msg}</p></div>
    <button onclick="vmRpCopy()" class="w-full mt-3 ${btn}">📋 텍스트로 복사해서 공유</button>`);
}
window.vmRpCopy = () => { const name = U().name, st = stats(name, rp.key); copy(`🏐 순천 VEGA ${rp.mode === 'month' ? rp.key.slice(0, 4) + '년 ' + +rp.key.slice(5) + '월 리포트' : rp.key + '년 결산'} - ${name}\n` + reportLines(st, name).map(([k, v]) => `· ${k}: ${v}`).join('\n')); };

/* ---------- 칭호 획득 축하 팝업 ---------- */
function checkBadges() {
  const u = U();
  if (!u || Date.now() - t0 < 8000 || !S.events.length || !Object.keys(S.regularVotesByDate).length || document.getElementById('vmCele')) return;
  const all = V.badges(u.name).filter((b) => b.earned), key = 'vmBadgeSeen_' + u.name; let seen = null;
  try { seen = JSON.parse(localStorage.getItem(key)); } catch (e) {}
  const names = all.map((b) => b.name);
  if (!Array.isArray(seen)) { localStorage.setItem(key, JSON.stringify(names)); return; }   /* 처음엔 조용히 기준만 저장 */
  const fresh = all.filter((b) => !seen.includes(b.name));
  if (!fresh.length) return;
  localStorage.setItem(key, JSON.stringify([...new Set([...seen, ...names])]));
  const w = document.createElement('div'); w.id = 'vmCele'; w.className = 'fixed inset-0 z-[400] bg-black/60 flex items-center justify-center p-4 overflow-hidden';
  const conf = Array.from({ length: 22 }, () => `<span style="position:fixed;top:-6vh;left:${Math.random() * 100}vw;font-size:${16 + Math.random() * 14}px;animation:vmFall ${2 + Math.random() * 2}s linear ${Math.random()}s forwards;pointer-events:none">${['🎉', '✨', '🎊', '🏐', '⭐'][Math.floor(Math.random() * 5)]}</span>`).join('');
  w.innerHTML = `${conf}<div class="bg-white rounded-3xl shadow-2xl w-full max-w-xs p-5 text-center" style="animation:vmPop .5s ease-out"><p class="text-xs font-black text-amber-600 mb-1">🎉 새 칭호 획득!</p>
    <div class="space-y-3 my-3 max-h-[50vh] overflow-y-auto">${fresh.slice(0, 6).map((b) => `<div><div class="text-5xl">${b.icon}</div><p class="text-sm font-black text-gray-900">${esc(b.name)}</p><p class="text-[11px] text-gray-500">${esc(b.desc)}</p></div>`).join('')}${fresh.length > 6 ? `<p class="text-xs text-gray-500">외 ${fresh.length - 6}개</p>` : ''}</div>
    <button id="vmCeleOk" class="w-full ${btn}">확인</button></div>`;
  document.body.appendChild(w);
  const done = () => { const e = document.getElementById('vmCele'); if (e) e.remove(); };
  document.getElementById('vmCeleOk').onclick = done; w.addEventListener('click', (e) => { if (e.target === w) done(); });
}
const st = document.createElement('style');
st.textContent = '@keyframes vmPop{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.12)}100%{transform:scale(1);opacity:1}}@keyframes vmFall{to{transform:translateY(112vh) rotate(360deg)}}';
document.head.appendChild(st);
/* [개선] 4초마다 칭호를 계산하던 방식 대신, 화면이 갱신될 때(데이터가 바뀔 때)만 검사 */
let badgeTimer = null;
const checkBadgesSoon = () => { if (badgeTimer) clearTimeout(badgeTimer); badgeTimer = setTimeout(() => { badgeTimer = null; if (!document.hidden) checkBadges(); }, 1500); };
window.addEventListener('vega:render', checkBadgesSoon);
setTimeout(checkBadgesSoon, 8500);   /* 앱을 연 직후 8초 대기 조건 이후 한 번 확인 */

/* ---------- 다크모드 ---------- */
const isDark = () => document.documentElement.classList.contains('dark');
function applyDark(on) {
  document.documentElement.classList.toggle('dark', on);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = '#0a0a0a';
  const b = document.getElementById('vmDarkBtn'); if (b) b.textContent = on ? '☀️' : '🌙';
}
window.vmDark = () => { const on = !isDark(); localStorage.setItem('vxDark', on ? '1' : '0'); applyDark(on); inject(); };
/* [변경] 화면을 가리던 오른쪽 아래 떠 있는 버튼 대신, 헤더의 달·해 아이콘으로 전환 (index.html renderHeader) */
applyDark(isDark());

/* ---------- 내 정보 카드 주입 ---------- */
function myCard() {
  return `<section class="v2-card mt-4"><div class="v2-head"><h3 class="v2-h"><span>📊</span> 리포트 · 화면 설정</h3></div>
    <div class="grid grid-cols-2 gap-2"><button onclick="vmReport('month')" class="v2-btn">월간 리포트</button><button onclick="vmReport('year')" class="v2-btn">연말 결산</button></div>
    <p class="text-[13px] font-bold mt-4 mb-1.5">글자 크기</p>
    <div class="v2-seg" role="group" aria-label="글자 크기">${FONT_LEVELS.map(([v, label], i) => `<button onclick="vmFont(${v})" aria-pressed="${curFont() === v}" class="${curFont() === v ? 'is-on' : ''}" style="font-size:${13 + i * 2}px">${label}</button>`).join('')}</div>
    <label class="flex justify-between items-center mt-3 text-[13px] font-bold" style="min-height:44px">다크 모드<input type="checkbox" ${isDark() ? 'checked' : ''} onchange="vmDark()" style="width:22px;height:22px;accent-color:#D91920"></label>
    ${vxPushRowHTML()}
  </section>`;
}

/* ---------- [추가] 글자 크게 보기 ----------
   글자만 커지고 칸·여백은 그대로 (vega-theme.css 맨 아래 규칙). 기기별로 저장됩니다. */
const FONT_LEVELS = [[1, '보통'], [1.15, '크게'], [1.3, '아주 크게']];
const curFont = () => { const f = parseFloat(localStorage.getItem('vxFont') || '1'); return FONT_LEVELS.some(([v]) => v === f) ? f : 1; };
function applyFont(f) {
  const h = document.documentElement;
  h.classList.toggle('vx-fs', f > 1);
  if (f > 1) h.style.setProperty('--vg-fs', String(f)); else h.style.removeProperty('--vg-fs');
}
window.vmFont = (f) => {
  try { localStorage.setItem('vxFont', String(f)); } catch (e) {}
  applyFont(f);
  inject();
  toast(f > 1 ? '글자를 크게 했어요' : '기본 글자 크기로 돌아왔어요');
};
applyFont(curFont());
function inject() {
  const app = document.getElementById('app'); if (!app) return;
  const t = V.tab();
  if (t === 'myinfo' && U()) {
    let w = document.getElementById('vmMy'), root = app.firstElementChild;
    if (!w && root) { w = document.createElement('div'); w.id = 'vmMy'; root.appendChild(w); }
    if (w) w.innerHTML = myCard();
  }
}
new MutationObserver(inject).observe(document.getElementById('app'), { childList: true });
inject();

/* ======================================================================
   [추가] 화면 다듬기 (모든 탭 공통)
   1) 카드 제목의 이모지를 선 아이콘으로 통일
   2) 운영진 탭: 카드 접기/펼치기 + 위쪽 바로가기 버튼 (펼친 상태는 기기에 기억)
   화면이 그려질 때마다 자동으로 다시 적용됩니다.
   ====================================================================== */
const VX_ICONS = {
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M8 11h8M8 16h5"/>',
  clipcheck: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M8 17v-6M13 17V7M18 17v-3"/>',
  ball: '<circle cx="12" cy="12" r="10"/><path d="M11.1 7.1a16.6 16.6 0 0 1 10.9 4M12 12a12.6 12.6 0 0 1-8.7 5M16.8 13.6a16.6 16.6 0 0 1-9 7.5M20.7 17a12.8 12.8 0 0 0-8.7-5 13.3 13.3 0 0 1 0-10M6.3 3.8a16.6 16.6 0 0 0 1.9 11.5"/>',
  dumbbell: '<path d="M6 6v12M18 6v12M3 9v6M21 9v6M6 12h12"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4"/>',
  megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M16.5 9a3 3 0 0 1 0 6M19.5 6a7 7 0 0 1 0 12"/>',
  pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  medal: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>',
  flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/>',
  sprout: '<path d="M12 22V12M12 12C12 7 8 5 4 5c0 4 3 7 8 7zM12 12c0-4 3-7 8-7 0 4-3 7-8 7z"/>',
  crown: '<path d="M3 7l4 4 5-6 5 6 4-4-2 12H5z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  flame: '<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-4-2 2-2 5-2 8 0 4 3 7 7 7z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M12 8C10 4 6 4 7 7c.5 1.5 5 1 5 1s4.5.5 5-1c1-3-3-3-5 1"/>'
};
const VX_EMOJI = {
  '📅': 'calendar', '🗓️': 'calendar', '🗓': 'calendar', '📋': 'clipboard', '💬': 'message', '📓': 'book', '📖': 'book',
  '📊': 'chart', '📈': 'chart', '🏐': 'ball', '🏋️': 'dumbbell', '🏋': 'dumbbell', '🧢': 'clipcheck', '🔒': 'lock',
  '📲': 'phone', '📱': 'phone', '📦': 'archive', '📣': 'megaphone', '📢': 'megaphone', '📝': 'pencil', '✍️': 'pencil', '✍': 'pencil',
  '👥': 'users', '👤': 'user', '🙋': 'user', '🙋‍♂️': 'user', '🙋‍♀️': 'user', '🏆': 'trophy', '🏅': 'medal', '🎖️': 'medal', '🎖': 'medal', '🏁': 'flag', '🎥': 'video', '🎬': 'video',
  '🌱': 'sprout', '👑': 'crown', '🎯': 'target', '🔥': 'flame', '🎁': 'gift', '🎊': 'gift', '🎉': 'gift'
};
const vxSvg = (k) => `<svg class="vx-hico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VX_ICONS[k]}</svg>`;
const VX_LEAD = /^\s*(\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*)\s*/u;

function vxIconize(root) {
  root.querySelectorAll('h2, h3').forEach(h => {
    if (h.dataset.vxIco) return;
    h.dataset.vxIco = '1';
    /* 경우 1: <h3><span>📅</span> 제목</h3> */
    const first = h.firstElementChild;
    if (first && first.tagName === 'SPAN' && !first.children.length) {
      const m = first.textContent.trim().match(VX_LEAD);
      const k = m && VX_EMOJI[m[1]];
      if (k && first.textContent.trim() === m[1]) { first.innerHTML = vxSvg(k); return; }
    }
    /* 경우 2: <h3>📅 제목</h3> */
    const tn = [...h.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
    if (!tn || h.firstChild !== tn && !(h.firstChild.nodeType === 3 && !h.firstChild.textContent.trim() && h.childNodes[1] === tn)) return;
    const m = tn.textContent.match(VX_LEAD);
    const k = m && VX_EMOJI[m[1]];
    if (!k) return;
    tn.textContent = tn.textContent.replace(VX_LEAD, '');
    const span = document.createElement('span');
    span.innerHTML = vxSvg(k);
    span.style.cssText = 'display:inline-flex;margin-right:6px;vertical-align:middle';
    h.insertBefore(span, tn);
  });
}

/* ---------- 운영진 탭 접기 ---------- */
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
  vxSaveOpen(); vxEnhance();
  if (card && before !== null) {
    const after = card.getBoundingClientRect().top;
    if (Math.abs(after - before) > 1) window.scrollBy(0, after - before);
  }
};
window.vxJumpCard = (key) => {
  if (window.vxAdmSecOf) vxAdmSec = vxAdmSecOf(key);
  vxAdminOpen[key] = true; vxSaveOpen(); vxEnhance();
  const card = [...document.querySelectorAll('[data-vx-key]')].find(c => c.dataset.vxKey === key);
  if (card) {
    const y = card.getBoundingClientRect().top + window.scrollY - (window.innerWidth >= 1024 ? 24 : 76);
    window.scrollTo({ top: y, behavior: 'smooth' });
  }
};
window.vxAllCards = (open) => {
  document.querySelectorAll('[data-vx-key]').forEach(c => { vxAdminOpen[c.dataset.vxKey] = open; });
  vxSaveOpen(); vxEnhance();
};

/* [디자인 2차] 운영진 카드를 세 묶음(정기운동 · 회원 · 일정/소통)으로 모아 목록처럼 보여 줌 */
const VX_GROUPS = [
  ['정기운동', ['오늘의 정기운동', '정기운동 참가 명단 수동 수정', '월별 정기 운동일 생성', '투표 독려 문구 복사']],
  ['회원 · 기록', ['동호회 회원 명단 관리', '회원 출석률 순위', '게스트 참가 기록', '운동 만족도 기록']],
  ['일정 · 소통 · 앱', ['일정 관리', '익명 건의사항 목록', '앱 설치 현황', '데이터 보관']]
];
function vxGroupAdmin(root, cards) {
  const keyOf = (el) => el.dataset.vxKey || (el.querySelector('[data-vx-key]') || { dataset: {} }).dataset.vxKey || '';
  const top = [];
  const groups = VX_GROUPS.map(([n, ks]) => ({ n, ks, els: [] }));
  cards.forEach(el => {
    const k = keyOf(el);
    if (!k || /게스트 승인/.test(k)) { top.push(el); return; }
    const g = groups.find(g => g.ks.includes(k)) || groups[groups.length - 1];
    g.els.push(el);
  });
  groups.forEach(g => g.els.sort((a, b) => {
    const ia = g.ks.indexOf(keyOf(a)), ib = g.ks.indexOf(keyOf(b));
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  }));
  const sig = top.map(keyOf).join('|') + '#' + groups.map(g => g.n + ':' + g.els.map(keyOf).join(',')).join(';');
  if (root.dataset.vxSig === sig) return;
  root.dataset.vxSig = sig;
  root.querySelectorAll(':scope > .v2-glabel').forEach(x => x.remove());
  const olds = [...root.querySelectorAll(':scope > .v2-gbox, :scope > .v2-group')];
  top.forEach(el => root.appendChild(el));
  /* [수정] 묶음 이름 + 목록을 한 덩어리(.v2-group)로 → PC 2단 배치에서 이름과 목록이 갈라지지 않음 */
  groups.forEach(g => {
    if (!g.els.length) return;
    const wrap = document.createElement('section'); wrap.className = 'v2-group'; wrap.setAttribute('aria-label', g.n);
    const lab = document.createElement('p'); lab.className = 'v2-glabel'; lab.textContent = g.n;
    const box = document.createElement('div'); box.className = 'v2-gbox';
    wrap.appendChild(lab); wrap.appendChild(box);
    root.appendChild(wrap);
    g.els.forEach(el => box.appendChild(el));
  });
  olds.forEach(b => b.remove());
}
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

let vxBusy = false, vxQueued = false;
function vxEnhance() {
  if (vxBusy) return;
  vxBusy = true;
  try {
    const app = document.getElementById('app');
    if (!app) return;
    vxIconize(app);
    if (app.dataset.tab === 'admin') vxEnhanceAdmin(app);
  } catch (e) { console.warn('[vx] UI 다듬기 오류', e); }
  finally { vxBusy = false; }
}
new MutationObserver(() => {
  if (vxQueued) return;
  vxQueued = true;
  queueMicrotask(() => { vxQueued = false; vxEnhance(); });
}).observe(document.getElementById('app'), { childList: true, subtree: true });
vxEnhance();

/* =====================================================================
   [추가] 앱처럼 쓰기: 당겨서 새로고침 · 좌우로 밀어 탭 넘기기 · 위로 가기 버튼
   ===================================================================== */
const vxModalOpen = () => !!document.getElementById('vxOnboard') || [...document.querySelectorAll('.fixed.inset-0')].some(m => !m.classList.contains('hidden') && getComputedStyle(m).display !== 'none');
const vxTabs = () => [...document.querySelectorAll('nav button[id^="nav-"]')].filter(b => b.offsetParent !== null).map(b => b.id.slice(4));
/* 가로로 스크롤되는 곳(버튼 줄 · 표)에서는 탭 넘기기 안 함 */
function vxInHScroll(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.matches && n.matches('input, textarea, select, .vx-chips, .vx-chips-row, .v2-court, [data-noswipe]')) return true;
    const cs = getComputedStyle(n);
    if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && n.scrollWidth > n.clientWidth + 4) return true;
  }
  return false;
}

/* 당겨서 새로고침 표시 */
const ptr = document.createElement('div');
ptr.id = 'vxPtr';
ptr.setAttribute('aria-hidden', 'true');
ptr.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>';
document.body.appendChild(ptr);
const PTR_GO = 70;

let tStart = null;
document.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1 || vxModalOpen()) { tStart = null; return; }
  const t = e.touches[0];
  const inApp = !!(e.target.closest && e.target.closest('#app'));
  tStart = { x: t.clientX, y: t.clientY, at: Date.now(), axis: null, top: window.scrollY <= 0, inApp, h: inApp && vxInHScroll(e.target), cal: !!(e.target.closest && e.target.closest('.v2-calcard #calendar')) };
}, { passive: true });

document.addEventListener('touchmove', (e) => {
  if (!tStart) return;
  const t = e.touches[0], dx = t.clientX - tStart.x, dy = t.clientY - tStart.y;
  if (!tStart.axis && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) tStart.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  if (tStart.axis === 'y' && tStart.top && dy > 0 && window.scrollY <= 0) {
    const pull = Math.min(dy * 0.5, 110);
    tStart.pull = pull;
    ptr.style.transform = `translate(-50%, ${pull - 50}px) rotate(${pull * 3}deg)`;
    ptr.style.opacity = Math.min(1, pull / PTR_GO);
    ptr.classList.toggle('is-ready', pull >= PTR_GO);
  }
}, { passive: true });

document.addEventListener('touchend', (e) => {
  const s = tStart; tStart = null;
  if (!s) return;
  /* 당겨서 새로고침 */
  if (s.pull) {
    if (s.pull >= PTR_GO) {
      ptr.classList.add('is-spin');
      ptr.style.transform = 'translate(-50%, 24px)';
      if (window.__vega && window.__vega.refresh) window.__vega.refresh();
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
      setTimeout(() => {
        ptr.classList.remove('is-spin', 'is-ready'); ptr.style.transform = ''; ptr.style.opacity = '';
        const V = window.__vega;
        if (V && V.showToast) V.showToast(navigator.onLine === false ? '인터넷 연결이 끊겨 있어요' : '최신 상태로 새로 고쳤어요');
      }, 700);
    } else { ptr.style.transform = ''; ptr.style.opacity = ''; ptr.classList.remove('is-ready'); }
    return;
  }
  /* 좌우로 밀기 */
  const t = e.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
  if (s.axis !== 'x' || !s.inApp || s.h || Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.5 || Date.now() - s.at > 700) return;
  if (window.innerWidth >= 1024) return;   /* PC에서는 사용 안 함 */
  if (s.cal && window.calNav) { window.calNav(dx < 0 ? 1 : -1); return; }   /* 달력 위에서 밀면 달 넘기기 */
  const tabs = vxTabs(), cur = window.__vega && window.__vega.tab();
  if (cur === 'admin') return;   /* 관리자 페이지에서는 탭 넘기기 안 함 */
  const i = tabs.indexOf(cur);
  if (i < 0) return;
  const next = tabs[i + (dx < 0 ? 1 : -1)];
  if (!next) return;
  window.switchTab(next);
  const app = document.getElementById('app');
  if (app) { app.classList.remove('vx-slide-l', 'vx-slide-r', 'vx-fade'); void app.offsetWidth; app.classList.add(dx < 0 ? 'vx-slide-l' : 'vx-slide-r'); }
}, { passive: true });

/* 위로 가기 버튼 */
const topBtn = document.createElement('button');
topBtn.id = 'vxTopBtn';
topBtn.type = 'button';
topBtn.setAttribute('aria-label', '맨 위로');
topBtn.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
topBtn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
document.body.appendChild(topBtn);
let topRaf = 0;
window.addEventListener('scroll', () => {
  if (topRaf) return;
  topRaf = requestAnimationFrame(() => { topRaf = 0; topBtn.classList.toggle('is-on', window.scrollY > 700); });
}, { passive: true });

/* =====================================================================
   [추가] 앱 아이콘 숫자: 아직 투표 안 한 다가오는 정기운동 수
   (PC에 설치한 앱 · 알림을 허용한 아이폰 홈 화면 앱에서 보임. 안드로이드는 미지원이라 조용히 넘어감)
   ===================================================================== */
function vxUnvotedCount() {
  const V = window.__vega; if (!V) return 0;
  const u = V.user();
  if (!u || !(u.role === 'admin' || u.role === 'member')) return 0;
  const today = V.getTodayString();
  const limit = new Date(today + 'T00:00:00'); limit.setDate(limit.getDate() + 14);
  const lim = limit.toISOString().slice(0, 10);
  return V.sampleData.events.filter(e => e.type === 'regular' && e.date >= today && e.date <= lim && !V.isEventPast(e)
    && !((V.sampleData.regularVotesByDate[e.date] || {})[u.name])).length;
}
let vxBadgeLast = -1;
function vxUpdateAppBadge() {
  if (!('setAppBadge' in navigator)) return;
  const n = vxUnvotedCount();
  if (n === vxBadgeLast) return;
  vxBadgeLast = n;
  try { (n > 0 ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {}); } catch (e) {}
}
window.addEventListener('vega:render', () => setTimeout(vxUpdateAppBadge, 0));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { vxBadgeLast = -1; vxUpdateAppBadge(); } });

/* =====================================================================
   [추가] 첫 실행 안내: 처음 로그인한 회원에게 세 장짜리 짧은 안내 (한 번만)
   ===================================================================== */
const VX_OB_STEPS = [
  { t: '정기운동 투표', d: '홈 맨 위 전광판에서 <b>참가 · 불참 · 미정</b>을 눌러 주세요. 누가 오는지 모두 볼 수 있고, 게스트도 신청할 수 있어요.', ico: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11' },
  { t: '기록이 쌓여요', d: '출석하면 <b>출석 순위 · 칭호</b>가 올라가요. 운동 끝나고 <b>나의 정보 → 배구 일지</b>에 30초만 남기면 코치님이 코멘트를 달아 줘요.', ico: 'M12 3l2.5 5 5.5.8-4 3.9 1 5.5L12 15.6 7 18.2l1-5.5-4-3.9L9.5 8z' },
  { t: '앱처럼 쓰기', d: '', ico: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2' }
];
const vxIsIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const vxStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let vxObStep = 0;
function vxObInstallText() {
  if (vxStandalone()) return '이미 앱으로 쓰고 있어요. 화면을 <b>아래로 당기면 새로고침</b>, <b>좌우로 밀면 탭 이동</b>이에요.';
  if (vxIsIOS()) return '사파리 아래 <b>공유 버튼(□↑) → 홈 화면에 추가</b>를 누르면 아이콘으로 바로 열려요. 화면을 아래로 당기면 새로고침, 좌우로 밀면 탭 이동이에요.';
  return '<b>홈 화면에 앱으로 설치</b>하면 아이콘으로 바로 열려요. 화면을 아래로 당기면 새로고침, 좌우로 밀면 탭 이동이에요.';
}
function vxObRender() {
  const m = document.getElementById('vxOnboard'); if (!m) return;
  const st = VX_OB_STEPS[vxObStep], last = vxObStep === VX_OB_STEPS.length - 1;
  const canInstall = last && window.__deferredInstall && !vxStandalone();
  m.innerHTML = `<div class="vx-ob" role="dialog" aria-modal="true" aria-labelledby="vxObT">
    <div class="vx-ob-top"><span class="vx-ob-ico"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${st.ico}"/></svg></span>
      <span class="vx-ob-dots" aria-label="${VX_OB_STEPS.length}장 중 ${vxObStep + 1}장">${VX_OB_STEPS.map((_, i) => `<i class="${i === vxObStep ? 'on' : ''}"></i>`).join('')}</span></div>
    <h2 id="vxObT">${st.t}</h2>
    <p>${last ? vxObInstallText() : st.d}</p>
    <div class="vx-ob-btns">
      ${vxObStep === 0 ? '<button type="button" onclick="vxObDone()" class="v2-btn">건너뛰기</button>' : '<button type="button" onclick="vxObGo(-1)" class="v2-btn">이전</button>'}
      ${canInstall ? '<button type="button" onclick="vxObInstall()" class="v2-btn is-red">앱 설치하기</button>' : `<button type="button" onclick="${last ? 'vxObDone()' : 'vxObGo(1)'}" class="v2-btn is-red">${last ? '시작하기' : '다음'}</button>`}
    </div>
  </div>`;
  const dlg = m.querySelector('.vx-ob'); if (dlg) { dlg.tabIndex = -1; dlg.focus({ preventScroll: true }); }
}
window.vxObGo = (d) => { vxObStep = Math.max(0, Math.min(VX_OB_STEPS.length - 1, vxObStep + d)); vxObRender(); };
window.vxObInstall = async () => { const p = window.__deferredInstall; if (p) { p.prompt(); try { await p.userChoice; } catch (e) {} window.__deferredInstall = null; } vxObDone(); };
window.vxObDone = () => {
  const V = window.__vega, u = V && V.user();
  try { if (u) localStorage.setItem('vxOnboard_' + u.name, '1'); } catch (e) {}
  const m = document.getElementById('vxOnboard'); if (m) m.remove();
};
let vxObRetry = 0;
function vxMaybeOnboard() {
  const V = window.__vega, u = V && V.user();
  if (!u || u.role === 'coach' || document.getElementById('vxOnboard')) return;
  try { if (localStorage.getItem('vxOnboard_' + u.name)) return; } catch (e) { return; }
  if (vxModalOpen()) { clearTimeout(vxObRetry); vxObRetry = setTimeout(vxMaybeOnboard, 2500); return; }   /* 설문 · 비밀번호 창이 닫히면 이어서 */
  const m = document.createElement('div');
  m.id = 'vxOnboard'; m.className = 'vx-ob-wrap';
  m.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.vxObDone(); });
  document.body.appendChild(m);
  vxObStep = 0; vxObRender();
}
window.addEventListener('vega:render', () => setTimeout(vxMaybeOnboard, 400));


/* =====================================================================
   [추가] 투표 알림 (푸시)
   - 회원이 '투표 알림'을 켜면 이 기기의 알림 주소(토큰)를 Firestore pushTokens 에 저장
   - 실제 발송은 GitHub Actions(.github/workflows/vote-reminder.yml)가 정해진 시간에 미투표자에게만
   ===================================================================== */
/* ▼ Firebase 콘솔 → 프로젝트 설정 → 클라우드 메시징 → 웹 푸시 인증서 → '키 쌍 생성'으로 만든 공개 키를 따옴표 안에 붙여 넣기 */
const VAPID_KEY = 'BB0rAc_8Ta_GGuBma3T9JmxeeA1pR1-A7ZNAf-HDhmPRo6Ip7M0RQdz6dqsOuRjGxlO9n1f4TxNRW0e5IBGUgxc';
const FB_VER = '10.9.0';
let vxPushBusy = false;
const vxPushOn = () => { try { return localStorage.getItem('vxPush') === '1'; } catch (e) { return false; } };
function vxPushState() {
  if (!VAPID_KEY) return { ok: false, why: '운영진이 알림 설정을 마치면 켤 수 있어요.' };
  if (!('serviceWorker' in navigator) || !('Notification' in window)) return { ok: false, why: '이 브라우저는 알림을 받을 수 없어요.' };
  if (!('PushManager' in window)) return { ok: false, why: vxIsIOS() ? '아이폰은 사파리에서 홈 화면에 추가한 앱에서 켤 수 있어요.' : '이 브라우저는 알림을 받을 수 없어요.' };
  if (Notification.permission === 'denied') return { ok: false, why: '알림이 차단돼 있어요. 휴대폰 설정 → 앱(또는 브라우저) → 알림에서 허용해 주세요.' };
  return { ok: true };
}
function vxPushRowHTML() {
  const st = vxPushState(), on = st.ok && vxPushOn() && Notification.permission === 'granted';
  return `<div style="border-top:1px solid var(--vg-line);margin-top:8px;padding-top:6px">
    <label class="flex justify-between items-center text-[13px] font-bold" style="min-height:44px">투표 알림 받기
      <input type="checkbox" ${on ? 'checked' : ''} ${st.ok && !vxPushBusy ? '' : 'disabled'} onchange="vxPushToggle(this.checked)" style="width:22px;height:22px;accent-color:#D91920"></label>
    <p class="text-xs v2-mut m-0">${st.ok ? '정기운동 날 오후 3시에 아직 투표하지 않았으면 알려 드려요. 투표했으면 알림이 오지 않아요.' : st.why}</p>
  </div>`;
}
async function vxPushLibs() {
  const [appM, msgM, fsM] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-messaging.js`),
    import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-firestore.js`)
  ]);
  if (!(await msgM.isSupported())) throw new Error('UNSUPPORTED');
  return { messaging: msgM.getMessaging(appM.getApp()), msgM, fsM };
}
async function vxPushSave(silent) {
  const V = window.__vega, u = V && V.user();
  if (!u) return;
  const { messaging, msgM, fsM } = await vxPushLibs();
  const reg = await navigator.serviceWorker.ready;
  const token = await msgM.getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
  if (!token) throw new Error('NO_TOKEN');
  await fsM.setDoc(fsM.doc(V.db, 'pushTokens', token), {
    token, name: u.name, role: u.role,
    standalone: vxStandalone(), ios: vxIsIOS(),
    updatedAt: V.getTodayString()
  });
  try { localStorage.setItem('vxPush', '1'); localStorage.setItem('vxPushToken', token); } catch (e) {}
  if (!silent && V.showToast) V.showToast('투표 알림을 켰어요');
}
window.vxPushToggle = async (want) => {
  const V = window.__vega;
  if (vxPushBusy) return;
  vxPushBusy = true;
  try {
    if (want) {
      const p = await Notification.requestPermission();
      if (p !== 'granted') { try { localStorage.removeItem('vxPush'); } catch (e) {} if (V && V.showToast) V.showToast('알림을 허용해야 받을 수 있어요'); }
      else await vxPushSave(false);
    } else {
      try { localStorage.removeItem('vxPush'); } catch (e) {}
      const old = (() => { try { return localStorage.getItem('vxPushToken'); } catch (e) { return null; } })();
      try { const { messaging, msgM, fsM } = await vxPushLibs(); await msgM.deleteToken(messaging).catch(() => {}); if (old) await fsM.deleteDoc(fsM.doc(V.db, 'pushTokens', old)); } catch (e) {}
      try { localStorage.removeItem('vxPushToken'); } catch (e) {}
      if (V && V.showToast) V.showToast('투표 알림을 껐어요');
    }
  } catch (e) {
    console.error(e);
    try { localStorage.removeItem('vxPush'); } catch (er) {}
    alert(e && e.message === 'UNSUPPORTED' ? '이 브라우저에서는 알림을 받을 수 없어요.' : '알림을 켜지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
  } finally {
    vxPushBusy = false;
    if (V && V.refresh) V.refresh();
  }
};
/* 앱을 열 때마다 알림 주소를 새로 확인해 저장 (주소가 바뀌거나 다른 회원으로 로그인한 경우 대비) */
let vxPushChecked = '';
window.addEventListener('vega:render', () => {
  const V = window.__vega, u = V && V.user();
  if (!u || !vxPushOn() || !VAPID_KEY || !('Notification' in window) || Notification.permission !== 'granted') return;
  if (vxPushChecked === u.name) return;
  vxPushChecked = u.name;
  setTimeout(() => vxPushSave(true).catch(e => console.warn('push refresh', e)), 3000);
});
/* 홈 화면 안내 팝업: 투표 알림이 꺼진 운영진·회원에게 켜 달라고 안내 ('나중에'를 누르면 3일 동안 안 띄움) */
const VX_ASK_DAYS = 3;
let vxPushAskShown = false, vxPushAskRetry = 0;
function vxPushAskKey(u) { return 'vxPushAsk_' + u.name; }
function vxMaybePushAsk() {
  const V = window.__vega, u = V && V.user();
  if (!u || (u.role !== 'admin' && u.role !== 'member')) return;
  if (vxPushAskShown || V.tab() !== 'home' || document.getElementById('vxPushAsk')) return;
  if (!vxPushState().ok) return;   /* 지원 안 되는 기기 · 알림 차단 · 아이폰 사파리(미설치)는 띄우지 않음 */
  if (vxPushOn() && Notification.permission === 'granted') return;
  try {
    if (!localStorage.getItem('vxOnboard_' + u.name)) return;   /* 처음 안내가 먼저 */
    const until = +localStorage.getItem(vxPushAskKey(u)) || 0;
    if (Date.now() < until) return;
  } catch (e) { return; }
  if (vxModalOpen()) { clearTimeout(vxPushAskRetry); vxPushAskRetry = setTimeout(vxMaybePushAsk, 2500); return; }   /* 다른 창(설문·안내 등)이 닫히면 이어서 띄움 */
  vxPushAskShown = true;
  const m = document.createElement('div');
  m.id = 'vxPushAsk'; m.className = 'vx-ob-wrap';
  m.innerHTML = `<div class="vx-ob" role="dialog" aria-modal="true" aria-labelledby="vxPaT">
    <div class="vx-ob-top"><span class="vx-ob-ico"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg></span></div>
    <h2 id="vxPaT">투표 알림을 켜 주세요</h2>
    <p>정기운동 날 오후 3시까지 투표하지 않았으면 휴대폰으로 알려 드려요. 투표했으면 알림이 오지 않아요.<br><span style="font-size:13px">나중에 <b>나의 정보</b>에서도 켜고 끌 수 있어요.</span></p>
    <div class="vx-ob-btns">
      <button type="button" onclick="vxPushAskClose(true)" class="v2-btn">나중에</button>
      <button type="button" onclick="vxPushAskYes()" class="v2-btn is-red">알림 켜기</button>
    </div>
  </div>`;
  m.addEventListener('click', (e) => { if (e.target === m) window.vxPushAskClose(true); });
  m.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.vxPushAskClose(true); });
  document.body.appendChild(m);
  const dlg = m.querySelector('.vx-ob'); if (dlg) { dlg.tabIndex = -1; dlg.focus({ preventScroll: true }); }
}
window.vxPushAskClose = (snooze) => {
  const V = window.__vega, u = V && V.user();
  if (snooze && u) { try { localStorage.setItem(vxPushAskKey(u), String(Date.now() + VX_ASK_DAYS * 864e5)); } catch (e) {} }
  const m = document.getElementById('vxPushAsk'); if (m) m.remove();
};
window.vxPushAskYes = async () => {
  window.vxPushAskClose(false);
  await window.vxPushToggle(true);
  /* 허용하지 않았으면 3일 뒤 다시 안내 */
  if (!(vxPushOn() && Notification.permission === 'granted')) {
    const V = window.__vega, u = V && V.user();
    if (u) { try { localStorage.setItem(vxPushAskKey(u), String(Date.now() + VX_ASK_DAYS * 864e5)); } catch (e) {} }
  }
};
window.addEventListener('vega:render', () => setTimeout(vxMaybePushAsk, 1200));
/* 로그아웃하면 이 기기의 알림도 끔 (다른 사람 이름으로 알림이 가지 않게) */
(() => {
  const orig = window.handleLogout;
  if (typeof orig !== 'function') return;
  window.handleLogout = (...a) => {
    vxPushAskShown = false;
    if (vxPushOn()) {
      const old = (() => { try { return localStorage.getItem('vxPushToken'); } catch (e) { return null; } })();
      try { localStorage.removeItem('vxPush'); localStorage.removeItem('vxPushToken'); } catch (e) {}
      if (old && window.__vega) import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-firestore.js`).then(fsM => fsM.deleteDoc(fsM.doc(window.__vega.db, 'pushTokens', old))).catch(() => {});
      vxPushChecked = '';
    }
    return orig(...a);
  };
})();

/* =====================================================================
   [관리자 페이지] 아래 메뉴 '관리자'를 누르면 앱 안에서 관리자 페이지로 전환
   - 모바일: 위쪽 '← 앱으로' + 아래쪽 관리자 메뉴(한눈에 · 정기운동 · 회원 · 일정 · 더보기)
   - PC(1024px 이상): 왼쪽 검은 메뉴 + 넓은 작업 화면
   - 기존 운영진 카드는 그대로 쓰고, 메뉴에 맞는 카드만 보여 줌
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
  vxEnhance(); vxAdmChrome();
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
  const barHtml = VX_ADM_SECS.map(s => `<button type="button" class="${s.id === cur.id ? 'is-on' : ''}" ${s.id === cur.id ? 'aria-current="page"' : ''} onclick="vxAdmGo('${s.id}')">${s.id === 'home' && pend ? '<span class="vx-adm-dot" aria-hidden="true"></span>' : ''}${vxAdmIco(s.ico)}${s.name}</button>`).join('');
  if (bar.dataset.h !== barHtml) { bar.dataset.h = barHtml; bar.innerHTML = barHtml; }
  if (!side) { side = document.createElement('aside'); side.id = 'vxAdmSide'; side.setAttribute('aria-label', '관리자 메뉴'); document.body.appendChild(side); }
  const sideHtml = `<div class="vx-adm-sbrand"><b>VEGA</b><span>관리자</span></div>${back}
    ${VX_ADM_SECS.map(s => `<p class="vx-adm-sh">${s.pc}</p>
      <button type="button" class="vx-adm-si ${s.id === cur.id ? 'is-on' : ''}" onclick="vxAdmGo('${s.id}')">${s.id === 'home' ? '요약 · 할 일' : s.id === 'members' ? '회원 명단' : s.id === 'more' ? '전체 보기' : s.id === 'run' ? '전체 보기' : '일정 관리'}${s.id === 'home' && pend ? `<span class="vx-adm-n">${pend}</span>` : ''}</button>
      ${s.id === 'home' || s.id === 'schedule' || s.id === 'members' ? '' : s.cards.map(c => `<button type="button" class="vx-adm-si is-sub" onclick="vxAdmGo('${s.id}', '${c}')">${vxAdmLabel[c] || c}</button>`).join('')}`).join('')}`;
  if (side.dataset.h !== sideHtml) { side.dataset.h = sideHtml; side.innerHTML = sideHtml; }
}
window.addEventListener('resize', () => { if (vxAdmIsOn()) vxAdmChrome(); });

/* ---------- 데이터 도우미 ---------- */
const VX_CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const vxCho = (str) => [...String(str)].map(ch => { const c = ch.charCodeAt(0) - 0xAC00; return (c >= 0 && c <= 11171) ? VX_CHO[Math.floor(c / 588)] : ch; }).join('');
const vxRoleName = { admin: '운영진', member: '회원', rest: '쉼', coach: '코치' };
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
    return { m, name: m.name, role: m.role, no: (m.number !== undefined && m.number !== null && m.number !== '') ? String(m.number) : '',
      inst, push: !!po[m.name], target, days, rate: rank[m.name] };
  });
}
const vxAdmFilters = [
  ['all', '전체', () => true],
  ['push', '알림 꺼짐', r => r.target && !r.push],
  ['inst', '앱 미설치', r => r.role !== 'rest' && r.inst !== 'app'],
  ['away', '2주 미접속', r => r.role !== 'rest' && (r.days === null || r.days > 14)],
  ['rest', '쉼', r => r.role === 'rest']
];
const vxAgo = (d) => d === null ? '기록 없음' : d <= 0 ? '오늘' : d === 1 ? '어제' : d + '일 전';
function vxNextReg() {
  const V = window.__vega, sd = V.sampleData;
  const ev = sd.events.filter(e => e.type === 'regular' && !V.isEventPast(e)).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!ev) return null;
  const votes = sd.regularVotesByDate[ev.date] || {};
  const voters = sd.members.filter(m => (m.role === 'admin' || m.role === 'member') && (!m.joinDate || ev.date >= m.joinDate));
  const yes = voters.filter(m => votes[m.name] === '참가').length, no = voters.filter(m => votes[m.name] === '불참').length;
  const undecided = voters.filter(m => !votes[m.name] || votes[m.name] === '미정').map(m => m.name);
  return { ev, yes, no, undecided, total: voters.length };
}
const vxDay = (d) => { const x = new Date(d + 'T00:00:00'); return `${x.getMonth() + 1}월 ${x.getDate()}일 (${'일월화수목금토'[x.getDay()]})`; };

/* ---------- 한눈에 ---------- */
function vxAdmDashHTML() {
  const V = window.__vega, rows = vxAdmMembers(), nx = vxNextReg(), pend = V.pendingGuests ? V.pendingGuests() : 0;
  const targets = rows.filter(r => r.target), pushOn = targets.filter(r => r.push).length, active = rows.filter(r => r.role !== 'rest');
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
        ${vxAdmPC() ? `<section class="v2-card" aria-label="회원 미리보기" style="padding:0;overflow:hidden"><div class="flex justify-between items-center" style="padding:14px 16px 6px"><h2 class="vx-adm-h">회원 <span class="vx-adm-ts">${rows.length}명</span></h2><button type="button" class="v2-btn is-sm" onclick="vxAdmGo('members')">전체 보기</button></div>${vxAdmTable(rows.filter(r => r.role !== 'rest').sort((a, b) => (a.push - b.push) || (a.inst === 'app') - (b.inst === 'app')).slice(0, 8), true)}</section>` : ''}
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
  catch (e) { prompt('아래 문구를 복사해 주세요', text); }
};

/* ---------- 회원 ---------- */
function vxAdmPills(r) {
  const p = [];
  if (r.target) p.push(r.push ? '<span class="vx-pill is-ok">알림</span>' : '<span class="vx-pill is-bad">알림 꺼짐</span>');
  if (r.role !== 'rest') p.push(r.inst === 'app' ? '<span class="vx-pill is-ok">앱</span>' : r.inst === 'web' ? '<span class="vx-pill is-bad">브라우저</span>' : '<span class="vx-pill is-mute">기록 없음</span>');
  else p.push(`<span class="vx-pill is-mute">${vxAgo(r.days)}</span>`);
  return p.join('');
}
const vxEsq = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
function vxAdmActs(r) {
  const n = vxEsq(r.name), id = vxEsq(r.m.id);
  return `${r.target && !r.push ? `<button type="button" class="v2-btn is-red is-sm" onclick="vxAdmCopyOne('${n}')">알림 안내 복사</button>` : ''}
    <button type="button" class="v2-btn is-sm" onclick="openEditMemberModal('${id}','${n}','${r.role}')">정보 수정</button>
    <button type="button" class="v2-btn is-sm" onclick="handleResetPassword('${n}')">비밀번호 초기화</button>
    <button type="button" class="v2-btn is-sm vx-adm-del" onclick="handleDeleteMember('${n}')">삭제</button>`;
}
function vxAdmTable(rows, compact) {
  const V = window.__vega;
  return `<div class="vx-adm-tw"><table class="vx-adm-table"><thead><tr><th>배번</th><th>이름</th><th>역할</th><th>앱</th><th>투표 알림</th><th>출석률</th><th>마지막 접속</th>${compact ? '' : '<th><span class="sr-only">관리</span></th>'}</tr></thead><tbody>
    ${rows.map(r => `<tr class="${(r.target && !r.push) || (r.role !== 'rest' && r.inst !== 'app') ? 'is-warn' : ''} ${r.role === 'rest' ? 'is-rest' : ''}">
      <td>${r.no ? V.esc(r.no) : '-'}</td><td><b>${V.esc(r.name)}</b></td><td><span class="vx-pill is-mute">${vxRoleName[r.role] || r.role}</span></td>
      <td>${r.role === 'rest' ? '-' : r.inst === 'app' ? '<span class="vx-ok">설치 앱</span>' : r.inst === 'web' ? '<span class="vx-bad">브라우저만</span>' : '<span class="vx-mute">기록 없음</span>'}</td>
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
    return `<div class="vx-adm-mrow ${open ? 'is-open' : ''} ${r.role === 'rest' ? 'is-rest' : ''}">
      <button type="button" class="vx-adm-mbtn" aria-expanded="${open}" onclick="vxAdmRow('${vxEsq(r.name)}')"><span class="vx-adm-no ${r.no ? '' : 'is-none'}">${r.no ? V.esc(r.no) : r.role === 'coach' ? 'C' : '-'}</span><span class="vx-adm-nm">${V.esc(r.name)}<small>${vxRoleName[r.role] || ''}</small></span><span class="vx-adm-pills">${vxAdmPills(r)}</span></button>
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
  try { await navigator.clipboard.writeText(text); V.showToast('안내 문구를 복사했어요', 2500); } catch (e) { prompt('아래 문구를 복사해 주세요', text); }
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

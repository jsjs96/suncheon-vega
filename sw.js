/* VEGA 서비스 워커: 오프라인 캐시(최신 화면 우선) + 투표 알림(푸시) 받기.
   버전이 바뀌면(index.html의 VEGA_V) 설치 앱도 바로 새 버전으로 바뀝니다.
   [개선] 인터넷이 느릴 때 4초 넘게 응답이 없으면 저장된 화면을 먼저 보여 주고, 새 파일은 뒤에서 받아 둡니다. */
/* [변경] 버전 숫자는 index.html 맨 위 window.VEGA_V 한 곳에서만 바꿔요.
   index.html이 'sw.js?v=숫자'로 등록하므로, 여기서는 그 숫자를 읽어서 써요. 이 파일은 고칠 필요 없어요. */
const V = new URL(self.location.href).searchParams.get('v') || '0';
const CACHE = 'vega-v' + V;
const PRECACHE = ['./', 'vega-theme.css?v=' + V, 'vega-tw.css?v=' + V, 'vega-extras.js?v=' + V, 'vega-more.js?v=' + V, 'vega-polls.js?v=' + V, 'icon-192.png', 'logo-w.png', 'logo-mark-w.png'];
const SLOW_MS = 4000;

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' }))).catch(() => {})));   /* 브라우저에 남은 예전 파일 말고 서버에서 새로 받기 */
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x))))
      .then(() => self.clients.claim())   /* [수정] 알림 구독은 유지 (예전처럼 업데이트 때 해제하지 않음) */
  );
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;

  /* [수정] 브라우저 임시 저장본 대신 항상 서버에 새 버전이 있는지 확인 (바뀐 게 없으면 금방 끝남) */
  const req = r.mode === 'navigate' ? r : new Request(r, { cache: 'no-cache' });
  const network = fetch(req).then(res => {
    if (res && res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
    return res;
  });
  e.waitUntil(network.catch(() => {}));   /* 늦게 도착해도 캐시는 갱신 */

  e.respondWith(new Promise(resolve => {
    let done = false;
    const finish = (res) => { if (!done && res) { done = true; resolve(res); } };
    const fromCache = () => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('./') : null));
    /* 느리면 캐시 먼저 */
    const timer = setTimeout(() => fromCache().then(finish), SLOW_MS);
    network
      .then(res => { clearTimeout(timer); finish(res); })
      .catch(() => { clearTimeout(timer); fromCache().then(m => finish(m || Response.error())); });
  }));
});

/* ---------- [추가] 투표 알림 (Firebase Cloud Messaging → 웹 푸시) ---------- */
self.addEventListener('push', e => {
  let d = {};
  try { const j = e.data ? e.data.json() : {}; d = j.data || j.notification || j; }
  catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || '순천 VEGA';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || '정기운동 투표를 확인해 주세요.',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag || 'vega-vote',
    renotify: true,
    data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if (c.url.startsWith(self.registration.scope) && 'focus' in c) { c.navigate && c.url !== url ? c.navigate(url).catch(() => {}) : null; return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});

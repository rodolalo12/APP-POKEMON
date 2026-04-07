const V = 'v2', SHELL = `lalo-shell-${V}`, CDN = `lalo-cdn-${V}`;
const SHELL_FILES = ['./index.html','./manifest.json','./icons/icon-192.png','./icons/icon-512.png'];
const CDN_HOSTS = ['cdn.tailwindcss.com','fonts.googleapis.com','fonts.gstatic.com'];

self.addEventListener('install',  e => { e.waitUntil(caches.open(SHELL).then(c=>c.addAll(SHELL_FILES)).then(()=>self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==SHELL&&k!==CDN).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (['firestore.googleapis.com','identitytoolkit.googleapis.com','securetoken.googleapis.com'].some(h=>url.hostname.includes(h))) return;
  if (url.hostname.includes('gstatic.com') && url.pathname.includes('firebasejs')) { e.respondWith(netFirst(req)); return; }
  if (CDN_HOSTS.some(h=>url.hostname.includes(h)) || req.destination==='image') { e.respondWith(swr(req)); return; }
  e.respondWith(cacheFirst(req));
});

async function cacheFirst(req) {
  const c = await caches.match(req); if(c) return c;
  try { const r=await fetch(req); if(r.ok)(await caches.open(SHELL)).put(req,r.clone()); return r; }
  catch { return new Response('<h1>📵 Sin conexión</h1><p>Datos locales disponibles.</p><button onclick="location.reload()">Reintentar</button>',{headers:{'Content-Type':'text/html;charset=utf-8'}}); }
}
async function netFirst(req) {
  try { const r=await fetch(req); if(r.ok)(await caches.open(CDN)).put(req,r.clone()); return r; }
  catch { return await caches.match(req)||new Response('',{status:503}); }
}
async function swr(req) {
  const cache=await caches.open(CDN), cached=await cache.match(req);
  const fresh=fetch(req).then(r=>{if(r.ok)cache.put(req,r.clone());return r;}).catch(()=>null);
  return cached||await fresh||new Response('',{status:503});
}
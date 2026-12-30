// Opens the app from the phone's own copy, so it starts without signal, and refreshes that copy in the background.
const C='home-v1',F=['./','app.js','config.js','manifest.webmanifest','icon-192.png','lib/firebase-app-compat.js','lib/firebase-auth-compat.js','lib/firebase-firestore-compat.js','fonts/gabarito-latin-700-normal.woff2','fonts/gabarito-latin-800-normal.woff2','fonts/figtree-latin-400-normal.woff2','fonts/figtree-latin-600-normal.woff2'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/__/'))return;
  const key=r.mode==='navigate'?'./':r;
  const net=fetch(r).then(async x=>{if(x.ok)await(await caches.open(C)).put(key,x.clone());return x});
  e.waitUntil(net.catch(()=>{}));e.respondWith(caches.match(key).then(x=>x||net))});

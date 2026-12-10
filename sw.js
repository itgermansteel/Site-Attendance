const V='att-v6-18',FILES=['./','index.html','pwa-extras.js','xlsx.full.min.js','manifest.json','foreman.html','manifest-foreman.json','manager.html','manifest-manager.json','icon-mg-192.png','icon-mg-512.png','apple-touch-icon-mg.png','icon-192.png','icon-512.png','icon-fm-192.png','icon-fm-512.png','apple-touch-icon.png','apple-touch-icon-fm.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim()));});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
if(new URL(e.request.url).origin!==location.origin)return;
if(new URL(e.request.url).origin!==location.origin)return;
e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));});

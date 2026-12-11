const V='att-v6-21',FILES=['./','index.html','foreman.html','manager.html','pwa-extras.js','xlsx.full.min.js','manifest.json','manifest-foreman.json','manifest-manager.json','icon-192.png','icon-512.png','icon-fm-192.png','icon-fm-512.png','icon-mg-192.png','icon-mg-512.png','apple-touch-icon.png','apple-touch-icon-fm.png','apple-touch-icon-mg.png'];
// one missing file must not break the whole install, so each file is cached on its own
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.allSettled(FILES.map(f=>c.add(f)))));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim()));});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);if(u.origin!==location.origin)return;
  const page=/manager/.test(u.pathname)?'manager.html':/foreman/.test(u.pathname)?'foreman.html':'index.html';
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));}return r;})
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match(page):Response.error()))));
});

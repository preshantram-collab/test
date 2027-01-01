const N='logo700-6a358819',L=["./", "three.module.min.js", "manifest.webmanifest", "icoon180.png", "icoon192.png", "icoon512.png", "phys.js", "model.js", "sim.js", "bomen.webp", "gras.webp", "logo700.webp", "pol.webp", "sky_avond.webp", "sky_dag.webp"];
self.addEventListener('install',e=>e.waitUntil(caches.open(N).then(c=>c.addAll(L)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('logo700-')&&x!==N).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});

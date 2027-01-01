const N='logo700b-00f4e466',L=["./", "three.module.min.js", "manifest.webmanifest", "icoon180.png", "icoon192.png", "icoon512.png", "phys.js", "model.js", "sim.js", "bomen.webp", "gras.webp", "logo700.webp", "pol.webp", "sky_avond.webp", "sky_dag.webp"];
// altijd eerst de nieuwste versie van internet; zonder (snel) internet de bewaarde versie
const haal=u=>fetch(new Request(u,{cache:'no-cache'}));
self.addEventListener('install',e=>e.waitUntil(caches.open(N).then(c=>Promise.all(L.map(u=>haal(u).then(r=>{if(!r.ok)throw Error(u);return c.put(u,r)})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{const k=await caches.keys(),oud=k.some(x=>x.startsWith('logo700-'));await Promise.all(k.filter(x=>/^logo700b?-/.test(x)&&x!==N).map(x=>caches.delete(x)));await self.clients.claim();
 if(oud)setTimeout(async()=>{for(const c of await self.clients.matchAll({type:'window',includeUncontrolled:true}))c.navigate(c.url).catch(x=>console.log('herladen lukt niet',String(x)))},400)})()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;e.respondWith((async()=>{const c=await caches.open(N),b=await c.match(e.request,{ignoreSearch:true});const net=haal(e.request.url).then(r=>{if(r.ok)c.put(u.origin+u.pathname,r.clone());return r});
 if(!b)return net;try{const r=await Promise.race([net,new Promise((_,f)=>setTimeout(()=>f(Error('traag')),5000))]);return r.ok?r:b}catch(x){net.catch(()=>{});return b}})())});

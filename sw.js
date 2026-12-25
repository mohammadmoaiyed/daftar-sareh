/* Offline-Kopie. Fasst nur Caches mit eigenem Namen an. */
const P="sareh-de-",C=P+"e227bf005a",F=P+"fonts",FILES=["./","index.html","app.js","app.css","lock.js","sync.js","lock.css","manifest.webmanifest","icon-192.png","icon-512.png","data/salt.bin","data/index.bin","data/telc-1.bin","data/telc-2.bin","data/telc-3.bin","data/telc-4.bin","data/telc-5.bin","data/telc-6.bin","data/telc-7.bin","data/telc-8.bin","data/telc-9.bin","data/telc-10.bin","data/telc-11.bin","data/telc-12.bin","data/telc-13.bin","data/telc-14.bin","data/telc-15.bin","data/telc-16.bin","data/telc-17.bin","data/telc-18.bin","data/telc-19.bin","data/telc-20.bin","data/telc-21.bin","data/telc-22.bin","data/telc-23.bin","data/telc-24.bin","data/telc-25.bin","data/telc-26.bin","data/telc-27.bin","data/telc-28.bin","data/telc-29.bin","data/telc-30.bin","data/telc-31.bin","data/telc-32.bin","data/telc-33.bin","data/telc-34.bin","data/telc-35.bin","data/telc-36.bin","data/telc-37.bin","data/schreiben.bin"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith(P)&&n!==C&&n!==F).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=="GET")return;
  if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.open(F).then(async c=>(await c.match(r))||fetch(r).then(x=>{if(x.ok||x.type==="opaque")c.put(r,x.clone());return x})));return}
  if(!u.href.startsWith(self.registration.scope))return;
  e.respondWith((async()=>{
    const c=await caches.open(C),old=await c.match(r,{ignoreSearch:true});
    const net=fetch(r).then(x=>{if(x.ok)c.put(r,x.clone());return x});
    if(!old)return net;
    net.catch(()=>{});
    return Promise.race([net.catch(()=>old),new Promise(k=>setTimeout(()=>k(old),3000))]);
  })());
});

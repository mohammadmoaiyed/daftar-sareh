/* Offline-Kopie. Fasst nur Caches mit eigenem Namen an. */
const P="sareh-de-",C=P+"520f5b8bd2",F=P+"fonts",B=P+"bilder",FILES=["./","index.html","app.js","app.css","lock.js","sync.js","lock.css","manifest.webmanifest","icon-192.png","icon-512.png","data/salt.bin","data/index.bin","data/telc-1.bin","data/telc-2.bin","data/telc-3.bin","data/telc-4.bin","data/telc-5.bin","data/telc-6.bin","data/telc-7.bin","data/telc-8.bin","data/telc-9.bin","data/telc-10.bin","data/telc-11.bin","data/telc-12.bin","data/telc-13.bin","data/telc-14.bin","data/telc-15.bin","data/telc-16.bin","data/telc-17.bin","data/telc-18.bin","data/telc-19.bin","data/telc-20.bin","data/telc-21.bin","data/telc-22.bin","data/telc-23.bin","data/telc-24.bin","data/telc-25.bin","data/telc-26.bin","data/telc-27.bin","data/telc-28.bin","data/telc-29.bin","data/telc-30.bin","data/telc-31.bin","data/telc-32.bin","data/telc-33.bin","data/telc-34.bin","data/telc-35.bin","data/telc-36.bin","data/telc-37.bin","data/telc-38.bin","data/telc-39.bin","data/telc-40.bin","data/telc-41.bin","data/telc-42.bin","data/telc-43.bin","data/telc-44.bin","data/telc-mt44.bin","data/telc-mt45.bin","data/telc-mt46.bin","data/telc-mt47.bin","data/telc-mt48.bin","data/telc-mt49.bin","data/telc-mt50.bin","data/kolleg-bio-1.bin","data/schreiben.bin","data/bio.bin"],IMGS={"data/i-ab-529175.bin":"1352d23dba28","data/i-bakterium-e60390.bin":"3378ab3f2253","data/i-cyano-981e9b.bin":"b5a336c08e97","data/i-dna-f3cfce.bin":"ca7c5230e2db","data/i-em-c8137e.bin":"6356d932c386","data/i-endo-4acda9.bin":"9a9514cea436","data/i-endo1-32d56a.bin":"bffef0472c15","data/i-endo2-18ecb6.bin":"ccb1bb9b28e3","data/i-kern-45699a.bin":"4497e93e4511","data/i-pflanze-40edb4.bin":"7a217c4e6be9","data/i-pflanze3d-a6cdd1.bin":"1f772c2eff4c","data/i-pflanzenzelle-f6d8c6.bin":"1b98a4856887","data/i-pro1-c5c73e.bin":"5b064c01174d","data/i-pro2-ad15d1.bin":"28b977aef010","data/i-s10-ef3d33.bin":"23cd3d919c0b","data/i-s12-c8da54.bin":"2ef369bc65ea","data/i-s16-847d3d.bin":"53b4ccf37e9a","data/i-s18-668d25.bin":"f0424afbc30f","data/i-s19-965a70.bin":"9c3fe9e3d691","data/i-s20-35860d.bin":"1eb30768e433","data/i-s21-6723a7.bin":"44595f96d939","data/i-s22-5b7e23.bin":"d3ca984fae6a","data/i-s23-008aab.bin":"7ae5cb0a5b3d","data/i-s26-d91c23.bin":"a0ccab08ba12","data/i-s27-bcafa1.bin":"318d4dbc44b4","data/i-s29-3c6c4e.bin":"2fc962c46e7b","data/i-s3-dfd0ae.bin":"83203a002649","data/i-s30-7db8a8.bin":"8c9836a12fc3","data/i-s7-d4c67b.bin":"521602822f5b","data/i-s8-eb249b.bin":"ff5f83a0806f","data/i-s9-39edc0.bin":"d47bc8e1d00f","data/i-stammbaum-99740f.bin":"4a8cdce9243f","data/i-tabelle-0b26da.bin":"990c73b96d3d","data/i-tem1-7ef238.bin":"3b1173b65af1","data/i-tem2-4954f7.bin":"4d1e995cdc04","data/i-tier-857f71.bin":"bb2a00fb7adb","data/i-tier3d-72c778.bin":"fdd80efb1bc6","data/i-tierzelle-da68f3.bin":"1cdc39e23454","data/i-tp1-054bb9.bin":"3949ad889689","data/i-tp2-ab7673.bin":"dd96bd2e9317","data/i-v1-584b37.bin":"2ca7e5acbeb1","data/i-v11-c46cc5.bin":"9f2350bf97b8","data/i-v13-a1abdd.bin":"99a73d38c09d","data/i-v14-000fd3.bin":"460a38c69c28","data/i-v17-c2c1a4.bin":"e36f710f63f3","data/i-v2-d5995a.bin":"d2387c3bf2cd","data/i-v24-8da91f.bin":"ff6a92bdfe92","data/i-v28-b20d4b.bin":"a0fc2dfac568","data/i-v4-e902f2.bin":"2f46c9de6e40","data/i-v5-8eaf76.bin":"89021d83e3a7","data/i-v6-e02aab.bin":"4fb0b55dc0a8","data/i-w1-5a39c5.bin":"479c5f17ee60","data/i-w2-035559.bin":"5a6f0ff57aa3","data/i-w3-b7781f.bin":"f6c4be3e1256","data/i-zb-c18f30.bin":"be891dd9271f","data/i-zelltypen-7934e5.bin":"e5733546420c","data/i-zyklus-b7d785.bin":"f4cdd675de78"};
const base=self.registration.scope,ikey=n=>base+n+"?h="+IMGS[n];
/* Bilder: Schluessel mit Pruefsumme, daher unveraenderlich */
async function img(n){
  const c=await caches.open(B),k=ikey(n),old=await c.match(k);if(old)return old;
  const x=await fetch(new Request(k,{cache:"no-cache"}));if(x.ok)await c.put(k,x.clone());return x;
}
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith(P)&&n!==C&&n!==F&&n!==B).map(n=>caches.delete(n)))).then(async()=>{
  const c=await caches.open(B),ok=new Set(Object.keys(IMGS).map(ikey));
  for(const r of await c.keys())if(!ok.has(r.url))await c.delete(r);
}).then(()=>self.clients.claim())));
/* Die Seite meldet sich, wenn sie fertig geladen ist; dann Bilder fuer offline holen */
self.addEventListener("message",e=>{if(e.data==="bilder")e.waitUntil((async()=>{for(const n in IMGS)await img(n).catch(()=>{})})())});
self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=="GET")return;
  if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.open(F).then(async c=>(await c.match(r))||fetch(r).then(x=>{if(x.ok||x.type==="opaque")c.put(r,x.clone());return x})));return}
  if(!u.href.startsWith(base))return;
  const n=u.href.slice(base.length).split("?")[0];
  if(Object.hasOwn(IMGS,n)){e.respondWith(img(n));return}
  e.respondWith((async()=>{
    const c=await caches.open(C),old=await c.match(r,{ignoreSearch:true});
    const net=fetch(r).then(x=>{if(x.ok)c.put(r,x.clone());return x});
    if(!old)return net;
    net.catch(()=>{});
    return Promise.race([net.catch(()=>old),new Promise(k=>setTimeout(()=>k(old),3000))]);
  })());
});

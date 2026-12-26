"use strict";
/* Sperre fuer die oeffentliche Fassung: data/*.bin sind mit AES-GCM verschluesselt,
   der Schluessel entsteht aus dem Passwort (PBKDF2). Ohne Passwort ist nichts lesbar. */
{
const DB="sareh_de_v1",LK="sareh_de_v1_";
const fa=()=>{try{return JSON.parse(localStorage.getItem(LK+"lang")||'"fa"')==="fa"}catch(e){return true}};
const T=(a,b)=>fa()?a:b;
const store=(mode,f)=>new Promise((ok,no)=>{const o=indexedDB.open(DB,1);
  o.onupgradeneeded=()=>o.result.createObjectStore("k");o.onerror=()=>no(o.error);
  o.onsuccess=()=>{const t=o.result.transaction("k",mode),r=f(t.objectStore("k"));t.oncomplete=()=>{o.result.close();ok(r.result)};t.onerror=()=>no(t.error)}});
const bin=async p=>{const r=await fetch("data/"+p,{cache:"no-cache"});if(!r.ok)throw Error("net "+r.status);return new Uint8Array(await r.arrayBuffer())};
const open=async(k,b)=>new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:b.slice(0,12)},k,b.slice(12)));
const clean=s=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
async function derive(pw,salt,it,use=["decrypt"]){
  const m=await crypto.subtle.importKey("raw",new TextEncoder().encode(clean(pw)),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:it},m,{name:"AES-GCM",length:256},false,use);
}
let ready;
const key=()=>ready||(ready=unlock().then(async k=>{await join(k);return k}));
/* Einladung zum gemeinsamen Heft: #k=… ist mit demselben Passwort verschluesselt */
const u64=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const n64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
async function join(k){
  const l=location.hash.match(/^#k=([\w-]+)$/);if(!l)return;
  history.replaceState(null,"",location.pathname);
  try{const v=new TextDecoder().decode(await open(k,n64(l[1])));JSON.parse(v);
    if(localStorage.getItem(LK+"sh")!==v)localStorage.removeItem(LK+"shb");
    localStorage.setItem(LK+"sh",v);localStorage.setItem(LK+"shl",l[1])}catch(e){}
}
addEventListener("hashchange",e=>{if(/^#k=/.test(location.hash)){e.stopImmediatePropagation();location.reload()}});
window.nbSeal=async(pw,txt)=>{
  const [i,s]=await Promise.all([bin("index.bin"),bin("salt.bin")]),k=await derive(pw,s.slice(4),new DataView(s.buffer,0,4).getUint32(0),["encrypt","decrypt"]);
  try{await open(k,i)}catch(e){return null}
  const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},k,new TextEncoder().encode(txt))),o=new Uint8Array(12+c.length);
  o.set(iv);o.set(c,12);return u64(o);
};
async function unlock(){
  const el=document.createElement("div");el.id="lock";
  let first=null;
  const probe=async()=>first||(first=await bin("index.bin"));
  let k=null;try{k=await store("readonly",s=>s.get("key"))}catch(e){}
  if(k){try{const b=await probe();try{await open(k,b);return k}catch(e){}}catch(e){}}
  el.innerHTML=`<form><div class="lc"></div><h2>${T("دفتر درسی ساره","Sarehs Lernheft")}</h2>
<label for="lpw">${T("رمز ورود","Passwort")}</label>
<input id="lpw" type="password" dir="ltr" autocomplete="current-password" autocapitalize="none" spellcheck="false" enterkeyhint="go">
<label class="ck"><input id="lsh" type="checkbox"> ${T("نشان دادن رمز","Passwort anzeigen")}</label>
<label class="ck"><input id="lke" type="checkbox" checked> ${T("روی این گوشی یادش بماند","Auf diesem Gerät merken")}</label>
<button class="pri">${T("ورود","Öffnen")}</button><p id="ler" role="alert"></p></form>`;
  const cat=document.querySelector(".cat");if(cat)el.querySelector(".lc").append(cat.cloneNode(true));
  const rest=[...document.body.children].filter(x=>x.tagName!=="SCRIPT");rest.forEach(x=>x.inert=true);
  document.body.append(el);
  const q=s=>el.querySelector(s);q("#lpw").focus();
  q("#lsh").onchange=e=>q("#lpw").type=e.target.checked?"text":"password";
  return new Promise(done=>q("form").onsubmit=async e=>{
    e.preventDefault();const b=q("button"),er=q("#ler"),pw=q("#lpw").value;
    if(!clean(pw)){er.textContent=T("رمز را بنویس.","Bitte Passwort eingeben.");return}
    b.disabled=true;er.textContent=T("در حال باز کردن…","Wird geöffnet…");
    try{
      const [i,s]=await Promise.all([probe(),bin("salt.bin")]);
      const it=new DataView(s.buffer,0,4).getUint32(0),nk=await derive(pw,s.slice(4),it);
      try{await open(nk,i)}catch(x){er.textContent=T("رمز درست نیست. حروف را یک بار دیگر نگاه کن.","Das Passwort stimmt nicht.");b.disabled=false;q("#lpw").select();return}
      if(q("#lke").checked)await store("readwrite",o=>o.put(nk,"key")).catch(()=>{});
      rest.forEach(x=>x.inert=false);el.remove();done(nk);
    }catch(x){first=null;er.textContent=T("اینترنت وصل نیست. وصل شو و دوباره بزن.","Keine Verbindung. Bitte erneut versuchen.");b.disabled=false}
  });
}
window.nbGet=async p=>{
  const k=await key(),d=await open(k,await bin(p.split("/").pop()+".bin"));
  return JSON.parse(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
};
/* Kopfzeile: installieren und sperren */
const bar=document.createElement("div");bar.id="apb";
bar.innerHTML=`<button class="ghost" id="ains" hidden></button><button class="ghost" id="alock"></button>`;
document.querySelector("#top .in").after(bar);
const label=()=>{bar.querySelector("#ains").textContent=T("نصب روی گوشی","App installieren");bar.querySelector("#alock").textContent=T("قفل کن","Sperren")};label();
document.addEventListener("click",e=>{if(e.target.closest("[data-a=lang]"))setTimeout(label)});
let ask=null;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();ask=e;bar.querySelector("#ains").hidden=false});
addEventListener("appinstalled",()=>bar.querySelector("#ains").hidden=true);
bar.querySelector("#ains").onclick=async()=>{if(!ask)return;ask.prompt();await ask.userChoice;ask=null;bar.querySelector("#ains").hidden=true};
bar.querySelector("#alock").onclick=async()=>{await store("readwrite",o=>o.delete("key")).catch(()=>{});location.reload()};
if("serviceWorker" in navigator){navigator.serviceWorker.register("sw.js").catch(()=>{});
  /* nach dem Oeffnen die Bilder in Ruhe fuer offline laden */
  key().then(()=>setTimeout(()=>navigator.serviceWorker.ready.then(r=>r.active?.postMessage("bilder")),5000)).catch(()=>{})}
}

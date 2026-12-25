"use strict";
/* Zwei Speicherorte, eine Mechanik:
   nbSync  = eigene Geraete ueber einen geheimen Gist (freiwillig)
   nbShare = gemeinsames Heft in einem eigenen privaten Repository; andere treten ueber den Link bei
   Tokens gehen nur an api.github.com. */
{
const FILE="sareh-deutsch-heft.json",LK="sareh_de_v1_",API="https://api.github.com";
const get=k=>{try{return localStorage.getItem(LK+k)}catch(e){return null}},set=(k,v)=>{try{v==null?localStorage.removeItem(LK+k):localStorage.setItem(LK+k,v)}catch(e){}};
const GAP=15000,POLL=60000;
async function api(path,o={},t){
  let r;try{r=await fetch(API+path,{...o,cache:"no-store",headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+t,...(o.body?{"Content-Type":"application/json"}:{}),...o.headers}})}catch(e){throw Error("net")}
  if(r.status===401)throw Error("auth");
  if(r.status===404)throw Error("gone");
  if(r.status===409||r.status===422)throw Error("race");
  if(!r.ok)throw Error(r.status===403&&r.headers.get("x-ratelimit-remaining")!=="0"&&!r.headers.get("retry-after")?"scope":"busy");
  return r;
}
/* be: tok, pull() -> Text oder null, push(Text), first?(app), clear() */
function engine(app,be){
  let st=be.tok?"wait":"off",last=0,busy=false,again=false,tm=0,fails=0;
  const say=s=>{st=s;app.ui()},bad=()=>/^(auth|scope|bad|gone)$/.test(st);
  async function run(){
    if(!be.tok)return;
    if(busy){again=true;return}
    busy=true;again=false;clearTimeout(tm);let wait=POLL;const mine=be.tok;
    try{
      if(be.first)await be.first(app);
      const raw=await be.pull();
      if(mine!==be.tok)return;
      let far={};if(raw!=null)try{far=JSON.parse(raw);if(!far||typeof far!=="object")throw 0}catch(e){throw Error("bad")}
      if(app.merge(far)||raw==null)await be.push(JSON.stringify(app.state()));
      if(mine!==be.tok)return;
      fails=0;last=Date.now();say("ok");
    }catch(e){
      if(mine!==be.tok)return;
      const m=e.message;fails++;
      if(/^(auth|scope|bad|gone)$/.test(m)){say(m);wait=0}
      else if(m==="race"&&fails<6)wait=300+Math.random()*900;
      else{say(m==="net"?"net":"busy");wait=Math.min(POLL*10,20000*2**Math.min(fails,5))}
    }finally{busy=false}
    if(be.tok&&wait)plan(again?Math.min(GAP,wait):wait);
  }
  function plan(ms){clearTimeout(tm);tm=setTimeout(()=>{if(document.hidden&&st==="ok")plan(POLL);else run()},ms)}
  /* Aenderungen sammeln, hoechstens alle 15 s senden */
  const touch=()=>{if(!be.tok||bad())return;if(busy){again=true;return}if(st==="ok")say("wait");plan(Math.max(2500,GAP-(Date.now()-last)))};
  addEventListener("online",()=>{if(be.tok&&!bad())run()});
  document.addEventListener("visibilitychange",()=>{if(be.tok&&!bad())run()});
  return {touch,run,say,get state(){return st},get last(){return last},start(){if(be.tok)run();app.ui()},
    begin(){st="wait";fails=0;return run()},off(){be.clear();clearTimeout(tm);say("off")}};
}
window.nbSync=app=>{
  let gid=get("gist");
  const full=async g=>{const f=g.files[FILE];return f.truncated?(await fetch(f.raw_url,{cache:"no-store"})).text():f.content};
  /* Der aelteste passende Gist gewinnt, damit alle Geraete denselben nehmen */
  async function find(t){
    const hit=[];
    for(let p=1;p<=30;p++){const l=await (await api("/gists?per_page=100&page="+p,{},t)).json();hit.push(...l.filter(g=>g.files[FILE]));if(l.length<100)break}
    return hit.sort((a,b)=>a.created_at<b.created_at?-1:1)[0]?.id||null;
  }
  const one=async()=>{const g=await (await api("/gists/"+gid,{},be.tok)).json();if(!g.files?.[FILE])throw Error("gone");return full(g)};
  const be={tok:get("gh"),
    async pull(){
      if(!gid){gid=await find(be.tok);set("gist",gid);if(!gid)return null}
      try{return await one()}catch(e){if(e.message!=="gone")throw e;gid=await find(be.tok);set("gist",gid);return gid?one():null}
    },
    async push(txt){
      const files={[FILE]:{content:txt}};
      if(gid)await api("/gists/"+gid,{method:"PATCH",body:JSON.stringify({files})},be.tok);
      else{gid=(await (await api("/gists",{method:"POST",body:JSON.stringify({description:"دفتر درسی ساره",public:false,files})},be.tok)).json()).id;set("gist",gid)}
    },
    clear(){be.tok=gid=null;["gh","gist","ghu"].forEach(k=>set(k,null))}};
  const E=engine(app,be);
  return {__proto__:E,get login(){return get("ghu")},
    async on(t){
      const r=await api("/user",{},t),sc=r.headers.get("x-oauth-scopes");
      if(sc!=null&&!sc.split(/,\s*/).includes("gist"))throw Error("scope");
      const u=await r.json(),id=await find(t);
      be.tok=t;gid=id;set("gh",t);set("gist",id);set("ghu",u.login);await E.begin();
    }};
};
/* Gemeinsames Heft: heft.json im privaten Repository. Jede Fassung bleibt in der Git-Geschichte.
   Vor dem ersten Zusammenlegen legt jedes Geraet seinen eigenen Stand unter sicherung/ ab. */
const DATA="daftar-sareh-data",HEFT="heft.json";
const b64=s=>{const b=new TextEncoder().encode(s);let o="";for(let i=0;i<b.length;i+=8192)o+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(o)};
const un64=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,"")),c=>c.charCodeAt(0)));
window.nbShare=app=>{
  let c=null,sha=null;try{c=JSON.parse(get("sh"))}catch(e){}
  if(!c?.t||!/^[\w.-]+\/[\w.-]+$/.test(c.r||""))c=null;
  const put=(p,txt,s,msg)=>api("/repos/"+c.r+"/contents/"+p,{method:"PUT",body:JSON.stringify({message:msg,content:b64(txt),...(s?{sha:s}:{})})},c.t);
  const be={get tok(){return c&&c.t},
    async first(){
      if(get("shb")===c.r)return;
      const s=app.state(),full=Object.keys(s.att).length||Object.keys(s.words).length||Object.keys(s.txt||{}).length;
      if(full){const txt=JSON.stringify(s);set("bak0",get("bak0")||txt);
        await put("sicherung/"+new Date().toISOString().replace(/[:.]/g,"-")+"-"+Math.random().toString(36).slice(2,7)+".json",txt,null,"Sicherung vor dem Zusammenlegen")}
      set("shb",c.r);
    },
    async pull(){
      let j;try{j=await (await api("/repos/"+c.r+"/contents/"+HEFT,{},c.t)).json()}
      catch(e){if(e.message!=="gone")throw e;sha=null;await api("/repos/"+c.r,{},c.t);return null}
      sha=j.sha;
      return j.content?un64(j.content):j.size?(await api("/repos/"+c.r+"/git/blobs/"+j.sha,{headers:{Accept:"application/vnd.github.raw+json"}},c.t)).text():"{}";
    },
    async push(txt){sha=(await (await put(HEFT,txt,sha,"Heft")).json()).content?.sha||null},
    clear(){c=sha=null;["sh","shl","shb"].forEach(k=>set(k,null))}};
  const E=engine(app,be);
  return {__proto__:E,DATA,
    get link(){const l=get("shl");return l?location.origin+location.pathname+"#k="+l:""},
    /* Einrichten: nimmt nur ein Token, das ausser dem Daten-Repository nichts Privates oeffnet */
    async make(t,pw){
      if(!/^github_pat_/.test(t))throw Error("kind");
      if(!await window.nbSeal(pw,"x"))throw Error("pw");
      const u=(await (await api("/user",{},t)).json()).login,r=u+"/"+DATA;
      let i;try{i=await (await api("/repos/"+r,{},t)).json()}catch(e){throw e.message==="gone"?Error("repo"):e}
      if(!i.private)throw Error("public");
      const l=await (await api("/user/repos?visibility=private&per_page=100",{},t)).json();
      if(l.some(x=>x.full_name.toLowerCase()!==r.toLowerCase()))throw Error("wide");
      const v={t,r};c=v;
      try{await put("schreibtest.txt","ok "+Date.now(),await api("/repos/"+r+"/contents/schreibtest.txt",{},t).then(x=>x.json()).then(x=>x.sha,()=>null),"Schreibtest")}
      catch(e){c=null;throw e.message==="gone"?Error("scope"):e}
      set("sh",JSON.stringify(v));set("shl",await window.nbSeal(pw,JSON.stringify(v)));await E.begin();
    }};
};
}

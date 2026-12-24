"use strict";
/* Abgleich mehrerer Geraete ueber einen eigenen geheimen Gist.
   Gelesen und geschrieben wird nur der Gist, der genau diese Datei enthaelt.
   Das Token bleibt im Speicher dieses Geraets und geht nur an api.github.com. */
{
const FILE="sareh-deutsch-heft.json",LK="sareh_de_v1_",API="https://api.github.com";
const get=k=>{try{return localStorage.getItem(LK+k)}catch(e){return null}},set=(k,v)=>{try{v==null?localStorage.removeItem(LK+k):localStorage.setItem(LK+k,v)}catch(e){}};
const GAP=15000,POLL=60000;
window.nbSync=app=>{
  let tok=get("gh"),gid=get("gist"),st=tok?"wait":"off",last=0,busy=false,again=false,tm=0,fails=0;
  const say=s=>{st=s;app.ui()};
  async function api(path,o={},t=tok){
    let r;try{r=await fetch(API+path,{...o,cache:"no-store",headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+t,...(o.body?{"Content-Type":"application/json"}:{})}})}catch(e){throw Error("net")}
    if(r.status===401)throw Error("auth");
    if(r.status===404)throw Error("gone");
    if(!r.ok)throw Error(r.status===403&&r.headers.get("x-ratelimit-remaining")!=="0"&&!r.headers.get("retry-after")?"scope":"busy");
    return r;
  }
  const full=async g=>{const f=g.files[FILE];return f.truncated?(await fetch(f.raw_url,{cache:"no-store"})).text():f.content};
  /* Der aelteste passende Gist gewinnt, damit alle Geraete denselben nehmen */
  async function find(t){
    const hit=[];
    for(let p=1;p<=30;p++){const l=await (await api("/gists?per_page=100&page="+p,{},t)).json();hit.push(...l.filter(g=>g.files[FILE]));if(l.length<100)break}
    return hit.sort((a,b)=>a.created_at<b.created_at?-1:1)[0]?.id||null;
  }
  async function run(){
    if(!tok)return;
    if(busy){again=true;return}
    busy=true;again=false;clearTimeout(tm);let wait=POLL;const mine=tok;
    try{
      if(!gid){gid=await find();if(mine!==tok)return;set("gist",gid)}
      let raw=null;
      if(gid){try{const g=await (await api("/gists/"+gid)).json();if(!g.files?.[FILE])throw Error("gone");raw=await full(g)}
        catch(e){if(e.message!=="gone")throw e;gid=null;set("gist",null);gid=await find();if(gid){set("gist",gid);raw=await full(await (await api("/gists/"+gid)).json())}}}
      if(mine!==tok)return;
      let far={};if(raw)try{far=JSON.parse(raw)}catch(e){throw Error("bad")}
      const push=app.merge(far);
      if(push||!gid){
        const files={[FILE]:{content:JSON.stringify(app.state())}};
        if(gid)await api("/gists/"+gid,{method:"PATCH",body:JSON.stringify({files})});
        else{gid=(await (await api("/gists",{method:"POST",body:JSON.stringify({description:"دفتر درسی ساره",public:false,files})})).json()).id;set("gist",gid)}
      }
      fails=0;last=Date.now();say("ok");
    }catch(e){
      const m=e.message;fails++;
      if(m==="auth"||m==="scope"||m==="bad"){say(m);wait=0}else{say(m==="net"?"net":"busy");wait=Math.min(POLL*10,20000*2**Math.min(fails,5))}
    }finally{busy=false}
    if(tok&&wait)plan(again?GAP:wait);
  }
  function plan(ms){clearTimeout(tm);tm=setTimeout(()=>{if(document.hidden)plan(POLL);else run()},ms)}
  const bad=()=>/^(auth|scope|bad)$/.test(st);
  /* Aenderungen sammeln, hoechstens alle 15 s senden */
  const touch=()=>{if(!tok||bad())return;if(busy){again=true;return}if(st==="ok")say("wait");plan(Math.max(2500,GAP-(Date.now()-last)))};
  addEventListener("online",()=>{if(tok&&!bad())run()});
  document.addEventListener("visibilitychange",()=>{if(tok&&!bad())run()});
  return {touch,run,get state(){return st},get last(){return last},get login(){return get("ghu")},
    start(){if(tok)run();app.ui()},
    async on(t){
      const r=await api("/user",{},t),sc=r.headers.get("x-oauth-scopes");
      if(sc!=null&&!sc.split(/,\s*/).includes("gist"))throw Error("scope");
      const u=await r.json(),id=await find(t);
      tok=t;gid=id;set("gh",t);set("gist",id);set("ghu",u.login);st="wait";fails=0;await run();
    },
    off(){tok=gid=null;clearTimeout(tm);["gh","gist","ghu"].forEach(k=>set(k,null));say("off")}};
};
}

"use strict";
{
/* ---------- Helfer ---------- */
const $=i=>document.getElementById(i);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ls={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const LK="sareh_de_v1_";
let lang=ls.get(LK+"lang","fa");
const T=(fa,de)=>lang==="fa"?fa:de;
const num=n=>lang==="fa"?String(n).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[d]).replace(".","٫"):String(n).replace(".",",");
const loc=o=>o==null?"":typeof o==="string"?o:(o[lang]||o.fa||o.de||"");
const r1=x=>Math.round(x*10)/10;
const clone=o=>JSON.parse(JSON.stringify(o));
const mmss=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return (h?h+":":"")+String(m).padStart(2,"0")+":"+String(s%60).padStart(2,"0")};
const day=t=>new Date(t).toLocaleDateString(lang==="fa"?"fa-IR":"de-DE",{day:"numeric",month:"long",year:"numeric"});
let tt;function toast(m){const t=$("toast");t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,3500)}
/* Kleines Markup: Absaetze, **fett**, | Tabelle |, {{Nr}} = Luecke */
function fmt(s,gap){
  return String(s||"").split(/\n{2,}/).map(b=>{
    if(/^\s*\|/.test(b))return `<div class="scroll"><table>${b.trim().split("\n").map(r=>`<tr>${r.trim().replace(/^\||\|$/g,"").split("|").map(c=>`<td>${esc(c.trim())}</td>`).join("")}</tr>`).join("")}</table></div>`;
    return `<p>${esc(b).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/\n/g,"<br>").replace(/\{\{(\w+)\}\}/g,(m,n)=>gap?gap(n):"____")}</p>`}).join("");
}
/* Persischer Text mit deutschen Einschueben: [[Wort]] */
const fa=s=>`<div dir="auto">${fmt(s).replace(/\[\[(.+?)\]\]/g,'<bdi dir="ltr">$1</bdi>')}</div>`;

/* ---------- Speichern: immer lokal, dazu Cloud wenn vorhanden ---------- */
const S={att:ls.get(LK+"att",{}),words:ls.get(LK+"words",{})};
let dirty=ls.get(LK+"dirty",{}),db=null,uid=null,cloud="local",busy=false,ft,sy=null,sh=null,mch=false;
/* mt = letzte Aenderung je Eintrag, rip = Zeitpunkt der Loeschung; beides braucht der Abgleich */
const mt=ls.get(LK+"mt",{}),rip=ls.get(LK+"rip",{});
const keep=k=>{ls.set(LK+k,S[k]);ls.set(LK+"dirty",dirty);ls.set(LK+"mt",mt);ls.set(LK+"rip",rip)};
const now1=key=>Math.max(Date.now(),(mt[key]||0)+1,(rip[key]||0)+1);
function put(k,id,o,t){const key=k+"/"+id;S[k][id]=o;mt[key]=t||now1(key);delete rip[key];dirty[key]=1;keep(k);clearTimeout(ft);ft=setTimeout(flush,1200);sy?.touch();sh?.touch()}
function del(k,id){const key=k+"/"+id;delete S[k][id];rip[key]=now1(key);delete mt[key];dirty[key]=2;keep(k);clearTimeout(ft);ft=setTimeout(flush,300);sy?.touch();sh?.touch()}
const isO=o=>!!o&&typeof o==="object"&&!Array.isArray(o),own=(o,k)=>isO(o)&&Object.hasOwn(o,k)?o[k]:undefined;
const good=(k,o)=>isO(o)&&(k==="att"?typeof o.exam==="string"&&isO(o.ans)&&Array.isArray(o.parts):typeof o.w==="string"&&typeof o.fa==="string");
const IDS=/^[a-z][a-z0-9]{3,}$/,stamp=(k,o,t)=>+t||(k==="att"&&(o.done||o.started))||1;
const state=()=>({de_nb:1,v:2,att:S.att,words:S.words,mt,rip});
/* Zwei Staende vereinen: je Eintrag gewinnt die juengere Aenderung, nichts wird pauschal ueberschrieben.
   Rueckgabe: hat dieses Geraet etwas, das dem anderen Stand fehlt? */
function merge(far){
  let push=false,ch=false;const old=Date.now()-180*864e5;
  for(const k of ["att","words"]){
    const F=isO(far[k])?far[k]:{},ids=new Set([...Object.keys(S[k]),...Object.keys(F),...[...Object.keys(rip),...Object.keys(isO(far.rip)?far.rip:{})].filter(x=>x.startsWith(k+"/")).map(x=>x.slice(k.length+1))]);
    for(const id of ids){
      if(!IDS.test(id))continue;
      const key=k+"/"+id,a=own(S[k],id);let b=own(F,id);if(!good(k,b))b=undefined;
      const ta=a?stamp(k,a,mt[key]):rip[key]||0,tb=b?stamp(k,b,own(far.mt,key)):+own(far.rip,key)||0;
      if(!a&&!b&&Math.max(ta,tb)<old){delete rip[key];continue}
      const ja=a?JSON.stringify(a):"",jb=b?JSON.stringify(b):"";
      if(ja===jb&&ta===tb)continue;
      if(ta===tb&&run?.id===id)continue; /* nur die Uhr lief weiter */
      if(ta>tb||(ta===tb&&ja>jb)){push=true;continue}
      if(run?.id===id||(!b&&(card?.k===id||page?.r===id)))continue;
      if(b){if(k==="att")b.id=id;S[k][id]=b;mt[key]=tb;delete rip[key]}else{delete S[k][id];delete mt[key];rip[key]=tb}
      if(ja!==jb)ch=true;
    }
    keep(k);
  }
  mch=ch;
  if(ch&&!run&&!card&&!$("dlg").open&&!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName))draw(true);
  return push;
}
const col=k=>db.doc("data/users/"+uid+"/lists").collection(k);
async function flush(){
  if(!db||busy)return;busy=true;
  for(const key of Object.keys(dirty)){
    const [k,id]=key.split("/"),o=S[k][id],js=JSON.stringify(o);
    try{
      if(o)await col(k).doc(id).set(clone(o));else await col(k).doc(id).delete();
      if(JSON.stringify(S[k][id])===js){delete dirty[key];ls.set(LK+"dirty",dirty)}
      cloud="ok";
    }catch(e){cloud="err";clearTimeout(ft);ft=setTimeout(flush,15000);break}
  }
  busy=false;syncUI();
  if(cloud==="ok"&&Object.keys(dirty).length){clearTimeout(ft);ft=setTimeout(flush,1500)}
}
const SY={ok:["بین دستگاه‌هایت همگام است","Auf allen Geräten gleich"],wait:["در حال همگام‌سازی…","Wird abgeglichen…"],net:["اینترنت نیست؛ روی همین دستگاه ذخیره شد و بعداً همگام می‌شود","Offline: hier gespeichert, wird später abgeglichen"],busy:["گیت‌هاب جواب نداد؛ خودش دوباره امتحان می‌کند","GitHub antwortet nicht, neuer Versuch folgt"],auth:["توکن دیگر کار نمی‌کند؛ از دکمه همگام‌سازی یک توکن تازه بده","Token ungültig, bitte neu verbinden"],scope:["این توکن اجازه gist ندارد؛ یک توکن تازه بساز","Token ohne gist-Recht, bitte neu erstellen"],bad:["فایل همگام‌سازی خراب است؛ چیزی روی آن نوشته نشد","Abgleich-Datei beschädigt, nichts überschrieben"]};
const SH={ok:["در دفتر مشترک ذخیره شد","Im gemeinsamen Heft gespeichert"],wait:["در حال ذخیره در دفتر مشترک…","Wird im gemeinsamen Heft gespeichert…"],net:["اینترنت نیست؛ روی همین گوشی ذخیره شد و بعداً خودش به دفتر مشترک می‌رود","Offline: hier gespeichert, folgt später"],busy:["دفتر مشترک جواب نداد؛ خودش دوباره امتحان می‌کند","Keine Antwort, neuer Versuch folgt"],auth:["لینک دفتر مشترک دیگر کار نمی‌کند؛ لینک تازه لازم است. کارت روی همین گوشی می‌ماند","Link ungültig, bitte neuen Link öffnen"],scope:["لینک دفتر مشترک اجازه ذخیره ندارد؛ لینک تازه لازم است. کارت روی همین گوشی می‌ماند","Link ohne Schreibrecht"],gone:["دفتر مشترک پیدا نشد؛ لینک تازه لازم است. کارت روی همین گوشی می‌ماند","Gemeinsames Heft nicht gefunden"],bad:["فایل دفتر مشترک خراب است؛ چیزی روی آن نوشته نشد","Datei beschädigt, nichts überschrieben"]};
function syncUI(){const m=$("symsg"),h=$("shmsg");if(m)m.textContent=sy&&SY[sy.state]?T(...SY[sy.state]):"";if(h)h.textContent=sh&&SH[sh.state]?T(...SH[sh.state]):"";$("sync").textContent=sh&&SH[sh.state]?T(...SH[sh.state]):sy&&SY[sy.state]?T(...SY[sy.state]):cloud==="ok"?T("ذخیره خودکار در حساب تو","Wird automatisch in deinem Konto gespeichert"):cloud==="err"?T("ذخیره آنلاین وصل نیست؛ فعلاً روی همین گوشی ذخیره می‌شود","Offline: vorerst nur auf diesem Gerät gespeichert"):T("ذخیره روی همین گوشی","Wird auf diesem Gerät gespeichert")}
async function connect(){
  if(!window.claude?.use)return;
  try{
    const [d,u]=await Promise.all([claude.use("db"),claude.use("user")]);
    const id=u&&await u.id();if(!d||!id)return;
    db=d;uid=id;
    for(const k of ["att","words"])col(k).onSnapshot(snap=>{
      const seen={};
      snap.docs.forEach(x=>{seen[x.id]=1;if(!dirty[k+"/"+x.id]&&!(run&&run.id===x.id))S[k][x.id]=clone(x.data())});
      if(!snap.metadata.fromCache){for(const i in S[k])if(!seen[i]&&!dirty[k+"/"+i]&&!(run&&run.id===i))delete S[k][i];cloud="ok"}
      keep(k);syncUI();if(!run&&!card&&!$("dlg").open&&!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName))draw(true);
      flush();
    },()=>{cloud="err";syncUI()});
  }catch(e){cloud="err";syncUI()}
}
/* ---------- Aussprache ---------- */
let tts=null;
async function say(lines){
  lines=[].concat(lines);
  if(tts){try{await tts.speak(lines.map(t=>({text:t,language:"de"})))}catch(e){if(e.code&&!/stop/.test(e.code))toast(T("صدا پخش نشد","Ton nicht verfügbar"))}return}
  if(!window.speechSynthesis){toast(T("صدا روی این گوشی در دسترس نیست","Ton nicht verfügbar"));return}
  speechSynthesis.cancel();
  for(const t of lines){const u=new SpeechSynthesisUtterance(t);u.lang="de-DE";u.rate=.92;speechSynthesis.speak(u)}
}
const hush=()=>{try{tts?.stop();window.speechSynthesis?.cancel()}catch(e){}document.querySelectorAll("audio").forEach(a=>a.pause())};

/* ---------- Pruefungen ---------- */
const SEC={telc:["تلک","telc"],kolleg:["کالج","Kolleg"],testas:["تست اس","TestAS"]};
const E={};let list=[],loadErr=false;
/* Auf GitHub Pages liefert web/lock.js die entschluesselten Daten ueber nbGet */
const getJ=window.nbGet||(async p=>(await fetch("data/"+p+".json",{cache:"no-cache"})).json());
async function load(){
  try{
    list=await getJ("index");
    await Promise.all(list.map(async m=>{try{
      const x=await getJ("exams/"+m.id);
      x.qs={};x.parts.forEach(p=>p.groups.forEach(g=>g.questions.forEach(q=>{q.part=p;q.group=g;x.qs[q.id]=q})));E[m.id]=x}catch(e){loadErr=true}}));
    list=list.filter(m=>E[m.id]);
  }catch(e){loadErr=true}
}
const exams=s=>list.map(m=>E[m.id]).filter(x=>x.section===s);
const typo=q=>q.typo?`<p class="mu" dir="auto">${T("غلط تایپی احتمالی در پی‌دی‌اف","Möglicher Tippfehler im PDF")}: <bdi>${q.typo.map(esc).join("; ")}</bdi></p>`:"";
const kind=q=>q.type||"mc";
const optsOf=q=>q.opts||q.group.pool||[];
/* Notiz (HV3): q.keys = Liste von Wortgruppen, jede Gruppe braucht einen Treffer */
const flat=s=>String(s).toLowerCase().replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss");
const isRight=(q,v,a)=>{
  if(a?.fix?.[q.id]!=null)return !!a.fix[q.id];
  if(v==null||v==="")return false;
  if(kind(q)==="note")return q.keys.every(k=>k.split("|").some(w=>flat(v).includes(flat(w))));
  if(kind(q)==="text"){const n=s=>String(s).trim().toLowerCase().replace(/\s+/g," ").replace(/[.!?]$/,"");return [].concat(q.a).some(a=>n(a)===n(v))}
  return [].concat(q.a).includes(v)};
const qsOf=a=>Object.values(E[a.exam].qs).filter(q=>a.only?a.only.includes(q.id):a.parts.includes(q.part.id));
function grade(a){
  const g={pts:0,max:0,ok:0,no:0,skip:0,open:0,parts:{},gram:{}};
  for(const q of qsOf(a)){
    const p=g.parts[q.part.id]=g.parts[q.part.id]||{p:q.part,pts:0,max:0,open:0},pt=q.pts||1,v=a.ans[q.id];let got=0;
    if(kind(q)==="write"){const s=a.self?.[q.id];if(s==null){g.open++;p.open++;continue}got=s}
    else{const ok=isRight(q,v,a);got=ok?pt:0;if(ok)g.ok++;else if(v)g.no++;else g.skip++;
      for(const t of q.gram||[]){const x=g.gram[t]=g.gram[t]||[0,0];x[1]++;if(ok)x[0]++}}
    p.pts+=got;p.max+=pt;g.pts+=got;g.max+=pt;
  }
  g.pct=g.max?Math.round(g.pts/g.max*100):0;return g;
}

/* ---------- Navigation ---------- */
const TABS=[["exams","آزمون‌ها","Prüfungen"],["lessons","تدریس","Lektionen"],["key","کلید جواب","Schlüssel"],["words","لغت‌ها","Wörter"],["grammar","گرامر","Grammatik"],["stats","تحلیل","Analyse"]];
let sec="telc",tab="exams",page=null,run=null,card=null,filt="all",wq="";
const go=h=>{if(location.hash.slice(1)===h)route();else location.hash=h};
function route(){
  const h=location.hash.slice(1);
  if(h==="run"&&run)return;
  if(run){pause(true);run=null}
  hush();card=null;page=null;filt="all";
  if(h.startsWith("r-")&&S.att[h.slice(2)]&&E[S.att[h.slice(2)].exam]){page={r:h.slice(2)};sec=E[S.att[page.r].exam].section;tab="stats"}
  else if(h.startsWith("l-")&&E[h.slice(2)]){page={l:h.slice(2)};sec=E[page.l].section;tab="lessons"}
  else{const [s,t]=h.split("-");if(SEC[s])sec=s;tab=TABS.some(x=>x[0]===t)?t:"exams"}
  draw();
}
function draw(quiet){
  document.documentElement.lang=lang;document.documentElement.dir=T("rtl","ltr");
  document.body.classList.toggle("run",!!run);
  if(run)return;
  $("h1").textContent=T("دفتر درسی ساره","Sarehs Lernheft");$("lang").textContent=T("Deutsch","فارسی");syncUI();
  $("secs").innerHTML=Object.keys(SEC).map(k=>{const n=exams(k).length;return `<button data-a="sec" data-v="${k}" aria-current="${k===sec}">${T(...SEC[k])}<small>${n?num(n)+T(" آزمون",n>1?" Prüfungen":" Prüfung"):T("خالی","leer")}</small></button>`}).join("");
  $("tabs").innerHTML=TABS.map(t=>`<button data-a="tab" data-v="${t[0]}" aria-current="${t[0]===tab}">${T(t[1],t[2])}</button>`).join("");
  $("main").innerHTML=page?.r?vResult(page.r):page?.l?vLesson(page.l):card?vCard():({exams:vExams,key:vKey,lessons:vLessons,words:vWords,grammar:vGrammar,stats:vStats}[tab])();
  if(!quiet)scrollTo(0,0);
}
const empty=()=>`<div class="empty"><h2>${T("هنوز آزمونی در بخش «"+SEC[sec][0]+"» نیست","Noch keine Prüfung im Bereich "+SEC[sec][1])}</h2><p>${loadErr?T("بعضی فایل‌ها باز نشدند. اینترنت را چک کن و صفحه را دوباره باز کن.","Einige Dateien konnten nicht geladen werden. Bitte Seite neu öffnen."):T("پی‌دی‌اف را در چت بفرست تا سوال‌هایش اینجا به آزمون تستی تبدیل شود.","Schick das PDF im Chat, dann erscheinen die Aufgaben hier als Prüfung.")}</p></div>`;
const minOf=x=>x.parts.reduce((s,p)=>s+(p.min||0),0);
function head(x){return `<h3><bdi dir="ltr">${esc(x.title)}</bdi></h3><p class="mu"><span class="tag">${esc(x.level)}</span> ${num(Object.keys(x.qs).length)} ${T("سوال","Aufgaben")}، ${num(minOf(x))} ${T("دقیقه","Minuten")}${x.note?"<br>"+esc(loc(x.note)):""}</p>`}
function vExams(){
  const L=exams(sec);if(!L.length)return empty();
  return `<h2>${T("کدام آزمون را بدهیم؟","Welche Prüfung machst du?")}</h2>`+L.map(x=>{
    const A=Object.values(S.att).filter(a=>a.exam===x.id),o=A.find(a=>!a.done),d=A.filter(a=>a.done&&!a.only).map(a=>grade(a).pct);
    return `<section class="item">${head(x)}${d.length?`<p>${T("بهترین نتیجه","Bestes Ergebnis")}: <b>${num(Math.max(...d))}${T("٪"," %")}</b></p>`:""}<div class="row">${o?`<button class="pri" data-a="resume" data-v="${o.id}">${T("ادامه آزمون نیمه‌کاره","Fortsetzen")}</button>`:""}<button class="${o?"":"pri"}" data-a="setup" data-v="${x.id}">${T("شروع آزمون","Prüfung starten")}</button><button data-a="lesson" data-v="${x.id}">${T("تدریس","Lektion")}</button></div></section>`}).join("");
}
function vLessons(){
  const L=exams(sec);if(!L.length)return empty();
  return `<h2>${T("تدریس سوال به سوال","Aufgabe für Aufgabe erklärt")}</h2><p class="mu">${T("اینجا جواب‌ها پیداست. بهتر است اول آزمون را بدهی.","Hier sind die Lösungen sichtbar. Mach am besten zuerst die Prüfung.")}</p>`+L.map(x=>`<section class="item">${head(x)}<div class="row"><button class="pri" data-a="lesson" data-v="${x.id}">${T("باز کردن درس","Lektion öffnen")}</button></div></section>`).join("");
}
/* ---------- Start & Zeit einstellen ---------- */
const dlg=h=>{$("dlg").innerHTML=h;if(!$("dlg").open)$("dlg").showModal()};
const stepper=(id,v)=>`<span class="step"><button type="button" data-a="stp" data-v="${id}" data-d="-5" aria-label="-5">−</button><input id="${id}" type="number" inputmode="numeric" min="1" max="600" value="${v}" aria-label="${T("دقیقه","Minuten")}"><button type="button" data-a="stp" data-v="${id}" data-d="5" aria-label="+5">+</button></span>`;
function setup(id){
  const x=E[id],m=ls.get(LK+"tm_"+id,{});
  dlg(`<h2>${T("تنظیم آزمون","Prüfung einstellen")}</h2><p><bdi>${esc(x.title)}</bdi></p>
  <div class="opt3" id="tmode">${[["part",T("هر بخش زمان خودش را دارد","Eigene Zeit pro Teil")],["total",T("یک زمان برای کل آزمون","Eine Zeit für alles")],["none",T("بدون محدودیت، فقط زمان را بشمار","Ohne Limit, Zeit nur messen")]].map(o=>`<label><input type="radio" name="tm" value="${o[0]}" ${(m.mode||"part")===o[0]?"checked":""}>${o[1]}</label>`).join("")}</div>
  <div id="totrow" class="pt"><label for="mtot">${T("کل زمان (دقیقه)","Gesamtzeit (Minuten)")}</label>${stepper("mtot",m.tot||minOf(x)||60)}</div>
  <p class="mu" id="ptcap">${T("بخش‌هایی که می‌خواهی، و زمان هر کدام به دقیقه:","Teile auswählen, Zeit in Minuten:")}</p>
  ${x.parts.map(p=>`<div class="pt"><label><input type="checkbox" id="use-${p.id}" checked><bdi>${esc(p.name)}</bdi></label><span class="pm">${stepper("min-"+p.id,m[p.id]||p.min||20)}</span></div>`).join("")}
  <div class="row"><button class="pri" data-a="start" data-v="${id}">${T("شروع","Los geht’s")}</button><button data-a="close">${T("بستن","Schließen")}</button></div>`);
  modeUI();
}
function modeUI(){const m=document.querySelector('[name=tm]:checked')?.value;if(!m)return;$("totrow").hidden=m!=="total";document.querySelectorAll(".pm").forEach(e=>e.hidden=m!=="part")}
const val=(id,d)=>{const n=parseFloat($(id).value);return n>0?Math.min(600,n):d};
function start(id){
  const x=E[id],mode=document.querySelector('[name=tm]:checked').value,parts=x.parts.filter(p=>$("use-"+p.id).checked).map(p=>p.id);
  if(!parts.length){toast(T("حداقل یک بخش را انتخاب کن","Wähle mindestens einen Teil"));return}
  const m={mode,tot:val("mtot",60)},left={};x.parts.forEach(p=>m[p.id]=val("min-"+p.id,p.min||20));ls.set(LK+"tm_"+id,m);
  if(mode==="part")parts.forEach(p=>left[p]=m[p]*60);if(mode==="total")left.all=m.tot*60;
  begin({exam:id,mode,parts,left});
}
function begin(o){
  const id="a"+Date.now().toString(36);
  const a=Object.assign({id,started:Date.now(),ans:{},flag:{},self:{},used:{},gi:0,plays:{},done:0},o);
  put("att",id,a);enter(a);
}
/* ---------- Pruefung laeuft ---------- */
let last=0,iv=null,saveT=0,on=false;
const groups=()=>{const x=E[run.exam],ids=new Set(qsOf(run).map(q=>q.id)),out=[];x.parts.forEach(p=>p.groups.forEach(g=>{const q=g.questions.filter(q=>ids.has(q.id));if(q.length)out.push({p,g,q})}));return out};
const ck=()=>run.mode==="part"?groups()[run.gi].p.id:run.mode==="total"?"all":null;
const locked=p=>run.mode==="part"&&run.left[p]<=0;
function enter(a){
  $("dlg").close();run=a;card=null;page=null;draw();location.hash="run";
  $("main").innerHTML=`<div id="bar"><span id="clock" role="timer"></span><button data-a="pause">Pause</button><button class="end" data-a="ask">Abgeben</button></div><nav id="parts"></nav><div class="sheet de" id="sheet"></div><div id="foot"><div id="strip"></div><div class="nav"><button data-a="gprev">Zurück</button><button class="pri" data-a="gnext">Weiter</button></div></div>`;
  show();play();
}
function play(){on=true;last=Date.now();clearInterval(iv);iv=setInterval(tick,500);tick()}
function pause(leave){tick();on=false;clearInterval(iv);if(run){put("att",run.id,run)}if(!leave)hush()}
function tick(){
  if(!run||!on)return;
  const now=Date.now(),d=(now-last)/1000;last=now;
  const pid=groups()[run.gi].p.id,k=ck();run.used[pid]=(run.used[pid]||0)+d;
  if(k){const was=run.left[k];run.left[k]=Math.max(0,was-d);
    if(was>0&&run.left[k]<=0){
      if(k==="all"||groups().every(g=>locked(g.p.id))){toast("Die Zeit ist um.");return submit()}
      toast("Die Zeit für diesen Teil ist um.");hush();const n=groups().findIndex(g=>!locked(g.p.id));run.gi=n;show();
    }}
  clock();
  if(now-saveT>5000){saveT=now;S.att[run.id]=run;keep("att")}
}
function clock(){const k=ck(),s=k?run.left[k]:Object.values(run.used).reduce((a,b)=>a+b,0),c=$("clock");if(!c)return;c.textContent=mmss(k?Math.ceil(s):s);c.classList.toggle("low",!!k&&s<60)}
function media(g,exam){
  let h="";
  if(g.audio||g.script){
    if(exam){const n=(run.plays[g.id]||0),max=g.plays||0;h+=`<div class="row"><button class="pri" data-a="play" data-v="${g.id}" ${max&&n>=max?"disabled":""}>Audio abspielen</button><span class="mu">${max?`${n} von ${max} Mal gehört`:""}</span>${g.script&&!run.seen?.[g.id]?`<button data-a="txt" data-v="${g.id}">Text anzeigen</button>`:""}</div>`;if(run.seen?.[g.id])h+=`<div class="txt">${[].concat(g.script).map(t=>fmt(t)).join("")}</div>`}
    else h+=`<div class="row"><button data-a="playr" data-v="${g.id}">${T("پخش صدا","Audio abspielen")}</button></div>`;
    if(g.audio)h+=`<audio id="au-${g.id}" src="${esc(g.audio)}" preload="none"></audio>`;
  }
  if(g.beispiel)h+=`<p class="de"><b>Beispiel:</b> ${esc(g.beispiel)}</p>`;
  if(g.miss)h+=`<p class="mu" dir="auto">${T("متن یا صدای این بخش در پی‌دی‌اف نبود، فقط سوال‌ها بود.","Text oder Ton zu diesem Teil fehlt im PDF, nur die Aufgaben sind vorhanden.")}</p>`;
  if(g.typo)h+=`<details><summary>${T("غلط‌های تایپی احتمالی پی‌دی‌اف","Mögliche Tippfehler im PDF")}</summary><ul class="de">${g.typo.map(t=>`<li>${esc(t)}</li>`).join("")}</ul></details>`;
  if(g.img)h+=[].concat(g.img).map(i=>`<div class="txt"><img src="${esc(i)}" alt="${esc(g.alt||"")}"></div>`).join("");
  return h;
}
function show(jump){
  const G=groups(),{p,g,q}=G[run.gi];
  const ps=[...new Set(G.map(z=>z.p))];
  $("parts").innerHTML=ps.map(z=>`<button data-a="gopart" data-v="${z.id}" aria-current="${z===p}">${esc(z.name)}${locked(z.id)?" (Zeit um)":""}</button>`).join("");
  $("parts").querySelector("[aria-current=true]").scrollIntoView({block:"nearest",inline:"center"});
  $("sheet").classList.toggle("lock",locked(p.id));
  $("sheet").innerHTML=`<h2>${esc(g.title||p.name)}</h2><p class="instr">${esc(g.instr||"")}</p>${media(g,true)}
  ${g.text?`<div class="txt">${fmt(g.text,n=>`<button class="gap" data-a="jump" data-v="${gq(g,n)}" data-g="${gq(g,n)}"></button>`)}</div>`:""}
  ${g.pool?`<ul class="pool">${g.pool.map(o=>`<li data-k="${esc(o.k)}"><b>${esc(o.k)}</b><span>${esc(o.t)}</span></li>`).join("")}</ul>`:""}
  ${q.map(z=>`<div class="q" id="q-${z.id}"><div class="qh"><span class="n">${esc(z.n)}</span><div class="t">${fmt(z.q)}${z.img?`<img src="${esc(z.img)}" alt="">`:""}</div><button class="flag" data-a="flag" data-v="${z.id}">Merken</button></div>${typo(z)}${field(z)}</div>`).join("")}`;
  $("strip").innerHTML=G.flatMap((z,i)=>z.q.map(y=>`<button data-a="jump" data-v="${y.id}" data-i="${i}" aria-label="Aufgabe ${esc(y.n)}"><span class="bub">${esc(y.n)}</span></button>`)).join("");
  $("foot").querySelector("[data-a=gprev]").disabled=run.gi===0;
  $("foot").querySelector("[data-a=gnext]").textContent=run.gi===G.length-1?"Abgeben":"Weiter";
  paint();clock();
  const t=$("strip").querySelector(`[data-v="${jump||q[0].id}"]`);t?.scrollIntoView({block:"nearest",inline:"center"});
  if(jump)$("q-"+jump).scrollIntoView({block:"start"});else scrollTo(0,0);
}
const gq=(g,n)=>(g.questions.find(q=>String(q.n)===String(n))||{}).id||"";
function field(q){
  if(kind(q)==="note")return `<textarea id="in-${q.id}" data-in="${q.id}" rows="2" spellcheck="false" placeholder="Stichworte" aria-label="Antwort ${esc(q.n)}"></textarea>`;
  if(kind(q)==="text")return `<input id="in-${q.id}" data-in="${q.id}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Antwort ${esc(q.n)}">`;
  if(kind(q)==="write")return `<textarea id="in-${q.id}" data-in="${q.id}" rows="12" spellcheck="false" aria-label="Text ${esc(q.n)}"></textarea><p class="mu" id="wc-${q.id}"></p>`;
  const pool=!q.opts;
  return `<div class="${pool?"lets":"ops"}" role="radiogroup" aria-label="Aufgabe ${esc(q.n)}">${optsOf(q).map(o=>`<button class="${pool?"":"op"}" role="radio" data-a="pick" data-q="${q.id}" data-v="${esc(o.k)}"><span class="bub">${esc(o.k)}</span>${pool?"":`<span>${esc(o.t)}</span>`}</button>`).join("")}</div>`;
}
const wc=s=>(String(s||"").trim().match(/\S+/g)||[]).length;
function paint(){
  const x=E[run.exam],{g}=groups()[run.gi],vals=new Set(g.questions.map(q=>run.ans[q.id]));
  $("sheet").querySelectorAll("[role=radio]").forEach(b=>b.setAttribute("aria-checked",run.ans[b.dataset.q]===b.dataset.v));
  $("sheet").querySelectorAll(".flag").forEach(b=>b.setAttribute("aria-pressed",!!run.flag[b.dataset.v]));
  $("sheet").querySelectorAll(".gap").forEach(b=>{const q=x.qs[b.dataset.g];if(!q)return;const v=run.ans[q.id],o=optsOf(q).find(o=>o.k===v);b.textContent=q.n+(v?" "+(o?o.t:v):"");b.classList.toggle("f",!!v)});
  if(g.once)$("sheet").querySelectorAll(".pool li").forEach(l=>l.classList.toggle("used",vals.has(l.dataset.k)));
  $("sheet").querySelectorAll("[data-in]").forEach(i=>{const v=run.ans[i.dataset.in]||"";if(i.value!==v)i.value=v;i.readOnly=locked(groups()[run.gi].p.id);const w=$("wc-"+i.dataset.in);if(w)w.textContent=wc(v)+" Wörter"});
  $("strip").querySelectorAll("button").forEach(b=>{b.classList.toggle("a",!!run.ans[b.dataset.v]);b.classList.toggle("m",!!run.flag[b.dataset.v])});
}
function ask(){
  const Q=qsOf(run),n=Q.filter(q=>!run.ans[q.id]).length,f=Q.filter(q=>run.flag[q.id]).length;
  dlg(`<h2>${T("آزمون را تحویل می‌دهی؟","Prüfung abgeben?")}</h2><p>${n?T(num(n)+" سوال بی‌جواب مانده.",n+" Aufgaben sind noch offen."):T("به همه سوال‌ها جواب داده‌ای.","Alle Aufgaben sind beantwortet.")} ${f?T(num(f)+" سوال را علامت زده‌ای.",f+" sind gemerkt."):""}</p><div class="row"><button class="pri" data-a="submit">${T("تحویل و دیدن نتیجه","Abgeben")}</button><button data-a="close">${T("برگشت به آزمون","Zurück")}</button></div>`);
}
function submit(){
  on=false;clearInterval(iv);hush();const a=run;a.done=Date.now();put("att",a.id,a);run=null;$("dlg").close();location.replace("#r-"+a.id);
}
function pauseDlg(){
  pause();const k=ck();
  dlg(`<h2>${T("آزمون نگه داشته شد","Pause")}</h2><p class="mu">${T("زمان متوقف است و جواب‌هایت ذخیره شده.","Die Zeit steht, deine Antworten sind gespeichert.")}</p>${k?`<div class="pt"><label for="mleft">${T("دقیقه باقی‌مانده را تغییر بده","Restzeit ändern (Minuten)")}</label>${stepper("mleft",Math.max(1,Math.ceil(run.left[k]/60)))}</div>`:""}<div class="row"><button class="pri" data-a="cont" data-o="${k?Math.max(1,Math.ceil(run.left[k]/60)):""}">${T("ادامه","Weiter")}</button><button data-a="leave">${T("خروج، بعداً ادامه می‌دهم","Später fortsetzen")}</button></div>`);
}
/* ---------- Loesungen / Lektion ---------- */
const WK=w=>"w"+[...w.toLowerCase()].reduce((h,c)=>(h*33^c.codePointAt(0))>>>0,5381).toString(36)+w.length;
const wrow=(w,x)=>{const k=WK(w.w),h=S.words[k];return `<div class="w"><button data-a="say" data-v="${esc(w.w)}" aria-label="${T("تلفظ","Aussprache")}"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 7h4l5-4v14l-5-4H2z" fill="currentColor"/><path d="M14 6q3 4 0 8" fill="none" stroke="currentColor" stroke-width="2"/></svg></button><div><div class="de">${esc(w.w)}${w.ex?`<small>${esc(w.ex)}</small>`:""}</div><div>${esc(w.fa||"")}</div></div><button data-a="wadd" data-k="${k}" data-x="${esc(x||"")}" data-v="${esc(w.w)}">${h?T("حذف از مرور","Entfernen"):T("به مرور","Merken")}</button></div>`};
const gramOf=(x,id)=>(x.grammar||[]).find(g=>g.id===id);
const gcard=(g,open,extra)=>`<details ${open?"open":""}><summary><bdi>${esc(g.title)}</bdi>${extra||""}</summary>${fa(loc(g.body))}${(g.ex||[]).map(e=>`<div class="ex"><div class="de"><b>${esc(e.de)}</b></div><div>${esc(e.fa)}</div></div>`).join("")}</details>`;
function solution(q,a){
  const x=E[a?a.exam:page.l],v=a?.ans[q.id],k=kind(q),ok=isRight(q,v,a),A=[].concat(q.a||[]);
  let h=`<div class="q" id="s-${q.id}"><div class="qh de"><span class="n">${esc(q.n)}</span><div class="t">${fmt(q.q)}${q.img?`<img src="${esc(q.img)}" alt="">`:""}</div></div>`;
  if(k==="write"){
    if(a){h+=`<h4>${T("متن تو","Dein Text")} (${num(wc(v))} ${T("کلمه","Wörter")})</h4><div class="txt de">${v?fmt(v):T("چیزی ننوشته‌ای","leer")}</div><div class="pt"><label for="self-${q.id}">${T("نمره‌ای که به خودت می‌دهی از "+num(q.pts),"Selbstbewertung von "+q.pts)}</label><input style="width:84px" type="number" inputmode="decimal" min="0" max="${q.pts}" step="0.5" id="self-${q.id}" data-self="${q.id}" value="${a.self?.[q.id]??""}"></div>`}
    if(q.model)h+=`<details ${a?"":"open"}><summary>${T("نمونه جواب خوب","Musterlösung")}</summary><div class="txt de">${fmt(q.model)}</div></details>`;
  }else if(k==="note"){
    if(a)h+=`<p>${T("جواب تو","Deine Antwort")}: <bdi>${v?esc(v):"–"}</bdi></p>`;
    h+=`<p>${T("جواب درست","Richtige Antwort")}: <bdi><b>${esc(A[0])}</b></bdi></p>`;
    if(a&&v)h+=`<p class="mu">${T("این سوال را با کلمه‌های کلیدی تصحیح می‌کنم. اگر اشتباه حساب شده، خودت درستش کن.","Automatisch per Stichwort bewertet. Hier kannst du es korrigieren.")} <button data-a="fix" data-v="${q.id}">${ok?T("غلط حساب کن","Als falsch werten"):T("درست حساب کن","Als richtig werten")}</button></p>`;
  }else if(k==="text")h+=`<p>${T("جواب درست","Richtige Antwort")}: <bdi><b>${esc(A.join(" / "))}</b></bdi></p>`;
  else{const O=q.opts||optsOf(q).filter(o=>A.includes(o.k)||o.k===v);
    h+=`<div class="ops de">${O.map(o=>`<div class="op ${A.includes(o.k)?"ok":o.k===v?"no":""}" style="border:1.5px solid var(--ln);border-radius:10px"><span class="bub">${esc(o.k)}</span><span>${esc(o.t)}</span></div>`).join("")}</div>`}
  if(a&&k==="note")h+=`<p class="ver ${ok?"ok":"no"}">${ok?T("درست","Richtig"):v?T("غلط","Falsch"):T("بی‌جواب","Nicht beantwortet")}</p>`;
  else if(a&&k!=="write")h+=`<p class="ver ${ok?"ok":"no"}">${ok?T("درست جواب دادی","Richtig"):v?T("جواب تو","Deine Antwort")+": <bdi>"+esc(v)+"</bdi>، "+T("جواب درست","richtig ist")+": <bdi>"+esc(A[0])+"</bdi>":T("بی‌جواب، جواب درست","Nicht beantwortet, richtig ist")+(v?"":": <bdi>"+esc(A[0])+"</bdi>")}</p>`;
  h+=typo(q);
  if(q.own)h+=`<p><span class="tag">${T("این جواب در پی‌دی‌اف نبود، خودم حلش کردم","Nicht aus dem PDF, von Claude gelöst")}</span></p>`;
  if(q.note)h+=`<p class="mu" dir="auto">${esc(q.note)}</p>`;
  const inner=`${q.why?`<h4>${T("چرا این جواب؟","Warum?")}</h4>${fa(loc(q.why))}`:""}${q.ev?`<blockquote class="de">${esc(q.ev)}</blockquote>`:""}${q.wrong?`<h4>${T("چرا بقیه غلط‌اند؟","Warum nicht die anderen?")}</h4>${Object.entries(q.wrong).map(([o,t])=>`<div><b><bdi>${esc(o)}</bdi></b>: ${fa(loc(t)).replace(/<\/?(p|div)[^>]*>/g,"")}</div>`).join("")}`:""}${q.teach?`<h4>${T("درس این سوال","Lektion")}</h4>${fa(loc(q.teach))}`:""}${q.vocab?.length?`<h4>${T("لغت‌ها","Wörter")}</h4>${q.vocab.map(w=>wrow(w,x.id)).join("")}`:""}${(q.gram||[]).map(i=>gramOf(x,i)).filter(Boolean).map(g=>gcard(g,false,` <span class="mu">${T("گرامر","Grammatik")}</span>`)).join("")}`;
  h+=inner?`<details ${!a||(!ok&&k!=="write")?"open":""}><summary>${T("پاسخ تشریحی و تدریس","Erklärung")}</summary><div class="ex">${inner}</div></details>`:`<p class="mu">${T("توضیح این سوال هنوز اضافه نشده.","Noch keine Erklärung.")}</p>`;
  return h+"</div>";
}
function solutions(x,Q,a){
  let h="";const S0=new Set(Q);
  for(const p of x.parts)for(const g of p.groups){
    const q=g.questions.filter(z=>S0.has(z));if(!q.length)continue;
    h+=`<h2 class="de" style="margin-top:30px">${esc(p.name)}${g.title&&g.title!==p.name?": "+esc(g.title):""}</h2>${media(g,false)}`;
    const body=(g.text?fmt(g.text,n=>{const y=x.qs[gq(g,n)],o=y&&optsOf(y).find(o=>[].concat(y.a).includes(o.k));return `<span class="gap ok">${esc(o?o.t:y?[].concat(y.a)[0]:n)}</span>`}):"")+(g.script?[].concat(g.script).map(t=>fmt(t)).join(""):"");
    if(body)h+=`<details ${a?"":"open"}><summary>${g.script?T("متن شنیداری","Hörtext"):T("متن","Text")}</summary><div class="txt de">${body}</div>${g.fa?`<details><summary>${T("ترجمه فارسی متن","Persische Übersetzung")}</summary>${fa(g.fa)}</details>`:""}</details>`;
    h+=q.map(z=>solution(z,a)).join("");
  }return h;
}
function vLesson(id){const x=E[id];return `<div class="row"><button data-a="tab" data-v="lessons">${T("همه درس‌ها","Alle Lektionen")}</button><button data-a="waddall" data-v="${id}">${T("همه لغت‌ها به مرور","Alle Wörter merken")}</button></div>${head(x)}${solutions(x,Object.values(x.qs),null)}`}
function vResult(id){
  const a=S.att[id],x=E[a.exam],Q=qsOf(a),g=grade(a),used=Object.values(a.used).reduce((s,b)=>s+b,0);
  const wrong=Q.filter(q=>kind(q)!=="write"&&!isRight(q,a.ans[q.id],a)),full=!a.only&&a.parts.length===x.parts.length&&!g.open;
  const F={all:Q,wrong,flag:Q.filter(q=>a.flag[q.id])},weak=Object.entries(g.gram).filter(([,v])=>v[0]<v[1]).sort((m,n)=>m[1][0]/m[1][1]-n[1][0]/n[1][1]);
  const pc=n=>num(n)+T("٪"," %");
  return `<h2>${T("تحلیل آزمون","Auswertung")}</h2><p><bdi>${esc(x.title)}</bdi> <span class="mu">${day(a.done||a.started)}${a.only?T("، تمرین اشتباه‌ها",", Fehlertraining"):""}</span></p>
  <div class="score"><span class="big">${pc(g.pct)}</span><div><b>${num(r1(g.pts))} ${T("از","von")} ${num(g.max)} ${T("امتیاز","Punkten")}</b><br>${T(`${num(g.ok)} درست، ${num(g.no)} غلط، ${num(g.skip)} بی‌جواب`,`${g.ok} richtig, ${g.no} falsch, ${g.skip} offen`)}<br>${T("زمان","Zeit")}: <bdi>${num(mmss(used))}</bdi>${x.pass&&full?`<br>${g.pct>=x.pass?T("قبول (حد قبولی ","Bestanden (ab "):T("هنوز نه (حد قبولی ","Noch nicht (ab ")}${pc(x.pass)})`:""}</div></div>
  ${g.open?`<p class="mu">${T("نوشتن هنوز در نمره حساب نشده. پایین با نمونه جواب مقایسه‌اش کن و به خودت نمره بده.","Der Schreibteil zählt erst nach deiner Selbstbewertung unten.")}</p>`:""}
  <h3>${T("هر بخش چطور بود؟","Ergebnis pro Teil")}</h3>${Object.values(g.parts).map(p=>`<div class="br"><bdi>${esc(p.p.name)}</bdi><span>${p.max?num(r1(p.pts))+" / "+num(p.max):T("منتظر نمره تو","offen")} <span class="mu"><bdi>${num(mmss(a.used[p.p.id]||0))}</bdi></span></span><i><b style="width:${p.max?p.pts/p.max*100:0}%"></b></i></div>`).join("")}
  ${weak.length?`<h3>${T("این گرامرها را دوباره بخوان","Diese Grammatik wiederholen")}</h3>${weak.map(([t,v])=>{const z=gramOf(x,t);return z?gcard(z,false,` <span class="mu">${num(v[0])} ${T("از","von")} ${num(v[1])} ${T("درست","richtig")}</span>`):""}).join("")}`:""}
  <div class="row">${wrong.length?`<button class="pri" data-a="retry" data-v="${id}">${T("آزمون دوباره فقط از اشتباه‌ها","Nur Fehler wiederholen")}</button>`:""}<button data-a="setup" data-v="${x.id}">${T("آزمون کامل دوباره","Ganze Prüfung wiederholen")}</button></div>
  <h2 style="margin-top:30px">${T("پاسخ‌نامه تشریحی","Lösungen mit Erklärung")}</h2><div class="row">${[["all",T("همه","Alle")],["wrong",T("غلط و بی‌جواب","Falsch und offen")],["flag",T("علامت‌زده","Gemerkt")]].map(f=>`<button class="${filt===f[0]?"pri":""}" data-a="filt" data-v="${f[0]}">${f[1]} (${num(F[f[0]].length)})</button>`).join("")}</div>
  ${solutions(x,F[filt],a)||`<p class="mu">${T("اینجا سوالی نیست.","Nichts hier.")}</p>`}`;
}
/* ---------- Schluessel zum Auswendiglernen ---------- */
let km=ls.get(LK+"km","full"),kx=null;
const short=t=>t.replace(/[\p{L}\d]+/gu,w=>w[0]+"_".repeat(Math.min(5,w.length-1)));
function vKey(){
  const L=exams(sec);if(!L.length)return empty();
  const x=L.find(e=>e.id===kx)||L[0];
  return `<h2>${T("کلید جواب برای حفظ کردن","Lösungsschlüssel zum Lernen")}</h2>
  ${L.length>1?`<label for="kx">${T("کدام آزمون؟","Welche Prüfung?")}</label><select id="kx" class="de">${L.map(e=>`<option value="${e.id}" ${e===x?"selected":""}>${esc(e.title)}</option>`).join("")}</select>`:`<p><bdi>${esc(x.title)}</bdi></p>`}
  <div class="row">${[["full",T("جواب کامل","Ganz")],["first",T("فقط حرف اول","Nur Anfangsbuchstaben")],["hide",T("پنهان","Verdeckt")]].map(m=>`<button class="${km===m[0]?"pri":""}" data-a="km" data-v="${m[0]}">${m[1]}</button>`).join("")}</div>
  ${km!=="full"?`<p class="mu">${T("روی هر ردیف بزن تا جوابش پیدا شود.","Tippe auf eine Zeile, um die Lösung zu sehen.")}</p>`:""}
  ${x.parts.map(p=>{const Q=p.groups.flatMap(g=>g.questions).filter(q=>kind(q)!=="write"),let_=Q.every(q=>kind(q)==="mc");
    return `<h3 class="de">${esc(p.name)}</h3>${let_&&km==="full"?`<div class="kl">${Q.map(q=>`<span><small>${esc(q.n)}</small>${esc([].concat(q.a)[0])}</span>`).join("")}</div>`:""}
    <div class="de">${Q.map(q=>{const a=[].concat(q.a)[0],o=kind(q)==="mc"?optsOf(q).find(o=>o.k===a):null,t=o?o.t:a,full=(o?a+"  ":"")+t,ask=q.q&&!/^\s*$/.test(q.q)?q.q.replace(/\*\*/g,""):"";
      return `<button class="kr" data-a="kr" data-t="${esc(full)}"><b>${esc(q.n)}</b><span>${ask?`<small>${esc(ask)}</small>`:""}<span class="ka">${km==="full"?esc(full):km==="first"?esc((o?a+"  ":"")+short(t)):"…"}</span>${q.key?`<small class="kh">${esc(q.key)}</small>`:""}${q.own?`<small dir="auto">${T("جواب از خودم، نه از پی‌دی‌اف","von Claude gelöst, nicht aus dem PDF")}</small>`:""}</span></button>`}).join("")}</div>`}).join("")}`;
}
/* ---------- Woerter ---------- */
const DAY=864e5;
function allWords(){
  const m={};exams(sec).forEach(x=>Object.values(x.qs).forEach(q=>(q.vocab||[]).forEach(w=>{const k=WK(w.w);if(!m[k])m[k]=Object.assign({x:x.id},w)})));
  for(const k in S.words)if(S.words[k].sec===sec&&!m[k])m[k]=S.words[k];return m}
const due=()=>Object.entries(S.words).filter(([,w])=>w.sec===sec&&w.due<=Date.now()).sort((a,b)=>a[1].due-b[1].due).map(e=>e[0]);
const mine=w=>({w:w.w,fa:w.fa||"",ex:w.ex||"",sec,iv:0,ef:2.5,due:Date.now(),n:0,ok:0});
function wlist(){const f=wq.trim().toLowerCase(),L=Object.values(allWords()).filter(w=>!f||(w.w+" "+w.fa).toLowerCase().includes(f)).sort((a,b)=>a.w.replace(/^(der|die|das) /,"").localeCompare(b.w.replace(/^(der|die|das) /,""),"de"));return L.map(w=>wrow(w,w.x)).join("")||`<p class="mu">${T("لغتی پیدا نشد.","Keine Wörter gefunden.")}</p>`}
function vWords(){
  const n=due().length,tot=Object.values(S.words).filter(w=>w.sec===sec).length,d=ls.get(LK+"draft",{});
  return `<h2>${n?T(num(n)+" لغت آماده مرور است",n+" Wörter sind fällig"):tot?T("مرور امروز تمام است","Für heute fertig"):T("لغت‌ها","Wörter")}</h2><p class="mu">${T(num(tot)+" لغت در مرور تو هست. دکمه «به مرور» هر لغت را به کارت‌ها اضافه می‌کند.",tot+" Wörter in deinen Karten.")}</p><div class="row"><button class="pri" data-a="rev" ${n?"":"disabled"}>${T("شروع مرور","Wiederholen")}</button></div>
  <details><summary>${T("افزودن لغت خودم","Eigenes Wort hinzufügen")}</summary><label for="nw">${T("لغت آلمانی با آرتیکل","Deutsches Wort mit Artikel")}</label><input id="nw" class="de" data-dr="w" value="${esc(d.w)}" autocapitalize="off"><label for="nf">${T("معنی فارسی","Persische Bedeutung")}</label><input id="nf" data-dr="fa" dir="auto" value="${esc(d.fa)}"><label for="ne">${T("جمله مثال","Beispielsatz")}</label><input id="ne" class="de" data-dr="ex" value="${esc(d.ex)}"><div class="row"><button class="pri" data-a="wnew">${T("ذخیره","Speichern")}</button></div></details>
  <input id="wq" type="search" placeholder="${T("جستجوی لغت","Wort suchen")}" aria-label="${T("جستجوی لغت","Wort suchen")}" value="${esc(wq)}" style="margin-top:12px"><div id="wl">${wlist()}</div>`;
}
const nxt=(w,r)=>r===0?0:r===1?Math.max(1,Math.round((w.iv||.8)*1.2)):r===2?(w.iv?Math.round(w.iv*w.ef):1):(w.iv?Math.round(w.iv*w.ef*1.3):4);
function vCard(){
  const w=S.words[card.k];if(!w){card=null;return vWords()}
  return `<p class="mu">${T(num(card.left)+" کارت مانده","Noch "+card.left+" Karten")}</p><div class="fc"><div class="de">${esc(w.w)}</div>${card.open?`<p style="font-size:22px;font-weight:600" dir="auto">${esc(w.fa)}</p><div class="de s">${esc(w.ex)}</div>`:""}</div>
  ${card.open?`<div class="rate">${[T("بلد نبودم","Nochmal"),T("سخت","Schwer"),T("خوب","Gut"),T("آسان","Einfach")].map((t,i)=>`<button data-a="rate" data-v="${i}">${t}<small>${i?num(nxt(w,i))+T(" روز"," T."):T("همین الان","gleich")}</small></button>`).join("")}</div>`:`<div class="row"><button class="pri" data-a="flip">${T("نشان بده","Zeigen")}</button><button data-a="say" data-v="${esc(w.w)}">${T("تلفظ","Aussprache")}</button></div>`}<div class="row"><button data-a="tab" data-v="words">${T("پایان مرور","Beenden")}</button></div>`;
}
function nextCard(){const d=due();if(!d.length){card=null;toast(T("آفرین، مرور تمام شد","Geschafft!"))}else card={k:d[0],open:false,left:d.length};draw()}
/* ---------- Grammatik & Analyse ---------- */
const doneAtt=()=>Object.values(S.att).filter(a=>a.done&&E[a.exam]?.section===sec).sort((a,b)=>b.done-a.done);
function gstat(){const m={};doneAtt().forEach(a=>{const g=grade(a).gram;for(const t in g){const k=gramOf(E[a.exam],t)?.title||t,v=m[k]=m[k]||[0,0];v[0]+=g[t][0];v[1]+=g[t][1]}});return m}
function vGrammar(){
  const m={},st=gstat();exams(sec).forEach(x=>(x.grammar||[]).forEach(g=>m[g.title]=m[g.title]||g));const L=Object.values(m);if(!L.length)return empty();
  return `<h2>${T("گرامر سوال‌ها","Grammatik aus den Prüfungen")}</h2>`+L.map(g=>{const s=st[g.title];return gcard(g,false,s?` <span class="mu">${num(s[0])} ${T("از","von")} ${num(s[1])} ${T("درست","richtig")}</span>`:"")}).join("");
}
const vBack0=()=>`<div class="empty"><h2>${T("هنوز آزمونی نداده‌ای","Noch keine Prüfung gemacht")}</h2><p>${T("بعد از اولین آزمون، نمره هر بخش، زمان و نقطه‌ضعف‌هایت اینجا می‌آید.","Nach der ersten Prüfung siehst du hier Punkte, Zeit und Schwächen.")}</p><button class="pri" data-a="tab" data-v="exams">${T("رفتن به آزمون‌ها","Zu den Prüfungen")}</button></div>`;
function vBack(){return vShare()+`<h3>${T("همگام‌سازی و پشتیبان","Abgleich und Sicherung")}</h3>${sy?`<p>${sy.state==="off"?T("همگام‌سازی اختیاری است و آزمون‌ها بدون آن هم کامل کار می‌کنند. فقط برای وقتی است که همین دفتر را روی چند گوشی یا لپ‌تاپ خودت می‌خواهی.","Der Abgleich ist freiwillig. Alle Prüfungen funktionieren auch ohne ihn."):T(...SY[sy.state])}</p><div class="row"><button data-a="syn">${sy.state==="off"?T("روشن کردن همگام‌سازی","Abgleich einschalten"):T("همگام‌سازی","Abgleich")}</button></div>`:""}
  <p class="mu">${T("پشتیبان همه نتیجه‌ها، لغت‌ها و آزمون‌های نیمه‌کاره را دارد. برگرداندنش چیزی را پاک نمی‌کند.","Enthält alle Ergebnisse, Wörter und offenen Prüfungen. Beim Zurückholen wird nichts gelöscht.")}</p>
  <div class="row"><button data-a="bfile">${T("دانلود پشتیبان","Sicherung laden")}</button><button data-a="bopen">${T("برگرداندن از فایل","Aus Datei zurückholen")}</button></div>
  <div class="row"><button data-a="bcopy">${T("کپی به شکل متن","Als Text kopieren")}</button><button data-a="bpaste">${T("وارد کردن متن","Text einfügen")}</button></div>`}
function vStats(){
  const A=doneAtt();if(!A.length)return vBack0()+vBack();
  const sk={};A.forEach(a=>Object.values(grade(a).parts).forEach(p=>{const v=sk[p.p.name]=sk[p.p.name]||[0,0];v[0]+=p.pts;v[1]+=p.max}));
  const bar=(n,v)=>`<div class="br"><bdi>${esc(n)}</bdi><span>${num(v[1]?Math.round(v[0]/v[1]*100):0)}${T("٪"," %")}</span><i><b style="width:${v[1]?v[0]/v[1]*100:0}%"></b></i></div>`;
  const weak=Object.entries(gstat()).filter(([,v])=>v[0]<v[1]).sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1]).slice(0,6);
  return `<h2>${T("میانگین هر مهارت","Durchschnitt pro Teil")}</h2>${Object.entries(sk).filter(([,v])=>v[1]).map(([n,v])=>bar(n,v)).join("")}${weak.length?`<h3>${T("ضعیف‌ترین گرامرها","Schwächste Grammatik")}</h3>${weak.map(([n,v])=>bar(n,v)).join("")}`:""}
  <h3>${T("آزمون‌های قبلی","Bisherige Prüfungen")}</h3>${A.map(a=>{const g=grade(a);return `<div class="w"><div><bdi><b>${esc(E[a.exam].title)}</b></bdi><br><span class="mu">${day(a.done)}${a.only?T("، تمرین اشتباه‌ها",", Fehlertraining"):""}</span></div><b>${num(g.pct)}${T("٪"," %")}</b><button data-a="res" data-v="${a.id}">${T("دیدن","Öffnen")}</button><button data-a="delq" data-v="${a.id}">${T("حذف","Löschen")}</button></div>`}).join("")}
  ${vBack()}`;
}
function save(o,n){const u=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:"application/json"})),l=document.createElement("a");l.href=u;l.download=n;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);toast(T("فایل پشتیبان در دانلودها ذخیره می‌شود","Sicherung wird heruntergeladen"))}
/* Gemeinsames Heft */
function vShare(){if(!sh)return "";const on=sh.state!=="off";
  return `<h3>${T("دفتر مشترک","Gemeinsames Heft")}</h3>${on?`<p id="shmsg" role="status">${T(...SH[sh.state])}</p><p class="mu">${T("هر چیزی که هر کدامتان ثبت کنید، خودکار برای همه ذخیره می‌شود.","Alles wird automatisch für alle gespeichert.")}</p><div class="row"><button class="pri" data-a="shlink">${T("فرستادن لینک دعوت","Link teilen")}</button><button data-a="shoff">${T("جدا کردن این دستگاه","Gerät trennen")}</button></div>`
  :`<p>${T("با دفتر مشترک، کار تو و دوستت خودکار یک‌جا ذخیره می‌شود. فقط سازنده دفتر یک بار آن را روشن می‌کند؛ بقیه فقط لینک و رمز لازم دارند.","Einer schaltet es einmal ein, alle anderen brauchen nur Link und Passwort.")}</p><div class="row"><button data-a="shnew">${T("روشن کردن دفتر مشترک","Gemeinsames Heft einrichten")}</button></div>`}${ls.get(LK+"bak0")?`<div class="row"><button data-a="shbak">${T("دانلود نسخه قبل از اشتراک","Stand vor dem Teilen laden")}</button></div>`:""}`}
function shDlg(){dlg(`<h2>${T("روشن کردن دفتر مشترک","Gemeinsames Heft einrichten")}</h2><p class="opt">${T("این کار فقط برای صاحب دفتر است، یک بار. دوستت هیچ‌کدام از این‌ها را لازم ندارد.","Nur für die Besitzerin, einmalig.")}</p><ol class="steps">
  <li>${T("این صفحه را باز کن و فقط دکمه سبز Create repository را بزن.","Seite öffnen und „Create repository“ wählen.")}<br><a class="btn" target="_blank" rel="noopener" href="https://github.com/new?name=${sh.DATA}&visibility=private">${T("۱. ساخت جای ذخیره","1. Speicherort anlegen")}</a></li>
  <li>${T("این صفحه را باز کن. زیر Repository access گزینه <bdi>Only select repositories</bdi> را بزن و فقط","Seite öffnen, „Only select repositories“ und nur")} <bdi>${sh.DATA}</bdi> ${T("را انتخاب کن. بعد Generate token را بزن.","wählen, dann „Generate token“.")}<br><a class="btn" target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new?name=daftar-sareh&expires_in=none&contents=write">${T("۲. ساخت کلید","2. Schlüssel erstellen")}</a></li>
  <li>${T("متنی را که با <bdi dir=ltr>github_pat_</bdi> شروع می‌شود کپی کن و اینجا بچسبان.","Text mit github_pat_ kopieren und hier einfügen.")}</li></ol>
  <label for="shk">${T("کلید","Schlüssel")}</label><input id="shk" type="password" dir="ltr" autocomplete="off" autocapitalize="none" spellcheck="false">
  <label for="shp">${T("رمز ورود همین دفتر","Passwort dieses Hefts")}</label><input id="shp" type="password" dir="ltr" autocomplete="off" autocapitalize="none" spellcheck="false">
  <p id="sherr" role="alert"></p><p class="mu">${T("هر کس لینک و رمز را داشته باشد می‌تواند نتیجه‌های این دفتر مشترک را ببیند و عوض کند. به بقیه گیت‌هابت دسترسی ندارد.","Wer Link und Passwort hat, kann diese Ergebnisse lesen und ändern, sonst nichts.")}</p>
  <div class="row"><button class="pri" data-a="shmake">${T("بساز","Einrichten")}</button><button data-a="close">${T("بستن","Schließen")}</button></div>`)}
function shLink(){dlg(`<h2>${T("لینک دعوت","Einladungslink")}</h2><p>${T("این لینک را برای دوستت بفرست و رمز دفتر را جدا به او بگو. خودت هم روی گوشی یا لپ‌تاپ دیگرت همین لینک را باز کن.","Link schicken, Passwort getrennt mitteilen.")}</p><textarea id="shl" rows="4" readonly dir="ltr" class="de">${esc(sh.link)}</textarea><div class="row"><button class="pri" data-a="shcopy">${T("کپی لینک","Link kopieren")}</button>${navigator.share?`<button data-a="shsend">${T("فرستادن","Teilen")}</button>`:""}<button data-a="close">${T("بستن","Schließen")}</button></div>`)}
function synDlg(){
  if(!sy)return;
  if(sy.state!=="off"&&sy.state!=="auth"&&sy.state!=="scope")return dlg(`<h2>${T("همگام‌سازی روشن است","Abgleich ist an")}</h2><p>${T("حساب گیت‌هاب","GitHub-Konto")}: <bdi dir="ltr">${esc(sy.login)}</bdi></p><p id="symsg" role="status">${T(...SY[sy.state])}</p><p class="mu">${T("روی هر دستگاه دیگر هم همین‌جا با همین حساب گیت‌هاب وصل شو.","Auf jedem weiteren Gerät mit demselben GitHub-Konto verbinden.")}</p><div class="row"><button class="pri" data-a="synow">${T("الان همگام کن","Jetzt abgleichen")}</button><button data-a="synoff">${T("قطع این دستگاه","Gerät trennen")}</button><button data-a="close">${T("بستن","Schließen")}</button></div>`);
  dlg(`<h2>${T("وصل کردن این دستگاه","Dieses Gerät verbinden")}</h2><p class="opt"><b>${T("این کار اختیاری است.","Das ist freiwillig.")}</b> ${T("آزمون‌ها، تدریس و لغت‌ها بدون آن هم کامل کار می‌کنند. اگر گیت‌هاب نداری، این پنجره را ببند.","Prüfungen, Lektionen und Wörter funktionieren auch ohne. Ohne GitHub-Konto einfach schließen.")}</p><div class="row"><button data-a="close">${T("بستن، لازم ندارم","Schließen, brauche ich nicht")}</button></div><ol class="steps"><li>${T("این صفحه گیت‌هاب را باز کن. همه‌چیزش از قبل پر شده.","Diese GitHub-Seite öffnen, sie ist schon ausgefüllt.")}<br><a class="btn" target="_blank" rel="noopener" href="https://github.com/settings/tokens/new?scopes=gist&description=daftar-sareh">${T("ساخت توکن در گیت‌هاب","Token bei GitHub erstellen")}</a></li>
  <li>${T("Expiration را روی No expiration بگذار، برو پایین و دکمه سبز Generate token را بزن.","Expiration auf „No expiration“, unten auf „Generate token“.")}</li><li>${T("متنی را که با <bdi>ghp_</bdi> شروع می‌شود کپی کن و اینجا بچسبان.","Den Text mit ghp_ kopieren und hier einfügen.")}</li></ol>
  <label for="tok">${T("توکن","Token")}</label><input id="tok" type="password" dir="ltr" autocomplete="off" autocapitalize="none" spellcheck="false"><p id="symsg" role="status">${sy.state==="off"?"":T(...SY[sy.state])}</p><p class="mu">${T("توکن فقط روی همین دستگاه می‌ماند. آن را برای کسی نفرست.","Das Token bleibt nur auf diesem Gerät.")}</p><div class="row"><button class="pri" data-a="synon">${T("وصل کن","Verbinden")}</button><button data-a="close">${T("بستن","Schließen")}</button></div>`);
}
/* Sicherung zurueckholen: fehlende Eintraege kommen dazu, bei gleichen gewinnt der neuere */
function restore(txt){
  try{const o=JSON.parse(txt);if(!o||!o.de_nb)throw 0;let n=0;
    for(const k of ["att","words"])for(const i of Object.keys(isO(o[k])?o[k]:{})){const x=o[k][i],key=k+"/"+i,a=own(S[k],i),t=+own(o.mt,key)||0;if(!IDS.test(i)||!good(k,x)||run?.id===i)continue;if(k==="att")x.id=i;
      if(!a){put(k,i,x);n++}else if(t>stamp(k,a,mt[key])){put(k,i,x,t);n++}}
    $("dlg").close();draw(true);toast(n?T(num(n)+" مورد برگشت",n+" Einträge übernommen"):T("همه‌چیز از قبل اینجا بود","Alles war schon vorhanden"));
  }catch(e){toast(T("این پشتیبان درست نیست","Ungültige Sicherung"))}}
/* ---------- Ereignisse ---------- */
const AC={
  lang(){lang=lang==="fa"?"de":"fa";ls.set(LK+"lang",lang);draw(true)},
  sec(v){go(v+"-exams")},tab(v){go(sec+"-"+v)},setup,start,close(){$("dlg").close()},
  lesson(v){go("l-"+v)},res(v){go("r-"+v)},
  stp(v,b){const i=$(v);i.value=Math.max(1,(parseFloat(i.value)||0)+ +b.dataset.d)},
  resume(v){enter(clone(S.att[v]))},
  pause:pauseDlg,
  cont(v,b){const k=ck(),m=$("mleft");if(k&&m&&m.value!==b.dataset.o)run.left[k]=val("mleft",1)*60;$("dlg").close()},
  leave(){const s=E[run.exam].section;pause();run=null;$("dlg").close();location.replace("#"+s+"-exams")},
  ask,submit(){tick();if(run)submit()},
  gprev(){if(run.gi>0){run.gi--;hush();show()}},gnext(){if(run.gi<groups().length-1){run.gi++;hush();show()}else ask()},
  gopart(v){run.gi=groups().findIndex(g=>g.p.id===v);hush();show()},
  jump(v){if(!v)return;const i=groups().findIndex(g=>g.q.some(q=>q.id===v));if(i<0)return;if(i!==run.gi){run.gi=i;hush();show(v)}else $("q-"+v).scrollIntoView({block:"start"})},
  pick(v,b){const q=b.dataset.q;if(run.ans[q]===v)delete run.ans[q];else run.ans[q]=v;paint();put("att",run.id,run)},
  flag(v){if(run.flag[v])delete run.flag[v];else run.flag[v]=1;paint();put("att",run.id,run)},
  play(v){const g=groups()[run.gi].g,n=run.plays[v]=(run.plays[v]||0)+1;put("att",run.id,run);sound(g);const b=$("sheet").querySelector("[data-a=play]");if(g.plays){b.disabled=n>=g.plays;b.nextElementSibling.textContent=`${n} von ${g.plays} Mal gehört`}},
  playr(v){for(const x of Object.values(E))for(const p of x.parts)for(const g of p.groups)if(g.id===v&&x.id===(page.l||S.att[page.r].exam)){hush();sound(g);return}},
  say(v){say(v)},
  fix(v){const a=clone(S.att[page.r]),q=E[a.exam].qs[v];a.fix=a.fix||{};a.fix[v]=isRight(q,a.ans[v],a)?0:1;put("att",a.id,a);draw(true)},
  txt(v){const g=groups()[run.gi].g;run.seen=run.seen||{};run.seen[v]=1;put("att",run.id,run);show()},
  km(v){km=v;ls.set(LK+"km",v);draw(true)},
  kr(v,b){b.querySelector(".ka").textContent=b.dataset.t},
  filt(v){filt=v;draw(true)},
  retry(v){const a=S.att[v],only=qsOf(a).filter(q=>kind(q)!=="write"&&!isRight(q,a.ans[q.id],a)).map(q=>q.id);begin({exam:a.exam,mode:"none",parts:a.parts,only,left:{}})},
  delq(v){dlg(`<h2>${T("این نتیجه حذف شود؟","Ergebnis löschen?")}</h2><div class="row"><button class="pri" data-a="delok" data-v="${v}">${T("حذف","Löschen")}</button><button data-a="close">${T("نه","Nein")}</button></div>`)},
  delok(v){del("att",v);$("dlg").close();draw(true)},
  wadd(v,b){const k=b.dataset.k;if(S.words[k])del("words",k);else{let w=null;for(const x of Object.values(E))for(const q of Object.values(x.qs))w=w||(q.vocab||[]).find(z=>z.w===v);if(!w)return;put("words",k,mine(w))}
    if(tab==="words"&&!page)draw(true);else document.querySelectorAll(`[data-k="${k}"]`).forEach(z=>z.textContent=S.words[k]?T("حذف از مرور","Entfernen"):T("به مرور","Merken"))},
  waddall(v){let n=0;Object.values(E[v].qs).forEach(q=>(q.vocab||[]).forEach(w=>{const k=WK(w.w);if(!S.words[k]){put("words",k,mine(w));n++}}));draw(true);toast(T(num(n)+" لغت اضافه شد",n+" Wörter hinzugefügt"))},
  wnew(){const w={w:$("nw").value.trim(),fa:$("nf").value.trim(),ex:$("ne").value.trim()};if(!w.w||!w.fa){toast(T("لغت و معنی را بنویس","Wort und Bedeutung eingeben"));return}const k=WK(w.w);if(S.words[k]){toast(T("این لغت از قبل هست","Schon vorhanden"));return}put("words",k,mine(w));ls.set(LK+"draft",{});draw(true);toast(T("ذخیره شد","Gespeichert"))},
  rev:nextCard,flip(){card.open=true;draw(true)},
  rate(v){const w=clone(S.words[card.k]),r=+v,i=nxt(w,r);w.n++;if(r)w.ok++;w.ef=Math.max(1.3,w.ef+[-.2,-.15,0,.15][r]);w.iv=i;w.due=r?new Date().setHours(0,0,0,0)+i*DAY:Date.now();put("words",card.k,w);nextCard()},
  bcopy(){const t=JSON.stringify(state());navigator.clipboard.writeText(t).then(()=>toast(T("کپی شد","Kopiert")),()=>dlg(`<h2>${T("این متن را کپی کن","Text kopieren")}</h2><textarea rows="8" readonly class="de">${esc(t)}</textarea><div class="row"><button data-a="close">${T("بستن","Schließen")}</button></div>`))},
  bpaste(){dlg(`<h2>${T("متن پشتیبان را بچسبان","Sicherung einfügen")}</h2><textarea id="bin" rows="8" class="de"></textarea><div class="row"><button class="pri" data-a="bin">${T("وارد کن","Übernehmen")}</button><button data-a="close">${T("بستن","Schließen")}</button></div>`)},
  bin(){restore($("bin").value)},
  bfile(){const d=new Date();save(state(),`daftar-sareh-${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}.json`)},
  bopen(){const i=document.createElement("input");i.type="file";i.accept=".json,application/json,text/plain";i.onchange=async()=>{if(i.files[0])restore(await i.files[0].text())};i.click()},
  shnew:shDlg,shlink:shLink,
  shcopy(){navigator.clipboard.writeText(sh.link).then(()=>toast(T("لینک کپی شد","Link kopiert")),()=>$("shl").select())},
  shsend(){navigator.share({title:T("دفتر درسی ساره","Sarehs Lernheft"),url:sh.link}).catch(()=>{})},
  shbak(){save(ls.get(LK+"bak0"),"daftar-sareh-ghabl.json")},
  shoff(){sh.off();draw(true);toast(T("این دستگاه جدا شد. اطلاعاتت روی همین گوشی می‌ماند.","Getrennt, Daten bleiben hier."))},
  async shmake(v,b){const t=$("shk").value.trim(),m=$("sherr"),pw=$("shp").value;if(!t||!pw){m.textContent=T("کلید و رمز را بنویس.","Schlüssel und Passwort eingeben.");return}
    b.disabled=true;m.textContent=T("در حال ساختن…","Wird eingerichtet…");
    try{await sh.make(t,pw);draw(true);shLink()}catch(e){b.disabled=false;const X={kind:["این متن کلید درست نیست. باید با github_pat شروع شود.","Falsche Art von Schlüssel."],auth:["کلید درست نیست. کامل کپی‌اش کن.","Schlüssel stimmt nicht."],pw:["رمز دفتر درست نیست.","Das Passwort stimmt nicht."],repo:["جای ذخیره پیدا نشد. قدم ۱ را انجام بده و در قدم ۲ همان را انتخاب کن.","Repository nicht gefunden."],public:["این جای ذخیره عمومی است. باید Private باشد.","Repository muss privat sein."],wide:["این کلید به چیزهای دیگر گیت‌هابت هم دسترسی دارد. یک کلید تازه بساز و فقط همان یک مورد را انتخاب کن.","Schlüssel öffnet zu viel, bitte nur dieses eine Repository wählen."],scope:["این کلید اجازه نوشتن ندارد. از دکمه ۲ دوباره بساز.","Kein Schreibrecht."]};m.textContent=T(...(X[e.message]||["وصل نشد. اینترنت را چک کن و دوباره بزن.","Keine Verbindung."]))}},
  syn:synDlg,
  async synon(v,b){const t=$("tok").value.trim(),m=$("symsg");if(!t){m.textContent=T("اول توکن را اینجا بچسبان.","Bitte zuerst das Token einfügen.");return}
    b.disabled=true;m.textContent=T("در حال وصل شدن…","Verbinde…");
    try{await sy.on(t);synDlg()}catch(e){b.disabled=false;m.textContent=e.message==="scope"?T(...SY.scope):e.message==="auth"?T("توکن درست نیست. کامل کپی‌اش کن و دوباره بچسبان.","Das Token stimmt nicht."):T("وصل نشد. اینترنت را چک کن و دوباره بزن.","Keine Verbindung, bitte erneut versuchen.")}},
  synow(){sy.run()},
  synoff(){sy.off();$("dlg").close();draw(true);toast(T("همگام‌سازی این دستگاه خاموش شد. اطلاعاتت سر جایش است.","Abgleich aus, Daten bleiben hier."))}
};
function sound(g){if(g.audio){const a=$("au-"+g.id);a.currentTime=0;a.play().catch(()=>toast(T("صدا پخش نشد","Ton nicht verfügbar")))}else say([].concat(g.script).flatMap(t=>tts?[t]:t.match(/[^.!?]+[.!?]*/g)))}
document.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b&&!b.disabled)AC[b.dataset.a](b.dataset.v,b)});
document.addEventListener("change",e=>{if(e.target.name==="tm")modeUI();if(e.target.id==="kx"){kx=e.target.value;draw(true)}
  if(e.target.dataset.self){const a=clone(S.att[page.r]),q=E[a.exam].qs[e.target.dataset.self],v=parseFloat(e.target.value);a.self=a.self||{};if(isNaN(v))delete a.self[q.id];else a.self[q.id]=Math.max(0,Math.min(q.pts,v));put("att",a.id,a);draw(true);toast(T("نمره حساب شد","Übernommen"))}});
document.addEventListener("input",e=>{const t=e.target;
  if(t.dataset.in&&run){run.ans[t.dataset.in]=t.value;if(!t.value)delete run.ans[t.dataset.in];paint();put("att",run.id,run)}
  else if(t.id==="wq"){wq=t.value;$("wl").innerHTML=wlist()}
  else if(t.dataset.dr){const d=ls.get(LK+"draft",{});d[t.dataset.dr]=t.value;ls.set(LK+"draft",d)}});
/* Nach dem Pause-Dialog laeuft die Uhr weiter, egal wie er geschlossen wurde */
$("dlg").addEventListener("close",()=>{if(run&&!on)play()});
addEventListener("hashchange",route);
addEventListener("pagehide",()=>{if(run&&on){tick();if(run)put("att",run.id,run)}});
$("main").textContent=T("در حال باز کردن دفتر…","Wird geladen…");
load().then(()=>{if(location.hash==="#run")history.replaceState(null,"","#telc-exams");route();connect();const mg=o=>far=>{const p=merge(far);if(mch)o()?.touch();return p};
  sy=window.nbSync?.({state,merge:mg(()=>sh),ui:syncUI})||null;sh=window.nbShare?.({state,merge:mg(()=>sy),ui:syncUI})||null;sy?.start();sh?.start();if(!run)draw(true);window.claude?.use?.("tts").then(t=>tts=t).catch(()=>{})});
}

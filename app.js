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
const fa=s=>`<div dir="auto">${fmt(s).replace(/\[\[(.+?)\]\]/g,'<bdi dir="ltr" lang="de">$1</bdi>')}</div>`;

/* ---------- Speichern: immer lokal, dazu Cloud wenn vorhanden ---------- */
const S={att:ls.get(LK+"att",{}),words:ls.get(LK+"words",{}),txt:ls.get(LK+"txt",{})},KS=["att","words","txt"];
let dirty=ls.get(LK+"dirty",{}),db=null,uid=null,cloud="local",busy=false,ft,sy=null,sh=null,mch=false;
/* mt = letzte Aenderung je Eintrag, rip = Zeitpunkt der Loeschung; beides braucht der Abgleich */
const mt=ls.get(LK+"mt",{}),rip=ls.get(LK+"rip",{});
const keep=k=>{ls.set(LK+k,S[k]);ls.set(LK+"dirty",dirty);ls.set(LK+"mt",mt);ls.set(LK+"rip",rip)};
const now1=key=>Math.max(Date.now(),(mt[key]||0)+1,(rip[key]||0)+1);
function put(k,id,o,t){const key=k+"/"+id;S[k][id]=o;mt[key]=t||now1(key);delete rip[key];dirty[key]=1;keep(k);clearTimeout(ft);ft=setTimeout(flush,1200);sy?.touch();sh?.touch()}
function del(k,id){const key=k+"/"+id;delete S[k][id];rip[key]=now1(key);delete mt[key];dirty[key]=2;keep(k);clearTimeout(ft);ft=setTimeout(flush,300);sy?.touch();sh?.touch()}
const isO=o=>!!o&&typeof o==="object"&&!Array.isArray(o),own=(o,k)=>isO(o)&&Object.hasOwn(o,k)?o[k]:undefined;
const good=(k,o)=>isO(o)&&(k==="txt"?typeof o.text==="string"&&typeof o.k==="string":k==="att"?typeof o.exam==="string"&&isO(o.ans)&&Array.isArray(o.parts):typeof o.w==="string"&&typeof o.fa==="string");
const IDS=/^[a-z][a-z0-9]{3,}$/,stamp=(k,o,t)=>+t||(k!=="words"&&(o.done||o.started))||1;
const state=()=>({de_nb:1,v:2,att:S.att,words:S.words,txt:S.txt,mt,rip});
/* Zwei Staende vereinen: je Eintrag gewinnt die juengere Aenderung, nichts wird pauschal ueberschrieben.
   Rueckgabe: hat dieses Geraet etwas, das dem anderen Stand fehlt? */
function merge(far){
  let push=false,ch=false;const old=Date.now()-180*864e5;
  for(const k of KS){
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
      if(run?.id===id||(a&&page?.t===id)||(!b&&(card?.k===id||page?.r===id)))continue;
      if(b){if(k!=="words")b.id=id;S[k][id]=b;mt[key]=tb;delete rip[key]}else{delete S[k][id];delete mt[key];rip[key]=tb}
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
    for(const k of KS)col(k).onSnapshot(snap=>{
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
const SEC={telc:["تلک","telc"],kolleg:["کالج","Kolleg"],testas:["تست اس","TestAS"],schreiben:["شغایبن","Schreiben"],physik:["فیزیک","Physik"],chemie:["شیمی","Chemie"]};
/* Der Reiter Kolleg hat drei Faecher. Biologie behaelt den alten Schluessel "kolleg", daran haengen gespeicherte Woerter. */
const FACH={kolleg:["زیست","Biologie"],physik:["فیزیک","Physik"],chemie:["شیمی","Chemie"]},TOP=["telc","kolleg","testas","schreiben"],isK=()=>!!FACH[sec];
const E={};let list=[],loadErr=false;
/* Auf GitHub Pages liefert web/lock.js die entschluesselten Daten ueber nbGet */
const getJ=window.nbGet||(async p=>(await fetch("data/"+p+".json",{cache:"no-cache"})).json());
let getW;
async function load(){
  getW=Promise.all([getJ("schreiben").then(w=>W=w).catch(()=>{loadErr=true}),getJ("bio").then(b=>B=b).catch(()=>{loadErr=true})]);
  try{
    list=await getJ("index");
    await Promise.all(list.map(async m=>{try{
      const x=await getJ("exams/"+m.id);
      x.qs={};x.parts.forEach(p=>p.groups.forEach(g=>g.questions.forEach(q=>{q.part=p;q.group=g;x.qs[q.id]=q})));E[m.id]=x}catch(e){loadErr=true}}));
    list=list.filter(m=>E[m.id]);
  }catch(e){loadErr=true}
  await getW;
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
const WT=[["learn","یادگیری","Lernen"],["write","نوشتن و تصحیح","Schreiben"],["models","متن نمونه","Muster"],["words","عبارت‌ها","Redemittel"],["score","معیار نمره","Bewertung"],["plugin","پلاگین","Plugin"]],KT=[["learn","درس‌ها","Lektionen"],["exams","آزمون‌ها","Prüfungen"],["words","لغت‌ها","Wörter"],["stats","تحلیل","Analyse"]],tabsOf=()=>isW()?WT:isK()?KT:TABS;
let sec="telc",tab="exams",page=null,run=null,card=null,filt="all",wq="";
const go=h=>{if(location.hash.slice(1)===h)route();else location.hash=h};
function route(){
  const h=location.hash.slice(1);
  if(h==="run"&&run)return;
  if(run){pause(true);run=null}
  hush();wstop();if(page?.t){sy?.touch();sh?.touch()}card=null;page=null;filt="all";
  if(h.startsWith("r-")&&S.att[h.slice(2)]&&E[S.att[h.slice(2)].exam]){page={r:h.slice(2)};sec=E[S.att[page.r].exam].section;tab="stats"}
  else if(h.startsWith("l-")&&E[h.slice(2)]){page={l:h.slice(2)};sec=E[page.l].section;tab=isK()?"exams":"lessons"}
  else if(h.startsWith("b-")&&bles(h.slice(2))){page={b:h.slice(2)};sec=fachOf(page.b);tab="learn"}
  else if(h.startsWith("q-")&&B?.src.some(q=>q.id===h.slice(2))){page={q:h.slice(2)};sec=B.src.find(q=>q.id===page.q).fach||"kolleg";tab="learn"}
  else if(W&&h.startsWith("w-")&&W.lessons.some(l=>l.id===h.slice(2))){page={w:h.slice(2)};sec="schreiben";tab="learn"}
  else if(W&&h.startsWith("t-")&&S.txt[h.slice(2)]?.k==="e"){page={t:h.slice(2)};sec="schreiben";tab="write"}
  else{const [s,t]=h.split("-");if(SEC[s])sec=s;tab=tabsOf().some(x=>x[0]===t)?t:tabsOf()[0][0]}
  draw();
}
function draw(quiet){
  document.documentElement.lang=lang;document.documentElement.dir=T("rtl","ltr");
  document.body.classList.toggle("run",!!run);
  if(run)return;
  $("h1").textContent=T("دفتر درسی ساره","Sarehs Lernheft");$("lang").textContent=T("Deutsch","فارسی");syncUI();
  $("secs").innerHTML=TOP.map(k=>{const n=exams(k).length;return `<button data-a="sec" data-v="${k}" aria-current="${k===(isK()?"kolleg":sec)}">${T(...SEC[k])}<small>${k==="schreiben"?T("آموزش","Training"):k==="kolleg"?T("۳ بخش","3 Fächer"):n?num(n)+T(" آزمون",n>1?" Prüfungen":" Prüfung"):T("خالی","leer")}</small></button>`}).join("");
  $("fach").hidden=!isK();$("fach").innerHTML=isK()?Object.keys(FACH).map(k=>`<button data-a="sec" data-v="${k}" aria-current="${k===sec}">${T(...FACH[k])}</button>`).join(""):"";
  $("tabs").innerHTML=tabsOf().map(t=>`<button data-a="tab" data-v="${t[0]}" aria-current="${t[0]===tab}">${T(t[1],t[2])}</button>`).join("");
  $("main").innerHTML=page?.r?vResult(page.r):page?.l?vLesson(page.l):page?.b?vBio(page.b):page?.q?vQuelle(page.q):card?vCard():isW()?(!W?empty():page?.w?vWLesson(page.w):page?.t&&S.txt[page.t]?vText(page.t):({learn:vLearn,write:vWrite,models:vModels,words:vWords,score:vRubric,plugin:vPlug}[tab])()):({learn:vBioList,exams:vExams,key:vKey,lessons:vLessons,words:vWords,grammar:vGrammar,stats:vStats}[tab])();
  if(!quiet){$("tabs").querySelector("[aria-current=true]")?.scrollIntoView({block:"nearest",inline:"center"});scrollTo(0,0)}
}
const empty=()=>isK()&&!loadErr?`<div class="empty"><h2>${T("بخش "+FACH[sec][0]+" هنوز خالی است","Noch nichts in "+FACH[sec][1])}</h2><p>${T("پی‌دی‌اف‌های "+FACH[sec][0]+" را در چت بفرست تا درس‌ها، شکل‌ها و آزمونش اینجا بیاید.","Schick die PDFs im Chat, dann erscheinen Lektionen, Abbildungen und Tests hier.")}</p></div>`:`<div class="empty"><h2>${T("هنوز آزمونی در بخش «"+SEC[sec][0]+"» نیست","Noch keine Prüfung im Bereich "+SEC[sec][1])}</h2><p>${loadErr?T("بعضی فایل‌ها باز نشدند. اینترنت را چک کن و صفحه را دوباره باز کن.","Einige Dateien konnten nicht geladen werden. Bitte Seite neu öffnen."):T("پی‌دی‌اف را در چت بفرست تا سوال‌هایش اینجا به آزمون تستی تبدیل شود.","Schick das PDF im Chat, dann erscheinen die Aufgaben hier als Prüfung.")}</p></div>`;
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
  if(g.hint)h+=`<p class="mu" dir="auto">${esc(g.hint)}</p>`;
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
  ${q.map(z=>`<div class="q" id="q-${z.id}"><div class="qh"><span class="n">${esc(z.n)}</span><div class="t">${fmt(z.q)}${z.img?`<img src="${esc(z.img)}" alt="">`:""}${qfig(z)}</div><button class="flag" data-a="flag" data-v="${z.id}">Merken</button></div>${typo(z)}${field(z)}</div>`).join("")}`;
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
  let h=`<div class="q" id="s-${q.id}"><div class="qh de"><span class="n">${esc(q.n)}</span><div class="t">${fmt(q.q)}${q.img?`<img src="${esc(q.img)}" alt="">`:""}${qfig(q)}</div></div>`;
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
  const inner=`${q.why?.de&&q.tr?`<h4 class="de">Erklärung</h4><div class="du">${duo([q.why.de,q.why.fa])}</div><h4>${T("ترجمه سوال و جواب درست","Frage und Antwort auf Persisch")}</h4><div class="rf" dir="rtl">${fa(q.tr[0])}<b>${fa(q.tr[1])}</b></div>`:q.why?`<h4>${T("چرا این جواب؟","Warum?")}</h4>${fa(loc(q.why))}`:""}${q.ev?`<blockquote class="de">${esc(q.ev)}</blockquote>`:""}${q.wrong?`<h4>${T("چرا بقیه غلط‌اند؟","Warum nicht die anderen?")}</h4>${Object.entries(q.wrong).map(([o,t])=>`<div><b><bdi>${esc(o)}</bdi></b>: ${fa(loc(t)).replace(/<\/?(p|div)[^>]*>/g,"")}</div>`).join("")}`:""}${q.teach?`<h4>${T("درس این سوال","Lektion")}</h4>${fa(loc(q.teach))}`:""}${q.vocab?.length?`<h4>${T("لغت‌ها","Wörter")}</h4>${q.vocab.map(w=>wrow(w,x.id)).join("")}`:""}${(q.gram||[]).map(i=>gramOf(x,i)).filter(Boolean).map(g=>gcard(g,false,` <span class="mu">${T("گرامر","Grammatik")}</span>`)).join("")}`;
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
      return `<button class="kr" data-a="kr" data-t="${esc(full)}"><b>${esc(q.n)}</b><span>${ask?`<small>${esc(ask)}</small>`:""}<span class="ka">${km==="full"?esc(full):km==="first"?esc((o?a+"  ":"")+short(t)):"…"}</span>${q.key?`<small class="kh">${esc(q.key)}</small>`:""}${q.own?`<small dir="auto">${T("جواب از خودم، نه از پی‌دی‌اف","von Claude gelöst, nicht aus dem PDF")}</small>`:""}</span></button>`}).join("")}</div>`}).join("")}${x.extra?vExtra(x.extra):""}${sec==="telc"?vHoer():""}`;
}
/* Loesungen aus dem PDF, zu denen dort die Aufgaben fehlen */
const vExtra=z=>`<h3 class="de">${esc(z.title)}</h3><p class="mu" dir="auto">${esc(z.note)}</p><div class="de">${z.lines.map(([n,t,fa])=>`<button class="kr" data-a="kr" data-t="${esc(t)}"><b>${esc(n)}</b><span><small dir="auto">${esc(fa)}</small><span class="ka">${km==="full"?esc(t):km==="first"?esc(short(t)):"…"}</span></span></button>`).join("")}</div>`;
/* Lernblatt Hoeren Teil 2 aus Sars Datei */
const vHoer=()=>!W?.hoeren?"":`<h2 style="margin-top:30px">${T("جزوه Hören Teil 2","Lernblatt Hören Teil 2")}</h2><p class="mu">${T(`جواب‌های درست ${num(W.hoeren.length)} متن شنیداری از فایل خودت، با ترجمه. این قسمت به آزمون خاصی وصل نیست.`,`Richtige Aussagen zu ${W.hoeren.length} Hörtexten aus deiner Datei.`)}</p>${W.hoeren.map(h=>`<details><summary>${de(esc(h.t))} <span class="mu">${esc(h.fa)}</span></summary><div class="de">${h.l.map(([t,f],i)=>`<button class="kr" data-a="kr" data-t="${esc(t)}"><b>${i+1}</b><span><span class="ka">${km==="full"?esc(t):km==="first"?esc(short(t)):"…"}</span><small dir="auto">${esc(f)}</small></span></button>`).join("")}</div>${h.s?`<details><summary>${T("خلاصه متن","Zusammenfassung")}</summary>${fa(h.s)}</details>`:""}</details>`).join("")}`;
/* ---------- Woerter ---------- */
const DAY=864e5;
function allWords(){
  const m={};exams(sec).forEach(x=>Object.values(x.qs).forEach(q=>(q.vocab||[]).forEach(w=>{const k=WK(w.w);if(!m[k])m[k]=Object.assign({x:x.id},w)})));
  if(isK())bles().forEach(l=>l.words.forEach(w=>{const k=WK(w.w);if(!m[k])m[k]=Object.assign({g:l.title},w)}));
  if(isW())W.phrases.forEach(g=>g.w.forEach(w=>m[WK(w.w)]=Object.assign({g:g.t},w)));
  for(const k in S.words)if(S.words[k].sec===sec&&!m[k])m[k]=S.words[k];return m}
const due=()=>Object.entries(S.words).filter(([,w])=>w.sec===sec&&w.due<=Date.now()).sort((a,b)=>a[1].due-b[1].due).map(e=>e[0]);
const mine=w=>({w:w.w,fa:w.fa||"",ex:w.ex||"",sec,iv:0,ef:2.5,due:Date.now(),n:0,ok:0});
function wlist(){const f=wq.trim().toLowerCase(),L=Object.values(allWords()).filter(w=>!f||(w.w+" "+w.fa).toLowerCase().includes(f)).sort((a,b)=>a.w.replace(/^(der|die|das) /,"").localeCompare(b.w.replace(/^(der|die|das) /,""),"de"));if(isW()&&!f){const own_=L.filter(w=>!w.g);return W.phrases.map(g=>`<details><summary>${esc(g.t)}</summary>${g.w.map(w=>wrow(w)).join("")}</details>`).join("")+(own_.length?`<h3>${T("لغت‌های خودم","Eigene Wörter")}</h3>${own_.map(w=>wrow(w)).join("")}`:"")}return L.map(w=>wrow(w,w.x)).join("")||`<p class="mu">${T("لغتی پیدا نشد.","Keine Wörter gefunden.")}</p>`}
function vWords(){
  const n=due().length,tot=Object.values(S.words).filter(w=>w.sec===sec).length,d=ls.get(LK+"draft",{});
  return `<h2>${n?T(num(n)+" لغت آماده مرور است",n+" Wörter sind fällig"):tot?T("مرور امروز تمام است","Für heute fertig"):isW()?T("عبارت‌های آماده","Redemittel"):T("لغت‌ها","Wörter")}</h2><p class="mu">${T(num(tot)+" لغت در مرور تو هست. دکمه «به مرور» هر لغت را به کارت‌ها اضافه می‌کند.",tot+" Wörter in deinen Karten.")}</p><div class="row"><button class="pri" data-a="rev" ${n?"":"disabled"}>${T("شروع مرور","Wiederholen")}</button></div>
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
    for(const k of KS)for(const i of Object.keys(isO(o[k])?o[k]:{})){const x=o[k][i],key=k+"/"+i,a=own(S[k],i),t=+own(o.mt,key)||0;if(!IDS.test(i)||!good(k,x)||run?.id===i)continue;if(k!=="words")x.id=i;
      if(!a){put(k,i,x);n++}else if(t>stamp(k,a,mt[key])){put(k,i,x,t);n++}}
    $("dlg").close();draw(true);toast(n?T(num(n)+" مورد برگشت",n+" Einträge übernommen"):T("همه‌چیز از قبل اینجا بود","Alles war schon vorhanden"));
  }catch(e){toast(T("این پشتیبان درست نیست","Ungültige Sicherung"))}}
/* ---------- Biologie (Kolleg): data/bio.json, Bilder einzeln in data/img ---------- */
let B=null,hideP=false,hideT=false;
const fchap=()=>B.chap.filter(k=>(k.fach||"kolleg")===sec);
/* mit id: aus allen Faechern, ohne: nur das offene Fach */
const bles=id=>!B?(id?undefined:[]):id?B.chap.flatMap(k=>k.lessons).find(l=>l.id===id):fchap().flatMap(k=>k.lessons);
const fachOf=id=>B.chap.find(k=>k.lessons.some(l=>l.id===id)).fach||"kolleg";
const blg=id=>"b"+id+"done",bdone=id=>!!S.txt[blg(id)];
/* Bilder erst laden, wenn sie in die Naehe des Bildschirms kommen */
const PC={},pload=i=>{const f=B?.pic[i.dataset.p]?.f;if(!f)return;(PC[f]=PC[f]||getJ("img/"+f)).then(u=>{i.src=u;i.classList.remove("ld")},()=>{delete PC[f];i.alt=T("عکس باز نشد. اینترنت را چک کن و صفحه را دوباره باز کن.","Bild nicht geladen.")})};
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);pload(e.target)}}),{rootMargin:"700px"});
new MutationObserver(()=>{document.querySelectorAll("img.ld:not([data-o])").forEach(i=>{i.dataset.o=1;io.observe(i)});if(document.querySelector(".fgi"))fgon()}).observe(document.body,{childList:true,subtree:true});
const pic=(k,alt)=>{const p=B?.pic[k];return p?`<img class="ld" data-p="${k}" width="${p.w}" height="${p.h}" alt="${esc(alt||"")}">`:""};
const mk=(p,i,q)=>`<${q?"span":"button"} class="mk" style="left:${p[0]}%;top:${p[1]}%" ${q?"":`data-a="fgp" data-v="${i}" aria-label="${num(i+1)}"`}>${q?"":num(i+1)}</${q?"span":"button"}>`;
const qfig=q=>q.fig&&B?.pic[q.fig[0]]?`<div class="fgw qf" style="--ar:${B.pic[q.fig[0]].w/B.pic[q.fig[0]].h}">${pic(q.fig[0],"Abbildung")}${mk([q.fig[1],q.fig[2]],0,1)}</div>`:"";
const sayb=t=>`<button class="sp" data-a="say" data-v="${esc(t)}" aria-label="${T("تلفظ","Aussprache")}"><svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 7h4l5-4v14l-5-4H2z" fill="currentColor"/><path d="M14 6q3 4 0 8" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>`;
function vfig(b,l,j){
  const p=B.pic[b.img],P=b.pts,cap=`<figcaption><span class="de">${esc(b.cap[0])}</span><div class="rf" dir="rtl">${inl(b.cap[1])}</div><small class="mu">${T("از","Aus")}: <bdi>${esc(b.src)}</bdi></small></figcaption>`;
  const w=`<div class="fgw" style="--ar:${p.w/p.h}">${pic(b.img,b.cap[0])}${P?P.map((x,i)=>mk(x,i)).join(""):""}</div>`,z=`<button data-a="zoom" data-v="${l.id}" data-j="${j}">${T("بزرگ کن","Vergrößern")}</button>`;
  if(!P)return `<figure class="fg1">${w}<div class="row">${z}</div>${cap}</figure>`;
  return `<figure class="fig" id="fg-${j}"><div class="fgi">${w}<div class="row">${z}<button data-a="fgh">${hideP?T("نشان دادن اسم‌ها","Namen zeigen"):T("پنهان کردن اسم‌ها","Namen verdecken")}</button></div></div>
  <div class="fgl">${cap}${P.map((x,i)=>`<section class="pt1" data-i="${i}"><button class="mk in" data-a="fgi" data-v="${i}" aria-label="${T("نشان دادن روی شکل","Im Bild zeigen")}">${num(i+1)}</button><div>${hideP?`<button class="hid" data-a="fgr">${T("این چیست؟ بگو، بعد بزن","Was ist das? Antippen")}</button><div hidden>`:"<div>"}<div class="pn"><b class="de">${esc(x[2])}</b>${sayb(x[2])}</div><b class="rf" dir="rtl">${esc(x[3])}</b><div class="du">${duo(x[4])}</div>${x[5]?`<blockquote dir="ltr"><small class="mu de">Im Buch:</small><div class="de">${esc(x[5])}</div><div class="rf" dir="rtl">${esc(x[6])}</div></blockquote>`:""}</div></div></section>`).join("")}</div></figure>`;
}
/* Beim Lesen zeigt das Bild die passende Stelle */
let fgr=0;
function fgon(){cancelAnimationFrame(fgr);fgr=requestAnimationFrame(()=>document.querySelectorAll(".fig").forEach(f=>{
  const im=f.querySelector(".fgi").getBoundingClientRect(),L=[...f.querySelectorAll(".pt1")],two=getComputedStyle(f).display==="grid",y=two?innerHeight*.3:Math.max(0,im.bottom)+8;
  if(f.getBoundingClientRect().bottom<0||im.top>innerHeight)return;
  const c=L.find(x=>x.getBoundingClientRect().bottom>y+24)||L[L.length-1],i=c.dataset.i;if(f.dataset.on===i)return;f.dataset.on=i;
  f.querySelectorAll(".fgw .mk").forEach(m=>m.classList.toggle("on",m.dataset.v===i));L.forEach(x=>x.classList.toggle("on",x===c))}))}
addEventListener("scroll",()=>{if(document.querySelector(".fig"))fgon()},{passive:true});
/* Unterricht: Paare [de,fa], Deutsch oben, persische Uebersetzung darunter */
const inl=t=>fa(t).replace(/<\/?(div|p)[^>]*>/g,"");
const duo=x=>`${x[0]?`<div class="de" lang="de">${inl(x[0])}</div>`:""}${x[1]?`<div class="rf" dir="rtl">${inl(x[1])}</div>`:""}`;
const duob=B0=>B0.map(x=>x.tb?`<div class="scroll"><table dir="ltr">${x.tb.map(r=>`<tr>${r.map(c=>`<td>${duo(c)}</td>`).join("")}</tr>`).join("")}</table></div>`:`<div class="du">${duo(x)}</div>`).join("");
const dh=(d,f)=>`<h3 class="dh"><span class="de" lang="de">${d}</span><span class="rf" dir="rtl">${f}</span></h3>`;
const vread=(b,j)=>`<div class="rd"><div class="row"><button data-a="bsay" data-j="${j}">${T("پخش کل متن","Vorlesen")}</button></div>${b.s.map(x=>`<div class="rs"><div class="de">${esc(x[0])}</div>${sayb(x[0])}<div class="rf" dir="auto">${inl(x[1])}</div></div>`).join("")}<p class="mu">${T("از","Aus")}: <bdi>${esc(b.src)}</bdi></p>${b.note?`<div class="nt">${duob(b.note)}</div>`:""}</div>`;
const bmc=(l,i)=>{const m=l.mc[i],v=mcs[l.id+i];return `<div class="q" id="mc-${l.id}-${i}"><div class="qh"><span class="n">${num(i+1)}</span><div class="t">${duo(m.q)}</div></div><div class="ops">${m.o.map((o,k)=>`<button class="op ${v==null?"":k===m.r?"ok":k===v?"no":""}" dir="ltr" data-a="bmc" data-l="${l.id}" data-i="${i}" data-v="${k}"><span class="od">${duo(o)}</span></button>`).join("")}</div>${v==null?"":`<p class="ver ${v===m.r?"ok":"no"}">${v===m.r?T("درست","Richtig"):T("نه، جواب سبز درست است","Nein, die grüne Antwort stimmt")}</p><div class="du">${duo(m.why)}</div>`}</div>`};
function vBioList(){
  if(!B||!bles().length)return empty();
  const L=bles(),Q=B.src.filter(q=>(q.fach||"kolleg")===sec),n=L.findIndex(l=>!bdone(l.id)),d=L.filter(l=>bdone(l.id)).length;
  return `<h2>${T((sec==="kolleg"?"زیست‌شناسی":FACH[sec][0])+" از صفر",FACH[sec][1]+" von Anfang an")}</h2><p>${T("از درس ۱ شروع کن و به ترتیب برو جلو. تدریس آلمانی است و ترجمه فارسی زیر هر بخش است.","Beginne mit Lektion 1 und gehe der Reihe nach vor.")}</p>
  <p class="mu">${T(num(d)+" از "+num(L.length)+" درس تمام شده",d+" von "+L.length+" Lektionen fertig")}</p>
  ${n>=0?`<div class="row"><button class="pri" data-a="bles" data-v="${L[n].id}">${d?T("ادامه","Weiter"):T("شروع","Start")}: ${esc(T(L[n].title,L[n].de))}</button></div>`:""}
  ${fchap().map((k,i)=>`<h3 class="kh">${T("فصل","Kapitel")} ${num(i+1)}: ${esc(T(k.title,k.de))} <bdi class="mu">${esc(T(k.de,k.title))}</bdi></h3>${k.lessons.length?k.lessons.map(l=>`${k.parts?.[l.id]?`<h4 class="kp"><span class="de" lang="de">${esc(k.parts[l.id][1])}</span><span class="rf" dir="rtl">${esc(k.parts[l.id][0])}</span></h4>`:""}<button class="lz" data-a="bles" data-v="${l.id}"><span class="ln ${bdone(l.id)?"dn":""}">${bdone(l.id)?"✓":num(L.indexOf(l)+1)}</span><span><b class="de" lang="de">${esc(l.de)}</b><span class="rf" dir="rtl">${esc(l.title)}</span></span></button>`).join("")+`<div class="row"><button data-a="tab" data-v="exams">${T(k.tests?.length>1?"آزمون‌های این فصل":"آزمون این فصل",k.tests?.length>1?"Tests zu diesem Kapitel":"Test zu diesem Kapitel")}</button></div>`
  :`<p class="mu">${T("وقتی فایل این فصل را بفرستی، درس‌هایش اینجا می‌آید.","Kommt, sobald die Dateien da sind.")}</p>`}`).join("")}
  ${Q.length?`<h3 class="kh">${T("متن کامل پی‌دی‌اف‌ها","Alle PDFs im Wortlaut")}</h3><p>${T("همه صفحه‌ها، عین متن و شکل‌های خود پی‌دی‌اف، با ترجمه فارسی زیر هر جمله.","Jede Seite mit Bild und vollständigem Text, darunter die persische Übersetzung.")}</p>${Q.map(q=>`<button class="lz" data-a="quelle" data-v="${q.id}"><span class="ln">${num(q.pages.length)}</span><span><b class="de" lang="de">${esc(q.datei)}</b><span class="rf" dir="rtl">${esc(q.fa)}، ${num(q.pages.length)} صفحه</span></span></button>`).join("")}`:""}`;
}
const link=t=>inl(t).replace(/https:\/\/[^\s<]+/g,u=>`<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
function vQuelle(id){
  const q=B.src.find(x=>x.id===id),n=q.pages.length;
  const line=([k,d,f])=>k==="#"?dh(esc(d),inl(f)):k==="!"?`<div class="nt"><small class="mu">${T("یادداشت Claude، در پی‌دی‌اف نیست","Hinweis von Claude, nicht aus dem PDF")}</small>${duo([d,f])}</div>`:k==="-"?`<div class="ql ${d.length>42?"lg":""}">${duo([d,f])}</div>`:`<div class="rs"><div class="de" lang="de">${link(d)}</div>${/^https/.test(d)?"<span></span>":sayb(d)}<div class="rf" dir="rtl">${inl(f)}</div></div>`;
  return `<div class="row"><button data-a="tab" data-v="learn">${T("همه درس‌ها","Alle Lektionen")}</button><button data-a="bht" aria-pressed="${hideT}">${hideT?T("نشان دادن ترجمه فارسی","Übersetzung zeigen"):T("پنهان کردن ترجمه فارسی","Übersetzung verdecken")}</button></div>
  <div class="bio ${hideT?"ht":""}"><h2 class="dh"><span class="de" lang="de">${esc(q.datei)}</span><span class="rf" dir="rtl">${esc(q.fa)}</span></h2>
  ${q.pages.map((p,i)=>{const L=p.tx.map((x,j)=>line(x)+(x[0]==="-"&&p.tx[j+1]?.[0]!=="-"?"</div>":"")).map((h,j)=>p.tx[j][0]==="-"&&p.tx[j-1]?.[0]!=="-"?`<div class="qg">`+h:h).join("");
    return `<section class="qp"><h3>${T(n>1?q.art[1]+" "+num(i+1)+" از "+num(n):"صفحه پی‌دی‌اف",n>1?q.art[0]+" "+(i+1)+" / "+n:"PDF-Seite")}</h3><figure class="fg1"><button class="pgb" data-a="zoomp" data-v="${p.img}" aria-label="${T("بزرگ کن","Vergrößern")}">${pic(p.img,q.datei+" "+(i+1))}</button></figure>${L}</section>`}).join("")}</div>`;
}
function vBio(id){
  const L=bles(),i=L.findIndex(l=>l.id===id),l=L[i],n=L[i+1];
  const tk=(t,k)=>{const x=S.txt[xid(id+"t"+k)];return `<div class="q"><p class="de"><b>${esc(t[0])}</b></p><p class="rf" dir="rtl">${inl(t[1])}</p><textarea class="de" lang="de" rows="6" spellcheck="false" data-wx="${id}t${k}" placeholder="${T("اول خودت به آلمانی بنویس","Schreibe zuerst selbst")}" aria-label="${T("جواب تو","Deine Antwort")}">${esc(x?.text)}</textarea><details><summary>${T("نمونه جواب خوب","Musterlösung")}</summary><div class="txt de">${fmt(t[2])}</div><div class="rf" dir="rtl">${fa(t[3])}</div><p class="mu">${T("این جواب در پی‌دی‌اف نبود، خودم نوشته‌ام.","Nicht aus dem PDF, von Claude geschrieben.")}</p></details></div>`};
  return `<div class="row"><button data-a="tab" data-v="learn">${T("همه درس‌ها","Alle Lektionen")}</button><button data-a="bht" aria-pressed="${hideT}">${hideT?T("نشان دادن ترجمه فارسی","Übersetzung zeigen"):T("پنهان کردن ترجمه فارسی","Übersetzung verdecken")}</button></div><div class="bio ${hideT?"ht":""}"><h2 class="dh"><span class="de" lang="de">${i+1}. ${esc(l.de)}</span><span class="rf" dir="rtl">${esc(l.title)}</span></h2>
  <div class="txt" dir="ltr">${dh("Nach dieser Lektion:","بعد از این درس:")}<ul>${l.goal.map(g=>`<li>${duo(g)}</li>`).join("")}</ul></div>
  ${l.blocks.map((b,j)=>b.t==="fig"?vfig(b,l,j):b.t==="read"?`${dh(inl(b.h[0]),inl(b.h[1]))}${vread(b,j)}`:b.t==="pages"?`<details class="pg"><summary>${T("خود صفحه‌های پی‌دی‌اف","Originalseiten")}</summary>${b.imgs.map(g=>`<figure class="fg1"><button class="pgb" data-a="zoomp" data-v="${g[0]}">${pic(g[0],g[1])}</button><figcaption>${duo([g[1],g[2]])}</figcaption></figure>`).join("")}</details>`:`${dh(inl(b.h[0]),inl(b.h[1]))}<div class="bt1">${duob(b.body)}</div>`).join("")}
  ${dh("Kurz gesagt","خلاصه درس")}<div class="txt" dir="ltr"><ul>${l.sum.map(g=>`<li>${duo(g)}</li>`).join("")}</ul></div>
  ${dh("Teste dich","خودت را امتحان کن")}${l.mc.map((m,k)=>bmc(l,k)).join("")}
  ${dh("Offene Aufgabe wie in der Prüfung","سوال تشریحی مثل امتحان")}${l.tasks.map(tk).join("")}
  <details><summary>${T("لغت‌های این درس","Wörter")} (${num(l.words.length)})</summary><div class="row"><button data-a="bwall" data-v="${id}">${T("همه لغت‌ها به مرور","Alle Wörter merken")}</button></div>${l.words.map(w=>wrow(w)).join("")}</details>
  <div class="row" style="margin-top:22px"><button class="${bdone(id)?"":"pri"}" data-a="bdone" data-v="${id}">${bdone(id)?T("برداشتن علامت تمام شد","Als offen markieren"):T("این درس را یاد گرفتم","Gelernt")}</button>${n?`<button data-a="bles" data-v="${n.id}">${T("درس بعدی","Nächste Lektion")}: ${esc(T(n.title,n.de))}</button>`:`<button class="pri" data-a="tab" data-v="exams">${T("رفتن به آزمون فصل","Zum Kapiteltest")}</button>`}</div></div>`;
}
function zoom(k,pts,alt){
  let z=$("zoom");if(!z){z=document.createElement("dialog");z.id="zoom";document.body.append(z);z.addEventListener("close",()=>z.innerHTML="")}
  const p=B.pic[k];z.innerHTML=`<div class="zb"><button data-a="zx">${T("بستن","Schließen")}</button><span></span><button data-a="zz" data-v="-1" aria-label="−">−</button><button data-a="zz" data-v="1" aria-label="+">+</button></div><div class="zs" dir="ltr"><div class="fgw" data-z="1" style="--ar:${p.w/p.h}">${pic(k,alt)}${(pts||[]).map((x,i)=>mk(x,i,0).replace('data-a="fgp"','tabindex="-1"')).join("")}</div></div>`;z.showModal();
}
const keepY=f=>{const y=scrollY;f();scrollTo(0,y)};
/* ---------- Schreiben ---------- */
let W=null,smp=null,wt=null,mcs={},aiAb=null;
const isW=()=>sec==="schreiben",PT={A:12,B:8,C:4,D:0};
const dev=ls.get(LK+"dev")||(()=>{const d=Math.random().toString(36).slice(2,8).padEnd(6,"0");ls.set(LK+"dev",d);return d})();
const xid=l=>"x"+l+"d"+dev,essays=()=>Object.values(S.txt).filter(t=>t.k==="e").sort((a,b)=>b.started-a.started);
const bands=n=>["1","2","3","4"].map(i=>n?.[i]).map(x=>x in PT?x:null);
function wsum(n){const b=bands(n);if(b.every(Boolean))return {p:b.reduce((s,x)=>s+PT[x],0),m:48};if(!b[0]&&b.slice(1).every(Boolean))return {p:b.slice(1).reduce((s,x)=>s+PT[x],0),m:36};return null}
const topById=id=>W.topics.find(x=>x.id===id)||(W.exam||[]).find(x=>x.id===id),topicOf=t=>topById(t.tp);
const ttl=t=>topicOf(t)?.title||(t.task||"").trim().split("\n")[0].slice(0,60)||T("موضوع خودم","Eigenes Thema");
const de=s=>`<bdi dir="ltr">${s}</bdi>`;
/* Antwort der KI: kleines Markdown, alles vorher maskiert */
function md(s){
  const inl=x=>esc(x).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/`([^`]+)`/g,'<bdi dir="ltr">$1</bdi>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g,"$1<i>$2</i>"),out=[];let li=[];
  const end=()=>{if(li.length)out.push(`<ul dir="auto">${li.map(x=>`<li dir="auto">${x}</li>`).join("")}</ul>`);li=[]};
  String(s||"").split("\n").forEach(l=>{let m;l=l.trim();
    if(m=l.match(/^(?:[-*•]|\d+[.)])\s+(.*)/))return li.push(inl(m[1]));
    end();if(!l||/^([-*_]\s*){3,}$/.test(l)||/^\|?[\s:|-]+\|[\s:|-]*$/.test(l))return;
    if(m=l.match(/^#{1,6}\s+(.*)/))return out.push(`<h4 dir="auto">${inl(m[1])}</h4>`);
    if(l[0]==="|")l=l.replace(/^\||\|$/g,"").split("|").map(c=>c.trim()).join(" · ");
    out.push(`<p dir="auto">${inl(l.replace(/^>\s?/,""))}</p>`)});end();return out.join("");
}
const NRE=/^.*NOTEN\s*:\s*I\s*=\s*([A-D–-])\s*[;,|]?\s*II\s*=\s*([A-D–-])\s*[;,|]?\s*III\s*=\s*([A-D–-])\s*[;,|]?\s*IV\s*=\s*([A-D–-]).*$/im;
const plain=s=>String(s||"").replace(/\r/g,"").trim();
function readNotes(s){const m=s.replace(/[*`_\\]/g,"").match(NRE);if(!m)return null;const n={};[1,2,3,4].forEach(i=>{const b=m[i].toUpperCase();if(b in PT)n[i]=b});return n}
const noNotes=s=>s.split("\n").filter(l=>!NRE.test(l.replace(/[*`_\\]/g,""))).join("\n");
/* Auftrag an die KI = Plugin im Wortlaut + aktuelle Angaben */
function prompt(kind,t,l){
  const box=(n,x)=>`<${n}>\n${x||"-"}\n</${n}>`,h=W.skill.replace(/^---[\s\S]*?\n---\n/,"").trim()+"\n\n---\n\n",task=t&&(topicOf(t)?.text||t.task||"");
  if(kind==="grade"){const p=t.prev&&S.txt[t.prev];return h+`The learner chose route 2: correct and grade. Everything needed is below, so start right away and do not offer the menu. The word count of the learner's text was measured by a program: ${wc(t.text)} words. Explain in Persian.\n\n`+box("exam_task",task.trim()||"The task was not supplied. Follow the rule for a missing task.")+"\n\n"+box("learner_text",t.text)+(p&&p.text?"\n\nThis is a revised version. Compare it with the earlier one.\n\n"+box("earlier_version",p.text)+(p.n?"\nEarlier bands: "+bands(p.n).map((b,i)=>["I","II","III","IV"][i]+"="+(b||"-")).join("; "):""):"")+`\n\nAfter all feedback, end with exactly one line in this format, so that the learner's notebook can read the bands (use - for a criterion you could not assess):\nNOTEN: I=B; II=C; III=B; IV=B`}
  if(kind==="model")return h+`The learner chose route 3: write a model essay for this task now.\n\n`+box("exam_task",task);
  if(kind==="teach")return h+`The learner chose route 1: learn to write, step by step, using this task. Start teaching now in Persian with one small step.\n\n`+box("exam_task",task);
  return h+`The learner did a small writing exercise. This is route 1, not an essay: give short coaching in Persian without a score. Name one success and one next improvement, correct real mistakes with a simple reason, then invite a retry.\n\n`+box("exercise",l.task.q)+"\n\n"+box("learner_text",t.text);
}
/* Einfache Pruefung ohne KI: nur zaehlen, nicht bewerten */
const LINK=["außerdem","zudem","darüber hinaus","daher","deshalb","deswegen","folglich","somit","dennoch","trotzdem","jedoch","allerdings","hingegen","dagegen","während","obwohl","sofern","falls","weil","da","denn","sodass","damit","indem","zwar","einerseits","andererseits","zunächst","insgesamt","zusammenfassend","beispielsweise"];
function quick(s){
  const x=plain(s),w=wc(x),low=" "+x.toLowerCase().replace(/[^\p{L}\s]/gu," ").replace(/\s+/g," ")+" ",o=[],P=x.split(/\n\s*\n|\n/).filter(p=>p.trim()),sn=x.match(/[^.!?]+[.!?]+/g)||[];
  o.push([w>=350,w>=350?T(`${num(w)} کلمه. به هدف ۳۵۰ رسیدی.`,`${w} Wörter, Ziel erreicht.`):T(`${num(w)} کلمه. تا ۳۵۰ هنوز ${num(350-w)} کلمه مانده. یک دلیل را با مثال بازتر کن.`,`${w} Wörter, es fehlen ${350-w}.`)]);
  o.push([P.length>=4,T(`${num(P.length)} بند داری.`+(P.length<4?" برای هر فکر اصلی یک بند جدا باز کن.":""),`${P.length} Absätze.`)]);
  const L=LINK.filter(l=>low.includes(" "+l+" "));o.push([L.length>=6,T(`${num(L.length)} کلمه ربط مختلف پیدا شد`,`${L.length} verschiedene Verknüpfungen`)+(L.length?": "+de(L.join(", ")):".")]);
  const c={};low.trim().split(" ").forEach(z=>{if(z.length>6)c[z]=(c[z]||0)+1});const R=Object.entries(c).filter(z=>z[1]>4).sort((a,b)=>b[1]-a[1]).slice(0,5);
  if(R.length)o.push([false,T("این کلمه‌ها زیاد تکرار شده‌اند","Häufig wiederholt")+": "+de(R.map(z=>esc(z[0])+" ("+z[1]+")").join(", "))]);
  const f={};sn.forEach(z=>{const a=z.trim().split(/\s+/)[0];if(a)f[a]=(f[a]||0)+1});const F=Object.entries(f).filter(z=>z[1]>3);if(F.length)o.push([false,T("جمله‌های زیادی با این شروع می‌شوند","Viele Sätze beginnen mit")+": "+de(F.map(z=>esc(z[0])+" ("+z[1]+")").join(", "))]);
  const k=sn.filter(z=>/^[a-zäöü]/.test(z.trim())).length;if(k)o.push([false,T(`${num(k)} جمله با حرف کوچک شروع شده.`,`${k} Sätze beginnen klein.`)]);
  const m=(x.match(/[^,\s]+\s+(dass|weil|obwohl|sodass)\s/g)||[]).filter(z=>!/[,.!?:;–(]\s+\S+\s$/.test(z)&&!/(^|\s)(ohne|als|so|und|oder|auch|nur|gerade|besonders|vor allem|statt|außer)\s+\S+\s$/i.test(z)).length;if(m)o.push([false,T(`${num(m)} بار قبل از ${de("dass, weil, obwohl, sodass")} ویرگول نیست. نگاهشان کن، شاید لازم باشد.`,`${m}-mal fehlt vielleicht ein Komma vor dass, weil, obwohl, sodass.`)]);
  return o;
}
function vLearn(){
  return `<h2>${T("شغایبن را قدم‌به‌قدم یاد بگیر","Schreiben Schritt für Schritt")}</h2><p class="mu">${T("هر درس توضیح، مثال، چند سوال کوتاه و یک تمرین نوشتن دارد.","Jede Lektion hat Erklärung, Beispiele, Fragen und eine Schreibübung.")}</p>`+W.lessons.map((l,i)=>`<section class="item"><h3>${num(i+1)}. ${esc(l.title)}</h3><div class="row"><button class="${i?"":"pri"}" data-a="wles" data-v="${l.id}">${T("باز کردن درس","Öffnen")}</button>${S.txt[xid(l.id)]?.text?`<span class="tag">${T("تمرینش را نوشته‌ای","Übung geschrieben")}</span>`:""}</div></section>`).join("");
}
const wmc=(l,i)=>{const m=l.mc[i],v=mcs[l.id+i];return `<div class="q" id="mc-${l.id}-${i}"><div class="qh"><span class="n">${num(i+1)}</span><div class="t">${fa(m.q)}</div></div><div class="ops">${m.o.map((o,k)=>`<button class="op ${v==null?"":k===m.r?"ok":k===v?"no":""}" dir="${/[\u0600-\u06ff]/.test(o)?"rtl":"ltr"}" style="text-align:start" data-a="wmc" data-l="${l.id}" data-i="${i}" data-v="${k}"><span dir="auto">${fa(o).replace(/<\/?(div|p)[^>]*>/g,"")}</span></button>`).join("")}</div>${v==null?"":`<p class="ver ${v===m.r?"ok":"no"}">${v===m.r?T("درست","Richtig"):T("نه، جواب سبز درست است","Nein, die grüne Antwort stimmt")}</p>${fa(m.why)}`}</div>`};
function vWLesson(id){
  const i=W.lessons.findIndex(l=>l.id===id),l=W.lessons[i],n=W.lessons[i+1],x=S.txt[xid(id)],oth=Object.values(S.txt).filter(t=>t.k==="x"&&t.l===id&&t.id!==xid(id)&&t.text);
  return `<div class="row"><button data-a="tab" data-v="learn">${T("همه درس‌ها","Alle Lektionen")}</button></div><h2>${num(i+1)}. ${esc(l.title)}</h2>${fa(l.body)}
  ${(l.ex||[]).map(e=>`<div class="txt"><div class="de">${esc(e[0])}</div><div class="mu" dir="auto">${esc(e[1])}</div></div>`).join("")}
  <h3>${T("خودت را امتحان کن","Teste dich")}</h3>${l.mc.map((m,k)=>wmc(l,k)).join("")}
  ${l.task?`<h3>${T("حالا تو بنویس","Jetzt du")}</h3>${fa(l.task.q)}<textarea class="de" lang="de" rows="7" spellcheck="false" data-wx="${id}" aria-label="${T("جواب تمرین","Antwort")}">${esc(x?.text)}</textarea>
  <div class="row"><button class="pri" data-a="wai" data-k="ex" data-v="${id}">${T("تمرینم را تصحیح کن","Übung korrigieren")}</button></div><details><summary>${T("نمونه جواب خوب","Musterlösung")}</summary><div class="txt de">${fmt(l.task.model)}</div>${fa(l.task.tip)}</details>
  ${x?.fb?`<details open><summary>${T("بازخورد","Rückmeldung")}</summary>${md(x.fb)}</details>`:""}${oth.length?`<details><summary>${T("جواب‌های دیگر در دفتر مشترک","Andere Antworten")}</summary>${oth.map(o=>`<div class="txt de">${fmt(o.text)}</div>`).join("")}</details>`:""}`:""}
  <div class="row">${n?`<button data-a="wles" data-v="${n.id}">${T("درس بعدی","Nächste Lektion")}: ${esc(n.title)}</button>`:`<button class="pri" data-a="tab" data-v="write">${T("رفتن به نوشتن","Zum Schreiben")}</button>`}</div>`;
}
const wscore=n=>{const s=wsum(n);return s?`${num(s.p)} ${T("از","von")} ${num(s.m)}`:""};
function vWrite(){
  const L=essays(),sc=L.filter(t=>wsum(t.n)?.m===48);
  const av=[1,2,3,4].map(i=>{const v=L.map(t=>t.n?.[i]).filter(b=>b in PT);return v.length?v.reduce((s,b)=>s+PT[b],0)/v.length:null});
  return `<h2>${T("بنویس و تصحیح کن","Schreiben und korrigieren")}</h2><div class="row"><button class="pri" data-a="wsim">${T("شبیه‌سازی آزمون: دو موضوع، ۷۰ دقیقه","Simulation: zwei Themen, 70 Minuten")}</button><button data-a="wnewt" data-v="">${T("متن یا موضوع خودم","Eigenes Thema")}</button></div>
  ${L.length?`<h3>${T("متن‌های من","Meine Texte")}</h3>${L.map(t=>`<div class="w"><div><bdi><b>${esc(ttl(t))}</b></bdi><br><span class="mu">${day(t.started)}، ${num(wc(t.text))} ${T("کلمه","Wörter")}</span></div>${wsum(t.n)?`<b>${wscore(t.n)}</b>`:""}<button data-a="wopen" data-v="${t.id}">${T("باز کردن","Öffnen")}</button></div>`).join("")}`:""}
  ${av.some(x=>x!=null)?`<h3>${T("میانگین هر معیار","Durchschnitt pro Kriterium")}</h3>${sc.length?`<p>${T("بهترین نمره تمرینی","Bestes Übungsergebnis")}: <b>${num(Math.max(...sc.map(t=>wsum(t.n).p)))} ${T("از ۴۸","von 48")}</b></p>`:""}${W.rubric.map((r,i)=>av[i]==null?"":`<div class="br"><span>${T(r.fa,r.de)}</span><span>${num(r1(av[i]))} ${T("از ۱۲","von 12")}</span><i><b style="width:${av[i]/12*100}%"></b></i></div>`).join("")}`:""}
  <h3>${T("موضوع‌ها","Themen")}</h3><p class="mu">${T("این موضوع‌ها را خودم به سبک آزمون نوشته‌ام و سوال رسمی telc نیستند.","Eigene Übungsthemen, keine offiziellen telc-Aufgaben.")}</p>${W.topics.map(t=>`<details><summary>${de(esc(t.title))}</summary><div class="txt de">${fmt(t.text)}</div><div class="row"><button class="pri" data-a="wnewt" data-v="${t.id}">${T("شروع نوشتن","Schreiben")}</button><button data-a="wai" data-k="teach" data-t="${t.id}">${T("با هم قدم‌به‌قدم بنویسیم","Schritt für Schritt lernen")}</button></div></details>`).join("")}${vPdfT()}`;
}
/* Themen aus Sars PDF, paarweise wie in der Pruefung */
const ptop=t=>`<div class="txt de">${fmt(t.text)}</div>${t.fa?`<details><summary>${T("ترجمه فارسی","Persische Übersetzung")}</summary>${fa(t.fa)}</details>`:""}`;
function vPdfT(){const P=W.exam||[];if(!P.length)return "";const n=P.length/2;
  return `<h3>${T(`موضوع‌های امتحان از پی‌دی‌اف‌هایت (${num(P.length)})`,`Prüfungsthemen aus deinen PDFs (${P.length})`)}</h3><p class="mu">${T("عین متن پی‌دی‌اف و جفت‌جفت، مثل روز آزمون که از دو موضوع یکی را انتخاب می‌کنی.","Wortlaut aus dem PDF, immer zwei zur Wahl.")}</p>${Array.from({length:n},(_,i)=>{const t=P.slice(i*2,i*2+2);return `<details><summary>${num(i+1)}. ${de(t.map(x=>esc(x.title)).join(" / "))}</summary>${t.map((x,k)=>`<h4>${de("AB"[k]+": "+esc(x.title))}</h4>${ptop(x)}<div class="row"><button class="pri" data-a="wnewt" data-v="${x.id}">${T("شروع نوشتن","Schreiben")}</button><button data-a="wai" data-k="teach" data-t="${x.id}">${T("با هم قدم‌به‌قدم بنویسیم","Schritt für Schritt lernen")}</button></div>`).join("")}</details>`}).join("")}`}
const wclk=t=>t.lim?mmss(Math.ceil(t.left)):mmss(t.used||0);
function vText(id){
  const t=S.txt[id],tp=topicOf(t),s=wsum(t.n),on_=wt?.id===id;
  return `<div class="row"><button data-a="tab" data-v="write">${T("همه متن‌ها","Alle Texte")}</button><button data-a="wdel" data-v="${id}">${T("حذف این متن","Text löschen")}</button></div>
  <h2>${de(esc(ttl(t)))}</h2>${tp?`<details ${t.fb?"":"open"}><summary>${T("صورت سوال","Aufgabe")}</summary>${ptop(tp)}</details>`:`<label for="wtask">${T("صورت سوال یا موضوع. اگر داری، کامل بنویس، چون معیار اول بدون آن نمره نمی‌گیرد.","Aufgabe oder Thema. Ohne Aufgabe gibt es keine Punkte für Kriterium 1.")}</label><textarea id="wtask" class="de" rows="4" data-wt="task">${esc(t.task)}</textarea>`}
  ${tp?.pro&&!(t.sim&&!t.fb)?`<details><summary>${T("ایده می‌خواهم","Ideen")}</summary><div class="de"><b>pro</b><ul>${tp.pro.map(x=>`<li>${esc(x)}</li>`).join("")}</ul><b>contra</b><ul>${tp.con.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div></details>`:""}
  <div class="wbar"><span id="wclk" role="timer">${wclk(t)}</span><button data-a="wplay">${on_?T("نگه دار","Pause"):T("شروع زمان","Zeit starten")}</button><button data-a="wtime">${T("تنظیم زمان","Zeit ändern")}</button></div>
  <textarea class="de" lang="de" rows="18" spellcheck="false" autocapitalize="sentences" data-wt="text" aria-label="${T("متن تو","Dein Text")}" placeholder="Hier schreiben …">${esc(t.text)}</textarea><p id="wwc" class="mu">${wcl(t.text)}</p>
  <div class="row"><button class="pri" data-a="wai" data-k="grade" data-v="${id}">${T("تصحیح کن و نمره بده","Korrigieren und bewerten")}</button><button data-a="wquick">${T("چک سریع","Schnellprüfung")}</button></div><div id="wq1"></div>
  ${t.fb||t.n?`<h2 style="margin-top:26px">${T("نتیجه تصحیح","Ergebnis")}</h2>${s?`<div class="score"><span class="big">${num(s.p)}</span><div><b>${T("از","von")} ${num(s.m)}</b><br>${s.m===48?T("نمره تخمینی تمرینی","geschätzte Übungspunkte"):T("نمره موقت معیارهای ۲ تا ۴، چون صورت سوال نبود","vorläufig, nur Kriterien II bis IV")}</div></div>`:""}`:`<h3>${T("نمره‌ها","Punkte")}</h3><p class="mu">${T("بعد از تصحیح، این قسمت خودش پر می‌شود. دستی هم می‌توانی عوضش کنی.","Wird nach der Korrektur ausgefüllt, lässt sich auch von Hand ändern.")}</p>`}
  ${W.rubric.map((r,i)=>`<div class="pt"><label for="wn${i+1}"><span>${T(r.fa,r.de)}<br><small class="mu">${de(r.de)}</small></span></label><select id="wn${i+1}" data-wn="${i+1}" style="width:130px"><option value="">–</option>${Object.keys(PT).map(b=>`<option value="${b}" ${t.n?.[i+1]===b?"selected":""}>${b} (${PT[b]})</option>`).join("")}</select></div>`).join("")}
  ${t.fb?`<div class="fb">${md(t.fb)}</div>`:""}
  <div class="row">${t.fb?`<button class="pri" data-a="wnext" data-v="${id}">${T("نوشتن نسخه بهتر همین متن","Verbesserte Fassung schreiben")}</button>`:""}<button data-a="wai" data-k="model" data-v="${id}">${T("متن نمونه برای این موضوع","Mustertext zu diesem Thema")}</button></div>${t.mod?`<details open><summary>${T("نمونه پیشنهادی","Mustertext")}</summary>${md(t.mod)}</details>`:""}`;
}
const wcl=s=>{const n=wc(s);return T(`${num(n)} کلمه. هدف: حداقل ${num(350)}`,`${n} Wörter, Ziel: mindestens 350`)};
function vModels(){return `<h2>${T("متن‌های نمونه","Mustertexte")}</h2><p class="mu">${T("این متن‌ها را خودم نوشته‌ام و از آزمون رسمی نیستند. زیر هر بند توضیح داده‌ام چرا این‌طور نوشته شده. حفظشان نکن، ساختارشان را یاد بگیر.","Selbst geschriebene Beispiele mit Erklärung zu jedem Absatz.")}</p>${W.models.map((m,i)=>{const t=W.topics.find(x=>x.id===m.topic);return `<details ${i?"":"open"}><summary>${de(esc(t.title))} <span class="mu">${num(m.wc)} ${T("کلمه","Wörter")}</span></summary><details><summary>${T("صورت سوال","Aufgabe")}</summary><div class="txt de">${fmt(t.text)}</div></details>${m.p.map(p=>`<div class="txt de">${esc(p[0])}</div>${fa(p[1])}`).join("")}</details>`}).join("")}${W.muster?`<h3>${T("نمونه کوتاه از پی‌دی‌اف خودت","Kurzes Muster aus deinem PDF")}</h3><details><summary>${de(esc(W.muster.title))}</summary>${W.muster.p.map(p=>`<div class="txt de">${esc(p[0])}</div>${fa(p[1])}`).join("")}</details>`:""}`}
function vRubric(){return `<h2>${T("متنت چطور نمره می‌گیرد؟","So wird bewertet")}</h2><p>${T("چهار معیار جدا، هر کدام با یکی از چهار پله. پله A یعنی ۱۲ امتیاز، پله B یعنی ۸، پله C یعنی ۴ و پله D یعنی صفر. نمره بین این‌ها وجود ندارد و جمعش حداکثر ۴۸ است.","Vier Kriterien, je A = 12, B = 8, C = 4, D = 0, zusammen höchstens 48.")}</p>${W.rubric.map((r,i)=>`<section class="item"><h3>${num(i+1)}. ${r.fa} <span class="mu">${de(r.de)}</span></h3>${fa(r.look)}${r.b.map((b,k)=>`<div class="rb"><b>${"ABCD"[k]}<small>${num([12,8,4,0][k])}</small></b><span>${esc(b)}</span></div>`).join("")}<h4>${T("برای یک پله بالاتر","Eine Stufe höher")}</h4>${fa(r.up)}</section>`).join("")}
  <h3>${T("دو قانون مهم","Zwei Regeln")}</h3>${fa(`**موضوع اشتباه:** اگر متن کاملاً بی‌ربط به هر دو موضوع باشد، هر چهار معیار D می‌شود و نمره صفر است.\n\n**فقط حروف بزرگ یا کوچک:** اگر کل متن این‌طور باشد، درستی زبان یک پله پایین می‌آید.`)}
  <h3>${T("دو نمونه واقعی از راهنمای telc","Zwei bewertete Beispiele")}</h3>${fa(`**۲۸ از ۴۸ (B، C، B، B):** متنی درباره کار گروهی در سمینار که استدلالش معلوم بود، ولی حتی در جمله‌های ساده خطا داشت.\n\n**۱۶ از ۴۸ (C، C، C، C):** متن ۲۶۲ کلمه‌ای که به جای سمینار درباره محل کار بود، با زبان محدود و ربط‌های نامعلوم.`)}`}
function vPlug(){return `<h2>${T("متن اصلی پلاگین","Das Original-Plugin")}</h2><p dir="auto">${T("اینجا متن کامل پلاگین نسخه ۲.۰.۸ بدون هیچ تغییری هست. دکمه «تصحیح کن» همین متن را همراه متن تو می‌فرستد.","Der unveränderte Text des Plugins 2.0.8.")}</p><div class="row"><button class="pri" data-a="wcopy">${T("کپی متن پلاگین","Plugin-Text kopieren")}</button></div><div class="txt" dir="auto">${fmt(W.about.post)}</div><details><summary>${T("دیدن متن کامل","Ganzen Text zeigen")}</summary><div class="txt de" style="white-space:pre-wrap">${esc(W.skill)}</div></details>`}
/* Uhr fuer den Text */
function wstop(){if(!wt)return;const id=wt.id;clearInterval(wt.iv);wt=null;if(S.txt[id])put("txt",id,S.txt[id])}
function wstart(id){wstop();wt={id,last:Date.now(),sv:Date.now()};wt.iv=setInterval(()=>{const t=S.txt[id],n=Date.now(),d=(n-wt.last)/1000;wt.last=n;if(!t)return wstop();t.used=(t.used||0)+d;
  if(t.lim){const was=t.left;t.left=Math.max(0,was-d);if(was>0&&!t.left){wstop();toast(T("وقت تمام شد. متنت ذخیره است و می‌توانی تمامش کنی.","Die Zeit ist um. Dein Text ist gespeichert."));if(!$("dlg").open)draw(true);return}}
  if(n-wt.sv>5000){wt.sv=n;keep("txt")}const c=$("wclk");if(c)c.textContent=wclk(t)},500)}
function wnew(tp,o){const id="t"+Date.now().toString(36);put("txt",id,{id,k:"e",tp:tp||"",task:"",text:"",used:0,lim:70,left:4200,started:Date.now(),...o});go("t-"+id);return id}
/* KI: in Claude direkt, sonst kopieren und Antwort einfuegen */
function aiT(kind,v){if(kind==="ex")return S.txt[xid(v)];return S.txt[v]}
function aiSave(kind,v,s){
  s=plain(s);const id=kind==="ex"?xid(v):v,t=clone(S.txt[id]);
  if(kind==="model")t.mod=s;else{t.fb=noNotes(s).trim();if(kind==="grade"){const n=readNotes(s);if(n)t.n=n;else delete t.n}}
  put("txt",id,t);if(kind==="grade"&&!t.n)toast(T("جواب ذخیره شد، ولی نمره‌ها را پیدا نکردم. خودت از لیست انتخابشان کن.","Gespeichert. Bitte Stufen selbst wählen."));
}
async function aiRun(kind,v,b){
  const l=W.lessons.find(x=>x.id===v),t=kind==="teach"?{tp:b.dataset.t}:aiT(kind,v);
  if((kind==="grade"||kind==="ex")&&wc(t?.text)<5){toast(T("اول متنت را بنویس","Bitte zuerst schreiben"));return}
  if(kind==="model"&&!topicOf(t)&&!t.task.trim()){toast(T("اول موضوع را بنویس","Bitte zuerst das Thema eingeben"));return}
  wstop();const p=prompt(kind,t,l);
  if(smp&&kind!=="teach"){
    const ab=aiAb=new AbortController();dlg(`<h2>${T("در حال نوشتن جواب…","Antwort entsteht…")}</h2><div id="aiout" class="fb" aria-live="off"></div><div class="row"><button data-a="aistop">${T("لغو","Abbrechen")}</button></div>`);
    try{const r=await smp(p,{modelTier:"complex",signal:ab.signal,onText:({text})=>{const o=$("aiout");if(o)o.innerHTML=md(noNotes(text))}});if(ab.signal.aborted)return;if(r.truncated)throw Error("cut");aiSave(kind,v,r.text);$("dlg").close();draw(true)}
    catch(e){if(ab.signal.aborted)return;if(e.code==="not_granted"){smp=null;aiCopy(kind,v,p);return}dlg(`<h2>${T("تصحیح انجام نشد","Hat nicht geklappt")}</h2><p>${e.code==="rate_limited"?T("سهمیه Claude فعلاً تمام شده. کمی بعد دوباره بزن.","Limit erreicht, bitte später erneut."):T("متنت ذخیره است. دوباره امتحان کن یا راه کپی را بزن.","Dein Text ist gespeichert.")}</p><div class="row"><button class="pri" data-a="aicopy">${T("راه کپی","Kopieren")}</button><button data-a="close">${T("بستن","Schließen")}</button></div>`);ai={kind,v,p}}
    return}
  aiCopy(kind,v,p);
}
let ai=null;
function aiCopy(kind,v,p){ai={kind,v,p};const back=kind!=="teach";
  dlg(`<h2>${{grade:T("تصحیح رایگان با ChatGPT یا Claude","Kostenlos korrigieren"),ex:T("تصحیح تمرین","Übung korrigieren"),model:T("گرفتن متن نمونه","Mustertext"),teach:T("یادگیری قدم‌به‌قدم","Schritt für Schritt")}[kind]}</h2>
  <ol class="steps"><li>${T("این دکمه متن و همه معیارهای پلاگین را با هم کپی می‌کند.","Kopiert Text und alle Kriterien.")}<div class="row"><button class="pri" data-a="aicp">${T("کپی کن","Kopieren")}</button>${navigator.share?`<button data-a="aish">${T("فرستادن به برنامه","Teilen")}</button>`:""}</div></li>
  <li>${T("در یکی از این‌ها یک چت تازه باز کن، بچسبان و بفرست.","Neuen Chat öffnen, einfügen, senden.")}<br><a class="btn" target="_blank" rel="noopener" href="https://chatgpt.com/">ChatGPT</a> <a class="btn" target="_blank" rel="noopener" href="https://claude.ai/new">Claude</a></li>
  ${back?`<li>${T("کل جواب را کپی کن و برگرد اینجا.","Ganze Antwort kopieren und hier einfügen.")}<div class="row"><button data-a="aipaste">${T("چسباندن جواب","Antwort einfügen")}</button></div><textarea id="aiin" rows="5" dir="auto" aria-label="${T("جواب","Antwort")}"></textarea></li>`:""}</ol>
  <div class="row">${back?`<button class="pri" data-a="aisave">${T("ذخیره در دفتر","Im Heft speichern")}</button>`:""}<button data-a="close">${T("بستن","Schließen")}</button></div>`)}
const clip=(s,ok)=>navigator.clipboard.writeText(s).then(()=>toast(ok||T("کپی شد","Kopiert")),()=>{const a=document.createElement("textarea");a.value=s;($("dlg").open?$("dlg"):document.body).append(a);a.select();const k=document.execCommand("copy");a.remove();toast(k?ok||T("کپی شد","Kopiert"):T("کپی نشد","Kopieren nicht möglich"))});
/* ---------- Ereignisse ---------- */
const AC={
  lang(){lang=lang==="fa"?"de":"fa";ls.set(LK+"lang",lang);draw(true)},
  sec(v){go(v+(v==="schreiben"||FACH[v]?"-learn":"-exams"))},tab(v){go(sec+"-"+v)},setup,start,close(){$("dlg").close()},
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
  wadd(v,b){const k=b.dataset.k;if(S.words[k])del("words",k);else{let w=null;for(const x of Object.values(E))for(const q of Object.values(x.qs))w=w||(q.vocab||[]).find(z=>z.w===v);for(const g of W?.phrases||[])w=w||g.w.find(z=>z.w===v);for(const l of bles())w=w||l.words.find(z=>z.w===v);if(!w)return;put("words",k,mine(w))}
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
/* Biologie */
Object.assign(AC,{
  bles(v){go("b-"+v)},quelle(v){go("q-"+v)},
  bmc(v,b){const l=bles(b.dataset.l),i=+b.dataset.i;if(mcs[l.id+i]!=null)return;mcs[l.id+i]=+v;$("mc-"+l.id+"-"+i).outerHTML=bmc(l,i)},
  bdone(v){if(bdone(v)){del("txt",blg(v));draw(true);return}put("txt",blg(v),{id:blg(v),k:"b",text:"1",l:v,started:Date.now()});const L=bles(),n=L[L.findIndex(l=>l.id===v)+1];toast(T("آفرین! این درس تمام شد.","Geschafft!"));if(n)go("b-"+n.id);else go(sec+"-exams")},
  bwall(v){let n=0;bles(v).words.forEach(w=>{const k=WK(w.w);if(!S.words[k]){put("words",k,mine(w));n++}});document.querySelectorAll("[data-a=wadd]").forEach(z=>z.textContent=S.words[z.dataset.k]?T("حذف از مرور","Entfernen"):T("به مرور","Merken"));toast(T(num(n)+" لغت اضافه شد",n+" Wörter hinzugefügt"))},
  bsay(v,b){hush();say(bles(page.b).blocks[+b.dataset.j].s.map(x=>x[0]))},
  bht(){hideT=!hideT;keepY(()=>draw(true))},
  fgh(v,b){const f=b.closest(".fig").id;hideP=!hideP;draw(true);$(f).scrollIntoView()},
  fgr(v,b){b.nextElementSibling.hidden=false;b.remove()},
  fgp(v,b){const f=b.closest(".fig");if(!f)return;const c=f.querySelector(`.pt1[data-i="${v}"]`),im=f.querySelector(".fgi").getBoundingClientRect(),two=getComputedStyle(f).display==="grid",top=two?innerHeight*.3-20:im.height+12;scrollTo({top:scrollY+c.getBoundingClientRect().top-top,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})},
  fgi(v,b){AC.fgp(v,b)},
  zoom(v,b){const x=bles(v).blocks[+b.dataset.j];zoom(x.img,x.pts,x.cap[0])},zoomp(v){zoom(v)},
  zx(){$("zoom").close()},
  zz(v){const w=$("zoom").querySelector(".fgw"),s=w.parentElement,o=+w.dataset.z,n=Math.min(5,Math.max(1,o+ +v*.75)),cx=(s.scrollLeft+s.clientWidth/2)/o,cy=(s.scrollTop+s.clientHeight/2)/o;w.dataset.z=n;w.style.setProperty("--z",n);s.scrollLeft=cx*n-s.clientWidth/2;s.scrollTop=cy*n-s.clientHeight/2}
});
/* Schreiben */
Object.assign(AC,{
  wles(v){go("w-"+v)},wopen(v){go("t-"+v)},wnewt(v){wnew(v)},
  wmc(v,b){const l=W.lessons.find(x=>x.id===b.dataset.l),i=+b.dataset.i;if(mcs[l.id+i]!=null)return;mcs[l.id+i]=+v;$("mc-"+l.id+"-"+i).outerHTML=wmc(l,i)},
  wsim(){const Z=W.exam?.length?W.exam:W.topics,n=Z.length/2,i=Math.floor(Math.random()*n)*2;dlg(`<h2>${T("یکی از دو موضوع را انتخاب کن","Wähle ein Thema")}</h2><p class="mu">${T("با انتخاب موضوع، ۷۰ دقیقه شروع می‌شود. موضوع‌ها از پی‌دی‌اف‌های خودت هستند.","Mit der Wahl beginnen 70 Minuten. Themen aus deinen PDFs.")}</p>${[0,1].map(k=>{const t=Z[i+k];return `<div class="txt de"><b>${esc(t.title)}</b>${fmt(t.text)}</div><button class="pri" data-a="wsimgo" data-v="${t.id}">${T("این را می‌نویسم","Dieses Thema")}</button>`}).join("")}<div class="row"><button data-a="close">${T("بستن","Schließen")}</button></div>`)},
  wsimgo(v){$("dlg").close();const id=wnew(v,{sim:1});setTimeout(()=>{if(page?.t===id){wstart(id);draw(true)}},60)},
  wplay(){const id=page.t;if(wt)wstop();else{if(S.txt[id].lim&&!S.txt[id].left){AC.wtime();return}wstart(id)}draw(true)},
  wtime(){wstop();const t=S.txt[page.t];dlg(`<h2>${T("تنظیم زمان","Zeit einstellen")}</h2><div class="pt"><label for="wmin">${T("دقیقه باقی‌مانده","Restzeit in Minuten")}</label>${stepper("wmin",t.lim?Math.max(1,Math.ceil(t.left/60)):70)}</div><div class="row"><button class="pri" data-a="wtok">${T("ثبت","Übernehmen")}</button><button data-a="wfree">${T("بدون محدودیت","Ohne Limit")}</button><button data-a="close">${T("بستن","Schließen")}</button></div>`)},
  wtok(){const t=S.txt[page.t],m=val("wmin",70);t.lim=m;t.left=m*60;put("txt",t.id,t);$("dlg").close();draw(true)},
  wfree(){const t=S.txt[page.t];t.lim=0;put("txt",t.id,t);$("dlg").close();draw(true)},
  wquick(){$("wq1").innerHTML=`<div class="txt"><ul>${quick(S.txt[page.t].text).map(x=>`<li dir="auto" class="${x[0]?"":"nq"}">${x[1]}</li>`).join("")}</ul><p class="mu">${T("این فقط شمارش است، نه تصحیح. خطاهای زبان را دکمه «تصحیح کن» پیدا می‌کند.","Nur gezählt, nicht bewertet.")}</p></div>`},
  wai(v,b){aiRun(b.dataset.k,v,b)},aistop(){aiAb?.abort();$("dlg").close()},aicopy(){aiCopy(ai.kind,ai.v,ai.p)},
  aicp(){clip(ai.p,T("کپی شد. حالا در چت بچسبان.","Kopiert. Jetzt im Chat einfügen."))},aish(){navigator.share({text:ai.p}).catch(()=>{})},
  aipaste(){navigator.clipboard.readText().then(s=>{$("aiin").value=s},()=>{$("aiin").focus();toast(T("انگشتت را در کادر نگه دار و «جای‌گذاری» را بزن","Bitte im Feld lange drücken und einfügen"))})},
  aisave(){const s=plain($("aiin").value);if(wc(s)<5){toast(T("اول جواب را بچسبان","Bitte zuerst die Antwort einfügen"));return}
    if(s.includes(W.skill.slice(400,520))){toast(T("این متن سوال است، نه جواب. جواب چت را کپی کن.","Das ist die Anfrage, nicht die Antwort."));return}
    const {kind,v}=ai;$("dlg").close();aiSave(kind,v,s);draw(true)},
  wnext(v){const t=S.txt[v];wnew(t.tp,{task:t.task,text:t.text,prev:v,lim:0})},
  wdel(v){dlg(`<h2>${T("این متن حذف شود؟","Text löschen?")}</h2><p>${T("از دفتر مشترک هم پاک می‌شود.","Auch aus dem gemeinsamen Heft.")}</p><div class="row"><button class="pri" data-a="wdok" data-v="${v}">${T("حذف","Löschen")}</button><button data-a="close">${T("نه","Nein")}</button></div>`)},
  wdok(v){wstop();$("dlg").close();page=null;del("txt",v);go("schreiben-write")},
  wcopy(){clip(W.skill)}
});
document.addEventListener("input",e=>{const d=e.target.dataset;
  if(d.wt&&page?.t){const t=S.txt[page.t];t[d.wt]=e.target.value;put("txt",t.id,t);if(d.wt==="text"){$("wwc").textContent=wcl(t.text)}}
  else if(d.wx){const id=xid(d.wx);put("txt",id,{...(S.txt[id]||{id,k:"x",l:d.wx,started:Date.now()}),text:e.target.value})}});
document.addEventListener("change",e=>{const i=e.target.dataset.wn;if(!i||!page?.t)return;const t=clone(S.txt[page.t]);t.n=t.n||{};if(e.target.value)t.n[i]=e.target.value;else delete t.n[i];if(!Object.keys(t.n).length)delete t.n;put("txt",t.id,t);const y=scrollY;draw(true);scrollTo(0,y)});
addEventListener("pagehide",()=>wstop());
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
  sy=window.nbSync?.({state,merge:mg(()=>sh),ui:syncUI})||null;sh=window.nbShare?.({state,merge:mg(()=>sy),ui:syncUI})||null;sy?.start();sh?.start();if(!run)draw(true);window.claude?.use?.("sample").then(x=>smp=x).catch(()=>{});window.claude?.use?.("tts").then(t=>tts=t).catch(()=>{})});
}

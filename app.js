{
const OFFEN=window.OEFFENTLICH; // gesetzt in der öffentlichen Ausgabe ohne DFS-Karte
const VERSION="1.8, 21. Dezember 2026"; // bei jedem Update erhöhen und in CHANGELOG.md eintragen
const $=s=>document.querySelector(s),app=$("#app");
const esc=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const PDF="https://www.bundesnetzagentur.de/SharedDocs/Downloads/DE/Sachgebiete/Telekommunikation/Unternehmen_Institutionen/Frequenzen/Funkzeugnisse/Flugfunkzeugnisse/2024Pruefungsfragen_BZFII_BZFI_pdf.pdf?__blob=publicationFile&v=2";
const mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=a=>a[Math.random()*a.length|0];

/* ---------- Speicher: st.q[id]={b:Stufe 0-3,n:Antworten,w:Fehler,l:letzte falsch,d:fällig,m:markiert,t:Zeit} ---------- */
const KEY="bzf2";
let st={q:{},ex:[]},doc=null,timer=0,busy=false,again=false,geladen=false;
const lies=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const merke=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
st=Object.assign(st,lies(KEY)||{});try{localStorage.removeItem("bzf2-katalog")}catch{}
function mische(a){ // neuester Stand je Frage gewinnt
  for(const k in a.q||{})if(!st.q[k]||(a.q[k].t||0)>(st.q[k].t||0))st.q[k]={...a.q[k]};
  const s=new Set(st.ex.map(e=>e.t));for(const e of a.ex||[])if(!s.has(e.t))st.ex.push({...e});st.ex.sort((x,y)=>x.t-y.t);
}
function sichern(){merke(KEY,st);if(!doc||!geladen)return;clearTimeout(timer);timer=setTimeout(hoch,1200)}
async function hoch(){if(busy){again=true;return}busy=true;try{await doc.set(JSON.parse(JSON.stringify(st)))}catch(e){if(e&&e.code==="unavailable")setTimeout(hoch,4000)}busy=false;if(again){again=false;hoch()}}
addEventListener("pagehide",()=>{if(timer&&doc&&geladen)hoch()});
(async()=>{try{
  const c=window.claude;if(!c||!c.use)return;
  const [db,user]=await Promise.all([c.use("db"),c.use("user")]);if(!db||!user)return;
  const id=await user.id();if(!id)return;
  doc=db.doc("data/users/"+id+"/stand");
  doc.onSnapshot(s=>{if(s.metadata.hasPendingWrites||s.metadata.fromCache)return;const vor=JSON.stringify(st.q),neu=!geladen;if(s.exists){mische(s.data());}geladen=true;merke(KEY,st);if(neu&&(!s.exists||JSON.stringify(st.q)!==JSON.stringify(s.data().q)))sichern();if(vor!==JSON.stringify(st.q)&&!sitzung&&!flug)zeige()},()=>{});
}catch{}})();

/* ---------- Fragen ---------- */
const notiz=n=>NOTIZEN.find(x=>n>=x[0]&&n<=x[1]);
const SYMBOL={117:"#15191e",118:"none"};
const satz=()=>AMT;
const AMT=AMTLICH.map(([n,f,...a])=>{const k=notiz(n);return{id:"k"+n,n,th:k[2],f,a,x:EINZELN[n]||k[3]}});
const bild=n=>SYMBOL[n]?`<svg width="96" height="96" viewBox="0 0 48 48" role="img" aria-label="Abgebildetes Kartensymbol" style="background:#fff;border-radius:6px;display:block"><circle cx="24" cy="24" r="19" fill="none" stroke="#15191e" stroke-width="3" stroke-dasharray="15 4.9"/><path d="M24 15 32 32H16z" fill="${SYMBOL[n]}" stroke="#15191e" stroke-width="1.5"/></svg>`:"";
const z=id=>st.q[id]||{b:0,n:0,w:0,d:0};
const prozent=l=>l.length?Math.floor(100*l.reduce((s,q)=>s+Math.min(z(q.id).b,3),0)/(3*l.length)):0;
const PAUSE=[0,8*36e5,48*36e5,120*36e5]; // richtig: Abstand wächst, falsch: sofort wieder
function werte(id,ok){const e={...z(id)};e.n++;e.t=Date.now();if(ok){e.b=Math.min(3,e.b+1);e.l=0;e.d=e.t+PAUSE[e.b]}else{e.w++;e.l=1;e.b=Math.max(0,e.b-2);e.d=0}st.q[id]=e;sichern()}
function marke(id){const e={...z(id)};e.m=e.m?0:1;e.t=Date.now();st.q[id]=e;sichern();return e.m}
function auswahl(l,n){const j=Date.now(),r=q=>{const e=z(q.id);return e.l?0:e.n&&e.d<=j?1:!e.n?2:3+e.b};
  return mix(l).sort((a,b)=>r(a)-r(b)||(r(a)>2?z(a.id).d-z(b.id).d:0)).slice(0,n)}
const pp=()=>{const l=FLUEGE.flatMap(f=>f.s.map((_,i)=>({id:"p"+f.id+i})));return prozent(l)};

/* ---------- Ansichten ---------- */
let sitzung=null,flug=null,uhr=0;
const toast=t=>{$("#toast").textContent=t;clearTimeout(toast.t);toast.t=setTimeout(()=>$("#toast").textContent="",3500)};
const bar=p=>`<div class="bar"><i style="width:${p}%"></i></div>`;
function zeige(){
  clearInterval(uhr);const h=(location.hash.slice(1)||"start");
  document.querySelectorAll("nav a").forEach(a=>a.hash.slice(1)===h?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
  ({start,theorie,praxis,markiert,material}[h]||start)();
}
addEventListener("hashchange",()=>{sitzung=flug=null;if(window.stopp)stopp();zeige();scrollTo(0,0);if(zurKarte){zurKarte=false;$("#karte")?.scrollIntoView()}});
let zurKarte=false; // Knopf "Flugplatzkarte ansehen" springt direkt zur Karte
document.addEventListener("click",e=>{if(e.target.closest?.("#zk"))zurKarte=true});

function start(){
  const l=satz(),t=prozent(l),p=pp(),g=Math.round((t+p)/2),y=88+g*1.35,s=.45+g/110;
  const falsch=l.filter(q=>z(q.id).l).length,neu=l.filter(q=>!z(q.id).n).length;
  app.innerHTML=`<div id="hero"><svg viewBox="0 0 1000 420" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Landebahn mit Lernstand ${g} Prozent">
  <rect width="1000" height="420" style="fill:var(--sky)"/><path d="M0 170Q180 135 360 162T700 150T1000 168V420H0z" style="fill:var(--grass)"/>
  <path d="M470 160h60L740 420H260z" fill="#3a4048"/><path d="M473 160h2L276 420h-9zM525 160h2L733 420h-9z" fill="#fff"/>
  <path d="M498 172h4l1 14h-6zM497 196h6l1 18h-8zM495 226h10l1 20h-12z" fill="#fff"/>
  ${[0,1,2,3,5,6,7,8].map(i=>`<path d="M${330+i*40} 402h22l${(4-i)*-1.5+(4-i)*5} -34h-14z" fill="#fff" opacity=".9"/>`).join("")}
  <text x="500" y="350" text-anchor="middle" fill="#fff" style="font:800 104px Overpass,sans-serif">${g}%</text>
  <g transform="translate(${760-g*2.6} ${y}) scale(${s})"><path d="M-95-10H95L88 3H-88z" fill="#c8142b"/><ellipse rx="17" ry="20" cy="2" fill="#fff"/><path d="M-11-4Q0-16 11-4L9 4H-9z" fill="#29455c"/><path d="M-3-44H3L5-16H-5zM-30-40H30L27-34H-27z" fill="#c8142b"/><circle cy="10" r="5" fill="#15191e"/><path d="M-14 18-24 34M14 18 24 34M0 20V34" stroke="#15191e" stroke-width="3"/><circle cx="-25" cy="37" r="6"/><circle cx="25" cy="37" r="6"/><circle cy="37" r="5"/></g></svg></div>
  <div class="w"><h1>${g>=95?"Du bist bereit für die Prüfung":"Dein Lernstand für das BZF II"}</h1>
  <p>${falsch?`${falsch} zuletzt falsch beantwortete Fragen warten. `:""}${neu?`${neu} Fragen sind noch neu.`:"Alle Fragen sind einmal bearbeitet."}</p>
  <div class="row" style="margin-bottom:34px"><button class="p" id="los">Weiterlernen, 20 Fragen</button><button id="flg">Funken üben</button></div>
  <div class="two"><section><h2>Theorieprüfung</h2><div class="big">${t}%</div>${bar(t)}<p>100 Fragen in 60 Minuten. Ab 75 richtigen Antworten hast du bestanden.</p><a class="btn" href="#theorie">Zur Theorie</a></section>
  <section><h2>Praktische Prüfung</h2><div class="big">${p}%</div>${bar(p)}<p>Du simulierst An- und Abflug in Köln/Bonn und funkst mit dem Prüfer als Lotsen.</p><a class="btn" href="#praxis">Zur Praxis</a></section></div></div>
  <div class="band"><div class="w"><h2>So lernst du am besten</h2><ol><li>Jeden Tag 20 bis 40 Fragen. Eine Frage zählt erst als sicher, wenn du sie dreimal richtig hattest, mit Pausen dazwischen.</li><li>Von Anfang an täglich einen Flug laut mitsprechen. Lies nicht nur, sprich.</li><li>Ab 70% Theorie jeden zweiten Tag eine Prüfungssimulation. Ziel: dreimal hintereinander über 85.</li><li>In der letzten Woche: markierte Fragen, Sonder-VFR und Notfälle.</li></ol></div></div><div id="inst"></div>`;
  zeigeInstall();
  $("#los").onclick=()=>lerne(auswahl(satz(),20),"Weiterlernen");$("#flg").onclick=()=>location.hash="praxis";
}

/* ---------- Als App installieren ---------- */
let desk=null,instStand="unavailable";
const neuer=(a,b)=>{const x=a.split(".").map(Number),y=b.split(".").map(Number);return x[0]-y[0]||x[1]-y[1]};
function offenInstall(e){
  const apk=v=>`https://github.com/${OFFEN.repo}/raw/main/apk/BZF2-Trainer-${v}.apk`,hier=VERSION.split(",")[0];
  if(!window.ANDROID){e.innerHTML=`<div class="w"><h2>Als App installieren</h2><p><a class="btn" href="${apk(hier)}" target="_blank" rel="noopener">Android-App herunterladen</a></p><p>Auf dem iPhone: in Safari auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.</p><p class="mut"><small>Der Lernstand bleibt in diesem Browser und wird nirgendwohin übertragen.</small></p></div>`;return}
  e.innerHTML=`<div class="w"><h2>App-Update</h2><p>Installiert ist Version ${VERSION}.</p><p><button id="up">App aktualisieren</button></p><div id="us" role="status"></div></div>`;
  const b=$("#up"),zeig=(t,l)=>{if($("#us"))$("#us").innerHTML=`<p>${t}</p>`+(l?`<p><a class="btn" id="ul" href="${l}" target="_blank" rel="noopener">Stattdessen im Browser laden</a></p>`:"")};
  let ziel="";
  window.updateStand=(stand,p)=>{if(!$("#us"))return;
    if(stand==="laden")$("#us").innerHTML=`<p>Version ${ziel} wird geladen, ${p}%</p>${bar(p)}`;
    else if(stand==="installieren")zeig("Update wird installiert. Die App schließt sich dabei, öffne sie danach wieder.");
    else if(stand==="bestaetigen"){zeig("Bestätige das Update im Fenster von Android. Fragt Android nach der Erlaubnis zum Installieren, erlaube sie für diese App. Danach schließt sich die App, öffne sie einfach wieder. Dein Lernstand bleibt erhalten.");b.disabled=false}
    else if(stand==="fertig")zeig("Update installiert. Öffne die App neu.");
    else{zeig(stand==="abgebrochen"?"Update abgebrochen. Du kannst es jederzeit neu starten.":stand==="ladefehler"?"Das Laden hat nicht geklappt. Prüfe deine Internetverbindung.":"Android konnte das Update nicht installieren.",stand==="abgebrochen"?"":apk(ziel));b.disabled=false}};
  b.onclick=async()=>{b.disabled=true;zeig("Suche läuft …");
    try{const a=await fetch(`https://raw.githubusercontent.com/${OFFEN.repo}/main/version.json`,{cache:"no-store",signal:AbortSignal.timeout(15000)});if(!a.ok)throw 0;
      const v=/^\d+\.\d+$/.exec((await a.json()).version)?.[0];if(!v)throw 0;
      if(neuer(v,hier)<=0)zeig("Du hast die neueste Version.");
      else{ziel=v;if(window.Sprecher?.aktualisiere(v))return;zeig(`Version ${v} ist da.`,apk(v))}
    }catch{zeig("Die Suche hat nicht geklappt. Prüfe deine Internetverbindung und versuche es später noch einmal.")}
    b.disabled=false};
}
function zeigeInstall(){
  const e=$("#inst");if(!e||desk?.app)return; // im installierten Fenster überflüssig
  if(OFFEN)return offenInstall(e);
  if(window.ANDROID){e.innerHTML=`<div class="w"><h2>App-Update</h2><p>Installiert ist Version ${VERSION}.</p><p><a class="btn" id="up" href="${window.UPDATE}" target="_blank" rel="noopener">Nach Update suchen</a></p>
  <p class="mut"><small>Der Knopf öffnet deine private Download-Seite bei GitHub. Melde dich dort an, sonst erscheint „404“. Ist die Nummer im Dateinamen dort höher, tippe die Datei an, lade sie herunter und installiere sie über diese App. Dein Lernstand bleibt erhalten.</small></p></div>`;return}
  const da=instStand==="installed"&&desk?.install?.open,geht=da||instStand==="available";
  e.innerHTML=`<div class="w"><h2>Als App installieren</h2>${geht?`<p>${da?"Die App ist auf diesem Computer installiert.":"Eigenes Fenster und eigenes Symbol auf diesem Computer."}</p><p><button class="p" id="ib">${da?"App öffnen":"Jetzt installieren"}</button></p>`:""}
  <details class="item"><summary>Windows-PC</summary><p style="margin-top:8px">Öffne die Lernapp im Programm „Claude für Windows“, nicht im Browser. Klicke oben auf ihren Titel und wähle „Install as app“ („Als App installieren“).</p></details>
  <details class="item"><summary>Android</summary><p style="margin-top:8px">Öffne den Link zur Lernapp in Chrome. Tippe auf die drei Punkte und dann auf „Zum Startbildschirm hinzufügen“.</p></details>
  <details class="item"><summary>iPhone</summary><p style="margin-top:8px">Öffne den Link zur Lernapp in Safari. Tippe auf „Teilen“ und dann auf „Zum Home-Bildschirm“.</p></details>
  <p class="mut" style="margin-top:12px"><small>Auf dem Handy ist das eine Verknüpfung. Du brauchst überall Internet und musst bei Claude angemeldet sein.</small></p></div>`;
  if(geht)$("#ib").onclick=async()=>{try{const a=await desk.install[da?"open":"request"]();
    if(a==="installed"){instStand=a;zeigeInstall()}else if(a==="failed"||a==="unavailable")toast("Das hat nicht geklappt. Nutze das Titelmenü in Claude.")}catch{toast("Das hat nicht geklappt. Nutze das Titelmenü in Claude.")}};
}
function symbol(){const c=document.createElement("canvas");c.width=c.height=256;const x=c.getContext("2d");
  x.fillStyle="#c8142b";x.beginPath();x.roundRect(8,8,240,240,52);x.fill();
  x.translate(128,132);x.rotate(Math.PI/4);x.fillStyle="#fff";
  x.fill(new Path2D("M0-92C9-92 13-76 13-60V-26L88 22V42L13 20V58L34 76V90L0 80-34 90V76L-13 58V20L-88 42V22L-13-26V-60C-13-76-9-92 0-92Z"));return c.toDataURL("image/png")}
(async()=>{try{desk=await window.claude?.use?.("desktop")||null;if(!desk)return;
  if(desk.app){desk.app.dock.setIcon(symbol()).catch(()=>{});if($("#inst"))$("#inst").innerHTML="";return}
  instStand=await desk.install.state();zeigeInstall()}catch{}})();

function theorie(){
  const l=satz(),f=l.filter(q=>z(q.id).l),t=prozent(l);
  app.innerHTML=`<div class="w"><h1>Theorie: ${t}%</h1>${bar(t)}
  <p>${l.filter(q=>z(q.id).b>=3).length} von ${l.length} Fragen sitzen sicher. Falsche Antworten kommen sofort wieder, richtige erst nach 8 Stunden, 2 und 5 Tagen.</p>
  <div class="row" style="margin-bottom:28px"><button class="p" id="a">20 Fragen lernen</button><button id="b" ${f.length?"":"disabled"}>Falsche üben (${f.length})</button><button id="c">Prüfung simulieren</button></div>
  <div class="two"><section><h2>Themen</h2>${Object.entries(THEMEN).map(([k,n])=>{const x=l.filter(q=>q.th===k),p=prozent(x);return`<button class="th" data-t="${k}"><span>${n} <small class="mut">${x.length}</small></span><span>${p}%</span>${bar(p)}</button>`}).join("")}</section>
  <section><h2>Fragenkatalog</h2><p>Alle 261 Fragen der Bundesnetzagentur, Stand 2024, im amtlichen Wortlaut. Die Antworten werden jedes Mal neu gemischt.</p><p><a class="btn" href="#material">Katalog durchsuchen</a></p>
  ${st.ex.length?`<h2 style="margin-top:28px">Deine Simulationen</h2>${st.ex.slice(-6).reverse().map(e=>`<div class="th"><span>${new Date(e.t).toLocaleDateString("de-DE")}</span><span>${e.r} von ${e.g}, ${e.r/e.g>=.75?"bestanden":"nicht bestanden"}</span></div>`).join("")}`:""}</section></div></div>`;
  $("#a").onclick=()=>lerne(auswahl(l,20),"Weiterlernen");$("#b").onclick=()=>lerne(mix(f),"Falsche Fragen");$("#c").onclick=()=>pruefung(l);
  app.querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>lerne(auswahl(l.filter(q=>q.th===b.dataset.t),20),THEMEN[b.dataset.t]));
}

/* ---------- Lernen ---------- */
const karte=q=>({q,o:mix(q.a)});
function lerne(l,titel){if(!l.length)return;sitzung={art:"l",titel,k:l.map(karte),i:0,r:0,f:0,g:null};frage();scrollTo(0,0)}
function frage(){
  const s=sitzung,k=s.k[s.i];
  if(!k){const n=s.r+s.f;app.innerHTML=`<div class="w"><h1>${s.r} von ${n} richtig</h1><p>${s.f?"Die falschen Fragen kommen beim nächsten Mal zuerst dran.":"Alles richtig. Diese Fragen kommen jetzt seltener."}</p><div class="row"><button class="p" id="w">Weitere 20 Fragen</button><button id="z">Zurück</button></div></div>`;
    sitzung=null;$("#w").onclick=()=>lerne(auswahl(satz(),20),"Weiterlernen");$("#z").onclick=zeige;return}
  const q=k.q,g=s.g,fertig=g!==null,ok=fertig&&k.o[g]===q.a[0];
  app.innerHTML=`<div class="w" style="max-width:780px"><div class="row" style="justify-content:space-between"><small class="mut">${esc(s.titel)}, Frage ${s.i+1} von ${s.k.length}</small><button id="x">Beenden</button></div>${bar(100*s.i/s.k.length)}
  <small class="mut">${THEMEN[q.th]}, amtliche Nr. ${q.n}${k.wdh?", Wiederholung":""}</small><p class="q">${esc(q.f)}</p>${bild(q.n)}
  <div class="ans">${k.o.map((a,i)=>`<button data-i="${i}" ${fertig?"disabled":""} class="${fertig?(a===q.a[0]?"ok":i===g?"no":""):""}"><b>${"ABCD"[i]}</b><span>${esc(a)}</span></button>`).join("")}</div>
  ${fertig?`<div class="exp" role="status"><h3>${ok?"Richtig":"Leider falsch"}</h3>${ok?"":`<p>Richtig ist: ${esc(q.a[0])}</p>`}<p>${esc(q.x)}</p></div>`:""}
  <div class="row">${fertig?`<button class="p" id="n">Weiter</button>`:""}<button id="m" aria-pressed="${!!z(q.id).m}">${z(q.id).m?"★ Markiert":"☆ Markieren"}</button></div></div>`;
  app.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>antwort(+b.dataset.i));
  $("#x").onclick=()=>{sitzung=null;zeige()};$("#m").onclick=()=>{marke(q.id);const b=$("#m"),m=z(q.id).m;b.textContent=m?"★ Markiert":"☆ Markieren";b.setAttribute("aria-pressed",!!m)};
  if(fertig){$("#n").onclick=()=>{s.i++;s.g=null;frage();scrollTo(0,0)};$("#n").focus({preventScroll:true})}
}
function antwort(i){const s=sitzung,k=s.k[s.i];if(!k||s.g!==null)return;s.g=i;const ok=k.o[i]===k.q.a[0];
  if(!k.wdh){werte(k.q.id,ok);ok?s.r++:s.f++}
  if(!ok)s.k.splice(Math.min(s.i+4,s.k.length),0,{...karte(k.q),wdh:1});
  frage()}
addEventListener("keydown",e=>{if(!sitzung||/TEXTAREA|INPUT/.test(e.target.tagName)||e.ctrlKey||e.metaKey)return;const i="1234".indexOf(e.key);
  if(i>=0){if(sitzung.art==="l")antwort(i);else app.querySelectorAll("[data-i]")[i]?.click()}else if(e.key==="m")$("#m")?.click()});

/* ---------- Prüfungssimulation ---------- */
function pruefung(l){sitzung={art:"p",k:mix(l).slice(0,100).map(karte),i:0,g:{},e:Date.now()+36e5};pfrage();uhr=setInterval(()=>{if(!sitzung||sitzung.art!=="p")return clearInterval(uhr);if(Date.now()>=sitzung.e)abgabe();else if($("#u"))$("#u").textContent=rest()},1000);scrollTo(0,0)}
const rest=()=>{const s=Math.max(0,(sitzung.e-Date.now())/1000|0);return(s/60|0)+":"+String(s%60).padStart(2,"0")};
function pfrage(frag){const s=sitzung,k=s.k[s.i],n=Object.keys(s.g).length;
  app.innerHTML=`<div class="w" style="max-width:860px"><div class="row" style="justify-content:space-between"><b>Prüfungssimulation</b><span>Noch <b id="u">${rest()}</b> Minuten</span></div>${bar(n)}
  <small class="mut">Frage ${s.i+1} von ${s.k.length}, ${n} beantwortet</small><p class="q">${esc(k.q.f)}</p>${bild(k.q.n)}
  <div class="ans">${k.o.map((a,i)=>`<button data-i="${i}" class="${s.g[s.i]===i?"sel":""}"><b>${"ABCD"[i]}</b><span>${esc(a)}</span></button>`).join("")}</div>
  <div class="row"><button id="v" ${s.i?"":"disabled"}>Zurück</button><button class="p" id="n" ${s.i<s.k.length-1?"":"disabled"}>Weiter</button><button id="m">${z(k.q.id).m?"★ Markiert":"☆ Markieren"}</button><button id="ab">${frag?`Wirklich abgeben? ${s.k.length-n} offen`:"Abgeben"}</button></div>
  <div class="nums">${s.k.map((c,i)=>`<button data-n="${i}" class="${i in s.g?"d":""} ${i===s.i?"c":""} ${z(c.q.id).m?"m":""}">${i+1}</button>`).join("")}</div></div>`;
  app.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{s.g[s.i]=+b.dataset.i;pfrage()});app.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{s.i=+b.dataset.n;pfrage()});
  $("#v").onclick=()=>{s.i--;pfrage()};$("#n").onclick=()=>{s.i++;pfrage()};$("#m").onclick=()=>{marke(k.q.id);pfrage()};$("#ab").onclick=()=>frag?abgabe():pfrage(true)}
function abgabe(){clearInterval(uhr);const s=sitzung;sitzung=null;let r=0;const fal=[];
  s.k.forEach((k,i)=>{const ok=i in s.g&&k.o[s.g[i]]===k.q.a[0];ok?r++:fal.push([k,s.g[i]]);if(i in s.g)werte(k.q.id,ok)});
  st.ex.push({t:Date.now(),r,g:s.k.length});st.ex=st.ex.slice(-40);sichern();
  app.innerHTML=`<div class="w"><h1>${r/s.k.length>=.75?"Bestanden":"Nicht bestanden"}: ${r} von ${s.k.length}</h1><p>Zum Bestehen brauchst du 75.</p><div class="row"><button class="p" id="f" ${fal.length?"":"disabled"}>Fehler üben (${fal.length})</button><button id="z">Zurück zur Theorie</button></div>
  ${fal.map(([k,g])=>`<div class="item"><h3>${esc(k.q.f)}</h3><p>${g===undefined?"Nicht beantwortet.":"Deine Antwort: "+esc(k.o[g])}<br><b>Richtig: ${esc(k.q.a[0])}</b></p><p class="mut">${esc(k.q.x)}</p></div>`).join("")}</div>`;
  $("#f").onclick=()=>lerne(fal.map(x=>x[0].q),"Fehler aus der Simulation");$("#z").onclick=()=>theorie();scrollTo(0,0)}

/* ---------- Markierte ---------- */
function markiert(){const l=satz().filter(q=>z(q.id).m),fl=FLUEGE.flatMap(f=>f.s.map((s,i)=>({f,s,i,id:"p"+f.id+i}))).filter(x=>z(x.id).m);
  app.innerHTML=`<div class="w"><h1>${l.length+fl.length?`${l.length+fl.length} markiert`:"Noch nichts markiert"}</h1>${l.length?`<p><button class="p" id="u">Alle markierten Fragen üben (${l.length})</button></p>`:`<p>Tippe beim Lernen auf ☆ Markieren. Hier findest du dann alles gesammelt.</p>`}
  ${l.map(q=>`<div class="item"><details><summary>${esc(q.f)}</summary><p><b>${esc(q.a[0])}</b></p><p>${esc(q.x)}</p></details><button data-u="${q.id}" style="margin-top:8px">Markierung entfernen</button></div>`).join("")}
  ${fl.length?`<h2 style="margin-top:30px">Funksprüche</h2>${fl.map(x=>`<div class="item"><h3>${esc(x.f.titel)}</h3><p>${esc(x.s[0])}</p><div class="row"><button data-f="${x.f.id}" data-s="${x.i}">Nochmal funken</button><button data-u="${x.id}">Markierung entfernen</button></div></div>`).join("")}`:""}</div>`;
  if(l.length)$("#u").onclick=()=>lerne(mix(l),"Markierte Fragen");
  app.querySelectorAll("[data-u]").forEach(b=>b.onclick=()=>{marke(b.dataset.u);markiert()});app.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>fliege([FLUEGE.find(f=>f.id===b.dataset.f)],+b.dataset.s,1))}

/* ---------- Lernmaterial ---------- */
function material(){app.innerHTML=`<div class="w"><h1>Lernmaterial</h1><p>Zum Nachlesen, wenn du ein Thema auffrischen willst.</p><div class="two"><section><h2>Merksätze nach Thema</h2>${Object.entries(THEMEN).map(([k,n])=>`<details class="item"><summary>${n}</summary><ul>${NOTIZEN.filter(x=>x[2]===k).map(x=>`<li>${esc(x[3])}</li>`).join("")}</ul></details>`).join("")}</section>
  <section>
  <h2>Buchstabieralphabet</h2><p style="columns:2">${Object.entries(AB).map(([a,b])=>`<b>${a}</b> ${b}`).join("<br>")}</p>
  <h2>Im Netz</h2><ul><li><a href="https://aip.dfs.de/basicVFR/" target="_blank" rel="noopener">Karten im Luftfahrthandbuch AIP VFR (DFS), immer aktuell und kostenlos</a>. Weg dorthin: „AD“, dann „K-L“, dann „Köln/Bonn“.</li><li><a href="${esc(PDF)}" target="_blank" rel="noopener">Amtlicher Fragenkatalog der Bundesnetzagentur</a></li><li><a href="https://akaflieg-berlin.de/lernomat1000/index.php?page=home" target="_blank" rel="noopener">Lernomat der Akaflieg Berlin</a></li></ul></section></div>
  <h2 style="margin-top:34px" id="karte">Flugplatzkarte Köln/Bonn</h2>${OFFEN?`<p>Die Karte gehört der DFS und ist deshalb nicht in dieser App. Du kannst sie dort kostenlos ansehen:</p><ol><li>Öffne das Luftfahrthandbuch mit dem Knopf.</li><li>Wähle „AD“, dann „K-L“, dann „Köln/Bonn“.</li><li>Öffne dort die Flugplatzkarte.</li></ol><p><a class="btn" href="https://aip.dfs.de/basicVFR/" target="_blank" rel="noopener">Karten bei der DFS öffnen</a></p>`:`<p>Deine Karte aus dem Luftfahrthandbuch, AD 2 EDDK 2-5, Stand 29. Oktober 2026. Tippe auf die Karte, um sie zu vergrößern, und verschiebe sie mit dem Finger. Seit 10. Dezember 2026 gibt es eine neuere Ausgabe, Link oben unter „Im Netz“.</p>
  <p class="row"><button id="kz" aria-pressed="false">Vergrößern</button></p><div class="scroll" id="kr" tabindex="0" role="region" aria-label="Flugplatzkarte" style="overflow:auto;max-height:75vh;background:#fff;border-radius:6px"><img id="ki" src="platzkarte.png" alt="Flugplatzkarte Köln/Bonn mit Pisten, Rollwegen, Vorfeldern und Frequenzen" style="display:block;width:100%;cursor:zoom-in"></div>`}
  <h3 style="margin-top:18px">Das solltest du auf der Karte finden</h3><ul><li><b>Pisten:</b> 13L/31R mit 3815 m, 13R/31L mit 1863 m, 06/24 mit 2459 m.</li><li><b>Funk:</b> ATIS ${FREQ.atis}, Rollkontrolle ${FREQ.rolle}, Turm ${FREQ.turm}.</li><li><b>GAT 3:</b> im Westen, nahe der Schwelle 13R. Von dort führt Rollweg Bravo zur Piste.</li><li><b>Rote Kreise:</b> Stellen mit Verwechslungsgefahr. Zum Kreuzen einer Piste brauchst du immer eine ausdrückliche Freigabe.</li><li><b>Turm:</b> mitten im Frachtbereich, zwischen den beiden 13er-Pisten.</li></ul>
  <h2 style="margin-top:34px">Amtlicher Fragenkatalog</h2><label for="su">Suchen nach Stichwort oder Nummer</label><input type="text" id="su" autocomplete="off"><p class="mut" id="sz" role="status" style="margin-top:8px"></p><div id="kl"></div><h2 style="margin-top:34px">Quellen und Hinweise</h2><p>Fragen und Antworten: Bundesnetzagentur, Prüfungsfragen BZF II, Stand 2024, Wortlaut übernommen, Reihenfolge gemischt. Inhalte der Bundesnetzagentur stehen laut <a href="https://www.bundesnetzagentur.de/DE/Service/Impressum/start.html" target="_blank" rel="noopener">Impressum</a>, soweit nicht anders gekennzeichnet, unter <a href="https://creativecommons.org/licenses/by-nd/4.0/deed.de" target="_blank" rel="noopener">CC BY-ND 4.0</a>. Verbindlich ist nur der aktuelle Katalog der Bundesnetzagentur.</p><p>Erklärungen, Funkübungen und Lageskizze sind eigene Texte und Zeichnungen, keine amtlichen. Die App ist privat gemacht und kein Angebot der Bundesnetzagentur oder der DFS. Nur zum Üben, nicht zur Flugvorbereitung.</p><p class="mut" style="margin-top:28px"><small>Version ${VERSION}</small></p></div>`;
  const zeig=()=>{const t=$("#su").value.trim().toLowerCase(),l=AMT.filter(q=>!t||(/^\d+$/.test(t)?q.n===+t:(q.f+" "+q.a.join(" ")).toLowerCase().includes(t)));$("#sz").textContent=l.length+" Fragen";
    $("#kl").innerHTML=l.map(q=>`<details class="item"><summary>${q.n}. ${esc(q.f)}</summary>${bild(q.n)}<p style="margin-top:8px"><b>Richtig: ${esc(q.a[0])}</b></p><ul>${q.a.slice(1).map(a=>`<li>${esc(a)}</li>`).join("")}</ul><p class="mut">${esc(q.x)}</p></details>`).join("")};
  if($("#kz"))$("#ki").onclick=$("#kz").onclick=()=>{const a=$("#ki").style.width==="100%",b=$("#kr");$("#ki").style.width=a?"2600px":"100%";$("#ki").style.maxWidth="none";$("#ki").style.cursor=a?"zoom-out":"zoom-in";$("#kz").textContent=a?"Ganze Karte":"Vergrößern";$("#kz").setAttribute("aria-pressed",a);if(a){b.scrollLeft=(2600-b.clientWidth)*.4;b.scrollTop=700}};
  $("#su").oninput=zeig;zeig()}

/* ---------- Praxis ---------- */
const ZI=["null","eins","zwo","drei","vier","fünf","sechs","sieben","acht","neun"];
const AB={A:"Alfa",B:"Bravo",C:"Charlie",D:"Delta",E:"Echo",F:"Foxtrott",G:"Golf",H:"Hotel",I:"India",J:"Juliett",K:"Kilo",L:"Lima",M:"Mike",N:"November",O:"Oscar",P:"Papa",Q:"Quebec",R:"Romeo",S:"Sierra",T:"Tango",U:"Uniform",V:"Victor",W:"Whiskey",X:"X-Ray",Y:"Yankee",Z:"Zulu"};
const einzeln=s=>[...s].map(c=>c===","?"Komma":ZI[+c]).join(" ");
const hoehe=n=>[n>=1000?ZI[n/1000|0]+" Tausend":"",n%1000?ZI[n%1000/100]+" Hundert":""].filter(Boolean).join(" ").replace(/eins (?=[TH])/g,"ein ");
const freq=f=>einzeln(f.endsWith("00")?f.slice(0,-2):f);
const buch=s=>[...s.replace("-","")].map(c=>AB[c]).join(" ");
function gesprochen(t){return t.replace(/\bD-([A-Z]{2,4})\b/g,(m,x)=>"Delta "+buch(x)).replace(/\d{3},\d{3}/g,freq).replace(/\b(\d+)( Fuß)/g,(m,a,b)=>hoehe(+a)+b).replace(/Cessna 172/g,"Cessna eins sieben zwo").replace(/\d+/g,m=>einzeln(m))}
const norm=t=>{t=" "+t.toLowerCase().replace(/fuenf/g,"fünf").replace(/ueber/g,"über").replace(/oe(?!ing)/g,"ö").replace(/ausser/g,"außer").replace(/x-ray/g,"xray")+" ";
  Object.values(AB).forEach(w=>{if(!/Alfa|Sierra|November|Kilo|Echo/.test(w))t=t.replace(new RegExp("\\b"+w.toLowerCase().replace("-","")+"\\b","g"),w[0].toLowerCase()+"~")});
  t=t.replace(/alpha/g,"alfa").replace(/\bzwei\b/g,"2").replace(/\b(ein|eine) ?(?=tausend|hundert)/g,"1 ");ZI.forEach((w,i)=>t=t.replace(new RegExp("(^|[^a-zäöüß])"+w+"(?![a-zäöüß])","g"),"$1"+i));
  t=t.replace(/(\d) ?tausend(?: ?(\d) ?hundert)?/g,(m,a,b)=>a+(b||0)+"00").replace(/(\d) ?hundert/g,"$100").replace(/ ?komma ?/g,",").replace(/[-.:;!]/g,m=>m==="."?" ":" ");
  let v;do{v=t;t=t.replace(/(\d) (?=\d)/g,"$1")}while(v!==t);return t.replace(/\s+/g," ")};
const nurB=t=>{let s=t.toLowerCase().replace(/alpha/g,"alfa").replace(/foxtrot\b/g,"foxtrott").replace(/x[- ]ray/g,"x-ray");for(const[k,w]of Object.entries(AB))s=s.replace(new RegExp("(^|[^a-z])"+w.toLowerCase()+"(?![a-z])","g"),"$1"+k.toLowerCase());return s.replace(/[^a-z]/g,"")};
function pruefe(text,teile,v){const n=norm(text),b=nurB(text);return teile.map(([name,m])=>{
  if(m==="{CS}")return[name,b.includes(v.cs.replace("-","").toLowerCase())];
  if(m==="{K}")return[name,b.includes(v.k.replace("-","").toLowerCase())||b.includes(v.cs.replace("-","").toLowerCase())];
  if(m.includes("information"))return[name,new RegExp("(information|info) ("+v.info.toLowerCase()+"|"+v.info[0].toLowerCase()+"~?)\\b","").test(n)||n.includes("information "+v.info[0].toLowerCase()+"~")];
  return[name,new RegExp(m.replace("{qnh}",v.qnh).replace("{sq}",v.sq)).test(n)]})}
function werteNeu(){const cs="D-E"+pick(["KBF","MRT","LPW","GHZ","TJU","FXA"]);return{cs,k:"D-"+cs.slice(-2),qnh:String(1002+(Math.random()*24|0)),sq:pick(["4","2"])+pick(["35","41","52","27"])+pick(["1","3","6"]),info:pick(["Alfa","Bravo","Charlie","Delta","Golf","Hotel"]),kn:pick(["4","6","8","9"])}}
const fuell=(t,v,p)=>t.replace(/\{(\w+)\}/g,(m,a)=>a==="wind"?v["w"+p]:v[a]??m);
const piste=f=>/13/.test(f.titel)?13:/24/.test(f.titel)?24:31;

function karteSvg(weg=[]){const pl=[313,252],pos=n=>n==="Platz"?pl:PUNKTE.find(p=>p[0]===n).slice(2); // Lage aus den veröffentlichten Koordinaten, 16 px je Längenminute
  return`<svg class="map" viewBox="0 0 640 500" role="img" aria-label="Lageskizze der Meldepunkte rund um Köln/Bonn"><path d="M60 0 147 38 173 97 144 140 168 203 208 216 214 240 168 282 190 325 242 399 286 472 300 500" fill="none" stroke="#5aa9dc" stroke-width="12" stroke-linejoin="round"/><text x="92" y="288" style="fill:#2b7fb5">Rhein</text>
  <path d="M93 128 205 23 299 123 381 137 488 86 550 226 450 272 530 373 429 470 344 378 307 368 219 378 154 267z" fill="none" stroke="#2467b8" stroke-width="3" stroke-dasharray="12 7"/>
  <g style="stroke:var(--ink)"><path d="M290 212 354 287" stroke-width="6"/><path d="M274 240 305 275M335 245 278 270" stroke-width="5"/></g>
  <g transform="translate(8 372)"><rect width="196" height="122" rx="6" style="fill:var(--bg)"/><g style="stroke:var(--ink)"><path d="M62 22 126 97" stroke-width="7"/><path d="M46 50 77 85M107 55 50 80" stroke-width="6"/></g><text x="72" y="22">13L</text><text x="133" y="104">31R</text><text x="12" y="50">13R</text><text x="66" y="106">31L</text><text x="113" y="56">24</text><text x="26" y="90">06</text></g>
  ${weg.length>1?`<polyline points="${weg.map(w=>pos(w).join()).join(" ")}" fill="none" stroke="#c8142b" stroke-width="5" stroke-dasharray="3 9" stroke-linecap="round"/>`:""}
  ${PUNKTE.map(p=>`<path d="M${p[2]} ${p[3]-11}l11 19h-22z" ${p[0]==="E2"?'fill="none"':'fill="#c8142b"'} stroke="#c8142b" stroke-width="3"/><text x="${p[2]+15}" y="${p[3]+5}">${p[0]}</text>`).join("")}</svg>`}

function praxis(){const p=pp();
  app.innerHTML=`<div class="w"><h1>Praxis Köln/Bonn: ${p}%</h1>${bar(p)}<p>Der Lotse funkt, du antwortest laut oder schriftlich. Danach siehst du, ob alle Pflichtteile dabei waren. Rufzeichen, QNH, Wind und Squawk wechseln bei jedem Durchgang.</p>
  <div class="row" style="margin-bottom:30px"><button class="p" id="s">Prüfung simulieren</button><button id="d">Zahlen und Buchstaben üben</button></div>
  <div class="two"><section><h2>Übungsflüge</h2>${FLUEGE.map(f=>{const x=prozent(f.s.map((_,i)=>({id:"p"+f.id+i})));return`<button class="th" data-f="${f.id}"><span><small class="mut">${f.art}</small><br>${f.titel}</span><span>${x}%</span>${bar(x)}</button>`}).join("")}</section>
  <section><h2>Der Platz</h2>${karteSvg()}<p style="margin-top:10px"><small class="mut">Vereinfachte Lageskizze, nicht für die Navigation. Gestrichelt: Kontrollzone, grob.</small></p>
  <ul>${PUNKTE.map(x=>`<li><b>${x[0]}</b> ${x[1]}</li>`).join("")}</ul>
  <p>Kontrollzone Luftraum D bis 2500 Fuß MSL, darüber Luftraum C. Platzhöhe 300 Fuß.<br>Kurse: N1 nach N2 196°, K1 nach K2 145°, S1 nach S2 025°, E1 nach E2 280°.<br>Turm ${FREQ.turm}, Rollkontrolle ${FREQ.rolle}, ATIS ${FREQ.atis}.</p><p><small class="mut">Frequenzen, Pisten und Platzhöhe stammen aus der AIP-Karte vom 29. Oktober 2026. Lage der Meldepunkte und Kontrollzone sind mit der Sichtflugkarte der DFS abgeglichen, Stand 10. Dezember 2026. In der Prüfung gilt nur die Karte, die du dort bekommst.</small></p><p><a class="btn" href="https://aip.dfs.de/basicVFR/" target="_blank" rel="noopener">Karten bei der DFS öffnen</a> ${OFFEN?"":`<a class="btn" id="zk" href="#material">Flugplatzkarte ansehen</a>`}</p><p><small class="mut">Bei der DFS: „AD“, dann „K-L“, dann „Köln/Bonn“. Dort liegen Sichtflugkarte und Flugplatzkarte.</small></p></section></div></div>
  <div class="band"><div class="w"><h2>In der Prüfung</h2><ul><li>Du bekommst Karten vom Platz. Such zuerst Meldepunkte, Frequenzen und Pisten heraus.</li><li>Rechne mit einem Anflug und einem Abflug, oft einer davon als Sonder-VFR. Notverfahren können dazukommen.</li><li>Schreib jede Freigabe in Kurzform mit und wiederhole sie dann.</li><li>Nicht verstanden? WIEDERHOLEN SIE ist richtig und kein Fehler.</li></ul></div></div>`;
  app.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>fliege([FLUEGE.find(f=>f.id===b.dataset.f)]));
  $("#s").onclick=()=>{const a=k=>pick(FLUEGE.filter(f=>f.art===k)),x=a("Abflug"),so=/Sonder/.test(x.titel),y=pick(FLUEGE.filter(f=>f.art==="Anflug"&&/Sonder/.test(f.titel)!==so));fliege([x,y,a("Notfall")],0,0,1)};$("#d").onclick=drill}
function fliege(fl,i=0,ein=0,sim=0){flug={fl,fi:0,i,ein,sim,v:werteNeu(),t:"",e:null,erg:[]};[13,24,31].forEach(p=>flug.v["w"+p]=String((p*10+pick([-20,-10,10,20])+360)%360||360).padStart(3,"0"));schritt();scrollTo(0,0)}
let tts=null;(async()=>{try{tts=await window.claude?.use?.("tts")||null;if(tts&&$("#h"))$("#h").hidden=false}catch{}})();
window.stopp=()=>{try{tts?.stop()}catch{}};
function schritt(){const g=flug,f=g.fl[g.fi];if(!f)return flugende();const s=f.s[g.i],v=g.v,p=piste(f),F=t=>fuell(t,v,p),id="p"+f.id+g.i,atc=F(s[1]),l=F(s[2]);
  app.innerHTML=`<div class="w"><div class="row" style="justify-content:space-between"><small class="mut">${f.art}, Schritt ${g.i+1} von ${f.s.length}</small><button id="x">Beenden</button></div>${bar(100*g.i/f.s.length)}<h2>${f.titel}</h2>
  <div class="two"><section>${g.i===0||g.ein?`<p>${esc(F(f.start))}</p>`:""}<p>Dein Rufzeichen: <b>${v.cs}</b> <span class="mut">(${buch(v.cs)})</span></p>
  ${atc?`<div class="say"><small>Du hörst</small><span id="at">${esc(atc)}</span></div><p><button id="h" ${tts?"":"hidden"}>Vorlesen</button></p>`:""}<p class="q">${esc(s[0])}</p>
  <label for="tx">Dein Funkspruch</label><textarea id="tx" rows="3" placeholder="Laut sprechen und optional mitschreiben" ${g.e?"readonly":""}>${esc(g.t)}</textarea>
  ${g.e?`${g.e.length?`<ul class="k" style="margin-top:14px">${g.e.map(([n,o])=>`<li class="${o?"y":""}">${o?"✓":"fehlt:"} ${n}</li>`).join("")}</ul>`:""}
   <div class="exp" style="margin-top:14px"><h3>Musterantwort</h3><p>${esc(l)}</p><p class="mut">Gesprochen: ${esc(gesprochen(l))}</p><p>${esc(s[4])}</p></div>
   <p>${g.e.length?"Die Prüfung sucht nur Stichwörter. Entscheide selbst, ob es gepasst hat.":"Verglichen mit dem Muster: Wie war es?"}</p><div class="row"><button class="p" id="ok">Konnte ich</button><button id="no">Nochmal üben</button><button id="m">${z(id).m?"★ Markiert":"☆ Markieren"}</button></div>`
  :`<div class="row" style="margin-top:12px"><button class="p" id="pr">Antwort prüfen</button></div>`}</section><section>${karteSvg(f.weg)}</section></div></div>`;
  $("#x").onclick=()=>{flug=null;stopp();zeige()};
  if($("#h"))$("#h").onclick=async()=>{try{await tts.speak(gesprochen(atc),{language:"de"})}catch(e){if(e?.code==="not_granted")$("#h").hidden=true}};
  if(g.e){const w=o=>{werte(id,o);g.erg.push([f,g.i,o]);g.e=null;g.t="";stopp();if(g.ein){flug=null;return markiert()}g.i++;if(g.i>=f.s.length){g.i=0;g.fi++}schritt();scrollTo(0,0)};$("#ok").onclick=()=>w(true);$("#no").onclick=()=>w(false);$("#m").onclick=()=>{marke(id);$("#m").textContent=z(id).m?"★ Markiert":"☆ Markieren"}}
  else{$("#tx").oninput=e=>g.t=e.target.value;$("#pr").onclick=()=>{g.e=g.t.trim()?pruefe(g.t,s[3],v):[];schritt()}}}
function flugende(){const g=flug,r=g.erg.filter(e=>e[2]).length,b=g.erg.filter(e=>!e[2]);flug=null;
  app.innerHTML=`<div class="w"><h1>${r} von ${g.erg.length} Funksprüchen saßen</h1><p>${b.length?"Diese Stellen solltest du noch einmal üben:":"Sehr gut, der Ablauf sitzt."}</p>${b.map(e=>`<div class="item"><b>${e[0].titel}</b><br>${esc(e[0].s[e[1]][0])}</div>`).join("")}<p style="margin-top:20px"><button class="p" id="z">Zurück zur Praxis</button></p></div>`;$("#z").onclick=praxis}
function drill(){const a=pick([
  ()=>{const c="D-E"+[1,2,3].map(()=>pick(Object.keys(AB))).join("");return["Buchstabiere das Rufzeichen",c,buch(c)]},
  ()=>{const q=String(985+(Math.random()*50|0));return["Sprich das QNH","QNH "+q,"QNH "+(q==="1000"?"ein Tausend":einzeln(q))]},
  ()=>{const f=pick(["118,025","121,500","124,980","132,130","121,730","119,800","127,350","135,005"]);return["Sprich die Frequenz",f,freq(f)]},
  ()=>{const h=(5+(Math.random()*40|0))*100;return["Sprich die Höhe",h+" Fuß",hoehe(h)+" Fuß"]},
  ()=>{const s=[1,2,3,4].map(()=>Math.random()*8|0).join("");return["Sprich den Transpondercode","Squawk "+s,"Squawk "+einzeln(s)]},
  ()=>{const k=String((1+(Math.random()*36|0))*10).padStart(3,"0");return["Sprich den Steuerkurs","Steuerkurs "+k,"Steuerkurs "+einzeln(k)]}])();
  app.innerHTML=`<div class="w" style="max-width:780px"><p class="mut">${a[0]}, laut und ohne zu zögern.</p><div class="big" style="margin:20px 0 26px">${a[1]}</div><div id="l" class="exp" hidden><p style="font-size:22px">${a[2]}</p></div><div class="row"><button class="p" id="n">Lösung zeigen</button><button id="z">Zurück</button></div></div>`;
  $("#n").onclick=()=>{if($("#l").hidden){$("#l").hidden=false;$("#n").textContent="Nächste"}else drill()};$("#z").onclick=praxis}

/* Laufende Übung über ein App-Update hinweg behalten */
const hot=window.claude?.hot;hot?.snapshot?.(()=>({sitzung,flug:flug&&{...flug,fl:flug.fl.map(f=>f.id),erg:flug.erg.map(e=>[e[0].id,e[1],e[2]])}}));
function boot(d){const F=i=>FLUEGE.find(f=>f.id===i);zeige();
  if(d?.sitzung){sitzung=d.sitzung;if(sitzung.art==="p"){pfrage();uhr=setInterval(()=>{if(!sitzung)return clearInterval(uhr);if(Date.now()>=sitzung.e)abgabe();else if($("#u"))$("#u").textContent=rest()},1000)}else frage()}
  else if(d?.flug){flug={...d.flug,fl:d.flug.fl.map(F),erg:d.flug.erg.map(e=>[F(e[0]),e[1],e[2]])};schritt()}}
if(hot?.ready)hot.ready(boot);else boot(hot?.data);
window.__t={symbol,pruefe,gesprochen,fuell,piste,norm,nurB,auswahl,werte,z,AMT};
}

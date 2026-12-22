// Kennzeichnet die öffentliche Ausgabe: ohne DFS-Karte, Updates aus diesem Repository.
window.OEFFENTLICH={repo:"schmetterchristoph/bzf2-trainer"};
// Im Browser liest die eingebaute Sprachausgabe vor, in der Android-App übernimmt das bridge.js.
if(!window.claude&&"speechSynthesis" in window){
  window.claude={use:async n=>n==="tts"?{speak:async t=>{if(speechSynthesis.speaking)speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang="de-DE";
    const s=speechSynthesis.getVoices().find(v=>/^de/i.test(v.lang));if(s)u.voice=s;speechSynthesis.speak(u)},stop:()=>speechSynthesis.cancel()}:null};
}
// Web-App (iPhone, PC): offline nutzbar, Updates kommen von selbst. In der Android-App läuft das nicht.
if(!window.ANDROID&&"serviceWorker" in navigator&&/^https?:$/.test(location.protocol)){
  const da=!!navigator.serviceWorker.controller;let neu=false;
  // Neuer Stand ist geladen: nur außerhalb einer laufenden Übung neu starten, sonst beim nächsten Öffnen
  const start=()=>{if(neu&&!document.querySelector(".ses")){neu=false;location.reload()}};
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(da){neu=true;start()}});
  const suche=async()=>{const r=await navigator.serviceWorker.register("sw.js",{updateViaCache:"none"});await r.update();return r};
  addEventListener("load",()=>suche().catch(()=>{}));
  document.addEventListener("visibilitychange",()=>{if(!document.hidden){start();suche().catch(()=>{})}});
  window.OEFFENTLICH.suche=suche;
  navigator.storage?.persist?.().catch(()=>{}); // Lernstand möglichst nicht automatisch löschen lassen
}

// Kennzeichnet die öffentliche Ausgabe: ohne DFS-Karte, Updates aus diesem Repository.
window.OEFFENTLICH={repo:"schmetterchristoph/bzf2-trainer"};
// Im Browser liest die eingebaute Sprachausgabe vor, in der Android-App übernimmt das bridge.js.
if(!window.claude&&"speechSynthesis" in window)window.claude={use:async n=>n==="tts"?{speak:async t=>{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang="de-DE";speechSynthesis.speak(u)},stop:()=>speechSynthesis.cancel()}:null};

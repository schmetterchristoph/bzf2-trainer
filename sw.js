// Macht die Web-App ohne Internet nutzbar. export.sh setzt STAND aus Version und Prüfsumme der Dateien.
// Jeder Stand wird vollständig geladen und erst dann benutzt, alte und neue Dateien mischen sich also nie.
const STAND="bzf2-1.14-7c899e3804";
const DATEIEN=["./","oeffentlich.js","fragen.js","notizen.js","erklaerungen.js","spl.js","praxis.js","app.js","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png","android/fonts/open-sans-latin-400-normal.woff2","android/fonts/open-sans-latin-600-normal.woff2","android/fonts/open-sans-latin-700-normal.woff2"];
self.addEventListener("install",e=>e.waitUntil(caches.open(STAND).then(c=>c.addAll(DATEIEN.map(d=>new Request(d,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("bzf2-")&&n!==STAND).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
  const seite=e.request.mode==="navigate"&&/\/(index\.html)?$/.test(u.pathname);
  if(e.request.mode==="navigate"&&!seite)return;
  e.respondWith(caches.open(STAND).then(c=>c.match(seite?"./":e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});

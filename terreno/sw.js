const name='sb-terreno-2312-v21-01';
const files=['./','./index.html','./app.js','./fflate.js','./icon.png','./icon512.png','./manifest.webmanifest','./cuaderno.bin'];
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||!files.some(p=>new URL(p,self.registration.scope).href===url.href))return;
 e.respondWith(caches.open(name).then(c=>c.match(e.request)).then(hit=>hit||fetch(e.request)));
});

/* Permite instalar la app y abrirla aunque la conexión esté lenta. Los datos siempre vienen de Supabase. */
const C='consultorio-v1-'+self.registration.scope,BASE=['./','index.html','config.js','supa.js','supabase.js','qrcode.js','manifest.webmanifest','icono-192.png','icono-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||/\/videos\/.*\.mp4$/.test(u.pathname))return; // los videos van directo, sin guardarse
 e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('index.html'))))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window'}).then(cs=>cs[0]?cs[0].focus():self.clients.openWindow('./')))});
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){d={b:e.data?e.data.text():''}}
 e.waitUntil(self.registration.showNotification(d.t||'Consultorio',{body:d.b||'Tenés una novedad en la app.',icon:'icono-192.png',badge:'icono-192.png',tag:d.tag||undefined,renotify:!!d.tag,vibrate:[400,150,400,150,800],requireInteraction:true,data:{u:'./'}}))});

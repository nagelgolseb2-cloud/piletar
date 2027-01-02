// App de Anisa en el celular. Siempre busca primero lo nuevo en internet; lo guardado se usa solo si no hay señal.
// Las fotos se muestran desde lo guardado y se actualizan por detrás.
const C='anisa-app-1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('anisa-app-')&&k!==C)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
 const clave=r.mode==='navigate'?u.origin+u.pathname:r.url;
 const red=async()=>{const x=await fetch(r);if(x.ok&&x.status===200){const c=await caches.open(C);await c.put(clave,x.clone())}return x};
 if(u.pathname.includes('/img/'))e.respondWith((async()=>{const g=await caches.match(clave),n=red();if(g){e.waitUntil(n.catch(()=>{}));return g}return n})());
 else e.respondWith(red().catch(async x=>{const g=await caches.match(clave);if(g)return g;throw x}))});

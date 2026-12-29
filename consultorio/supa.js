/* Conector de la app del consultorio con Supabase.
   Ofrece a la app la misma interfaz que usaba en Claude (window.claude.use('db'|'user'|'assets'|'downloads')),
   pero guardando todo en Supabase: tabla "docs" (un documento JSON por ruta), Storage "archivos" y Realtime. */
(()=>{
const C=window.CONSULTORIO||{};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const listo=!!(C.SUPABASE_URL&&C.SUPABASE_ANON_KEY&&!/TU-PROYECTO|PEGAR/.test(C.SUPABASE_URL+C.SUPABASE_ANON_KEY));
const sb=listo?supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}):null;
const DOM=(C.DOMINIO_PACIENTES||'pacientes.consultorio.app').toLowerCase();
const dniMail=d=>'p'+String(d).replace(/\D/g,'')+'@'+DOM;

/* ---------- ingreso ---------- */
let sesion=null,resolver;const sesionLista=new Promise(r=>resolver=r);
function pantalla(html){let o=$('#login');if(!o){o=document.createElement('div');o.id='login';document.body.append(o)}o.innerHTML=`<div class="lg"><div class="lgh"><svg width="54" height="54" viewBox="0 0 64 64" aria-hidden="true"><path fill="#fff" d="M32 12c-6-5-17-5-21 3-4 8 0 15 2 22 2 6 2 15 7 15 4 0 5-7 7-12 1-3 3-4 5-4s4 1 5 4c2 5 3 12 7 12 5 0 5-9 7-15 2-7 6-14 2-22-4-8-15-8-21-3z"/></svg><div><b>${esc(C.NOMBRE||'Od. Natalia Azzanesi')}</b><small>Turnos, tratamientos y pagos</small></div></div>${html}</div>`;o.hidden=false}
let modo='pac';
function login(msg){
 const pac=modo==='pac';
 pantalla(`<div class="lgs" role="tablist"><button role="tab" aria-selected="${pac}" data-m="pac">Soy paciente</button><button role="tab" aria-selected="${!pac}" data-m="od">Soy del consultorio</button></div>
 <form id="lgf" autocomplete="on">
 ${pac?`<label for="lgu">Tu DNI (sin puntos)</label><input id="lgu" name="username" inputmode="numeric" autocomplete="username" required pattern="[0-9.]{6,10}" placeholder="Ej.: 30111222">`
 :`<label for="lgu">Tu mail</label><input id="lgu" name="email" type="email" autocomplete="username" required>`}
 <label for="lgp">Contraseña</label><input id="lgp" name="password" type="password" autocomplete="current-password" required minlength="6" placeholder="Mínimo 6 letras o números">
 ${msg?`<p class="lgm">${msg}</p>`:''}
 <button class="lgb" type="submit" data-k="in">Entrar</button>
 <button class="lgb alt" type="button" data-k="up">Es mi primera vez: crear mi cuenta</button>
 <p class="lgn">${pac?'¿Te olvidaste la contraseña? Pedile al consultorio que te la cambie.':'La cuenta de la odontóloga titular se crea una sola vez con el mail que figura en la configuración de Supabase.'}</p></form>`);
 $('#login').querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{modo=b.dataset.m;login()});
 const f=$('#lgf');f.onsubmit=e=>{e.preventDefault();entrar(false)};f.querySelector('[data-k=up]').onclick=()=>{if(f.reportValidity())entrar(true)};
}
async function entrar(nuevo){
 const u=$('#lgu').value.trim(),p=$('#lgp').value,pac=modo==='pac';
 if(pac&&u.replace(/\D/g,'').length<6)return login('Revisá el DNI.');
 const email=pac?dniMail(u):u.toLowerCase();
 const bs=$('#login').querySelectorAll('.lgb');bs.forEach(b=>b.disabled=true);
 try{
  if(nuevo){const r=await sb.auth.signUp({email,password:p});if(r.error)throw r.error;if(!r.data.session){const s=await sb.auth.signInWithPassword({email,password:p});if(s.error)throw new Error(/confirm/i.test(s.error.message)?'confirm':'already')}}
  else{const r=await sb.auth.signInWithPassword({email,password:p});if(r.error)throw r.error}
  if(pac)try{localStorage.setItem('dni',u.replace(/\D/g,''))}catch(e){}
 }catch(e){const m=String(e?.message||e);
  login(/already|registered|exists/i.test(m)?(pac?'Ese DNI ya tiene cuenta. Tocá "Entrar" con tu contraseña.':'Ese mail ya tiene cuenta. Tocá "Entrar".')
   :/invalid login|credentials/i.test(m)?(pac?'DNI o contraseña incorrectos. Si es tu primera vez, tocá "crear mi cuenta".':'Mail o contraseña incorrectos.')
   :/confirm/i.test(m)?'La cuenta se creó pero falta un ajuste en Supabase: apagar "Confirm email" (ver la guía).'
   :/password/i.test(m)?'La contraseña tiene que tener al menos 6 caracteres.'
   :/fetch|network/i.test(m)?'No hay conexión. Probá de nuevo.':'No se pudo entrar: '+esc(m));
 }
}
if(sb){
 sb.auth.onAuthStateChange((ev,s)=>{
  if(s&&!sesion){sesion=s;const o=$('#login');if(o)o.hidden=true;resolver(s)}
  else if(!s&&sesion){sesion=null;location.reload()}
  else if(!s&&ev==='INITIAL_SESSION')login();
 });
}

/* ---------- base de datos ---------- */
const meta={fromCache:false,hasPendingWrites:false};
const idDe=p=>p.split('/').pop(),padre=p=>p.replace(/\/[^/]+$/,'');
const clon=o=>o==null?o:JSON.parse(JSON.stringify(o));
const err=e=>{const x=new Error(e?.message||'error');x.code=e?.code||'error';return x};
const snap=(p,data)=>({id:idDe(p),ref:{path:p},exists:data!=null,data:()=>clon(data??undefined),metadata:meta});
async function leerDoc(p){const{data,error}=await sb.from('docs').select('data').eq('path',p).maybeSingle();if(error)throw err(error);return data?.data??null}
/* Supabase devuelve como mucho 1000 filas por consulta: se lee en páginas para no perder nada.
   De los turnos se leen solo los del último año en adelante (los viejos no hacen falta y así la app sigue rápida). */
const desdeTurnos=()=>{const d=new Date(Date.now()-365*864e5);return 'turnos/'+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
async function leerCol(c,f){const out=[],T=1000;
 for(let i=0;i<200000;i+=T){let q=sb.from('docs').select('path,data').eq('parent',c);
  if(f)q=q.filter('data->>'+f[0],{'>=':'gte','>':'gt','<=':'lte','<':'lt','==':'eq'}[f[1]]||'eq',f[2]);
  if(c==='turnos')q=q.gte('path',desdeTurnos());
  const{data,error}=await q.order('path').range(i,i+T-1);if(error)throw err(error);out.push(...(data||[]));if(!data||data.length<T)break}
 const l=out.map(r=>snap(r.path,r.data));
 if(c==='turnos'){const ya=new Set(l.map(d=>d.id));for(const id of await ocupados()||[])if(!ya.has(id))l.push(snap('turnos/'+id,{ocupado:1}))}
 return l}
/* Un paciente solo puede leer sus propios turnos. De los demás recibe nada más que el horario tomado ("2027-01-15_1000"),
   sin nombre, motivo ni estado. Da null si en Supabase todavía no se corrió turnos-privados.sql. */
async function ocupados(){const{data,error}=await sb.rpc('turnos_ocupados');if(error){if(error.code==='PGRST202')return null;throw err(error)}return data||[]}
const subs=new Set();let canal=null,tic=null;const sucios=new Set();
function avisar(path){for(const s of subs)if(s.match(path))sucios.add(s);clearTimeout(tic);tic=setTimeout(()=>{const l=[...sucios];sucios.clear();l.forEach(s=>s.run())},120)}
function realtime(){if(canal)return;canal=sb.channel('docs').on('postgres_changes',{event:'*',schema:'public',table:'docs'},m=>{const p=m.new?.path||m.old?.path;if(p)avisar(p)}).subscribe(st=>{if(st==='SUBSCRIBED')subs.forEach(s=>s.run())})}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)subs.forEach(s=>s.run())});
setInterval(()=>{if(!document.hidden)subs.forEach(s=>s.run())},60e3);
function sub(match,load,next,onErr){const s={match,run:async()=>{try{const r=await load();if(subs.has(s))next(r)}catch(e){onErr?.(e)}}};subs.add(s);realtime();s.run();return()=>subs.delete(s)}
function doc(p){return {id:idDe(p),path:p,
 get:async()=>snap(p,await leerDoc(p)),
 set:async d=>{const{error}=await sb.from('docs').upsert({path:p,data:clon(d)});if(error)throw err(error);avisar(p)},
 update:async d=>{const{error}=await sb.rpc('doc_merge',{p,patch:clon(d)});if(error)throw err(error);avisar(p)},
 delete:async()=>{const{error}=await sb.from('docs').delete().eq('path',p);if(error)throw err(error);avisar(p)},
 acquire:async({holder,ttlMs}={})=>{const{data,error}=await sb.rpc('acquire_lease',{p,holder:String(holder||sesion?.user?.id||''),ttl_ms:ttlMs||8000});if(error)throw err(error);return {acquired:!!data}},
 onSnapshot:(next,onErr)=>sub(x=>x===p,async()=>snap(p,await leerDoc(p)),next,onErr),
 collection:c=>col(p+'/'+c)}}
function col(c,f){
 const qs=docs=>docs;
 return {path:c,doc:id=>doc(c+'/'+(id||crypto.randomUUID().replace(/-/g,'').slice(0,20))),
  where:(campo,op,v)=>col(c,[campo,op,v]),
  get:async()=>{const d=await leerCol(c,f);return {docs:d,size:d.length,empty:!d.length,metadata:meta}},
  onSnapshot:(next,onErr)=>{let ant=null;return sub(x=>padre(x)===c,()=>leerCol(c,f),ds=>{const now={},ch=[];for(const d of ds){const j=JSON.stringify(d.data());now[d.id]=j;if(!ant||!(d.id in ant))ch.push({type:'added',doc:d});else if(ant[d.id]!==j)ch.push({type:'modified',doc:d})}
   if(ant)for(const k in ant)if(!(k in now)){const v=JSON.parse(ant[k]);ch.push({type:'removed',doc:{id:k,exists:false,data:()=>v}})}
   const cambio=!ant||ch.length;ant=now;if(cambio)next({docs:ds,size:ds.length,empty:!ds.length,docChanges:()=>ch,metadata:meta})},onErr)}}}
const db={doc,collection:c=>col(c),ocupados};

/* ---------- usuario ---------- */
let rolP=null;const rol=()=>rolP||(rolP=sb.rpc('mi_rol').then(r=>r.data||null,()=>null));
const user={id:async()=>sesion?.user?.id||null,isOwner:async()=>(await rol())==='titular',can:async()=>true};

/* ---------- archivos (fotos, radiografías, comprobantes) ---------- */
const URLS={};
const assets={
 upload:async(b,o={})=>{const ct=b.type||'application/octet-stream',ext=/pdf/.test(ct)?'pdf':/png/.test(ct)?'png':'jpg';
  const path=`${o.folder||sesion.user.id}/${Date.now().toString(36)}${crypto.randomUUID().slice(0,8)}.${ext}`;
  const{error}=await sb.storage.from('archivos').upload(path,b,{contentType:ct,upsert:false});if(error)throw err(error);return {id:path,contentType:ct,sizeBytes:b.size}},
 list:async()=>{const{data}=await sb.rpc('espacio');return {assets:[{sizeBytes:+data||0}]}}
};
/* la app pide la imagen por id; devolvemos un enlace firmado (privado, vence en 6 horas) */
const GIF='data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';
function pintar(id,u){const ph=GIF+'#'+encodeURIComponent(id);document.querySelectorAll('img,a').forEach(el=>{if(el.getAttribute('src')===ph)el.src=u;if(el.getAttribute('href')===ph)el.href=u})}
window.__blob=id=>{const c=URLS[id];if(c&&c.u&&c.exp>Date.now())return c.u;
 if(!c||c.exp<=Date.now()){URLS[id]={u:null,exp:Date.now()+30e3};
  sb.storage.from('archivos').createSignedUrl(id,6*3600).then(({data})=>{if(data?.signedUrl){URLS[id]={u:data.signedUrl,exp:Date.now()+5.5*3600e3};pintar(id,data.signedUrl)}})}
 return GIF+'#'+encodeURIComponent(id)};

/* ---------- descargas (.ics, .csv, .json, imágenes) ---------- */
const downloads={save:async({filename,data,mimeType})=>{
 const b=data instanceof Blob?data:new Blob([data],{type:mimeType||(/\.ics$/.test(filename)?'text/calendar':/\.csv$/.test(filename)?'text/csv':/\.json$/.test(filename)?'application/json':'text/plain')+';charset=utf-8'});
 const f=new File([b],filename,{type:b.type});
 if(/\.(png|jpe?g)$/i.test(filename)&&navigator.canShare?.({files:[f]})&&matchMedia('(pointer:coarse)').matches){try{await navigator.share({files:[f]});return {status:'saved'}}catch(e){if(e?.name==='AbortError'){const x=new Error('cancelado');x.code='declined';throw x}}}
 const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60e3);return {status:'saved'}}};

/* ---------- avisos en el celular aunque la app esté cerrada (notificaciones push) ---------- */
const PUSH=sb&&('serviceWorker' in navigator)&&('PushManager' in window)&&('Notification' in window)&&window.isSecureContext;
const bu=x=>Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((x.length+3)%4)),c=>c.charCodeAt(0));
const ub=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function clavePush(){let{data}=await sb.rpc('push_clave');if(data)return data;
 const{data:st}=await sb.rpc('is_staff');if(!st)return null; // la crea la app del consultorio la primera vez
 const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const pub=ub(await crypto.subtle.exportKey('raw',k.publicKey)),priv=await crypto.subtle.exportKey('jwk',k.privateKey);
 await sb.rpc('push_vapid',{pub,priv,web:window.__supa.url(),fn:C.SUPABASE_URL.replace(/\/+$/,'')+'/functions/v1/avisar'});
 ({data}=await sb.rpc('push_clave'));return data||null}
async function suscribir(){const clave=await clavePush();if(!clave)throw new Error('sin clave');
 const reg=await navigator.serviceWorker.ready;let s=await reg.pushManager.getSubscription();
 if(s&&s.options?.applicationServerKey&&ub(s.options.applicationServerKey)!==clave){await s.unsubscribe();s=null}
 if(!s)s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bu(clave)});
 const{error}=await sb.rpc('push_guardar',{s:s.toJSON()});if(error)throw err(error);return true}
const pushEstado=()=>PUSH?Notification.permission:(/iphone|ipad/i.test(navigator.userAgent)&&!navigator.standalone?'ios':'no');
async function activarPush(){if(!PUSH)return pushEstado();const p=await Notification.requestPermission();if(p!=='granted')return p;await suscribir();return 'granted'}
function cartelPush(){if($('#pushc'))return;const d=document.createElement('div');d.id='pushc';d.setAttribute('role','dialog');
 d.innerHTML='<p><b>🔔 Activá los avisos</b>Te llega una notificación con sonido aunque la app esté cerrada: turnos, mensajes y novedades.</p><div><button type="button" data-k="si">Activar avisos</button><button type="button" data-k="no">Ahora no</button></div>';
 d.querySelector('[data-k=si]').onclick=async()=>{d.remove();let r='err';try{r=await activarPush()}catch(e){}if(typeof toast==='function')toast(r==='granted'?'Avisos activados ✅':r==='denied'?'Los avisos quedaron bloqueados':'No se pudieron activar los avisos');if(typeof render==='function')render()};
 d.querySelector('[data-k=no]').onclick=()=>{d.remove();try{localStorage.setItem('pushno',Date.now()+3*864e5)}catch(e){}};
 document.body.append(d)}
async function pushAuto(){if(!PUSH||!sesion)return;try{if(Notification.permission==='granted')await suscribir();
 else if(Notification.permission==='default'&&!(+(localStorage.getItem('pushno')||0)>Date.now()))cartelPush()}catch(e){}}
sesionLista.then(()=>setTimeout(pushAuto,2500));
async function olvidarPush(){try{if(!PUSH)return;const r=await navigator.serviceWorker.getRegistration();const s=await r?.pushManager.getSubscription();if(s){await sb.rpc('push_borrar',{e:s.endpoint});await s.unsubscribe()}}catch(e){}}

window.__supa={salir:async()=>{await olvidarPush();await sb.auth.signOut();location.reload()},push:{estado:pushEstado,activar:activarPush,probar:async()=>{const{data,error}=await sb.rpc('push_probar');if(error)throw err(error);return +data||0}},dni:()=>{try{return localStorage.getItem('dni')||''}catch(e){return ''}},url:()=>location.href.split('#')[0].split('?')[0].replace(/index\.html$/,'')};
window.claude={use:async n=>{
 if(!sb){pantalla(`<p class="lgm">Falta configurar la conexión con Supabase. Completá <b>config.js</b> con la dirección del proyecto y la clave pública (ver la guía).</p>`);return null}
 await sesionLista;return {db,user,assets,downloads}[n]||null}};
if('serviceWorker' in navigator&&window.isSecureContext)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
})();

// Lo que comparten la tienda y la página de constructores: catálogo, pedido guardado, WhatsApp y píxel.
const $=i=>document.getElementById(i);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const foto=i=>'img/'+i+'.jpg';
const num=x=>parseFloat(String(x).replace(',','.'));
const plano=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const plata=n=>'$'+Math.round(n).toLocaleString('es-AR');
const unidad=(u,n)=>u==='m²'?'m²':u==='m'?(n===1?'metro':'metros'):(n===1?'unidad':'unidades');

const CATALOGO=[...PRODUCTOS,...PORCELANATOS];
const P=id=>CATALOGO.find(p=>p.id===id);

// Datos guardados solo en el teléfono o la computadora de cada persona
const leer=(k,d)=>{try{return Object.assign(d,JSON.parse(localStorage.getItem(k)||'{}'))}catch(e){return d}};
const guardar=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};

// WhatsApp
const TEL=(()=>{const d=DATOS.whatsapp.replace(/\D/g,'');return d&&!d.startsWith('54')?'549'+d.replace(/^0/,''):d})();
const wa=t=>'https://wa.me/'+TEL+'?text='+encodeURIComponent(t);

// De qué anuncio vino: ?utm_campaign=piletas-enero. Va al final del mensaje para saber qué publicidad vendió.
const CAMP=(()=>{let c=(new URLSearchParams(location.search).get('utm_campaign')||'').replace(/[^\wáéíóúñ .-]/gi,'').slice(0,40);
 try{if(c)sessionStorage.setItem('anisa-camp',c);else c=sessionStorage.getItem('anisa-camp')||''}catch(e){}return c})();
const firma=()=>CAMP?'\n\n(Anuncio: '+CAMP+')':'';

// Píxel de Meta
const hayPixel=/^\d{6,20}$/.test(PIXEL);
if(hayPixel){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',PIXEL);fbq('track','PageView')}
const medir=(ev,d)=>{if(hayPixel)fbq('track',ev,d)};
const datosPixel=(ids,cat)=>{const d={content_ids:ids,content_type:'product'};if(cat)d.content_category=cat;return d};

// Showrooms y aviso de medición, al pie de las dos páginas
function pie(){const Z=[DATOS.sala1,DATOS.sala2].filter(Boolean).map(x=>{const k=x.indexOf(':');return [x.slice(0,k).trim(),x.slice(k+1).trim()]});
 $('salas').innerHTML=Z.map(([c,d])=>`<a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d+', '+c+', Argentina')}"><b>${esc(c)}</b><span>${esc(d)}</span><u>Cómo llegar</u></a>`).join('');
 $('tel').textContent=DATOS.whatsapp;$('tel').href=wa('¡Hola Anisa! Tengo una consulta.'+firma());$('tel').addEventListener('click',()=>medir('Contact'));
 $('aviso').hidden=!hayPixel}

document.addEventListener('input',()=>document.querySelectorAll('.err').forEach(e=>e.textContent=''),true);

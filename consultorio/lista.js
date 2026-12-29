/* Lee la lista de precios del proveedor (PDF con texto) en el mismo celular, sin mandarla a ningún servicio.
   Usa PDF.js (código abierto, licencia Apache 2.0), guardado en la carpeta pdf/. Se descarga solo cuando se usa.
   Devuelve [{g:'rubro › marca', n:'producto', p:precio}]. Los precios nunca van en el código: se guardan en la base, en interno/lista. */
(()=>{
const PRECIO=/^\$?\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)$/;
const junta=l=>l.map(i=>i.s).join(' ').replace(/\s+/g,' ').trim();
// junta los textos sueltos de una página en renglones, de arriba hacia abajo
function renglones(items){const rs=[];
 for(const i of items.filter(i=>i.str.trim()).map(i=>({s:i.str.trim(),x:i.transform[4],y:i.transform[5],w:i.width})).sort((a,b)=>b.y-a.y)){
  const r=rs[rs.length-1];if(r&&r.y-i.y<5)r.l.push(i);else rs.push({y:i.y,l:[i]})}
 return rs.map(r=>r.l.sort((a,b)=>a.x-b.x))}
function separar(l){ // saca el precio del final del renglón
 const u=l[l.length-1],m=u&&u.s.match(PRECIO);if(!m)return null;let resto=l.slice(0,-1);
 if(resto.length&&resto[resto.length-1].s==='$')resto=resto.slice(0,-1);else if(!u.s.startsWith('$'))return null;
 return {resto,p:Math.round(+m[1].replace(/\./g,'').replace(',','.'))}}
window.itemsLista=paginas=>{
 const filas=paginas.flatMap(renglones),cta={};
 for(const l of filas){const s=separar(l);if(s)for(const i of s.resto){const k=Math.round(i.x);cta[k]=(cta[k]||0)+1}}
 const col=+(Object.entries(cta).sort((a,b)=>b[1]-a[1])[0]||[0])[0]; // dónde empieza la columna de productos
 const out=[],ya=new Set();let sec='',sub='',marca='';
 for(const l of filas){const s=separar(l);
  if(!s){const t=junta(l);if(/^\d+$/.test(t)||/sin stock|consultar|\$\s*-?$/i.test(t))continue;
   if(l[0].x<col-3){if(l[0].x<col/2){sub=t.slice(0,60);marca=''}}else{sec=t.slice(0,60);sub=marca=''}continue}
  const marcaI=i=>i.x<col-3&&i.x+i.w<=col+6;const iz=junta(s.resto.filter(marcaI)),de=junta(s.resto.filter(i=>!marcaI(i)));
  const cod=/\d{3}/.test(iz);if(iz&&de&&!cod)marca=iz;
  const n=(de?(cod?iz+' ':'')+de:iz).slice(0,140);if(!n||!s.p)continue;
  const g=[sec,sub,marca].filter(Boolean).join(' › '),k=g+'|'+n+'|'+s.p;if(ya.has(k))continue;ya.add(k);out.push({g,n,p:s.p})}
 return out};
window.leerLista=async(file,progreso)=>{const P=await import('./pdf/pdf.min.mjs');P.GlobalWorkerOptions.workerSrc=new URL('pdf/pdf.worker.min.mjs',location.href).href;
 const tarea=P.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}),d=await tarea.promise,ps=[];
 try{for(let i=1;i<=d.numPages;i++){ps.push((await(await d.getPage(i)).getTextContent()).items);progreso?.(i/d.numPages)}}finally{tarea.destroy()}
 return window.itemsLista(ps)};
})();

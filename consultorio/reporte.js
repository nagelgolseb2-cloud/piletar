/* Reporte del mes en PDF, para mirarlo en la computadora: tortas de en qué se va lo cobrado y de lo facturado por tratamiento, y las tablas.
   REP.pdf(datos) arma el archivo en el teléfono o la computadora; no se manda a ningún lado. Lleva solo totales: nunca nombres de pacientes.
   Usa las medidas de letra de presupuesto.js (PRES.letra). */
(()=>{
const COL={ganancia:'#008a17',mat:'#257de0',lab:'#f47230',fij:'#00b894',ext:'#f2a600'},SERIE=['#257de0','#f47230','#00b894','#f2a600','#ee7fac'],GRIS='#9aa3af';
const rgb=h=>[1,3,5].map(i=>(parseInt(h.slice(i,i+2),16)/255).toFixed(3)).join(' ');
const plata=n=>(n<0?'- ':'')+'$ '+Math.abs(Math.round(+n||0)).toLocaleString('es-AR');
const pct=(a,b)=>{if(!(b>0))return '—';const v=a/b*100;return v>0&&v<1?'menos de 1%':v>99&&v<100?'más de 99%':Math.round(v)+'%'};
// los tratamientos más grandes y el resto junto, para que la torta se lea
function partes(trats){const l=trats.filter(t=>t.f>0).sort((a,b)=>b.f-a.f),k=l.length>6?5:l.length,r=l.slice(0,Math.min(5,k)).map((t,i)=>({n:t.n,v:t.f,c:SERIE[i]}));
 const o=l.slice(r.length);if(o.length)r.push({n:o.length===1?o[0].n:`Otros ${o.length} tratamientos`,v:o.reduce((a,t)=>a+t.f,0),c:GRIS});return r}
function pdf(x){
 const {bytes,mide,cortar}=window.PRES.letra,W=842,H=595,M=40,D=W-M,INK='.13 .15 .2',MUTE='.38 .41 .48',AZ='.2 .32 .5',SUAVE='.945 .957 .975',LINEA='.82 .85 .9',MAL='.72 .11 .11',AVISO='1 .955 .84';
 const pags=[];let o,y;
 const rect=(c,a,b,w,h)=>o.push(`${c} rg ${a} ${(H-b-h).toFixed(2)} ${w} ${h} re f`);
 const txt=(s,a,b,z,f='r',c=INK,al='i')=>{const w=mide(s,z,f),px=al==='d'?a-w:al==='c'?a-w/2:a;o.push(`BT ${c} rg /${f==='b'?'F2':'F1'} ${z} Tf ${px.toFixed(2)} ${(H-b).toFixed(2)} Td <${bytes(s).map(n=>n.toString(16).padStart(2,'0')).join('')}> Tj ET`)};
 const raya=(a,b,c,col=LINEA,g=.7)=>o.push(`${col} RG ${g} w ${a} ${(H-b).toFixed(2)} m ${c} ${(H-b).toFixed(2)} l S`);
 const entra=(s,z,f,max,min=7)=>{while(z>min&&mide(s,z,f)>max)z-=.5;return z};
 const corto=(s,z,f,max)=>{if(mide(s,z,f)<=max)return s;while(s&&mide(s+'…',z,f)>max)s=s.slice(0,-1);return s.trim()+'…'};
 const sec=(t,a,b)=>{rect(AZ,a,b-9,2.4,10.5);txt(t,a+9,b,11,'b',AZ)};
 const hoja=()=>{o=[];pags.push(o);if(pags.length>1){txt(`Reporte de ${x.mes}`,M,38,10,'r',MUTE);y=62}};
 function torta(ps,cx,cy,r){const tot=ps.reduce((a,p)=>a+p.v,0);let ang=0;const P=(t,q=r)=>[cx+Math.sin(t)*q,H-cy+Math.cos(t)*q],et=[];
  for(const p of ps){const d=p.v/tot*2*Math.PI,n=Math.max(1,Math.ceil(d/(Math.PI/4))),s=d/n,k=4/3*Math.tan(s/4)*r;let a=ang;const f=v=>v.toFixed(2),i=P(a);
   let c=ps.length>1?`${f(cx)} ${f(H-cy)} m ${f(i[0])} ${f(i[1])} l`:`${f(i[0])} ${f(i[1])} m`;
   for(let j=0;j<n;j++){const b=a+s,u=P(a),v=P(b);c+=` ${f(u[0]+Math.cos(a)*k)} ${f(u[1]-Math.sin(a)*k)} ${f(v[0]-Math.cos(b)*k)} ${f(v[1]+Math.sin(b)*k)} ${f(v[0])} ${f(v[1])} c`;a=b}
   o.push(`${rgb(p.c)} rg 1 1 1 RG 2 w 1 j ${c} h ${ps.length>1?'B':'f'}`);
   if(p.v/tot>=.03)et.push([ang+d/2,pct(p.v,tot)]);ang+=d}
  for(const[a,t]of et)txt(t,cx+Math.sin(a)*(r+15),cy-Math.cos(a)*(r+13)+4,11,'b',INK,'c')}
 // torta a la izquierda y, al lado, qué es cada color con su importe
 function panel(t,sub,ps,totN,a,b,w,h){o.push(`${LINEA} RG .8 w ${a} ${H-b-h} ${w} ${h} re S`);sec(t,a+14,b+23);txt(sub,a+23,b+37,entra(sub,9,'r',w-40),'r',MUTE);
  const tot=ps.reduce((s,p)=>s+p.v,0);if(!(tot>0)){txt('Todavía no hay datos para mostrar.',a+w/2,b+h/2,11,'r',MUTE,'c');return}
  const r=68,cx=a+r+36,cy=b+h/2+20;torta(ps,cx,cy,r);const lx=cx+r+38,rx=a+w-14,fh=31;let l=cy-(ps.length+1)*fh/2+12;
  for(const p of ps){rect(rgb(p.c),lx,l-8.5,10,10);const v=plata(p.v);txt(corto(p.n,10,'r',rx-lx-16),lx+16,l,10);txt(pct(p.v,tot),lx+16,l+12.5,9,'r',MUTE);txt(v,rx,l+12.5,10,'b',INK,'d');l+=fh}
  raya(lx,l-9,rx,AZ,1);txt(totN,lx,l+6,10,'b');txt(plata(tot),rx,l+6,10,'b',INK,'d')}
 /* --- primera hoja: todo de un vistazo --- */
 hoja();txt(`Reporte de ${x.mes}`,M,56,22,'b');txt(x.titulo,D,48,entra(x.titulo,12,'b',330),'b',INK,'d');txt(`Hecho el ${x.hecho} · uso interno del consultorio`,D,64,9,'r',MUTE,'d');raya(M,78,D,AZ,1.2);
 const pierde=x.queda<0,gas=x.mat+x.lab+x.fij+x.ext,kp=[['Cobrado en el mes',plata(x.cob)],['Costos y gastos',plata(gas)],[pierde?'Este mes perdiste':'Te queda',plata(Math.abs(x.queda)),pierde?MAL:'0 .45 .1'],['De cada $ 100 cobrados',x.cob>0?pierde?'no queda nada':'te quedan '+plata(Math.floor(x.queda/x.cob*100)):'—']],kw=(D-M-36)/4;
 kp.forEach(([a,b,c],i)=>{const kx=M+i*(kw+12);rect(SUAVE,kx,92,kw,52);txt(a,kx+12,110,9.5,'r',MUTE);txt(b,kx+12,133,entra(b,18,'b',kw-24),'b',c||INK)});
 y=158;
 const av=x.avisos.flatMap(a=>cortar('• '+a,9.5,'r',D-M-24)),ver=av.slice(0,5);
 if(ver.length){const h=ver.length*13+24;rect(AVISO,M,y,D-M,h);txt('Antes de sacar conclusiones',M+12,y+16,10,'b');ver.forEach((l,i)=>txt(l,M+12,y+31+i*13,9.5));y+=h+12}
 const pw=(D-M-14)/2,ph=H-46-y,costos=[{n:'Materiales',v:x.mat,c:COL.mat},{n:'Laboratorio',v:x.lab,c:COL.lab},{n:'Gastos fijos',v:x.fij,c:COL.fij},{n:'Otros gastos',v:x.ext,c:COL.ext}];
 if(pierde)panel('En qué se fue la plata',`Se gastaron ${plata(-x.queda)} más de lo cobrado, así que la torta muestra solo los gastos.`,costos.filter(p=>p.v>0),'Costos y gastos',M,y,pw,ph);
 else panel('En qué se va lo cobrado','Cada parte de lo que entró en el mes.',[{n:'Te queda',v:x.queda,c:COL.ganancia},...costos].filter(p=>p.v>0),'Cobrado',M,y,pw,ph);
 panel('Lo facturado, por tratamiento','El precio de lo hecho en el mes, aunque se pague en cuotas.',partes(x.trats),'Facturado',M+pw+14,y,pw,ph);
 /* --- segunda hoja: los números --- */
 hoja();const cols=[['Tratamiento',M+8,'i'],['Cantidad',330,'d'],['Facturado',430,'d'],['Materiales',525,'d'],['Laboratorio',620,'d'],['Ganancia',725,'d'],['Margen',D-8,'d']];
 const cab=()=>{rect(SUAVE,M,y,D-M,20);cols.forEach(([t,a,al])=>txt(t,a,y+14,9,'b',AZ,al));y+=20},lugar=(h,c)=>{if(y+h>H-44){hoja();c&&c()}};
 const fila=(t,f='r')=>{const g=t.f-t.m-t.l,v=[corto(t.n,10,f,210),String(t.q),plata(t.f),plata(t.m),t.fl?(t.l?plata(t.l)+' *':'falta *'):t.l?plata(t.l):'—',plata(g),t.f>0?(g<0?'-':'')+pct(Math.abs(g),t.f):'—'];cols.forEach(([,a,al],i)=>txt(v[i],a,y+14,10,i===0||i===5?(i?'b':f):f,i===5&&g<0?MAL:INK,al));y+=20};
 sec('Ganancia por tratamiento',M,y);y+=10;cab();
 if(!x.trats.length){txt('No hay tratamientos cargados en este mes.',M+8,y+16,10,'r',MUTE);y+=24}
 for(const t of [...x.trats].sort((a,b)=>b.f-a.f)){lugar(20,cab);fila(t);raya(M,y,D,LINEA,.5)}
 if(x.trats.length){lugar(20,cab);raya(M,y,D,AZ,1);const s=k=>x.trats.reduce((a,t)=>a+t[k],0);fila({n:'Total',q:s('q'),f:s('f'),m:s('m'),l:s('l'),fl:s('fl')},'b');if(s('fl')){txt('* Falta anotar lo que cobró el mecánico dental en algún trabajo: la ganancia real es menor.',M+8,y+13,9,'r',MUTE);y+=16}}
 y+=30;lugar(90);sec('Cómo se llega a lo que queda',M,y);y+=8;
 const lin=[['Cobrado en el mes',x.cob,'b'],['Materiales usados',-x.mat],['Laboratorio',-x.lab],...x.fijos.map(g=>[g.n+' (gasto fijo)',-g.m]),...x.extras.map(g=>[g.n,-g.m])];
 for(const[n,v,f]of lin){lugar(18);txt(corto(n,10,f||'r',330),M+8,y+13,10,f||'r');txt(v?plata(v):'$ 0',M+470,y+13,10,f||'r',INK,'d');y+=18;raya(M,y,M+478,LINEA,.5)}
 lugar(24);raya(M,y,M+478,AZ,1);txt(pierde?'Este mes perdiste':'Te queda',M+8,y+16,12,'b');txt(plata(Math.abs(x.queda)),M+470,y+16,12,'b',pierde?MAL:'0 .45 .1','d');y+=40;
 const nota=[...av.slice(5),...cortar('“Cobrado” es la plata que entró en el mes. “Facturado” es el precio de los tratamientos hechos en el mes, aunque se paguen en cuotas. Por eso los dos totales pueden ser distintos. Los gastos fijos son los que están cargados hoy en la app.',9,'r',D-M)];
 for(const l of nota){lugar(13);txt(l,M,y,9,'r',MUTE);y+=13}
 pags.forEach((p,i)=>{o=p;txt(`Hoja ${i+1} de ${pags.length}`,D,H-20,8.5,'r',MUTE,'d')});
 const obj=['<</Type/Catalog/Pages 2 0 R/Lang(es-AR)>>',`<</Type/Pages/Count ${pags.length}/Kids[${pags.map((_,i)=>5+i*2+' 0 R').join(' ')}]>>`,...['Helvetica','Helvetica-Bold'].map(f=>`<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`)];
 pags.forEach((p,i)=>{const s=p.join('\n');obj.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${6+i*2} 0 R>>`,`<</Length ${s.length}>>stream\n${s}\nendstream`)});
 let s='%PDF-1.4\n';const pos=obj.map((b,i)=>{const p=s.length;s+=`${i+1} 0 obj\n${b}\nendobj\n`;return p}),xr=s.length;
 s+=`xref\n0 ${obj.length+1}\n0000000000 65535 f \n${pos.map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size ${obj.length+1}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`;
 return new Blob([s],{type:'application/pdf'})}
window.REP={pdf,partes};
})();

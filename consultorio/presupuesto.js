/* Presupuesto rápido en dos pasos, casi todo tocando: para quién y qué le va a hacer. Sale un PDF.
   Es para que el paciente decida, así que no habla de pago: el anticipo y las cuotas se agregan aparte, si hacen falta.
   Donde hay que escribir también se puede dictar con el micrófono del teclado.
   Es un agregado aparte: no cambia nada de lo guardado. Solo si toca "Guardar en la ficha" se guarda, igual que un presupuesto común.
   PRES.leer(texto, opciones) entiende la frase, PRES.pdf(datos) arma el archivo y PRES.iniciar(app) conecta las pantallas.
   Todo se hace en el celular. El PDF nunca lleva costos, ganancia ni laboratorio: solo recibe lo que está en pantalla. */
(()=>{
const sin=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');

/* ---------- entender la frase ---------- */
const UNI={un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9};
const DIEZ={diez:10,once:11,doce:12,trece:13,catorce:14,quince:15,dieciseis:16,diecisiete:17,dieciocho:18,diecinueve:19,veinte:20,veintiun:21,veintiuna:21,veintiuno:21,veintidos:22,veintitres:23,veinticuatro:24,veinticinco:25,veintiseis:26,veintisiete:27,veintiocho:28,veintinueve:29};
const DEC={treinta:30,cuarenta:40,cincuenta:50,sesenta:60,setenta:70,ochenta:80,noventa:90};
const CEN={cien:100,ciento:100,doscientos:200,trescientos:300,cuatrocientos:400,quinientos:500,seiscientos:600,setecientos:700,ochocientos:800,novecientos:900};
const cifra=w=>/^\$?\d/.test(w)?Number(w.replace('$','').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.')):NaN;
const MIL=/^(mil|lucas?)$/,MILL=/^(millon|millones|palos?)$/;
// lee un número en palabras o cifras desde el renglón i: "cincuenta mil", "50 mil", "$50.000", "2 millones 500 mil"
function numero(T,i){let tot=0,cur=0,j=i,hay=false,ult='';
 for(;j<T.length&&!T[j].u;j++){const w=T[j].w;
  if(MIL.test(w)){if(ult==='mil')break;tot+=(cur||1)*1e3;cur=0;ult='mil'}
  else if(MILL.test(w)){if(!hay||ult==='mil')break;tot+=cur*1e6;cur=0;ult='mill'}
  else if(!isNaN(cifra(w))){if(cur||ult==='u')break;cur=cifra(w);ult='u';if(tot&&cur>=1e3&&ult!=='mill')break}
  else if(w in CEN){if(cur)break;cur=CEN[w];ult='c'}
  else if(w in DEC){if(cur%100||ult==='u')break;cur+=DEC[w];ult='d'}
  else if(w in DIEZ){if(cur%100||ult==='u')break;cur+=DIEZ[w];ult='u'}
  else if(w in UNI){if(cur%10||ult==='u'||ult==='d')break;cur+=UNI[w];ult='u'}
  else if(w==='y'&&ult==='d'&&T[j+1]&&!T[j+1].u&&T[j+1].w in UNI){cur+=UNI[T[++j].w];ult='u'}
  else break;
  hay=true}
 return hay?{v:Math.round((tot+cur)*100)/100,fin:j}:null}
const esPieza=n=>Number.isInteger(n)&&((n>=11&&n<=48&&n%10>=1&&n%10<=8)||(n>=51&&n<=85&&n%10>=1&&n%10<=5));
/* [lo que se dice, nombre que ve el paciente, tratamiento de la app de donde sale el precio, se cobra por pieza].
   Los que no están en la lista de precios de la app llevan '' y el precio se pide siempre. */
const INST='Ortodoncia — instalación',CTRL='Ortodoncia — control mensual';
const DICHO=[
 [/(?:ortodoncia )?instalaci(?:on|ones)(?: de(?: la)? ortodoncia| de(?: los)? brackets?)?/,INST,INST,0],
 [/control(?:es)? mensual(?:es)?(?: de(?: la)? ortodoncia)?|control(?:es)? de(?: la)? ortodoncia/,CTRL,CTRL,0],
 [/coronas? (?:sobre|de|en) implantes?/,'Corona sobre implante','',1],
 [/extracci(?:on|ones)(?: de)?(?: la| las| una)? muelas? (?:de|del) juicio|muelas? (?:de|del) juicio/,'Extracción de muela de juicio','',1],
 [/control(?:es)?/,'Control','Control',0],
 [/consultas?(?: (?:y|con|de) diagnostico)?|diagnosticos?/,'Consulta y diagnóstico','Consulta y diagnóstico',0],
 [/limpiezas?|tartrectomias?/,'Limpieza','Limpieza',0],
 [/restauraci(?:on|ones)|arreglos?|composites?|empastes?|caries/,'Restauración','Arreglo (restauración)',1],
 [/tratamientos? de conductos?|conductos?|endodoncias?/,'Tratamiento de conducto','Tratamiento de conducto',1],
 [/extracci(?:on|ones)/,'Extracción','Extracción',1],
 [/ortodoncias?|brackets?/,'Ortodoncia','Ortodoncia',0],
 [/implantes?/,'Implante','Implante',1],
 [/protesis/,'Prótesis','Prótesis',0],
 [/blanqueamientos?/,'Blanqueamiento','Blanqueamiento',0],
 [/coronas?/,'Corona','',1],[/puentes?/,'Puente','',0],[/pernos?/,'Perno','',1],[/incrustaci(?:on|ones)/,'Incrustación','',1],
 [/carillas?/,'Carilla','',1],[/radiografias?/,'Radiografía','',0],[/selladores?|sellantes?/,'Sellador','',1],[/fluor/,'Aplicación de flúor','',0],
 [/placas? (?:de|para) (?:bruxismo|descanso|relajacion)|placas?/,'Placa','',0],[/contenci(?:on|ones)/,'Contención','',0]];
const escRe=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const RELLENO=new Set('a al algo ahora ademas armame arma armar cada con cuesta de del dale el ella en es eso esta este esto favor gracias hace hacer haceme hacele hacerle hacerse he hay hola la las le les lleva llevar lo los mas me mi necesita necesito necesitan nombre o para paciente pasame pesos por precio presupuesto que quiere quiero rapido sale salen se senora senor ser seria serian son su sus tambien te tiene tengo todo total un una unidad unidades uno unos unas va vale valor y basico simple hacerme mandale mandar pdf forma pago contado efectivo'.split(' '));
const CORTA=new Set('que con por y un una unos unas necesita necesito quiere tiene lleva va se le hacer hacele hacerle en a presupuesto pieza piezas'.split(' '));
const titulo=w=>/^(de|del|la|las|los|y)$/i.test(w)?w.toLowerCase():w[0].toUpperCase()+w.slice(1);

function leer(texto,{titulos=[],precio=()=>0}={}){
 const T=(String(texto||'').match(/\$?\s?\d+(?:[.,]\d+)*|[\p{L}\p{M}]+|[%,.;:]/gu)||[]).map(o=>({o:o.replace(/\s/g,''),w:sin(o).replace(/\s/g,''),u:0}));
 const usar=(a,b,k=1)=>{for(let i=a;i<b;i++)T[i].u=k};
 // 1. tratamientos: primero los nombres tal como están en la app, después las formas comunes de decirlos
 let s='';const ini=[];for(let i=0;i<T.length;i++){ini[s.length]=i;s+=T[i].w+' '}
 const dic=[...titulos.filter(t=>sin(t)!=='otro'&&!DICHO.some(d=>d[2]===t)).map(t=>[new RegExp(escRe(sin(t).replace(/[^a-z0-9ñ]+/g,' ').trim())),t,t,0]).filter(d=>d[0].source.length>3).sort((a,b)=>b[1].length-a[1].length),...DICHO];
 const ms=[];
 for(const[re,n,t,pz]of dic)for(const m of s.matchAll(new RegExp('(?<![a-z0-9])(?:'+re.source+')(?= )','g'))){
  const a=ini[m.index];let b=a,l=0;while(l<m[0].length){l+=T[b].w.length+1;b++}
  if(T.slice(a,b).some(x=>x.u))continue;usar(a,b,2);ms.push({a,b,n,t,pz})}
 ms.sort((x,y)=>x.a-y.a);
 // con ortodoncia de por medio, "controles" son los mensuales
 if(ms.some(m=>/^Ortodoncia/.test(m.n)))for(const m of ms)if(m.n==='Control')m.n=m.t=CTRL;
 // 2. cuántos: el número pegado antes del tratamiento
 for(const m of ms){m.ini=m.a;const p=T[m.a-1],q=T[m.a-2];if(!p||p.u)continue;const v=UNI[p.w]||DIEZ[p.w]||cifra(p.w);
  if(Number.isInteger(v)&&v>=1&&v<=32&&!p.w.startsWith('$')&&!(q&&/^(a|pieza|piezas)$/.test(q.w))){m.q=v;m.ini=m.a-1;usar(m.a-1,m.a)}}
 // 3. paciente
 let pac='';
 for(const cond of[i=>T[i].w==='para',i=>T[i].w==='nombre'&&T[i+1]?.w==='de',i=>T[i].w==='paciente',i=>T[i].w==='de'&&T[i-1]?.w==='presupuesto']){
  for(let i=0;i<T.length&&!pac;i++){if(T[i].u||!cond(i))continue;let j=i+1;if(T[i].w==='nombre')j++;
   while(T[j]&&!T[j].u&&/^(el|la|mi|senor|senora|sra?|don|dona|paciente|\.)$/.test(T[j].w))j++;
   const a=j;while(T[j]&&!T[j].u&&j-a<6&&/^\p{L}/u.test(T[j].o)&&!CORTA.has(T[j].w)&&!(T[j].w in UNI)&&!(T[j].w in DIEZ)&&!(T[j].w in DEC))j++;
   let b=j;while(b>a&&/^(de|del|la|las|los|el)$/.test(T[b-1].w))b--;
   if(b>a){pac=T.slice(a,b).map(x=>titulo(x.o)).join(' ');usar(i,b)}}
  if(pac)break}
 // 4. cuotas y anticipo
 let cuotas=0,anticipo=0,valido=0,cuotaDe=0,desc=0,descTipo='%';
 for(let i=0;i<T.length&&!desc;i++){if(T[i].u||T[i].w!=='descuento')continue;const pc=n=>T[n.fin]?.w==='%'?1:T[n.fin]?.w==='por'&&T[n.fin+1]?.w==='ciento'?2:0;
  let j=i+1;while(T[j]&&!T[j].u&&/^(de|del|un|el)$/.test(T[j].w))j++;const n=T[j]&&!T[j].u&&numero(T,j);
  if(n&&(pc(n)?n.v<=100:n.v>=100)){desc=n.v;descTipo=pc(n)?'%':'$';usar(i,n.fin+pc(n));break}
  for(let k=Math.max(0,i-9);k<i;k++){const m=!T[k].u&&numero(T,k);if(!m)continue;const f=m.fin+pc(m);if((f===i||(T[f]?.w==='de'&&f+1===i))&&(pc(m)?m.v<=100:m.v>=100)){desc=m.v;descTipo=pc(m)?'%':'$';usar(k,i+1);break}}}
 for(let i=0;i<T.length;i++){if(T[i].u)continue;const n=numero(T,i);if(!n)continue;const k=T[n.fin]?.w;
  if(/^(cuotas?|pagos?)$/.test(k)&&n.v>=1&&n.v<=24){cuotas=n.v===1?0:n.v;usar(i,n.fin+1);let j=n.fin+1;if(/^mensual(es)?$/.test(T[j]?.w)){usar(j,j+1);j++}
   if(T[j]&&!T[j].u&&/^(de|a)$/.test(T[j].w)){const c=T[j+1]&&numero(T,j+1);if(c&&c.v>=1000){cuotaDe=c.v;usar(j,c.fin);n.fin=c.fin}}}
  else if(/^dias?$/.test(k)&&n.v<=365){valido=n.v;usar(i,n.fin+1);for(let j=i-1;j>=0&&j>i-4&&/^(valido|valida|validez|por|de)$/.test(T[j].w);j--)usar(j,j+1)}
  i=n.fin-1}
 for(let i=0;i<T.length&&!anticipo;i++)if(!T[i].u&&/^(anticipo|adelanto|entrega|sena)$/.test(T[i].w)){
  let j=i+1;while(T[j]&&!T[j].u&&/^(de|por|es)$/.test(T[j].w))j++;const n=T[j]&&numero(T,j);if(n&&n.v>=100){anticipo=n.v;usar(i,n.fin)}
  else for(let k=Math.max(0,i-8);k<i;k++){const m=!T[k].u&&numero(T,k);if(m&&m.v>=100&&(m.fin===i||(T[m.fin]?.w==='de'&&m.fin+1===i))){anticipo=m.v;usar(k,i+1);break}}}
 // 5. piezas y precio dicho de cada tratamiento, en lo que sigue hasta el próximo
 const items=ms.map((m,x)=>{const fin=ms[x+1]?.ini??T.length;let pz=[],p=null,dijo=false,q2=0;
  for(let i=m.b;i<fin;i++){if(T[i].u)continue;
   if(/^(piezas?|dientes?|muelas?|elementos?|en|del|la)$/.test(T[i].w)){let j=i+1;while(j<fin&&!T[j].u&&/^(el|la|las|los|numeros?|piezas?|dientes?|muelas?|elementos?)$/.test(T[j].w))j++;
    const de=j,ps=[];
    while(j<fin&&!T[j].u){if(/^(y|e|,)$/.test(T[j].w)&&ps.length){j++;continue}
     const juntas=/^\d\d(,\d\d)+$/.test(T[j].w)&&T[j].w.split(',').map(Number);if(juntas&&juntas.every(esPieza)){ps.push(...juntas);j++;continue}
     const u1=UNI[T[j].w]||(/^\d$/.test(T[j].w)?+T[j].w:0),u2=T[j+1]&&!T[j+1].u&&(UNI[T[j+1].w]||(/^\d$/.test(T[j+1].w)?+T[j+1].w:0));
     if(u1&&u2&&j+1<fin&&esPieza(u1*10+u2)){ps.push(u1*10+u2);j+=2;continue} // "uno seis" es la 16
     const n=numero(T,j);if(!n||!esPieza(n.v))break;ps.push(n.v);j=n.fin}
    if(ps.length){while(/^(y|e|,)$/.test(T[j-1].w))j--;usar(i,Math.max(de,j));pz.push(...ps);i=j-1;continue}}
   const n=numero(T,i);if(!n)continue;
   if(m.q==null&&!q2&&n.v>=1&&n.v<=32&&/^(de|por|a)$/.test(T[n.fin]?.w)&&n.fin+1<fin&&numero(T,n.fin+1)?.v>=1000){q2=n.v;usar(i,n.fin+1);i=n.fin;continue}
   if(n.v>=1000&&n.fin<=fin&&p==null){p=n.v;dijo=true;let j=n.fin;usar(i,j);if(T[j]?.w==='pesos')j++;
    if(T[j]?.w==='en'&&T[j+1]?.w==='total'||T[j]?.w==='total')p={tot:p}}
   i=n.fin-1}
  pz=[...new Set(pz)];const q=m.q>1?m.q:q2||(m.pz&&pz.length)||m.q||1;
  if(p&&p.tot)p=Math.round(p.tot/q);
  if(p==null)p=(m.t&&+precio(m.t))||null;
  return {d:m.n,pz:pz.join(', '),t:m.t,q,p,de:p==null?'':dijo?'dicho':'app'}});
 // "ortodoncia, dos instalaciones y diez controles": la palabra ortodoncia es el título, no un renglón más
 if(items.some(i=>i.d===INST||i.d===CTRL))for(let i=items.length-1;i>=0;i--)if(items[i].d==='Ortodoncia'&&items[i].de!=='dicho')items.splice(i,1);
 // "800 mil de anticipo y 10 cuotas de 120 mil": con un solo tratamiento, de ahí sale el total
 let avisoCuota=0;if(cuotaDe&&cuotas){const t=anticipo+cuotas*cuotaDe;if(items.length===1&&items[0].de!=='dicho'){items[0].p=t/items[0].q;items[0].de='dicho'}else avisoCuota=cuotaDe}
 // 6. lo que quedó sin ubicar, para avisar en vez de callarlo
 const resto=[];let g=[];const cierra=()=>{if(g.some(x=>!RELLENO.has(x.w)&&!/^[%,.;:]$/.test(x.w)))resto.push(g.map(x=>x.o).join(' ').replace(/^[\s,.;:]+|[\s,.;:]+$/g,'').replace(/ ([%,.;:])/g,'$1'));g=[]};
 for(const x of T)x.u?cierra():g.push(x);cierra();
 return {pac,items,cuotas,anticipo,valido,desc,descTipo,avisoCuota,resto}}
/* Ortodoncia con anticipo y cuotas se detalla como en el presupuesto del consultorio: el anticipo es la instalación (superior e inferior)
   y cada cuota es un control mensual. Solo si la cuenta da justa; si no, queda en un renglón. */
function separarOrto(items,anticipo,cuotas){const i=items.findIndex(x=>x.d==='Ortodoncia'&&x.q===1&&x.p>0);if(items.length!==1||i<0||!anticipo||cuotas<2)return null;
 const r=items[0].p-anticipo,c=r/cuotas;if(r<=0||!Number.isInteger(c))return null;const dos=anticipo%2===0;
 return [{d:INST,pz:'',q:dos?2:1,p:dos?anticipo/2:anticipo,de:'sep'},{d:CTRL,pz:'',q:cuotas,p:c,de:'sep'}]}

/* ---------- PDF (texto de verdad, sin bibliotecas) ---------- */
const ANCHO={r:[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],b:[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]}; // anchos de Helvetica y Helvetica-Bold, de 32 a 255
const RARO={'€':128,'…':133,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'\u202f':32};
const bytes=s=>[...String(s??'').normalize('NFC').replace(/\s/g,' ')].flatMap(c=>{const k=c.codePointAt(0);if(RARO[c])return [RARO[c]];if(k>=32&&k<127||k>=160&&k<256)return [k];const b=c.normalize('NFD').replace(/[\u0300-\u036f]/g,'');return b&&b!==c?bytes(b):k>0xffff||k>=0x2190?[]:[63]});
const mide=(s,z,f)=>bytes(s).reduce((a,c)=>a+(ANCHO[f][c-32]||556),0)*z/1000;
function cortar(s,z,f,max){const out=[];for(const par of String(s||'').split('\n')){let l='';
  for(let w of par.split(/\s+/).filter(Boolean)){while(mide(w,z,f)>max){let k=w.length-1;while(k>1&&mide(w.slice(0,k),z,f)>max)k--;if(l){out.push(l);l=''}out.push(w.slice(0,k));w=w.slice(k)}
   const t=l?l+' '+w:w;if(mide(t,z,f)>max&&l){out.push(l);l=w}else l=t}out.push(l)}return out}
/* Mismo orden que el presupuesto del consultorio: encabezado, datos del paciente, detalle, condiciones, totales y firmas.
   x: {titulo, prof, pendiente, num, fecha, pac:{nombre,dni,tel,mail,cob}, items:[{d,pz,q,p}], sub, desc, descTxt, total, anticipo, cuotas, cuota, cond:[...]} */
function pdf(x){
 const W=595,H=842,M=42,D=W-M,INK='.13 .15 .2',MUTE='.42 .45 .52',AZ='.2 .32 .5',SUAVE='.87 .925 .965',LINEA='.8 .83 .88';
 const plata=n=>'$ '+(+n||0).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
 const pags=[];let o,y;
 const rect=(c,a,b,w,h)=>o.push(`${c} rg ${a} ${(H-b-h).toFixed(2)} ${w} ${h} re f`);
 const txt=(s,a,b,z,f='r',c=INK,al='i')=>{const w=mide(s,z,f),px=al==='d'?a-w:al==='c'?a-w/2:a;o.push(`BT ${c} rg /${f==='b'?'F2':'F1'} ${z} Tf ${px.toFixed(2)} ${(H-b).toFixed(2)} Td <${bytes(s).map(n=>n.toString(16).padStart(2,'0')).join('')}> Tj ET`)};
 const raya=(a,b,c,col=LINEA,g=.7)=>o.push(`${col} RG ${g} w ${a} ${(H-b).toFixed(2)} m ${c} ${(H-b).toFixed(2)} l S`);
 const entra=(s,z,f,max,min=7)=>{while(z>min&&mide(s,z,f)>max)z-=.5;return z};
 const sec=(t,a,b)=>{rect(AZ,a,b-8,2.2,9);txt(t,a+8,b,9,'b',AZ)};
 const cP=346,cQ=394,cU=470,cS=D-8;
 const cab=()=>{rect(SUAVE,M,y,D-M,21);const t=(s,a,al)=>txt(s,a,y+14,8,'b',AZ,al);t('TRATAMIENTO',M+8);t('PIEZA',cP,'c');t('CANT.',cQ,'c');t('PRECIO UNIT.',cU,'d');t('SUBTOTAL',cS,'d');y+=21};
 const hoja=()=>{o=[];pags.push(o);
  if(pags.length>1){txt(`Presupuesto N.º ${x.num} · ${x.pac.nombre}`,M,40,9,'r',MUTE);y=54;return}
  const px=x.pendiente?M+66:M;if(x.pendiente){o.push(`${MUTE} RG .8 w [3 3] 0 d ${M} ${H-78} 54 36 re S [] 0 d`);txt('LOGO',M+27,64,8,'b',MUTE,'c')}
  txt(x.titulo,px,56,entra(x.titulo,17,'b',300),'b');txt(x.prof,px,73,entra(x.prof,10,'r',300),'r',MUTE);
  txt('Presupuesto',D,56,19,'b',INK,'d');txt('N.º '+x.num,D,73,10,'r',MUTE,'d');raya(M,90,D,AZ,1.2);
  sec('DATOS DEL PACIENTE',M,112);
  const campo=(t,v,a,b,w)=>{txt(t,a,b,7.5,'b',MUTE);txt(v||'',a,b+17,entra(v||'',11,'r',w-4),'r');raya(a,b+23,a+w)};
  campo('PACIENTE',x.pac.nombre,M,131,280);campo('DOCUMENTO',x.pac.dni,M+294,131,102);campo('FECHA',x.fecha,M+410,131,D-M-410);
  campo('TELÉFONO',x.pac.tel,M,170,150);campo('CORREO',x.pac.mail,M+164,170,180);campo('COBERTURA O SEGURO',x.pac.cob,M+358,170,D-M-358);
  sec('DETALLE DEL TRATAMIENTO',M,218);y=228};
 const lugar=(h,c)=>{if(y+h>H-46){hoja();if(c)cab()}};
 hoja();cab();
 // cada control mensual va en su renglón, como en el modelo; si son muchos, en uno solo con la cantidad
 const filas=x.items.flatMap(i=>i.d===CTRL&&i.q>1&&i.q<=12?Array(i.q).fill({...i,q:1}):[i]);
 for(const i of filas){const ls=cortar(i.d,10.5,'r',250),ps=i.pz?cortar(i.pz,9.5,'r',62):['—'],n=Math.max(ls.length,ps.length);lugar(n*13+6,1);ls.forEach((l,k)=>txt(l,M+8,y+13+k*13,10.5));ps.forEach((l,k)=>txt(l,cP,y+13+k*13,i.pz?9.5:10,'r',i.pz?INK:MUTE,'c'));
  txt(String(i.q),cQ,y+13,10.5,'r',INK,'c');txt(plata(i.p),cU,y+13,entra(plata(i.p),10.5,'r',68),'r',INK,'d');txt(plata(i.q*i.p),cS,y+13,entra(plata(i.q*i.p),10.5,'b',76),'b',INK,'d');y+=n*13+6;raya(M,y,D,LINEA,.5)}
 // totales a la derecha, condiciones a la izquierda
 const tx=330,cl=x.cond.flatMap((c,i)=>[...(i?['']:[]),...cortar(c,9,'r',246)]);
 const res=x.cuotas?[`${x.anticipo?'Anticipo de '+plata(x.anticipo):''}`,`${x.anticipo?'y ':''}${x.cuotas} cuotas de ${plata(x.cuota)}`].filter(Boolean):x.anticipo?[`Anticipo de ${plata(x.anticipo)}`,`y saldo de ${plata(x.total-x.anticipo)}`]:[];
 const altoT=92+(x.anticipo||x.cuotas?40:0)+(x.cuotas?20:0)+res.length*17+16;
 y+=26;lugar(altoT+92);const y0=y;sec('TOTALES',tx,y);let t=y+22;
 const fila=(a,b,z=10.5,f='r')=>{txt(a,tx,t,z,f==='b'?'b':'r',f==='b'?INK:MUTE);txt(b,cS,t,entra(b,z,f,140),f,INK,'d')};
 fila('Subtotal',plata(x.sub));t+=19;fila('Descuento'+(x.descTxt?' '+x.descTxt:''),x.desc?'- '+plata(x.desc):'—');raya(tx,t+9,D,AZ,1);t+=28;fila('TOTAL',plata(x.total),15,'b');t+=23;
 if(x.anticipo||x.cuotas){fila('Anticipo / seña',x.anticipo?plata(x.anticipo):'—');t+=20;fila('Saldo a financiar',plata(x.total-x.anticipo));t+=20}
 if(x.cuotas){fila('Cuotas',String(x.cuotas));t+=20}
 t-=8;if(res.length)rect(SUAVE,tx,t,D-tx,res.length*17+14);res.forEach((l,k)=>{const z=entra(l,11,'b',D-tx-20);let a=tx+12;for(const[i,q]of l.split(/(\$ [\d.,]+)/).entries())if(q){txt(q,a,t+19+k*17,z,i%2?'b':'r',INK);a+=mide(q,z,i%2?'b':'r')}});t+=res.length*17+14;
 if(cl.length)sec('CONDICIONES',M,y0);let c=y0+(cl.length?26:22),pag=o;if(cl.length&&c+cl.length*14<H-60){o.push(`${LINEA} RG .7 w ${M} ${(H-y0-22-cl.length*14).toFixed(2)} 266 ${cl.length*14+12} re S`)}
 for(const l of cl){if(c>H-120){y=c;hoja();c=y+10;t=c}txt(l,M+10,c,9);c+=14}
 y=Math.max(t,o===pag?c:c);lugar(84);
 const f=Math.max(y+52,Math.min(H-96,y+70));raya(M,f,M+230,MUTE);raya(D-230,f,D,MUTE);txt('Firma y sello del profesional',M+115,f+14,9,'r',MUTE,'c');txt('Conformidad del paciente',D-115,f+14,9,'r',MUTE,'c');
 txt('Presupuesto odontológico',M,f+38,8,'r',MUTE);txt(`Válido por ${x.valido} días desde la fecha de emisión`,D,f+38,8,'r',MUTE,'d');
 if(pags.length>1)pags.forEach((p,i)=>{o=p;txt(`Hoja ${i+1} de ${pags.length}`,D,H-24,8.5,'r',MUTE,'d')});
 const obj=['<</Type/Catalog/Pages 2 0 R/Lang(es-AR)>>',`<</Type/Pages/Count ${pags.length}/Kids[${pags.map((_,i)=>5+i*2+' 0 R').join(' ')}]>>`,...['Helvetica','Helvetica-Bold'].map(f=>`<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`)];
 pags.forEach((p,i)=>{const s=p.join('\n');obj.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${6+i*2} 0 R>>`,`<</Length ${s.length}>>stream\n${s}\nendstream`)});
 let s='%PDF-1.4\n';const pos=obj.map((b,i)=>{const p=s.length;s+=`${i+1} 0 obj\n${b}\nendobj\n`;return p}),xr=s.length;
 s+=`xref\n0 ${obj.length+1}\n0000000000 65535 f \n${pos.map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size ${obj.length+1}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`;
 return new Blob([s],{type:'application/pdf'})}

/* ---------- pantallas ---------- */
function iniciar(app){
 const {S,A,F,esc,money,num,today,ymd,at,fCorta,uid8,cfg,TRATS,puede,modal,close,toast,guardar,audit,bajar,db,BASE,recetaDe,matsL,cUso,arDe,arCod,llevaLab,costos,guardarCostos}=app;
 const $=s=>document.querySelector(s),TACTIL=matchMedia('(pointer:coarse)').matches;
 let D=null,arch=null;
 const titulos=()=>[...new Set([...TRATS,...Object.keys(S.costos?.recetas||{})])];
 // solo el precio que ella cargó; el arancel mínimo del Colegio nunca se usa como precio
 const precio=t=>+S.costos?.recetas?.[t]?.precio||(t==='Consulta y diagnóstico'?+cfg().consulta||0:0);
 const pesos=n=>Math.round(+n||0).toLocaleString('es-AR');
 const sub=()=>D.items.reduce((a,i)=>a+i.q*(i.p||0),0);
 const desc=()=>Math.min(sub(),Math.round(D.descTipo==='%'?sub()*Math.min(100,D.desc)/100:D.desc));
 const tot=()=>sub()-desc();
 // número correlativo de este teléfono; se puede cambiar a mano. Avanza recién cuando se manda o se guarda
 const ultimo=()=>{try{return +localStorage.getItem('presnum')||0}catch(e){return 0}},usado=()=>{const n=+D.num;try{if(n>ultimo())localStorage.setItem('presnum',n)}catch(e){}};
 const cuota=()=>D.cuotas?Math.ceil(Math.max(0,tot()-D.anticipo)/D.cuotas):0;

 /* ---- los pasos ---- */
 const paso=(n,t,h)=>{modal(t,`<p class="sm mute" style="margin:-6px 0 12px">${n<3?`Paso ${n} de 2`:'Opcional'}${n>1?` · ${esc(D.pac)}`:''}</p>${h}`);document.activeElement?.blur?.();
  // en el celular la ventana va arriba: si no, el teclado tapa los botones
  if(TACTIL){const o=$('#modal .ov');o.style.alignItems='flex-start';o.firstElementChild.style.borderRadius='0 0 22px 22px';o.firstElementChild.style.paddingTop='calc(14px + env(safe-area-inset-top))'}};
 const ANCHO100='width:100%;min-height:54px;font-size:17px',PIE='position:sticky;bottom:-28px;background:var(--bg);padding:12px 0 14px;margin-top:8px';

 // 1. paciente: los que tienen turno hoy van primero
 function paso1(){paso(1,'¿Para quién es?',`<form data-form="pvquien"><input id="pvq" type="search" enterkeyhint="go" autocomplete="off" placeholder="Buscá o escribí un nombre" aria-label="Paciente" value="${esc(D.pid?'':D.pac)}"><div id="pvql" style="margin-top:10px"></div></form>`);
  const ver=()=>{const q=$('#pvq').value.trim(),hoy=new Set(Object.values(S.turnos||{}).filter(t=>t.fecha===today()).map(t=>t.p));
   const l=(q?fichas(q):Object.entries(S.perfiles).map(([id,f])=>({id,n:f.nombre||'',dni:f.dni}))).filter(x=>x.n).sort((a,b)=>hoy.has(b.id)-hoy.has(a.id)||a.n.localeCompare(b.n));
   $('#pvql').innerHTML=(q?`<button class="btn ${l.length?'alt':'acc'}" type="submit" style="${ANCHO100};margin-bottom:10px">Usar “${esc(q)}”${l.length?' sin ficha':''}</button>`:'')+l.slice(0,25).map(x=>`<button type="button" class="btn line" data-a="pvelige" data-p="${esc(x.id)}" style="width:100%;min-height:54px;justify-content:space-between;text-align:start;margin-bottom:8px;font-size:17px"><span>${esc(x.n)}</span><small class="mute" style="font-weight:500">${hoy.has(x.id)?'Turno hoy':x.dni?'DNI '+esc(x.dni):''}</small></button>`).join('')+(l.length>25?'<p class="sm mute">Escribí parte del nombre para ver más.</p>':'')};
  $('#pvq').addEventListener('input',ver);ver()}

 // 2. tratamientos: se tocan, con − y + para la cantidad y el precio ya puesto
 const visible=t=>t==='Arreglo (restauración)'?'Restauración':t;
 const lista=()=>{const l=titulos().filter(t=>t!=='Otro').map(t=>({d:visible(t),p:precio(t)||null}));return [...l.filter(x=>x.p),...l.filter(x=>!x.p)]};
 const sumar=(d,p,de,q=1,pz='')=>{const i=D.items.find(x=>x.d===d);if(i){i.q=Math.min(99,i.q+q);if(de==='dicho'){i.p=p;i.de=de}if(pz)i.pz=[i.pz,pz].filter(Boolean).join(', ')}else D.items.push({d,pz,q,p:p??null,de:p==null?'':de})};
 function paso2(){paso(2,'¿Qué le vas a hacer?',`<form data-form="pvque"><div id="pvtl"></div>
  <label for="pvx">¿Otro? Escribilo o decilo</label><div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px"><input id="pvx" enterkeyhint="done" autocomplete="off" placeholder="Ej.: corona a 200 mil"><button type="button" class="btn alt" data-a="pvotro">Agregar</button></div>
  <div style="${PIE}"><p style="font-weight:800;font-size:18px;margin:0" id="pvtot" aria-live="polite"></p><p class="sm" id="pvcos" style="margin:0 0 10px"></p><div class="row" style="flex-wrap:nowrap"><button class="btn line" type="button" data-a="pvpaso1">Volver</button><button class="btn acc" type="submit" style="${ANCHO100}">Ver el PDF</button></div></div></form>`);
  $('#pvtl').addEventListener('input',e=>{const lb=e.target.dataset.lab;if(lb){const v=e.target.value.replace('$','').trim();if(v)D.lab[lb]=Math.max(0,num(v));else delete D.lab[lb];verPie(lb);return suma()}
   const i=D.items.find(x=>x.d===e.target.dataset.d);if(!i)return;const v=e.target.value.replace('$','').trim();i.p=v?Math.max(0,num(v)):null;i.de='';e.target.style.borderColor=v?'':'var(--acc2)';verPie(i.d);suma()});
  $('#pvtl').addEventListener('change',e=>{const ar=e.target.dataset.ar;if(ar){D.ar[ar]=e.target.value;return verTrat()}if('pct' in e.target.dataset)return;if(e.target.value.trim())e.target.value=pesos(num(e.target.value.replace('$','')))});
  $('#pvtl').addEventListener('keydown',e=>{if(e.key==='Enter'&&'pct' in e.target.dataset){e.preventDefault();A.pvpctok({dataset:{d:e.target.dataset.pct}})}});
  $('#pvx').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();A.pvotro()}});
  verTrat()}
 /* ---- arancel, oferta y costos: solo para la odontóloga ----
    El arancel mínimo del Colegio ya incluye los materiales, así que nunca se suman al valor final. A favor o en contra se
    mide contra los costos: valor final menos los materiales de la receta de Cuentas y el laboratorio, si lleva.
    El porcentaje de la oferta lo pone cada consultorio y se guarda con sus costos, no en este archivo.
    Nada de esto pasa a los renglones, al PDF ni a la ficha, que el paciente puede leer. Lo que falta se avisa. */
 const veCosto=()=>puede('cuentas')&&!!S.got.costos;
 const clave=d=>d==='Restauración'?'Arreglo (restauración)':d;
 function arancel(i){const t=clave(i.d),op=arDe(t),cod=D.ar[i.d]??recetaDe(t).ar??'',a=arCod(cod);return {a,op,cod,ar:a?a[3]*i.q:0}}
 // k: cuántas veces se usa la receta
 function usa(arr,k,falta){let n=0;for(const it of arr||[]){const c=+it.c||0,m=matsL().find(x=>x.id===it.m);if(!c)continue;if(!m)falta.push('un material que ya no está en la lista');else if(!+m.precio)falta.push('el precio de '+m.n);else n+=cUso(m)*c*k}return n}
 function costo(i){const t=clave(i.d),r=recetaDe(t),falta=[],lleva=llevaLab(t),lab=D.lab[i.d];let mat=null;
  if(!(r.items||[]).length)falta.push('los materiales, en Cuentas');else mat=usa(r.items,i.q,falta)+usa(recetaDe(BASE).items,1,falta);
  const fm=falta.length>0;if(lleva&&lab==null)falta.push('el laboratorio');
  return {mat,fm,lleva,lab,falta,suma:Math.round((mat||0)+(lleva&&lab||0))}}
 const pct=()=>{const n=+costos()?.menos;return n>0&&n<100?n:0};
 const oferta=c=>Math.round(c.a[3]*(100-pct())/100);
 const renglon=(a,b)=>`<div class="row" style="flex-wrap:nowrap;justify-content:space-between;gap:10px;padding:3px 0"><span>${a}</span><span style="text-align:end;flex:none;max-width:60%">${b}</span></div>`;
 const PASTEL='background:light-dark(#fff2d2,#2d2818);border:1px solid light-dark(#efdcae,#4a4128)',RAYA='1px solid light-dark(#efdcae,#4a4128)',AZUL='light-dark(#1d3fbf,#a3bcff)',ROJO='light-dark(#b3201a,#ff9c92)';
 const FALTA=t=>`<b style="color:var(--acc2)">${t}</b>`;
 // la diferencia lleva siempre la palabra, además del color
 const difTxt=n=>!n?'<b>No ganás ni perdés</b>':`<b style="color:${n>0?AZUL:ROJO}">${n>0?'▲ A favor':'▼ En contra: perdés'} <span style="white-space:nowrap">${money(Math.abs(n))}</span></b>`;
 const difCon=(i,v)=>{const c=costo(i);return c.falta.length?`<span>Falta cargar ${esc(c.falta.join(' y '))}</span>`:difTxt(v-c.suma)};
 const difItem=i=>i.p==null?'<span>Poné el valor final para ver si te conviene</span>':difCon(i,i.p*i.q);
 const costoTotal=()=>{const l=D.items.map(costo);return {suma:l.reduce((a,c)=>a+c.suma,0),faltan:l.filter(c=>c.falta.length).length}};
 const difTotal=()=>{const x=costoTotal();return D.items.some(i=>i.p==null)?'<span>Falta poner un valor final</span>':x.faltan?`<span>Falta cargar el costo de ${x.faltan===1?'1 tratamiento':x.faltan+' tratamientos'}</span>`:difTxt(tot()-x.suma)};
 const campoPct=d=>[...document.querySelectorAll('#pvtl [data-pct]')].find(x=>x.dataset.pct===d);
 const cajaPct=d=>`<p style="margin:4px 0;font-weight:700">¿Cuánto menos que el arancel querés cobrar?</p><div class="row" style="flex-wrap:nowrap"><input data-pct="${d}" aria-label="Porcentaje menos que el arancel" inputmode="decimal" autocomplete="off" placeholder="%" value="${pct()||''}" style="width:90px;text-align:end"><span>%</span><button type="button" class="btn s alt" data-a="pvpctok" data-d="${d}">Guardar</button></div><p class="sm" style="margin:4px 0 0">Queda guardado para los próximos. El paciente no lo ve.</p>`;
 function cajaOf(i){const c=arancel(i),d=esc(i.d);if(!c.a)return '';if(!pct()||D.edPct===i.d)return cajaPct(d);
  const o=oferta(c),cu=i.q>1?' cada uno':'';
  return (i.p===o?`<p style="margin:4px 0">✓ Estás cobrando ${pct()}% menos que el arancel.</p>`
   :`<p style="margin:4px 0">El arancel es ${money(c.a[3])}${cu}. ¿Querés cobrar ${pct()}% menos?</p><button type="button" class="btn s alt" data-a="pvusar" data-d="${d}">Cobrar ${money(o)}${cu}</button><p style="margin:6px 0 4px">Si cobrás eso: ${difCon(i,o*i.q)}</p>`)
   +`<button type="button" class="btn s line" data-a="pvpct" data-d="${d}">Cambiar el ${pct()}%</button>`}
 const cajaRes=i=>`<p style="margin:4px 0 2px;font-size:16px">${i.p==null?'':'Con tu valor final: '}${difItem(i)}</p>`;
 const arTxt=c=>c.a?`<b>${money(c.ar)}</b>`:`<span>${c.op.length?'sin elegir':'no figura en la lista'}</span>`;
 const matTxt=c=>c.mat==null?FALTA('sin cargar'):money(c.mat)+(c.fm?' '+FALTA('incompleto'):'');
 function caja(i){if(!veCosto())return '';const c=arancel(i),k=costo(i),d=esc(i.d),x=i.q>1?` × ${i.q}`:'';
  return `<div class="sm" style="${PASTEL};border-radius:10px;padding:10px;margin-top:8px"><b>🔒 Solo lo ves vos</b>
  ${renglon('Arancel mínimo'+(c.a?x:''),arTxt(c))}
  ${c.op.length?`<select data-ar="${d}" aria-label="Arancel de ${d}" style="font-size:16px;min-height:44px;margin:2px 0 6px"><option value="">Elegir el arancel…</option>${[...(c.a&&!c.op.includes(c.a)?[c.a]:[]),...c.op].map(o=>`<option value="${o[0]}" ${o[0]===c.cod?'selected':''}>${money(o[3])} · ${esc(o[2])}</option>`).join('')}</select>`:''}
  <div data-of="${d}">${cajaOf(i)}</div>
  <div style="border-top:${RAYA};margin-top:8px;padding-top:6px">${renglon('Costo de materiales'+(k.mat!=null?x:''),matTxt(k))}
  ${k.lleva?`<div class="row" style="flex-wrap:nowrap;margin:4px 0"><span class="grow">Laboratorio${i.q>1?' (en total)':''}</span><input data-lab="${d}" inputmode="numeric" autocomplete="off" aria-label="Laboratorio de ${d}" placeholder="$" value="${k.lab==null?'':pesos(k.lab)}" style="width:50%;text-align:end"></div>`:''}
  <div data-comp="${d}">${cajaRes(i)}</div></div></div>`}
 const verPie=d=>{const i=D.items.find(x=>x.d===d),en=k=>[...document.querySelectorAll(`#pvtl [data-${k}]`)].find(x=>x.dataset[k]===d);if(!i)return;const a=en('of'),b=en('comp');if(a)a.innerHTML=cajaOf(i);if(b)b.innerHTML=cajaRes(i)};
 function verTrat(){const l=lista(),mas=D.items.filter(i=>!l.some(x=>x.d===i.d)).map(i=>({d:i.d,p:null})),b='min-height:46px;min-width:46px;padding:0;font-size:22px';
  $('#pvtl').innerHTML=[...mas,...l].map(x=>{const i=D.items.find(y=>y.d===x.d),d=esc(x.d);
   return i?`<div class="card" style="padding:8px 10px;margin:0 0 8px;border:2px solid var(--br2)"><div class="row" style="flex-wrap:nowrap"><b class="grow" style="font-size:17px">${d}</b><button type="button" class="btn alt" style="${b}" data-a="pvmenos" data-d="${d}" aria-label="Uno menos de ${d}">−</button><b style="min-width:24px;text-align:center;font-size:18px">${i.q}</b><button type="button" class="btn alt" style="${b}" data-a="pvsuma" data-d="${d}" aria-label="Uno más de ${d}">+</button></div>
    <div class="row" style="flex-wrap:nowrap;margin-top:8px"><span class="sm ${i.p==null?'':'mute'}" ${i.p==null?'style="color:var(--acc2);font-weight:700"':''}>${i.p==null?'Falta el valor':i.q>1?'Valor final de cada uno':'Valor final'}</span><input data-d="${d}" inputmode="numeric" autocomplete="off" aria-label="Precio de ${d}" placeholder="$" value="${i.p==null?'':pesos(i.p)}" style="text-align:end;${i.p==null?'border-color:var(--acc2)':''}"></div>${caja(i)}</div>`
   :`<button type="button" class="btn line" data-a="pvsuma" data-d="${d}" style="width:100%;min-height:52px;justify-content:space-between;margin-bottom:8px;font-size:17px;text-align:start"><span>${d}</span><small class="mute" style="font-weight:500">${x.p?money(x.p):'poner precio'} &nbsp;+</small></button>`}).join('');suma()}

 // opcional: anticipo y cuotas
 function paso3(){const op=(k,t)=>`<button type="button" role="radio" class="btn ${(D.cuotas>0)===(k==='cuo')?'':'line'}" aria-checked="${(D.cuotas>0)===(k==='cuo')}" data-a="pvpago" data-k="${k}" style="${ANCHO100}">${t}</button>`,t=tot(),ch='min-height:46px;flex:1 1 60px;padding:8px';
  paso(3,'Anticipo y cuotas',`<form data-form="pvpagar"><div role="radiogroup" aria-label="Forma de pago" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${op('con','Sin cuotas')}${op('cuo','En cuotas')}</div>
  ${D.cuotas?`<label for="pvan">Anticipo</label><div class="row" style="margin-bottom:8px">${[0,20,30,40,50].map(n=>{const v=Math.round(t*n/100/1000)*1000;return `<button type="button" class="btn s ${D.anticipo===v?'':'alt'}" data-a="pvant" data-v="${v}" style="${ch}">${n?n+'%':'Sin'}</button>`}).join('')}</div><input id="pvan" inputmode="numeric" autocomplete="off" placeholder="O escribí el importe" value="${D.anticipo?pesos(D.anticipo):''}">
  <label>Cuotas</label><div class="row">${[3,6,10,12].map(n=>`<button type="button" class="btn s ${D.cuotas===n?'':'alt'}" data-a="pvcuo" data-v="${n}" style="${ch}">${n}</button>`).join('')}</div>
  <div class="row" style="justify-content:center;margin-top:8px"><button type="button" class="btn alt" data-a="pvcuo" data-v="${Math.max(2,D.cuotas-1)}" style="min-width:52px;font-size:22px" aria-label="Una cuota menos">−</button><b style="min-width:110px;text-align:center;font-size:18px">${D.cuotas} cuotas</b><button type="button" class="btn alt" data-a="pvcuo" data-v="${Math.min(24,D.cuotas+1)}" style="min-width:52px;font-size:22px" aria-label="Una cuota más">+</button></div>`:''}
  <p style="font-weight:800;font-size:18px;margin:16px 0 12px" id="pvtot" aria-live="polite"></p>
  <button class="btn acc" type="submit" style="${ANCHO100}">Ver el PDF</button></form>`);
  $('#pvan')?.addEventListener('input',e=>{D.anticipo=Math.max(0,num(e.target.value.replace('$','')));suma()});
  $('#pvan')?.addEventListener('change',()=>paso3());suma()}
 // lo que va al PDF: la ortodoncia sola, con anticipo y cuotas, se detalla como en el modelo
 const separa=()=>D.desc?null:separarOrto(D.items,D.anticipo,D.cuotas);
 const finales=()=>!D.junta&&separa()||D.items;

 /* Con nombre y apellido iguales a una sola ficha, se vincula. Si no, se ofrecen las parecidas y ella elige. */
 const partes=n=>sin(n).split(/[^a-z0-9ñ]+/).filter(w=>w&&!/^(de|del|la|las|los)$/.test(w));
 function fichas(n){const p=partes(n);if(!p.length)return [];return Object.entries(S.perfiles).filter(([,f])=>{const q=partes(f.nombre);return p.every(w=>q.some(z=>z===w||(w.length>2&&z.startsWith(w))))}).map(([id,f])=>({id,n:f.nombre,dni:f.dni,ig:p.length>1&&p.slice().sort().join()===partes(f.nombre).sort().join()}))}
 function vincular(){const f=fichas(D.pac).filter(x=>x.ig);atar(f.length===1?f[0].id:'')}
 // los datos que vinieron de una ficha se van si se cambia de paciente; lo escrito a mano queda
 function atar(pid){const v=S.perfiles[D.pid]||{},n=S.perfiles[pid]||{};D.pid=pid;for(const[k,c]of[['dni','dni'],['tel','tel'],['mail','mail']]){if(!D.con[k]||D.con[k]===String(v[c]||''))D.con[k]=String(n[c]||'');const e=$('#modal form[data-form=pvver]')?.elements['c'+k];if(e)e.value=D.con[k]}}
 function verFichas(){const w=$('#pvf');if(!w)return;const f=S.perfiles[D.pid];
  if(f){w.innerHTML=`<p class="sm" style="margin:6px 0 0">✓ Ficha de <b>${esc(f.nombre)}</b>${f.dni?' · DNI '+esc(f.dni):''} <button type="button" class="btn s line" data-a="pvsinf">No es</button></p>`;return}
  const l=D.nof?[]:fichas(D.pac).slice(0,4);w.innerHTML=l.length?`<p class="sm mute" style="margin:6px 0 4px">¿Es alguno de tus pacientes? Si no, seguí así.</p><div class="row">${l.map(x=>`<button type="button" class="btn s alt" data-a="pvficha" data-p="${esc(x.id)}">${esc(x.n)}${x.dni?` · DNI ${esc(x.dni)}`:''}</button>`).join('')}</div>`:''}
 const fila=i=>`<div class="pvi card" style="padding:12px;margin:10px 0 0"><div class="row" style="flex-wrap:nowrap;align-items:flex-end"><div class="grow"><label style="margin-top:0">Tratamiento</label><input name="d" list="pvl" required value="${esc(i.d||'')}" placeholder="Ej.: Limpieza"></div><button type="button" class="x" data-a="pvquita" aria-label="Quitar">×</button></div>
 <div style="display:grid;grid-template-columns:minmax(0,1fr) 66px minmax(0,1.5fr);gap:8px;align-items:end"><div><label>Pieza</label><input name="pz" autocomplete="off" value="${esc(i.pz||'')}" placeholder="—"></div><div><label>Cant.</label><input name="q" type="number" inputmode="numeric" min="1" max="99" required value="${esc(i.q||1)}"></div><div><label>Precio unitario</label><input name="p" inputmode="numeric" autocomplete="off" required value="${i.p==null?'':pesos(i.p)}" placeholder="$"></div></div><p class="sm pvn" style="margin:6px 0 0"></p></div>`;
 const notaDe=(r,de)=>{const n=r.querySelector('.pvn'),v=r.querySelector('[name=p]').value.trim(),falta=!v&&r.querySelector('[name=d]').value.trim();r.querySelector('[name=p]').style.borderColor=falta?'var(--acc2)':'';
  n.innerHTML=falta?'<b style="color:var(--acc2)">Falta el precio.</b> No lo tenés cargado en Cuentas: escribilo acá.':de==='app'?'<span class="mute">Es tu precio habitual.</span>':de==='dicho'?'<span class="mute">Es el precio que dijiste.</span>':''};
 function tomar(){const f=$('#modal form[data-form=pvver]');if(!f)return;D.pac=f.pac.value.trim();
  D.items=[...f.querySelectorAll('.pvi')].map(r=>{const v=k=>r.querySelector(`[name=${k}]`).value.trim();return {d:v('d'),pz:v('pz'),q:Math.max(1,Math.round(+v('q'))||1),p:v('p')?Math.max(0,num(v('p').replace('$',''))):null,de:r.dataset.de||''}});
  D.anticipo=Math.max(0,num(f.anticipo.value.replace('$','')));D.cuotas=+f.cuotas.value;D.valido=Math.max(1,Math.round(num(f.valido.value))||30);D.notas=f.notas.value.trim();
  D.desc=Math.max(0,num(f.desc.value.replace(/[$%]/g,'')));D.descTipo=f.descTipo.value;D.num=f.num.value.trim()||'0001';for(const k of['dni','tel','mail','cob'])D.con[k]=f.elements['c'+k].value.trim()}
 const suma=()=>{const t=$('#pvtot');if(t)t.textContent=`Valor final ${money(tot())}`+(desc()?` (con ${money(desc())} de descuento)`:'')+(D.cuotas?` · ${D.anticipo?'anticipo '+money(D.anticipo)+' y ':''}${D.cuotas} cuotas de ${money(cuota())}`:'');
  const c=$('#pvcos');if(c){c.innerHTML=D.items.length&&veCosto()?`🔒 ${difTotal()}<br>No incluye los gastos fijos, como el alquiler.`:''}};

 function pantRevisar(){const cs=[...new Set([0,1,2,3,4,5,6,8,10,12,18,24,D.cuotas])].sort((a,b)=>a-b);
  modal('Todos los detalles',`<form data-form="pvver"><label for="pvp" style="margin-top:0">Paciente</label><input id="pvp" name="pac" required autocomplete="off" value="${esc(D.pac)}" placeholder="Nombre y apellido"><div id="pvf"></div>
  <details style="margin-top:8px"><summary style="cursor:pointer;font-weight:700;padding:8px 0">Documento, teléfono, correo y cobertura</summary><div class="f2">${[['dni','Documento','numeric'],['tel','Teléfono','tel'],['mail','Correo','email'],['cob','Cobertura o seguro','text']].map(([k,l,m])=>`<div><label for="pvc${k}">${l}</label><input id="pvc${k}" name="c${k}" inputmode="${m}" autocomplete="off" value="${esc(D.con[k])}"></div>`).join('')}</div><p class="sm mute" style="margin:6px 0 0">Lo que dejes vacío sale con la línea en blanco.</p></details>
  <datalist id="pvl">${titulos().filter(t=>t!=='Otro').map(t=>`<option value="${esc(t==='Arreglo (restauración)'?'Restauración':t)}">`).join('')}</datalist>
  <div id="pvis">${(D.items.length?D.items:[{}]).map(fila).join('')}</div><button type="button" class="btn s line" data-a="pvmas" style="margin-top:10px">+ Agregar otro tratamiento</button>
  <details ${D.cuotas||D.anticipo||D.notas||D.desc||D.valido!==30?'open':''} style="margin-top:14px"><summary style="cursor:pointer;font-weight:700;padding:8px 0">Anticipo, cuotas, descuento y notas</summary><div class="f2"><div><label for="pva">Anticipo</label><input id="pva" name="anticipo" inputmode="numeric" autocomplete="off" value="${D.anticipo?pesos(D.anticipo):''}" placeholder="0"></div>
  <div><label for="pvc">Cuotas mensuales</label><select id="pvc" name="cuotas">${cs.map(n=>`<option value="${n}" ${n===D.cuotas?'selected':''}>${n?n+' cuota'+(n>1?'s':''):'Contado'}</option>`).join('')}</select></div>
  <div><label for="pvde">Descuento</label><div style="display:grid;grid-template-columns:minmax(0,1fr) 74px;gap:8px"><input id="pvde" name="desc" inputmode="decimal" autocomplete="off" value="${D.desc?(D.descTipo==='%'?String(D.desc).replace('.',','):pesos(D.desc)):''}" placeholder="0"><select name="descTipo" aria-label="Tipo de descuento"><option ${D.descTipo==='%'?'selected':''}>%</option><option ${D.descTipo==='$'?'selected':''}>$</option></select></div></div>
  <div><label for="pvnu">Número de presupuesto</label><input id="pvnu" name="num" inputmode="numeric" autocomplete="off" value="${esc(D.num)}"></div>
  <div><label for="pvd">Válido por (días)</label><input id="pvd" name="valido" type="number" inputmode="numeric" min="1" max="365" value="${D.valido}"></div></div>
  <label for="pvo">Otras condiciones o notas</label><textarea id="pvo" name="notas" placeholder="Ej.: no incluye radiografías.">${esc(D.notas)}</textarea></details>
  <p style="font-weight:800;font-size:18px;margin:14px 0 0" id="pvtot" aria-live="polite"></p>
  <div class="row" style="margin-top:12px"><button class="btn acc" type="submit">Ver el PDF</button><button class="btn line" type="button" data-a="pvolver">Volver</button></div></form>`);
  document.activeElement?.blur?.();
  const f=$('#modal form');f.querySelectorAll('.pvi').forEach((r,i)=>{r.dataset.de=D.items[i]?.de||'';notaDe(r,r.dataset.de)});
  f.addEventListener('input',e=>{const r=e.target.closest('.pvi');if(r&&e.target.name==='p')r.dataset.de='';
   if(e.target.name==='pac'){D.pac=e.target.value.trim();D.nof=0;vincular();verFichas()}
   tomar();suma();if(r)notaDe(r,r.dataset.de)});
  f.addEventListener('change',e=>{const r=e.target.closest('.pvi');if(/^(p|anticipo)$/.test(e.target.name)&&e.target.value.trim())e.target.value=pesos(num(e.target.value.replace('$','')));
   if(r&&e.target.name==='d'&&!r.querySelector('[name=p]').value.trim()){const x=leer(e.target.value,{titulos:titulos(),precio}).items;if(x.length===1&&x[0].p!=null){r.querySelector('[name=p]').value=pesos(x[0].p);r.dataset.de='app'}}
   if(r)notaDe(r,r.dataset.de);tomar();suma()});
  verFichas();suma()}

 function datos(){const c=cfg(),K=window.CONSULTORIO?.PRESUPUESTO||{};const larga=d=>d.toLocaleDateString('es-AR',{day:'2-digit',month:'2-digit',year:'numeric'});
    return {titulo:K.titulo||c.nombre,prof:K.profesional||[c.dir,c.tel].filter(Boolean).join(' · '),valido:D.valido,pendiente:!!K.pendiente,num:D.num,fecha:larga(at(D.fecha)),pac:{nombre:D.pac,...D.con},
   items:finales().map(({d,pz,q,p})=>({d,pz,q,p})),sub:sub(),desc:desc(),descTxt:D.desc&&D.descTipo==='%'?String(D.desc).replace('.',',')+'%':'',total:tot(),anticipo:D.anticipo,cuotas:D.cuotas,cuota:cuota(),
   cond:[...(D.cuotas?['LAS CUOTAS DEL TTO SE ABONAN DEL 1 AL 10 DE CADA MES, AUNQUE EL PACIENTE NO ASISTA A LA CONSULTA.\nA PARTIR DE ESA FECHA SE COBRARÁ EL INTERÉS CORRESPONDIENTE.']:[]),...(D.notas?[D.notas]:[])]}}

 function pantPdf(){const x=datos(),b=pdf(x),f=S.perfiles[D.pid];arch={b,n:`presupuesto-${partes(D.pac).join('-')||'paciente'}.pdf`};
  modal('Así queda el PDF',`<div id="pvh" style="background:var(--soft);border-radius:12px;min-height:200px;padding:8px;display:grid;gap:8px"><span class="sm mute" style="place-self:center">Abriendo el PDF…</span></div>
  <div class="row" style="margin-top:14px"><button class="btn acc" data-a="pvmandar">${TACTIL?'Mandar el PDF':'Descargar el PDF'}</button><button class="btn line" data-a="pvcorregir">Corregir</button></div>
  <p class="sm mute" style="margin:8px 0 0">${TACTIL?'Elegís WhatsApp, mail o guardarlo en el teléfono.':'Después lo adjuntás en WhatsApp o en un mail.'}</p>
  <div class="row" style="margin-top:12px"><button class="btn s line" data-a="pvpagos">${D.cuotas||D.anticipo?'Cambiar anticipo y cuotas':'+ Anticipo y cuotas'}</button><button class="btn s line" data-a="pvdetalle">Pieza, descuento o notas</button></div>
  ${separa()?`<p style="margin:10px 0 0"><button class="btn s line" data-a="pvjuntar">${D.junta?'Separar en instalación y controles':'Poner la ortodoncia en un solo renglón'}</button></p>`:''}
  ${veCosto()?`<details class="card" style="${PASTEL};margin:14px 0 0;padding:12px"><summary style="cursor:pointer;font-weight:700">🔒 Ver los costos (no sale en el PDF)</summary><div class="sm" style="margin-top:8px">${D.items.map(i=>{const c=costo(i);return `<div style="padding:6px 0;border-bottom:${RAYA}"><b>${i.q>1?i.q+' × ':''}${esc(i.d)}</b>${renglon('Valor final',i.p==null?'—':money(i.p*i.q))}${renglon('Costo de materiales',matTxt(c))}${c.lleva?renglon('Laboratorio',c.lab==null?FALTA('sin cargar'):money(c.lab)):''}${renglon('Arancel mínimo (referencia)',arTxt(arancel(i)))}<div>${difItem(i)}</div></div>`}).join('')}<div style="margin-top:8px">${renglon('<b>Valor final total</b>',`<b>${money(tot())}</b>`)}<p style="margin:4px 0 0;font-size:16px" id="pvdif">${difTotal()}</p></div><p style="margin:6px 0 0">No incluye los gastos fijos, como el alquiler.</p></div></details>`:''}
  ${f?`<div class="card" style="margin:14px 0 0;padding:12px"><p class="sm" style="margin:0 0 8px">Si querés, guardalo también en la ficha de <b>${esc(f.nombre)}</b>. Lo va a ver en su app.</p><button class="btn s alt" data-a="pvguardar" ${D.guardado?'disabled':''}>${D.guardado?'✓ Guardado en la ficha':'Guardar en la ficha'}</button></div>`:''}`);
  dibujar(b).catch(e=>{console.error(e);const w=$('#pvh');if(w)w.innerHTML=`<div class="sm" style="padding:10px"><b>${esc(x.pac.nombre)}</b><br>${x.items.map(i=>`${i.q} × ${esc(i.d)}: ${money(i.q*i.p)}`).join('<br>')}<br><b>Total ${money(x.total)}</b></div>`})}
 // muestra el PDF real, con el mismo lector que ya usa la lista del proveedor
 async function dibujar(b){const P=await import(new URL('pdf/pdf.min.mjs',document.baseURI).href);P.GlobalWorkerOptions.workerSrc=new URL('pdf/pdf.worker.min.mjs',document.baseURI).href;
  const t=P.getDocument({data:new Uint8Array(await b.arrayBuffer()),isEvalSupported:false}),d=await t.promise;
  try{const cs=[];for(let i=1;i<=d.numPages;i++){const p=await d.getPage(i),v=p.getViewport({scale:2}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;c.style.cssText='width:100%;height:auto;border-radius:6px;display:block';c.setAttribute('role','img');c.setAttribute('aria-label',`Presupuesto para ${D.pac}, total ${money(tot())}`);await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;cs.push(c)}
   if(arch?.b===b)$('#pvh')?.replaceChildren(...cs)}finally{t.destroy()}}

 Object.assign(A,{
  pvabrir:()=>{D=nuevo();paso1()},
  pvelige:el=>{atar(el.dataset.p);D.pac=S.perfiles[D.pid]?.nombre||'';paso2()},
  pvpaso1:()=>paso1(),pvpaso2:()=>paso2(),pvdetalle:()=>pantRevisar(),pvolver:()=>{tomar();paso2()},pvpagos:()=>paso3(),
  pvsuma:el=>{const x=lista().find(y=>y.d===el.dataset.d);sumar(el.dataset.d,x?.p,'app');verTrat()},
  pvmenos:el=>{const i=D.items.find(y=>y.d===el.dataset.d);if(i&&--i.q<1)D.items=D.items.filter(y=>y!==i);verTrat()},
  pvusar:el=>{const i=D.items.find(y=>y.d===el.dataset.d);if(!i)return;const c=arancel(i);if(!c.a)return;i.p=oferta(c);i.de='';verTrat()},
  pvpct:el=>{D.edPct=el.dataset.d;verPie(D.edPct);campoPct(D.edPct)?.focus()},
  pvpctok:async el=>{const n=+String(campoPct(el.dataset.d)?.value||'').replace('%','').trim().replace(',','.');if(!(n>0&&n<100))return toast('Poné un número entre 1 y 99');if(await guardarCostos({...costos(),menos:n},'Porcentaje guardado')){D.edPct='';verTrat()}},
  pvotro:()=>{const e=$('#pvx'),v=e.value.trim();if(!v)return;const r=leer(v,{titulos:titulos(),precio}).items;
   if(r.length)r.forEach(i=>sumar(visible(i.d),i.p,i.de,i.q,i.pz));else sumar(v[0].toUpperCase()+v.slice(1),null,'');
   e.value='';e.blur();verTrat();$('#pvtl').scrollIntoView({block:'start'})},
  pvpago:el=>{if(el.dataset.k==='con'){D.cuotas=0;D.anticipo=0}else if(!D.cuotas)D.cuotas=3;paso3()},
  pvant:el=>{D.anticipo=+el.dataset.v;paso3()},pvcuo:el=>{D.cuotas=+el.dataset.v;paso3()},
  pvjuntar:()=>{D.junta=!D.junta;pantPdf()},
  pvmas:()=>{$('#pvis').insertAdjacentHTML('beforeend',fila({}));$('#pvis').lastElementChild.querySelector('input').focus()},
  pvquita:el=>{el.closest('.pvi').remove();tomar();suma()},
  pvficha:el=>{atar(el.dataset.p);D.pac=S.perfiles[D.pid]?.nombre||D.pac;$('#pvp').value=D.pac;verFichas()},
  pvsinf:()=>{atar('');D.nof=1;verFichas()},
  pvcorregir:()=>paso2(),
  pvmandar:async el=>{if(!arch)return;const f=new File([arch.b],arch.n,{type:'application/pdf'});
   if(TACTIL&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});usado();return}catch(e){if(e?.name==='AbortError')return;console.error(e)}}
   el.disabled=true;if(await bajar(arch.n,arch.b)){usado();toast('PDF descargado')}el.disabled=false},
  pvguardar:async el=>{const pid=D.pid;if(!S.perfiles[pid]||D.guardado)return;el.disabled=true;
   const x={fecha:D.fecha,items:[...finales().map(i=>({d:i.d+(i.pz?' pieza '+i.pz:'')+(i.q>1?` (${i.q} × ${money(i.p)})`:''),p:i.q*i.p})),...(desc()?[{d:'Descuento'+(D.descTipo==='%'?` ${String(D.desc).replace('.',',')}%`:''),p:-desc()}]:[])],total:tot(),anticipo:D.anticipo,cuotas:D.cuotas,valido:D.valido,notas:D.notas,estado:'enviado',creado:Date.now()},de=D;
   if(await guardar(()=>db().collection(`historia/${pid}/presup`).doc(de.id).set(x),'Guardado: ya lo ve el paciente')){de.guardado=1;usado();el.textContent='✓ Guardado en la ficha';audit('Creó','Presupuesto',pid,money(x.total))}else el.disabled=false}
 });
 const nuevo=()=>({pac:'',pid:'',con:{dni:'',tel:'',mail:'',cob:''},items:[],cuotas:0,anticipo:0,desc:0,descTipo:'%',num:String(ultimo()+1).padStart(4,'0'),valido:30,notas:'',ar:{},lab:{},edPct:'',id:uid8(),fecha:today()});
 const listo=()=>{if(!tot())return toast('El total está en cero. Revisá los precios.');if(D.anticipo>tot())return toast('El anticipo es más grande que el total.');
  if(D.guardado){D.guardado=0;D.id=uid8()}pantPdf()};
 Object.assign(F,{
  pvquien:()=>{const v=$('#pvq').value.trim();if(!v)return toast('Elegí un paciente o escribí el nombre.');D.pac=v.replace(/(^|\s)\p{L}/gu,c=>c.toUpperCase());D.nof=1;atar('');paso2()},
  pvque:()=>{if(!D.items.length)return toast('Tocá al menos un tratamiento.');const f=D.items.find(i=>i.p==null);
   if(f){toast('Falta el valor de '+f.d+'.');[...$('#pvtl').querySelectorAll('input')].find(e=>e.dataset.d===f.d)?.focus();return}
   if(!tot())return toast('El total está en cero. Revisá los precios.');listo()},
  pvpagar:()=>listo(),
  pvver:()=>{tomar();if(!D.items.length)return toast('Agregá al menos un tratamiento.');listo()}
 })}
const boton=()=>`<div class="agw"><button class="agb pv" data-a="pvabrir"><span class="b3i" aria-hidden="true" style="font-size:24px">📄</span><span class="b3t"><b>Presupuesto rápido</b><small>Tocás los tratamientos y sale el PDF</small></span><span class="b3c" aria-hidden="true">+</span></button></div>`;
window.PRES={leer,separarOrto,pdf,iniciar,boton,letra:{bytes,mide,cortar}};
})();

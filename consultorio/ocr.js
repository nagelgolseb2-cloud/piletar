/* Lee el texto de la foto de una factura, en el mismo celular (sin mandar la foto a ningún servicio).
   Usa Tesseract (código abierto, licencia Apache 2.0), guardado en la carpeta ocr/. Se descarga solo la primera vez que se usa. */
(()=>{
let cargando=null;
const cargar=()=>cargando||(cargando=new Promise((ok,mal)=>{const s=document.createElement('script');s.src='ocr/tesseract.min.js';s.onload=ok;s.onerror=()=>{cargando=null;mal(new Error('No se pudo cargar el lector'))};document.head.append(s)}));
// achica la foto y la pasa a gris con más contraste: se lee mejor y más rápido
async function preparar(file){const img=await createImageBitmap(file).catch(()=>null);if(!img)return file;
 const k=Math.min(1,2200/Math.max(img.width,img.height)),cv=document.createElement('canvas');cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);
 const x=cv.getContext('2d');x.filter='grayscale(1) contrast(1.35)';x.drawImage(img,0,0,cv.width,cv.height);return new Promise(r=>cv.toBlob(b=>r(b||file),'image/png'))}
window.leerFactura=async(file,progreso)=>{await cargar();const im=await preparar(file);
 const w=await Tesseract.createWorker('spa',1,{workerPath:'ocr/worker.min.js',corePath:'ocr/core',langPath:'ocr/lang',gzip:true,workerBlobURL:false,
  logger:m=>{if(m.status==='recognizing text'&&progreso)progreso(m.progress)}});
 try{await w.setParameters({tessedit_pageseg_mode:'4',preserve_interword_spaces:'1'});const r=await w.recognize(im);return r.data.text||''}finally{w.terminate()}};
})();

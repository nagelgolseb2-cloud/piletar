#!/usr/bin/env python3
"""Genera la versión del consultorio (GitHub Pages + Supabase) a partir de la app de prueba.

    python3 odontologia/build_web.py

Lee odontologia/index.html y escribe consultorio/index.html. Así las dos versiones
comparten todas las funciones: cada cambio se hace en odontologia/index.html y se corre esto.
"""
import pathlib, re, sys

raiz = pathlib.Path(__file__).resolve().parent.parent
s = (raiz / 'odontologia' / 'index.html').read_text(encoding='utf-8')

def rep(viejo, nuevo, n=1):
    global s
    c = s.count(viejo)
    if c != n:
        sys.exit(f'No encontré (o encontré {c} veces) este texto:\n{viejo[:120]}')
    s = s.replace(viejo, nuevo)

# 1. cabecera: instalable en el celular + conector de Supabase antes de la app
rep('<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
    '<meta name="theme-color" content="#3b3fd8">\n'
    '<link rel="manifest" href="manifest.webmanifest">\n'
    '<link rel="icon" href="icono-192.png">\n'
    '<link rel="apple-touch-icon" href="icono-180.png">\n'
    '<meta name="apple-mobile-web-app-capable" content="yes">\n'
    '<meta name="mobile-web-app-capable" content="yes">\n'
    '<meta name="apple-mobile-web-app-title" content="Consultorio">')
rep('<div id="modal"></div>\n<script>',
    '<div id="modal"></div>\n<script src="config.js"></script>\n<script src="supabase.js"></script>\n'
    '<script src="qrcode.js"></script>\n<script src="supa.js"></script>\n<script>')

# 2. imágenes privadas con enlace firmado
rep("const blob=id=>'/_blob/'+encodeURIComponent(id);", "const blob=id=>window.__blob(id);")
# 3. cada archivo se guarda en la carpeta del paciente al que pertenece
rep("assets.upload(await achicar(file))", "assets.upload(await achicar(file),{folder:(isStaff()&&role()==='od'&&S.pid)||S.uid})")

# 4. textos que hablaban de Claude
s = re.sub(r'<h2>Cómo probarla con otra persona</h2><div class="note sm">.*?</div>`;',
           lambda m: '<h2>Invitar pacientes</h2><div class="card"><p class="sm mute" style="margin-top:0">Pasale este enlace al paciente por WhatsApp o mostrale el código QR en el consultorio. Entra con su DNI y una contraseña que elige la primera vez.</p>'
           '<p style="word-break:break-all"><b>${esc(window.__supa.url())}</b></p><div id="qrbox" class="qrbox">${qrSvg(window.__supa.url())}</div>'
           '<div class="row" style="margin-top:10px"><button class="btn s" data-a="qrpng">Descargar QR para imprimir</button><a class="btn s alt" href="${esc(waLink(\'\',\'Hola! Este es el enlace del consultorio para sacar turnos y ver tus tratamientos: \'+window.__supa.url()))}" target="_blank" rel="noopener">Mandar por WhatsApp</a><button class="btn s line" data-a="copiarurl">Copiar enlace</button></div></div>'
           '<h2>Tu sesión</h2><div class="card"><button class="btn line" data-a="salir">Cerrar sesión</button></div>`;', s, count=1, flags=re.S)
if 'Invitar pacientes' not in s:
    sys.exit('No encontré el bloque "Cómo probarla con otra persona"')
rep("Abrí este enlace con tu cuenta de Claude. Si no ves tus datos, pedile al consultorio que te invite.",
    "Falta configurar la conexión. Revisá config.js (ver la guía).")
rep("Con tu acceso actual solo podés mirar. Pedile al consultorio que te invite como Editor para sacar turnos.",
    "Con tu acceso actual solo podés mirar.")

# 5. cerrar sesión para el paciente y DNI precargado
rep("function vPacFicha(){return `<h1>Mi ficha</h1>${S.me?'':'<p class=\"mute\">Completala una sola vez. La odontóloga la ve antes de atenderte.</p>'}`+fichaForm(S.me)}",
    "function vPacFicha(){return `<h1>Mi ficha</h1>${S.me?'':'<p class=\"mute\">Completala una sola vez. La odontóloga la ve antes de atenderte.</p>'}`+fichaForm(S.me)+`<h2>Tu sesión</h2><div class=\"card\"><p class=\"sm mute\" style=\"margin-top:0\">Para agregar la app a la pantalla de inicio: en Android tocá ⋮ y \"Instalar app\"; en iPhone tocá Compartir y \"Agregar a inicio\".</p><button class=\"btn line\" data-a=\"salir\">Cerrar sesión</button></div>`}")
rep("""<input id="fd" name="dni" required inputmode="numeric" value="${v('dni')}">""",
    """<input id="fd" name="dni" required inputmode="numeric" value="${v('dni',window.__supa.dni())}">""")

# 6. acciones nuevas: QR, copiar enlace, salir
rep(" mcond:()=>mCond(),",
    """ mcond:()=>mCond(),
 salir:el=>{if(!el.dataset.armed){el.dataset.armed=1;el.textContent='Tocá de nuevo para salir';setTimeout(()=>{if(el.isConnected){delete el.dataset.armed;el.textContent='Cerrar sesión'}},3500);return}window.__supa.salir()},
 copiarurl:async()=>{try{await navigator.clipboard.writeText(window.__supa.url());toast('Enlace copiado')}catch(e){toast(window.__supa.url())}},
 qrpng:async()=>{const b=await qrPng(window.__supa.url());if(b&&await bajar('qr-consultorio.png',b))toast('QR listo para imprimir')},""")
rep("function mCons(){", """function qrSvg(u){try{const q=qrcode(0,'M');q.addData(u);q.make();return q.createSvgTag({cellSize:6,margin:2,scalable:true})}catch(e){return ''}}
async function qrPng(u){const q=qrcode(0,'M');q.addData(u);q.make();const n=q.getModuleCount(),W=1200,cv=document.createElement('canvas');cv.width=W;cv.height=1500;const x=cv.getContext('2d');
 x.fillStyle='#fff';x.fillRect(0,0,W,1500);x.fillStyle='#3b3fd8';x.fillRect(0,0,W,230);x.fillStyle='#fff';x.textAlign='center';x.font='800 74px Figtree,sans-serif';x.fillText(cfg().nombre||'Consultorio',W/2,140);
 const m=Math.floor(900/(n+4)),o=(W-m*n)/2,top=300;x.fillStyle='#111';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))x.fillRect(o+c*m,top+r*m,m,m);
 x.fillStyle='#1b1830';x.font='700 54px Figtree,sans-serif';x.fillText('Sacá tu turno desde el celular',W/2,top+m*n+110);x.font='500 38px Figtree,sans-serif';x.fillStyle='#5d5872';x.fillText('Escaneá el código con la cámara',W/2,top+m*n+175);
 x.fillStyle='#5a4500';x.font='700 38px Figtree,sans-serif';x.fillText('No atiendo por obras sociales',W/2,top+m*n+250);
 return new Promise(r=>cv.toBlob(r,'image/png'))}
function mCons(){""")

# 7. estilos de la pantalla de ingreso y del QR
rep("</style>", """#login{position:fixed;inset:0;z-index:100;background:var(--bg);overflow:auto}#login[hidden]{display:none}
.lg{max-width:440px;margin:0 auto;padding:0 18px 40px}.lgh{display:flex;align-items:center;gap:12px;background:var(--br);color:#fff;margin:0 -18px 22px;padding:28px 22px;border-radius:0 0 26px 26px}
.lgh b{display:block;font-size:22px}.lgh small{opacity:.85}.lgs{display:flex;background:var(--soft);border-radius:14px;padding:4px;margin-bottom:14px}.lgs button{flex:1;border:0;background:none;color:var(--ink);font:700 15px Figtree,sans-serif;min-height:46px;border-radius:11px;cursor:pointer}
.lgs button[aria-selected=true]{background:var(--br);color:#fff}.lg label{display:block;font-weight:600;font-size:15px;margin:14px 0 6px}.lg input{width:100%;font-size:18px}
.lgb{display:block;width:100%;margin-top:14px;min-height:54px;border:0;border-radius:14px;background:var(--br);color:#fff;font:800 18px Figtree,sans-serif;cursor:pointer}.lgb.alt{background:var(--soft);color:var(--ink)}.lgb:disabled{opacity:.6}
.lgm{background:light-dark(#fff0ec,#3a1d16);color:light-dark(#9a2a12,#ffb4a3);border-radius:12px;padding:10px 12px;margin:14px 0 0;font-size:15px}.lgn{font-size:13px;color:var(--mute);margin-top:16px}
.qrbox{width:220px;max-width:100%;background:#fff;padding:8px;border-radius:12px}.qrbox svg{display:block;width:100%;height:auto}
</style>""")

(raiz / 'consultorio' / 'index.html').write_text(s, encoding='utf-8')
print('consultorio/index.html generado')

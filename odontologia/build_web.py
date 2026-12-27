#!/usr/bin/env python3
"""Genera la versión del consultorio (GitHub Pages + Supabase) a partir de la app de prueba.

    python3 odontologia/build_web.py                      # consultorio de Natalia (carpeta consultorio/)
    python3 odontologia/build_web.py clientes/perez.json  # otro odontólogo (su propia carpeta)
    python3 odontologia/build_web.py --todos              # todos los de clientes/*.json

Lee odontologia/index.html y escribe <carpeta>/index.html. Así todas las versiones
comparten las mismas funciones: cada cambio se hace en odontologia/index.html y se corre esto.
"""
import json, pathlib, re, shutil, sys

raiz = pathlib.Path(__file__).resolve().parent.parent
BASE = (raiz / 'odontologia' / 'index.html').read_text(encoding='utf-8')
s = BASE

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
    '<script src="qrcode.js"></script>\n<script src="supa.js"></script>\n<script src="ocr.js" defer></script>\n<script>')

# 1b. en la versión real cada uno ve solo lo suyo: sin el selector Odontóloga / Paciente
rep("const role=()=>isStaff()&&S.role!=='pac'?'od':'pac';", "const role=()=>isStaff()?'od':'pac';")
rep(" $('#sw').hidden=!isStaff();", " $('#sw').hidden=true;")

# 2. imágenes privadas con enlace firmado
rep("const blob=id=>'/_blob/'+encodeURIComponent(id);", "const blob=id=>window.__blob(id);")
# 3. cada archivo se guarda en la carpeta del paciente al que pertenece
rep("assets.upload(await achicar(file))", "assets.upload(await achicar(file),{folder:(isStaff()&&role()==='od'&&S.pid)||S.uid})")

# 4. textos que hablaban de Claude
s = re.sub(r'<h2>Cómo probarla con otra persona</h2><div class="note sm">.*?</div>`;',
           lambda m: '<h2>Invitar pacientes</h2><div class="card"><p class="sm mute" style="margin-top:0">Pasale este enlace al paciente por WhatsApp o mostrale el código QR en el consultorio. Entra con su DNI y una contraseña que elige la primera vez.</p>'
           '<p style="word-break:break-all"><b>${esc(window.__supa.url())}</b></p><div id="qrbox" class="qrbox">${qrSvg(window.__supa.url())}</div>'
           '<div class="row" style="margin-top:10px"><button class="btn s" data-a="qrpng">Descargar QR para imprimir</button><a class="btn s alt" href="${esc(waLink(\'\',\'Hola! Este es el enlace del consultorio para sacar turnos y ver tus tratamientos: \'+window.__supa.url()))}" target="_blank" rel="noopener">Mandar por WhatsApp</a><button class="btn s line" data-a="copiarurl">Copiar enlace</button></div></div>'
           '<h2>Avisos en este celular</h2><div class="card">${avisosCard()}</div>'
           '<h2>Tu sesión</h2><div class="card"><button class="btn line" data-a="salir">Cerrar sesión</button></div>`;', s, count=1, flags=re.S)
if 'Invitar pacientes' not in s:
    sys.exit('No encontré el bloque "Cómo probarla con otra persona"')
rep("Abrí este enlace con tu cuenta de Claude. Si no ves tus datos, pedile al consultorio que te invite.",
    "Falta configurar la conexión. Revisá config.js (ver la guía).")
rep("Con tu acceso actual solo podés mirar. Pedile al consultorio que te invite como Editor para sacar turnos.",
    "Con tu acceso actual solo podés mirar.")

# 5. cerrar sesión para el paciente y DNI precargado
rep("function vPacFicha(){return `<h1>Mi ficha</h1>${S.me?'':'<p class=\"mute\">Completala una sola vez. La odontóloga la ve antes de atenderte.</p>'}`+fichaForm(S.me)}",
    "function vPacFicha(){return `<h1>Mi ficha</h1>${S.me?'':'<p class=\"mute\">Completala una sola vez. La odontóloga la ve antes de atenderte.</p>'}`+fichaForm(S.me)+`<h2>Avisos en este celular</h2><div class=\"card\">${avisosCard()}</div><h2>Tu sesión</h2><div class=\"card\"><p class=\"sm mute\" style=\"margin-top:0\">Para agregar la app a la pantalla de inicio: en Android tocá ⋮ y \"Instalar app\"; en iPhone tocá Compartir y \"Agregar a inicio\".</p><button class=\"btn line\" data-a=\"salir\">Cerrar sesión</button></div>`}")
rep("""<input id="fd" name="dni" required inputmode="numeric" value="${v('dni')}">""",
    """<input id="fd" name="dni" required inputmode="numeric" value="${v('dni',window.__supa.dni())}">""")

# 6. acciones nuevas: QR, copiar enlace, salir
rep(" mcond:()=>mCond(),",
    """ mcond:()=>mCond(),
 salir:el=>{if(!el.dataset.armed){el.dataset.armed=1;el.textContent='Tocá de nuevo para salir';setTimeout(()=>{if(el.isConnected){delete el.dataset.armed;el.textContent='Cerrar sesión'}},3500);return}window.__supa.salir()},
 pushon:async()=>{let r='err';try{r=await window.__supa.push.activar()}catch(e){}toast(r==='granted'?'Avisos activados ✅':r==='denied'?'Los avisos quedaron bloqueados':'No se pudieron activar los avisos');render()},
 pushtest:async()=>{try{const n=await window.__supa.push.probar();toast(n?'Aviso enviado: te llega en unos segundos':'Este celular no está anotado: activá los avisos')}catch(e){toast('No se pudo mandar el aviso')}},
 copiarurl:async()=>{try{await navigator.clipboard.writeText(window.__supa.url());toast('Enlace copiado')}catch(e){toast(window.__supa.url())}},
 qrpng:async()=>{const b=await qrPng(window.__supa.url());if(b&&await bajar('qr-consultorio.png',b))toast('QR listo para imprimir')},""")
rep("function mCons(){", """function avisosCard(){const e=window.__supa.push.estado(),p='<p class="sm" style="margin-top:0">';
 return e==='granted'?p+'✅ Los avisos están activados: te llega una notificación con sonido aunque la app esté cerrada.</p><button class="btn s line" data-a="pushtest">Mandar un aviso de prueba</button>'
 :e==='denied'?p+'🔕 Los avisos están bloqueados en este celular. Para activarlos: tocá el candado 🔒 al lado de la dirección, después <b>Permisos</b> → <b>Notificaciones</b> → <b>Permitir</b>.</p>'
 :e==='ios'?p+'En iPhone, primero agregá la app a la pantalla de inicio (Compartir → "Agregar a inicio") y abrila desde ese ícono.</p>'
 :e==='no'?p+'Este navegador no permite avisos. Abrí la app con Chrome.</p>'
 :p+'Recibí una notificación con sonido aunque la app esté cerrada: turnos, mensajes y novedades.</p><button class="btn s" data-a="pushon">🔔 Activar avisos</button>'}
function qrSvg(u){try{const q=qrcode(0,'M');q.addData(u);q.make();return q.createSvgTag({cellSize:6,margin:2,scalable:true})}catch(e){return ''}}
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
#pushc{position:fixed;left:12px;right:12px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:90;max-width:520px;margin:0 auto;background:light-dark(#fff,#24203a);color:var(--ink);border:2px solid var(--br);border-radius:18px;padding:14px;box-shadow:0 10px 30px rgba(0,0,0,.25)}
#pushc p{margin:0 0 10px;font-size:15px;line-height:1.35}#pushc b{display:block;font-size:17px;margin-bottom:2px}#pushc div{display:flex;gap:8px}#pushc button{flex:1;min-height:46px;border:0;border-radius:12px;font:800 15px Figtree,sans-serif;cursor:pointer;background:var(--br);color:#fff}#pushc button[data-k=no]{background:var(--soft);color:var(--ink)}
.qrbox{width:220px;max-width:100%;background:#fff;padding:8px;border-radius:12px}.qrbox svg{display:block;width:100%;height:auto}
</style>""")

WEB = s  # versión web con los datos de Natalia
COMUNES = ['supa.js', 'supabase.js', 'qrcode.js', 'sw.js', 'supabase.sql', 'titular.sql', 'push.sql', 'avisar.ts', 'ocr.js']

def generar(c):
    """c: datos del cliente (ver clientes/ejemplo.json)."""
    destino = raiz / c['carpeta']
    destino.mkdir(parents=True, exist_ok=True)
    nombre, titular = c['nombre'], c['titular']
    t = WEB.replace('Od. Natalia Sanesi', nombre).replace("titular:'Natalia Sanesi'", "titular:" + json.dumps(titular))
    if c.get('genero', 'f') == 'm':
        for a, b in [('La odontóloga', 'El odontólogo'), ('la odontóloga', 'el odontólogo'), ('Odontóloga', 'Odontólogo')]:
            t = t.replace(a, b)
    color = c.get('color')
    if color:
        t = t.replace('--br:#3b3fd8', '--br:' + color)
    (destino / 'index.html').write_text(t, encoding='utf-8')
    if destino != raiz / 'consultorio':
        for f in COMUNES + ['icono-180.png', 'icono-192.png', 'icono-512.png']:
            shutil.copy(raiz / 'consultorio' / f, destino / f)
        shutil.copytree(raiz / 'consultorio' / 'ocr', destino / 'ocr', dirs_exist_ok=True)
        g = (raiz / 'consultorio' / 'GUIA.md').read_text(encoding='utf-8').replace('Natalia', c['titular'].split()[0]).replace('/piletar/consultorio/', '/piletar/' + c['carpeta'] + '/')
        (destino / 'GUIA.md').write_text(g, encoding='utf-8')
    (destino / 'config.js').write_text(
        '/* Datos de conexión con Supabase de este consultorio (Project Settings → API Keys).\n'
        '   La clave pública (publishable / anon public) va dentro de la página: no es secreta. */\n'
        'window.CONSULTORIO = ' + json.dumps({
            'SUPABASE_URL': c.get('supabase_url') or 'https://TU-PROYECTO.supabase.co',
            'SUPABASE_ANON_KEY': c.get('supabase_key') or 'PEGAR-ACA-LA-CLAVE-PUBLICA',
            'NOMBRE': nombre,
            'DOMINIO_PACIENTES': 'pacientes.consultorio.app'}, ensure_ascii=False, indent=2) + ';\n', encoding='utf-8')
    (destino / 'manifest.webmanifest').write_text(json.dumps({
        'name': nombre + ' · Consultorio', 'short_name': c.get('corto') or 'Consultorio',
        'description': 'Turnos, tratamientos y pagos del consultorio', 'start_url': './', 'scope': './',
        'display': 'standalone', 'background_color': color or '#3b3fd8', 'theme_color': color or '#3b3fd8', 'lang': 'es-AR',
        'icons': [{'src': 'icono-192.png', 'sizes': '192x192', 'type': 'image/png'},
                  {'src': 'icono-512.png', 'sizes': '512x512', 'type': 'image/png'},
                  {'src': 'icono-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]},
        ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f"{c['carpeta']}/ generado para {nombre}")

def leer(p):
    c = json.loads(pathlib.Path(p).read_text(encoding='utf-8'))
    if not re.fullmatch(r'[a-z0-9-]+', c.get('carpeta', '')) or c['carpeta'] in ('odontologia', 'clientes', 'img', 'presentacion'):
        sys.exit(f'{p}: "carpeta" tiene que ser un nombre corto en minúsculas, sin espacios (ej.: od-perez)')
    return c

args = sys.argv[1:]
if not args:
    generar(leer(raiz / 'clientes' / 'sanesi.json'))
elif args == ['--todos']:
    for p in sorted((raiz / 'clientes').glob('*.json')):
        if p.name != 'ejemplo.json':
            generar(leer(p))
else:
    for p in args:
        generar(leer(p))

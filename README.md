# Tu Obra

Todo para tu obra, en un solo lugar.

Prototipo web de Tu Obra (antes PiletAR). La app se organiza en solapas y va a ir sumando más rubros de la construcción:

- **Tu Pileta**: revestimientos (símil Bali, travertino, venecitas), colocación y pileta desde cero.
- **Tu Cocina**: mesadas de mármol y granito.
- **Tu Casa**: pisos y porcelanatos.
- **Tu Baño**: vanitory, piso y paredes.
- **Tu Patio**: pisos exteriores y bordes en piedra.

El cliente elige los productos, carga las medidas y pide presupuesto a casas de venta y a profesionales de su zona. Los profesionales tienen su propio panel con paquetes de contactos que reciben pedidos por turnos.

## Anisa

En `anisa/` está el folleto interactivo de Anisa: galería de fotos por producto, consejos y contacto por WhatsApp. No depende de Tu Obra. Los productos y el teléfono se cambian en `anisa/productos.js`. Publicado, queda en `/anisa/`.

## Grupo A

En `grupoa/` está el folleto interactivo de productos de Grupo A, independiente del de Anisa. Los productos, el WhatsApp y la dirección pública se cambian en `grupoa/productos.js`. `grupoa/p/<id>.html` es el enlace para mandar un producto suelto, con su foto en la vista previa.

## Cómo verla

Abrí `index.html` en el navegador, o publicala con GitHub Pages (Settings → Pages → rama `main`, carpeta raíz).

## Estado

Prototipo: los datos se guardan en el navegador de cada persona. Para usarla en serio falta un servidor con base de datos, ingreso con WhatsApp y el envío real de mensajes.

## Colocadores

`colocadores/` abre Tu Obra solo en el pedido de mano de obra, sin productos (vista `#colocadores` de `index.html`). Acepta `?a=Anisa&t=Símil Bali&m=71`: quién manda el enlace, material y m². El pedido va por WhatsApp al número de `REFWA`.

// Ajustes de la tienda y de la página de constructores. El WhatsApp y los showrooms salen de productos.js.

// Píxel de Meta: pegá acá el número (solo cifras). Vacío: no se carga ni se mide nada.
// Eventos que manda: PageView, ViewContent (abre un producto), AddToCart (lo agrega), InitiateCheckout (abre su pedido),
// Contact (consulta suelta) y Lead (manda el pedido o el cómputo; content_category dice 'tienda' o 'constructores').
const PIXEL='1013857031477278';

// Precios en pesos por unidad de venta (m², metro o unidad), por producto. Ej.: {a12:31500, eq40:250000}.
// El que no tiene precio muestra "Precio por WhatsApp".
const PRECIOS={};

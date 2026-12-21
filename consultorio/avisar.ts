// @ts-nocheck
// Función "avisar" de Supabase (Edge Functions): manda las notificaciones al celular.
// Se pega tal cual en Supabase → Edge Functions → Deploy a new function → Via Editor (ver la guía).
// No guarda nada ni lee la base: recibe los avisos ya armados desde la base de datos (push.sql).

const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const txt = (s: string) => new TextEncoder().encode(s);
const unir = (...ps: Uint8Array[]) => { const r = new Uint8Array(ps.reduce((a, p) => a + p.length, 0)); let i = 0; for (const p of ps) { r.set(p, i); i += p.length; } return r; };

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, largo: number) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, largo * 8));
}

// Cifrado del mensaje (RFC 8291, aes128gcm)
export async function cifrar(datos: Uint8Array, p256dh: string, auth: string) {
  const uaPub = deB64u(p256dh), secreto = deB64u(auth);
  const efimera = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", efimera.publicKey));
  const ua = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const compartido = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: ua }, efimera.privateKey, 256));
  const ikm = await hkdf(secreto, compartido, unir(txt("WebPush: info\0"), uaPub, asPub), 32);
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, txt("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(sal, ikm, txt("Content-Encoding: nonce\0"), 12);
  const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, unir(datos, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return unir(sal, rs, new Uint8Array([asPub.length]), asPub, cifrado);
}

// Firma VAPID (RFC 8292)
export async function vapid(endpoint: string, pub: string, priv: JsonWebKey, sub: string) {
  const aud = new URL(endpoint).origin;
  const h = b64u(txt(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const c = b64u(txt(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: /^(mailto:|https:)/.test(sub) ? sub : "https://github.io" })));
  const k = await crypto.subtle.importKey("jwk", { ...priv, key_ops: ["sign"], ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const firma = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, txt(h + "." + c)));
  return `vapid t=${h}.${c}.${b64u(firma)}, k=${pub}`;
}

// Solo a los servicios de avisos de los navegadores (Chrome/Android, Firefox, Safari/iPhone, Edge)
const permitido = (u: string) => /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|mozilla\.com|mozaws\.net|push\.apple\.com|notify\.windows\.com)\//i.test(u || "");

export async function enviar(e: any, v: any) {
  const ep = e?.sub?.endpoint;
  if (!permitido(ep) || !e.sub.keys?.p256dh || !e.sub.keys?.auth) return { ok: false, motivo: "destino" };
  const datos = txt(JSON.stringify({ t: String(e.t || "Consultorio").slice(0, 120), b: String(e.b || "").slice(0, 400), tag: e.tag || undefined }));
  const cuerpo = await cifrar(datos, e.sub.keys.p256dh, e.sub.keys.auth);
  const r = await fetch(ep, { method: "POST", body: cuerpo, headers: {
    Authorization: await vapid(ep, v.pub, v.priv, v.sub || ""),
    "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high" } });
  return { ok: r.ok, estado: r.status };
}

if (typeof Deno !== "undefined") Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  try {
    const { envios, vapid: v } = await req.json();
    if (!Array.isArray(envios) || !v?.pub || !v?.priv) return Response.json({ error: "faltan datos" }, { status: 400 });
    const r = await Promise.all(envios.slice(0, 200).map((e: any) => enviar(e, v).catch((x) => ({ ok: false, motivo: String(x) }))));
    return Response.json(r);
  } catch (x) {
    return Response.json({ error: String(x) }, { status: 400 });
  }
});

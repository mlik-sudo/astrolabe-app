// Garde une copie de l'app. Avec le réseau, la dernière version passe d'abord ; sans réseau ou après 3 s, la copie prend le relais.
const COPY = "copie-astro11-a3397507f7", FILES = ["./", "manifest.webmanifest", "icone-180.png", "icone-192.png", "icone-512.png", "polices/cinzel-latin-wght-normal.woff2", "polices/cormorant-garamond-latin-wght-normal.woff2", "polices/inter-latin-ext-wght-normal.woff2", "polices/inter-latin-wght-normal.woff2", "polices/jetbrains-mono-latin-ext-wght-normal.woff2", "polices/jetbrains-mono-latin-wght-normal.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(COPY).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith("copie-astro11-") && k !== COPY).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Les voix ont leur propre réserve, conservée d'une version à l'autre. L'iPhone les demande par morceaux.
async function voice(req) {
  const hit = await (await caches.open("voix-astro11")).match(req.url);
  if (!hit) return fetch(req);
  const ask = /bytes=(\d+)-(\d*)/.exec(req.headers.get("range") || "");
  if (!ask) return hit;
  const blob = await hit.blob(), from = Number(ask[1]), to = Math.min(ask[2] ? Number(ask[2]) : blob.size - 1, blob.size - 1);
  if (from >= blob.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${blob.size}` } });
  return new Response(blob.slice(from, to + 1), { status: 206, headers: {
    "Content-Type": "audio/mpeg", "Accept-Ranges": "bytes", "Content-Length": String(to - from + 1), "Content-Range": `bytes ${from}-${to}/${blob.size}`
  } });
}
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.includes("/voix/")) return e.respondWith(voice(e.request));
  // Lecteur de feuille : gardé dès qu'il a servi une fois
  if (/\/lecture\/.+\.mjs$/.test(new URL(e.request.url).pathname)) return e.respondWith(caches.open(COPY).then(async c => {
    const hit = await c.match(e.request.url);
    if (hit) return hit;
    const rep = await fetch(e.request);
    if (rep.ok) await c.put(e.request.url, rep.clone()).catch(() => {});
    return rep;
  }));
  if (e.request.mode !== "navigate") return e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));
  const live = fetch(e.request);
  const kept = () => caches.match("./");
  e.respondWith(Promise.race([live, new Promise((_, no) => setTimeout(no, 3000))]).catch(async () => (await kept()) || live));
});

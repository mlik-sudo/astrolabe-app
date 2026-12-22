// Garde une copie de l'app. Avec le réseau, la dernière version passe d'abord ; sans réseau ou après 3 s, la copie prend le relais.
const COPY = "copie-astro7-6b067fc4ca", FILES = ["./", "manifest.webmanifest", "icone-180.png", "icone-192.png", "icone-512.png", "polices/inter-latin-wght-normal.woff2", "polices/inter-latin-ext-wght-normal.woff2", "polices/jetbrains-mono-latin-wght-normal.woff2", "polices/jetbrains-mono-latin-ext-wght-normal.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(COPY).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith("copie-astro7-") && k !== COPY).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode !== "navigate") return e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));
  const live = fetch(e.request);
  const kept = () => caches.match("./");
  e.respondWith(Promise.race([live, new Promise((_, no) => setTimeout(no, 3000))]).catch(async () => (await kept()) || live));
});

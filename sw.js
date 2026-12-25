// Page de choix des versions. Ne s'occupe jamais des dossiers des versions : chacune a son propre gardien.
const COPY = "accueil-6ea98d6dcc", FILES = ["./", "manifest.webmanifest", "icone-180.png", "icone-192.png", "icone-512.png", "v12/icone-192.png", "v11/icone-192.png", "v10/icone-192.png", "v9.1/icone-192.png", "v9/icone-192.png", "v8.2/icone-192.png", "v7/icone-192.png"];
const ICI = new URL("./", location.href).pathname;
self.addEventListener("install", e => e.waitUntil(caches.open(COPY).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
// Retire les anciennes copies de l'adresse commune, jamais celles d'une version ni les journées saisies
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k !== COPY && (k.startsWith("accueil-") || k === "voix-astrolabe" || /^astrolabe-[0-9a-f]{10}$/.test(k))).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith(ICI)) return;
  const reste = u.pathname.slice(ICI.length);
  if (e.request.mode === "navigate" ? reste !== "" && reste !== "index.html" : !FILES.includes(reste)) return;
  const live = fetch(e.request), kept = async () => (await caches.open(COPY)).match(e.request.mode === "navigate" ? "./" : e.request);
  e.respondWith(Promise.race([live, new Promise((_, no) => setTimeout(no, 3000))]).catch(async () => (await kept()) || live));
});

/* ASTROLABE · LECTURE · ENTRÉE
   const { lireFeuille } = await import("./lecture/lecteur.mjs");
   const brut = await lireFeuille(fichier, { programme, nomsConnus, progres });
   « brut » a la forme attendue par dayFromSheet. La photo et le PDF ne quittent jamais l'appareil. */
import { comprendre, reperes } from "./feuille.mjs";
import { motsDuPdf, pageEnImage } from "./pdf.mjs";

const ICI = new URL("./", import.meta.url), RESERVE = "lecture-astrolabe-1"; // changer le numéro si un modèle change
const PIECES = { wasm: ["moteur/ort-wasm-simd-threaded.wasm", 14.8], trouver: ["modeles/trouver.onnx", 5], lire: ["modeles/lire.onnx", 6.2] };
const COTE_MAX = 3600; // assez pour lire, sans saturer la mémoire du téléphone
const erreur = m => Object.assign(new Error(m), { code: "sheet" });

let ouvrier = null, file = Promise.resolve();

// Le moteur est téléchargé une seule fois (environ 15 Mo), puis marche sans réseau
async function piece(chemin, avance) {
  const url = new URL(chemin, ICI).href, reserve = await caches.open(RESERVE).catch(() => null), garde = await reserve?.match(url);
  if (garde) { avance(1); return garde.arrayBuffer(); }
  const rep = await fetch(url).catch(() => null);
  if (!rep?.ok) throw erreur("La première lecture a besoin du réseau, pour télécharger le lecteur. Ensuite, elle marche hors ligne.");
  const blocs = [], flux = rep.body.getReader();
  let n = 0;
  for (;;) { const { done, value } = await flux.read(); if (done) break; blocs.push(value); n += value.length; avance(n); }
  const tout = new Blob(blocs);
  await reserve?.put(url, new Response(tout)).catch(() => {}); // réserve pleine : on lira quand même
  avance(1);
  return tout.arrayBuffer();
}

async function demarrer(progres) {
  if (ouvrier) return ouvrier;
  const cles = Object.keys(PIECES), total = cles.reduce((s, k) => s + PIECES[k][1], 0), fait = {};
  const [alphabet, ...pieces] = await Promise.all([
    piece("modeles/alphabet.json", () => {}).then(b => JSON.parse(new TextDecoder().decode(b))),
    ...cles.map(k => piece(PIECES[k][0], n => {
      fait[k] = n === 1 ? PIECES[k][1] : Math.min(PIECES[k][1], n / 1e6);
      progres({ etape: "preparer", p: Object.values(fait).reduce((s, x) => s + x, 0) / total });
    }))
  ]);
  const w = new Worker(new URL("ouvrier.mjs", ICI), { type: "module" });
  await demander(w, { type: "charger", alphabet, ...Object.fromEntries(cles.map((k, i) => [k, pieces[i]])) }, pieces, "pret");
  return ouvrier = w;
}

function demander(w, message, transfert, attendu, avance = () => {}) {
  return new Promise((ok, non) => {
    const rate = m => { w.terminate(); if (w === ouvrier) ouvrier = null; non(erreur(m)); };
    w.onerror = e => rate(`Le lecteur n’a pas démarré sur cet appareil. ${e.message || ""}`.trim());
    w.onmessage = ({ data: m }) => {
      if (m.type === "avance") avance(m.p);
      else if (m.type === attendu) ok(m);
      else if (m.type === "erreur") rate(`La lecture s’est arrêtée : ${m.message}`);
    };
    w.postMessage(message, transfert);
  });
}

// Le navigateur ouvre la photo (HEIC compris sur iPhone) et la remet dans le bon sens
async function pixelsPhoto(fichier) {
  const url = URL.createObjectURL(fichier), img = new Image();
  try {
    img.src = url;
    await img.decode().catch(() => { throw erreur("Ce fichier ne s’ouvre pas comme une image. Choisissez une photo ou un PDF."); });
    const k = Math.min(1, COTE_MAX / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const x = c.getContext("2d", { willReadFrequently: true });
    x.imageSmoothingQuality = "high";
    x.drawImage(img, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height);
    c.width = c.height = 0; // rend la mémoire tout de suite
    return d;
  } finally { URL.revokeObjectURL(url); }
}

async function lireImageAvec(d, progres) {
  const w = await demarrer(progres);
  progres({ etape: "lire", p: 0 });
  return (await demander(w, { type: "lire", pixels: d.data.buffer, largeur: d.width, hauteur: d.height }, [d.data.buffer], "lu", p => progres({ etape: "lire", p })));
}

// Un petit morceau de la photo pour chaque lecture douteuse : on lit l'écriture d'un collègue mieux que la machine
function montrer(brut, image) {
  brut.aVerifier.forEach(l => {
    const { x, y, w, h } = l.cadre, x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y)), L = Math.min(image.width - x0, Math.round(w)), H = Math.min(image.height - y0, Math.round(h));
    delete l.cadre;
    if (L < 8 || H < 8) return;
    const c = document.createElement("canvas"), d = new ImageData(L, H);
    for (let r = 0; r < H; r++) d.data.set(image.data.subarray(((y0 + r) * image.width + x0) * 4, ((y0 + r) * image.width + x0 + L) * 4), r * L * 4);
    c.width = L; c.height = H;
    c.getContext("2d").putImageData(d, 0, 0);
    l.image = c.toDataURL("image/jpeg", 0.85);
  });
  return brut;
}
async function parImage(pixels, progres, options) {
  const { mots, image } = await lireImageAvec(pixels, progres);
  return montrer(comprendre(mots, options), image);
}

const estPdf = f => f.type === "application/pdf" || /\.pdf$/i.test(f.name || "");

async function lire(fichier, { programme, nomsConnus = [], progres = () => {} } = {}) {
  const options = { programme, nomsConnus };
  if (!estPdf(fichier)) return parImage(await pixelsPhoto(fichier), progres, options);
  const octets = await fichier.arrayBuffer();
  progres({ etape: "lire", p: 0.1 });
  const { mots, pdf } = await motsDuPdf(octets).catch(() => { throw erreur("Ce PDF ne s’ouvre pas."); });
  try {
    // Un PDF avec du vrai texte se lit exactement. Un PDF qui contient une photo passe par la lecture d'image.
    const r = reperes(mots);
    if (mots.length > 40) {
      if (!r.ch || !r.di) throw erreur("Ce PDF n’est pas un plan de jour. Il me faut la feuille d’une seule journée, avec les colonnes Voie lactée, Chaos et Dîners.");
      const brut = comprendre(mots, options);
      brut.aVerifier.forEach(l => delete l.cadre);
      return brut;
    }
    return await parImage(await pageEnImage(pdf), progres, options);
  } finally { pdf.loadingTask.destroy(); }
}

/** Une lecture à la fois. progres({ etape: "preparer" | "lire", p: 0 à 1 }). */
export function lireFeuille(fichier, options) {
  const tour = file.then(() => lire(fichier, options));
  file = tour.catch(() => {});
  return tour;
}

/** Rend la mémoire du téléphone une fois la feuille vérifiée. */
export function ranger() { ouvrier?.terminate(); ouvrier = null; }

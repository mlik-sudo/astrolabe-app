/* ASTROLABE · LECTURE · 3. DE L'IMAGE AUX LIGNES
   Un premier regard trouve la feuille. Si son texte est petit, un second regard se rapproche. Puis on lit. */
import { tourner } from "./vision.mjs";

const COTE = 1280, FIN = 15; // en dessous de 15 pixels de haut, le texte est regardé de plus près
const indice = t => /^\d{1,2}H\d{2}/i.test(t) || /^\d\dH?\d*\s*min/i.test(t) || /\((FR|EN)\)/i.test(t) || /VOIE LACT|CHAOS|D[IÎ]NERS|MULTISERV|VOLANTS|INFORMATION|BOUTIQUE/i.test(t);

export async function lireImage(vision, image, avance = () => {}) {
  const entier = i => ({ x: 0, y: 0, w: i.width, h: i.height });
  let img = image, boites = await vision.chercher(img, entier(img), COTE);
  avance(0.15);
  // Photo prise de côté : la plupart des lignes de texte sont debout
  const debout = boites.filter(b => b.h > 2.2 * b.w).length, couche = boites.filter(b => b.w > 2.2 * b.h).length;
  let bon = null;
  for (const q of debout > couche ? [1, 3] : [0, 2]) {
    if (q) { img = tourner(image, q); boites = await vision.chercher(img, entier(img), COTE); }
    // Une trentaine de lignes suffit pour savoir où est la feuille, et si elle est à l'endroit
    const larges = boites.filter(b => b.w > 1.5 * b.h), pas = Math.max(1, larges.length / 30);
    const essai = await vision.lireBoites(img, larges.filter((_, i) => Math.floor(i / pas) !== Math.floor((i - 1) / pas)));
    const indices = essai.filter(m => indice(m.texte)), net = essai.reduce((s, m) => s + m.s, 0) / (essai.length || 1), note = net * net * indices.length;
    if (!bon || note > bon.note) bon = { img, boites, indices, note };
    if (indices.length > 5 && net > 0.9) break; // à l'envers, le texte ressemble encore à du texte, mais la lecture hésite
  }
  ({ img, boites } = bon);
  avance(0.3);
  const feuille = grouper(boites, bon.indices);
  if (!feuille.length) return { mots: [], image: img };
  const h = feuille.map(b => b.h).sort((a, b) => a - b)[feuille.length >> 1] * COTE / Math.max(img.width, img.height), z = cadrer(feuille, img);
  if (h < FIN && Math.max(z.w, z.h) < 0.85 * Math.max(img.width, img.height)) boites = grouper(await vision.chercher(img, z, COTE), bon.indices);
  else boites = feuille;
  avance(0.42);
  const mots = await vision.lireBoites(img, boites, p => avance(0.42 + 0.58 * p));
  return { mots, image: img }; // l'image remise à l'endroit : les positions des mots s'y rapportent
}

// De proche en proche, à partir des lignes reconnues : laisse de côté l'affiche ou le papier d'à côté
function grouper(boites, indices) {
  const pris = new Set(), file = [...indices];
  while (file.length) {
    const a = file.pop();
    for (const b of boites) {
      if (pris.has(b)) continue;
      const h = Math.max(a.h, b.h), dx = Math.abs(a.cx - b.cx) - (a.w + b.w) / 2, dy = Math.abs(a.cy - b.cy) - (Math.abs(a.w * Math.sin(a.a)) + Math.abs(b.w * Math.sin(b.a)) + a.h + b.h) / 2;
      if (dx < 5 * h && dy < 2.5 * h && b.h < 3 * a.h && a.h < 3 * b.h) { pris.add(b); file.push(b); }
    }
  }
  return [...pris];
}

function cadrer(l, img) {
  const m = 40 + 2 * Math.max(...l.map(b => b.h)), x = Math.max(0, Math.floor(Math.min(...l.map(b => b.cx - b.w / 2)) - m)), y = Math.max(0, Math.floor(Math.min(...l.map(b => b.cy - b.h / 2)) - m));
  return { x, y, w: Math.min(img.width, Math.ceil(Math.max(...l.map(b => b.cx + b.w / 2)) + m)) - x, h: Math.min(img.height, Math.ceil(Math.max(...l.map(b => b.cy + b.h / 2)) + m)) - y };
}

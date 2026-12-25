/* ASTROLABE · LECTURE · PDF
   Le texte d'un PDF est déjà exact : il suffit de recoller les morceaux d'une même ligne. pdf.js (Mozilla, Apache-2.0). */
let lib;
async function pdfjs() {
  if (!lib) { lib = await import("./moteur/pdf.min.mjs"); lib.GlobalWorkerOptions.workerSrc = new URL("./moteur/pdf.worker.min.mjs", import.meta.url).href; }
  return lib;
}

export function recoller(items, hauteurPage) {
  const l = items.filter(i => i.str && i.str.trim()).map(i => {
    const [a, b, , , x, y] = i.transform, h = Math.hypot(a, b) || i.height || 8;
    return { t: i.str, x0: x, x1: x + i.width, y: hauteurPage - y, h };
  }).sort((p, q) => p.y - q.y || p.x0 - q.x0);
  const rangs = [];
  l.forEach(m => { const r = rangs.find(r => Math.abs(r[0].y - m.y) < 0.3 * m.h); if (r) r.push(m); else rangs.push([m]); });
  const mots = [];
  rangs.forEach(r => {
    let c = null;
    const finir = () => { if (c) mots.push({ texte: c.t.replace(/\s+/g, " ").trim(), s: 1, min: 1, cx: (c.x0 + c.x1) / 2, cy: c.y - 0.35 * c.h, w: c.x1 - c.x0, h: 1.3 * c.h, a: 0 }); };
    r.sort((p, q) => p.x0 - q.x0).forEach(m => {
      const vide = c ? m.x0 - c.x1 : 0;
      if (c && vide < 1.1 * m.h) { c.t += (vide > 0.2 * m.h && m.t.length > 1 ? " " : "") + m.t; c.x1 = Math.max(c.x1, m.x1); }
      else { finir(); c = { ...m }; }
    });
    finir();
  });
  return mots;
}

export async function motsDuPdf(octets) {
  const pdf = await (await pdfjs()).getDocument({ data: octets, isEvalSupported: false }).promise, page = await pdf.getPage(1), v = page.getViewport({ scale: 1 });
  const { items } = await page.getTextContent();
  return { mots: recoller(items, v.height), pdf };
}

export async function pageEnImage(pdf) {
  const page = await pdf.getPage(1), v1 = page.getViewport({ scale: 1 }), v = page.getViewport({ scale: 2400 / Math.max(v1.width, v1.height) }), c = document.createElement("canvas");
  c.width = Math.round(v.width); c.height = Math.round(v.height);
  const x = c.getContext("2d", { willReadFrequently: true });
  await page.render({ canvas: c, canvasContext: x, viewport: v }).promise;
  const d = x.getImageData(0, 0, c.width, c.height);
  c.width = c.height = 0;
  return d;
}

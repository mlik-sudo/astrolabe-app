/* ASTROLABE · LECTURE · 1. VOIR
   Trouve les lignes de texte d'une image et les lit. Tout se passe sur l'appareil.
   Modèles PP-OCRv6 (PaddleOCR, Apache-2.0) exécutés par ONNX Runtime Web (MIT). */

const SEUIL = 0.3, SEUIL_BOITE = 0.5, MARGE = 1.6, HAUTEUR = 48;

export function creerVision(ort, trouver, lire, alphabet) {
  // Pour chaque lettre nue, ses formes accentuées : un tréma ou un accent pâle se perd facilement sur une photo
  const nue = c => c.normalize("NFD").replace(/[\u0300-\u036f]/g, ""), soeurs = alphabet.map((c, i) => /^[EIOUCeiouc]$/.test(c) ? alphabet.flatMap((x, j) => j !== i && x && nue(x) === c ? [j] : []) : []);

  // Réduit ou agrandit une zone de l'image, en moyennant les pixels, au format attendu par le modèle
  function tenseurZone(img, z, L, H) {
    const { data, width } = img, out = new Float32Array(3 * L * H), sx = z.w / L, sy = z.h / H, n = L * H;
    const px = Math.max(1, Math.min(4, Math.round(sx))), py = Math.max(1, Math.min(4, Math.round(sy)));
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
      let r = 0, v = 0, b = 0;
      for (let j = 0; j < py; j++) for (let i = 0; i < px; i++) {
        const fx = Math.max(0, Math.min(z.w - 1.001, (x + (i + 0.5) / px) * sx - 0.5)) + z.x, fy = Math.max(0, Math.min(z.h - 1.001, (y + (j + 0.5) / py) * sy - 0.5)) + z.y;
        const x0 = fx | 0, y0 = fy | 0, a = fx - x0, c = fy - y0, p = (y0 * width + x0) * 4, q = p + (x0 + 1 < width ? 4 : 0), d = y0 + 1 < img.height ? width * 4 : 0;
        const k0 = (1 - a) * (1 - c), k1 = a * (1 - c), k2 = (1 - a) * c, k3 = a * c;
        r += data[p] * k0 + data[q] * k1 + data[p + d] * k2 + data[q + d] * k3;
        v += data[p + 1] * k0 + data[q + 1] * k1 + data[p + d + 1] * k2 + data[q + d + 1] * k3;
        b += data[p + 2] * k0 + data[q + 2] * k1 + data[p + d + 2] * k2 + data[q + d + 2] * k3;
      }
      const o = y * L + x, k = 1 / (px * py * 127.5);
      out[o] = b * k - 1; out[n + o] = v * k - 1; out[2 * n + o] = r * k - 1; // ordre bleu, vert, rouge
    }
    return out;
  }

  // Plus petit rectangle, penché ou non, autour d'un nuage de points
  function rectangle(pts, axe) {
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const tour = l => { const h = []; for (const p of l) { while (h.length > 1) { const [a, b] = h.slice(-2); if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; h.pop(); } h.push(p); } h.pop(); return h; };
    const hull = pts.length < 3 ? pts : [...tour(pts), ...tour([...pts].reverse())];
    let best = null;
    // Texte long : son axe est connu. Texte court : on essaie chaque côté du contour.
    for (let i = 0; i < (axe === null ? hull.length : 1); i++) {
      const a = hull[i], b = hull[(i + 1) % hull.length], t = axe ?? Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), s = Math.sin(t);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y] of hull) { const u = x * c + y * s, v = y * c - x * s; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
      const aire = (x1 - x0 + 1) * (y1 - y0 + 1);
      if (!best || aire < best.aire) { const u = (x0 + x1) / 2, v = (y0 + y1) / 2; best = { aire, cx: u * c - v * s, cy: u * s + v * c, w: x1 - x0 + 1, h: y1 - y0 + 1, a: t }; }
    }
    if (!best) return null;
    // Le sens de lecture est ramené entre -45° et 45°
    while (best.a > Math.PI / 4) { best.a -= Math.PI / 2; [best.w, best.h] = [best.h, best.w]; }
    while (best.a <= -Math.PI / 4) { best.a += Math.PI / 2; [best.w, best.h] = [best.h, best.w]; }
    return best;
  }

  /** Lignes de texte d'une zone, en pixels de l'image. « cote » : plus grand côté donné au modèle. */
  async function chercher(img, z, cote) {
    const k = cote / Math.max(z.w, z.h), L = Math.max(32, Math.round(z.w * k / 32) * 32), H = Math.max(32, Math.round(z.h * k / 32) * 32);
    const res = await trouver.run({ [trouver.inputNames[0]]: new ort.Tensor("float32", tenseurZone(img, z, L, H), [1, 3, H, L]) });
    const sortie = res[trouver.outputNames[0]], carte = sortie.data, vu = new Uint8Array(L * H), pile = new Int32Array(L * H), boites = [];
    for (let d = 0; d < L * H; d++) {
      if (vu[d] || carte[d] <= SEUIL) continue;
      let n = 0, haut = 0, somme = 0, X1 = 0, Y1 = 0, XX = 0, YY = 0, XY = 0;
      const lignes = new Map();
      pile[haut++] = d; vu[d] = 1;
      while (haut) {
        const p = pile[--haut], x = p % L, y = (p / L) | 0;
        n++; somme += carte[p]; X1 += x; Y1 += y; XX += x * x; YY += y * y; XY += x * y;
        const e = lignes.get(y);
        if (!e) lignes.set(y, [x, x]); else { if (x < e[0]) e[0] = x; if (x > e[1]) e[1] = x; }
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const X = x + i, Y = y + j, q = Y * L + X;
          if (X >= 0 && Y >= 0 && X < L && Y < H && !vu[q] && carte[q] > SEUIL) { vu[q] = 1; pile[haut++] = q; }
        }
      }
      if (n < 12 || somme / n < SEUIL_BOITE) continue;
      const pts = []; lignes.forEach(([a, b], y) => { pts.push([a, y]); if (b > a) pts.push([b, y]); });
      const vx = XX / n - (X1 / n) ** 2, vy = YY / n - (Y1 / n) ** 2, xy = XY / n - X1 * Y1 / (n * n), d1 = Math.hypot(vx - vy, 2 * xy), long = vx + vy + d1 > 6 * (vx + vy - d1);
      const r = rectangle(pts, long ? 0.5 * Math.atan2(2 * xy, vx - vy) : null);
      if (!r || Math.min(r.w, r.h) < 3) continue;
      const m = r.w * r.h * MARGE / (2 * (r.w + r.h)), ex = z.w / L, ey = z.h / H;
      boites.push({ cx: (r.cx + 0.5) * ex + z.x, cy: (r.cy + 0.5) * ey + z.y, w: (r.w + 2 * m) * ex, h: (r.h + 2 * m) * ey, a: r.a });
    }
    sortie.dispose?.();
    return boites;
  }

  /* Trait au stylo : longueur, en hauteurs de ligne, du plus long parcours sombre et presque sans trou au milieu des lettres.
     Mesuré sur 27 images : 1,3 au plus pour un nom sans trait, 1,4 et plus pour un nom barré. */
  function trait(x, base, Lm, L) {
    const lum = [], a = 13, n = 24;
    for (let v = 8; v < 42; v++) for (let u = 0; u < L; u += 2) lum.push(x[base + v * Lm + u]);
    lum.sort((p, q) => p - q);
    const noir = lum[(lum.length * 0.03) | 0], fond = lum[(lum.length * 0.6) | 0], seuil = fond - 0.4 * (fond - noir);
    let c = new Float32Array(n), depuis = new Uint16Array(n), mieux = 0, g = 0, d2 = 0;
    for (let u = 0; u < L; u++) {
      const d = new Float32Array(n), q = new Uint16Array(n);
      for (let v = 0; v < n; v++) {
        let venu = c[v], de = depuis[v];
        if (v && c[v - 1] - 1 > venu) { venu = c[v - 1] - 1; de = depuis[v - 1]; }
        if (v + 1 < n && c[v + 1] - 1 > venu) { venu = c[v + 1] - 1; de = depuis[v + 1]; }
        d[v] = venu + (x[base + (v + a) * Lm + u] < seuil ? 1 : -3); q[v] = de;
        if (d[v] <= 0) { d[v] = 0; q[v] = u + 1; }
        if (d[v] > mieux) { mieux = d[v]; g = q[v]; d2 = u; }
      }
      c = d; depuis = q;
    }
    return { trait: mieux < 0.48 * L && mieux < 0.6 * (d2 - g + 1) ? Math.min(1, mieux / HAUTEUR) : mieux / HAUTEUR, milieu: (g + d2) / 2 / L }; // milieu : où est le trait, de 0 (à gauche) à 1 ; un vrai trait est presque sans trou, ou couvre la moitié du texte
  }

  // Redresse chaque ligne (48 pixels de haut), puis lit par paquets de largeurs proches
  async function lireBoites(img, boites, avance = () => {}) {
    const { data, width, height } = img;
    const liste = boites.map(b => ({ b, L: Math.max(48, Math.min(1600, Math.ceil(b.w / b.h * HAUTEUR))) })).sort((a, b) => a.L - b.L);
    const mots = [];
    for (let i = 0; i < liste.length;) {
      let j = i + 1;
      while (j < liste.length && j - i < 8 && liste[j].L <= liste[i].L * 1.25 + 16) j++;
      const lot = liste.slice(i, j), Lm = Math.ceil(lot[lot.length - 1].L / 8) * 8, n = Lm * HAUTEUR, x = new Float32Array(lot.length * 3 * n);
      lot.forEach(({ b, L }, r) => {
        const c = Math.cos(b.a), s = Math.sin(b.a), pas = b.h / HAUTEUR, m = Math.max(1, Math.min(4, Math.round(pas))), base = r * 3 * n;
        for (let v = 0; v < HAUTEUR; v++) for (let u = 0; u < L; u++) {
          let R = 0, V = 0, B = 0;
          for (let q = 0; q < m; q++) for (let p = 0; p < m; p++) {
            const dx = ((u + (p + 0.5) / m) / L - 0.5) * b.w, dy = ((v + (q + 0.5) / m) / HAUTEUR - 0.5) * b.h;
            const fx = Math.max(0, Math.min(width - 1.001, b.cx + dx * c - dy * s - 0.5)), fy = Math.max(0, Math.min(height - 1.001, b.cy + dx * s + dy * c - 0.5));
            const x0 = fx | 0, y0 = fy | 0, a = fx - x0, e = fy - y0, o = (y0 * width + x0) * 4, w4 = width * 4;
            const k0 = (1 - a) * (1 - e), k1 = a * (1 - e), k2 = (1 - a) * e, k3 = a * e;
            R += data[o] * k0 + data[o + 4] * k1 + data[o + w4] * k2 + data[o + w4 + 4] * k3;
            V += data[o + 1] * k0 + data[o + 5] * k1 + data[o + w4 + 1] * k2 + data[o + w4 + 5] * k3;
            B += data[o + 2] * k0 + data[o + 6] * k1 + data[o + w4 + 2] * k2 + data[o + w4 + 6] * k3;
          }
          const k = 1 / (m * m * 127.5), o = base + v * Lm + u;
          x[o] = B * k - 1; x[o + n] = V * k - 1; x[o + 2 * n] = R * k - 1;
        }
      });
      const res = await lire.run({ [lire.inputNames[0]]: new ort.Tensor("float32", x, [lot.length, 3, HAUTEUR, Lm]) });
      const out = res[lire.outputNames[0]], [, T, C] = out.dims, P = out.data;
      lot.forEach(({ b, L: largeur }, r) => {
        let texte = "", avant = 0, somme = 0, nb = 0, min = 1;
        for (let t = 0; t < T; t++) {
          const o = (r * T + t) * C;
          let k = 0; for (let c = 1; c < C; c++) if (P[o + c] > P[o + k]) k = c;
          const acc = k && P[o + k] < 0.85 ? soeurs[k].reduce((m, j) => P[o + j] > (m ? P[o + m] : 0.15) ? j : m, 0) : 0;
          if (k && k !== avant) { texte += alphabet[acc || k]; somme += P[o + k]; nb++; if (P[o + k] < min) min = P[o + k]; }
          avant = k;
        }
        texte = texte.trim();
        if (texte) mots.push({ ...b, texte, s: somme / nb, min, ...trait(x, r * 3 * n + n, Lm, largeur) });
      });
      out.dispose?.();
      i = j;
      avance(i / liste.length);
    }
    return mots;
  }

  return { chercher, lireBoites };
}

// Quart de tour (1 = 90° vers la droite), pour une photo prise de côté
export function tourner(img, quarts) {
  let out = img;
  for (let q = 0; q < (quarts & 3); q++) {
    const { width: w, height: h } = out, a = new Uint32Array(out.data.buffer, out.data.byteOffset, w * h), b = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b[x * h + (h - 1 - y)] = a[y * w + x];
    out = { width: h, height: w, data: new Uint8ClampedArray(b.buffer) };
  }
  return out;
}

/* ASTROLABE · LECTURE · 2. COMPRENDRE
   Range les lignes lues dans le plan de jour : date, spectacles et noms, postes et pauses.
   Entrée : [{ texte, s, min, cx, cy, w, h, a }]. Sortie : le même objet que dayFromSheet attend. */

export const nu = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export function ecart(a, b) {
  let l = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] !== b[j - 1])); l = n; }
  return l[b.length];
}
const proche = (t, mot) => ecart(t, mot) <= Math.floor(mot.length / 5);
const mediane = l => { const t = [...l].sort((a, b) => a - b); return t.length ? t[t.length >> 1] : 0; };

const MOIS = ["JANVIER", "FEVRIER", "MARS", "AVRIL", "MAI", "JUIN", "JUILLET", "AOUT", "SEPTEMBRE", "OCTOBRE", "NOVEMBRE", "DECEMBRE"];
const JOURS = ["DIMANCHE", "LUNDI", "MARDI", "MERCREDI", "JEUDI", "VENDREDI", "SAMEDI"];
const BANDEAUX = [["MULTISERVICES", "MULTISERVICES"], ["THEATRESAM", "THEATRES_AM"], ["THEATRESPM", "THEATRES_PM"], ["THEATRES", "THEATRES"], ["VOLANTS", "VOLANTS"], ["VOLANT", "VOLANTS"], ["INFORMATION", "INFO"], ["EXPOCONTACT77", "EXPO"], ["EXPO", "EXPO"], ["CONTACT77", "EXPO"], ["GESTIONDEFOULE", "FOULE"], ["ACCUEIL100", "ACCUEIL"], ["ACCUEIL", "ACCUEIL"], ["BOUTIQUE", "BOUTIQUE"], ["LEGENDE", "FIN"]];
const chiffres = t => t.toUpperCase().replace(/[OQ]/g, "0").replace(/[IL|!]/g, "1").replace(/S/g, "5").replace(/B/g, "8").replace(/Z/g, "2");
const enHeure = (h, m) => +h < 24 && +m < 60 ? `${String(+h).padStart(2, "0")}:${m}` : null;
const minutes = t => +t.slice(0, 2) * 60 + +t.slice(3);

const lireHeure = t => { const m = /^(\d{1,2})[H:](\d{2})0?$/.exec(chiffres(t).replace(/[^0-9H:]/g, "")); return m && t.replace(/\s/g, "").length <= 6 ? enHeure(m[1], m[2]) : null; };
// « 12H45-13H30 ». Le H est souvent pris pour un chiffre (« 12145 ») : les deux premiers et les deux derniers chiffres suffisent.
const cote = t => { const m = /^(\d{2})[H:]?(\d{2})$/.exec(t), x = m || /^(\d{2})[\dH:]{1,2}(\d{2})$/.exec(t), h = x && +x[2] % 5 === 0 ? enHeure(x[1], x[2]) : null; return { h, net: !!m && /[H:]/.test(t) }; };
function lirePlage(t) {
  const c = chiffres(t).replace(/[–—~_]/g, "-").replace(/[^0-9H:-]/g, ""), p = c.includes("-") ? c.split("-").filter(Boolean) : /^(\d\d[H:]\d\d)(\d\d[H:]\d\d)$/.exec(c)?.slice(1) || [c];
  const [a, b] = [cote(p[0] || ""), cote(p[1] || "")];
  return { debut: a.h, fin: b.h, net: a.net && b.net };
}
const lireDuree = t => { const m = /^(\d{2,3})\W*M[IN]/.exec(t.toUpperCase().replace(/Í/g, "I").replace(/\s/g, "")); return m ? +m[1] : null; };
const bandeau = t => { const n = nu(t.replace(/\(.*/, "")) || nu(t); return n.length < 4 ? null : (BANDEAUX.find(([m]) => n === m) || BANDEAUX.find(([m]) => m.length > 5 && proche(n, m)) || [])[1] || null; };
const sansDuree = t => t.replace(/\d{2,3}\s*m[iíì]n\W*$/i, ""); // « 12H45-13H30 45 min » lu d'un seul tenant
const estHoraire = t => (chiffres(t = sansDuree(t)).match(/\d/g) || []).length >= 4 && (t.match(/\p{L}/gu) || []).length <= 4;

const JOUR = 864e5, enIso = d => d.toISOString().slice(0, 10);
/* Date de la feuille. Sans année, on prend la plus proche d'aujourd'hui.
   Si le jour de la semaine contredit la date, « possibles » contient les deux lectures : la date écrite, puis la date voisine qui tombe ce jour-là. */
function lireDate(mots, aujourdhui) {
  const t = mots.map(m => m.texte).join(" "), plat = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s/g, "");
  const essais = [...plat.matchAll(/(\d{1,2})(?:ER)?([A-Z]{3,9}?)(20\d\d)/g)].map(m => ({ j: +m[1], i: MOIS.findIndex(x => proche(m[2], x)), an: +m[3] }));
  if (!essais.some(e => e.i >= 0)) for (const m of plat.matchAll(/(\d{1,2})(?:ER)?([A-Z]{3,})/g)) essais.push({ j: +m[1], i: MOIS.findIndex(x => m[2].startsWith(x) || proche(m[2], x)), an: null });
  for (const { j, i, an } of essais) {
    if (i < 0 || j < 1 || j > 31) continue;
    const y = aujourdhui.getFullYear(), d = (an ? [an] : [y - 1, y, y + 1]).map(a => new Date(Date.UTC(a, i, j))).sort((a, b) => Math.abs(a - aujourdhui) - Math.abs(b - aujourdhui))[0];
    if (d.getUTCDate() !== j) continue;
    const jour = JOURS.findIndex(x => plat.includes(x)), saut = jour < 0 ? 0 : (jour - d.getUTCDay() + 10) % 7 - 3;
    return { iso: enIso(d), sansAnnee: !an, possibles: saut ? [enIso(d), enIso(new Date(+d + saut * JOUR))] : null };
  }
  return null;
}
const enMots = iso => { const d = new Date(iso + "T00:00:00Z"); return `${JOURS[d.getUTCDay()].toLowerCase()} ${d.getUTCDate()} ${["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][d.getUTCMonth()]}`; };
const POSTE_LU = { MULTISERVICES: "Multiservices", THEATRES: "Théâtres", THEATRES_AM: "Théâtres AM", THEATRES_PM: "Théâtres PM", VOLANTS: "Volants", INFO: "Information", EXPO: "Expo / Contact 77", FOULE: "Gestion de foule", ACCUEIL: "Accueil 100", BOUTIQUE: "Boutique" };
// Un nom que le stylo traverse (voir « trait » dans vision.mjs)
const BARRE = 1.38;

// Droite u = p + q·v passant au mieux par des points
function droite(pts) {
  const n = pts.length, mv = pts.reduce((s, p) => s + p.v, 0) / n, mu = pts.reduce((s, p) => s + p.u, 0) / n;
  const vv = pts.reduce((s, p) => s + (p.v - mv) ** 2, 0), q = vv > 1 ? pts.reduce((s, p) => s + (p.v - mv) * (p.u - mu), 0) / vv : 0;
  return v => mu + q * (v - mv);
}

// Un prénom imprimé, avec ses ajouts : « (RIGEL) VÉGA », « ALTAÏR *(12) »
function lireNom(t) {
  const r = { nom: "", parenthese: "", groupes: (t.match(/[*•]/g) || []).length, personnes: 0 };
  const reste = t.replace(/\(([^)]*)\)?/g, (_, d) => {
    const n = /^\s*[\dOIl]+\s*$/.test(d) ? parseInt(chiffres(d), 10) : NaN;
    if (n) r.personnes += n; else if (/\p{L}{2}/u.test(d)) r.parenthese = d.trim();
    return " ";
  });
  r.nom = reste.replace(/[^\p{L}\s'’.-]/gu, " ").replace(/\s+/g, " ").replace(/^[\s.'’-]+|[\s'’-]+$/g, "").toUpperCase();
  r.parenthese = r.parenthese.toUpperCase();
  if (r.personnes && !r.groupes) r.groupes = 1;
  return r;
}

// Deux cases voisines lues d'un seul tenant : « PRÉNOM 12H30 - 13H00 30 min » redevient trois textes
const UN_BLOC = /\d{1,2}\s?[H:]\s?[\dO]{2}(?:\s*[-–]\s*\d{1,2}\s?[H:]\s?[\dO]{2})?|\d{2,3}\s*M[IÍ]N\b/gi;
function detacher(m) {
  if (!/\p{L}{3}/u.test(m.texte.replace(UN_BLOC, " "))) return [m];
  const bouts = [];
  let fin = 0;
  if (/[-–]\s*$/.test(m.texte.slice(0, m.texte.search(UN_BLOC)))) return [m]; // une plage dont le début est illisible reste entière
  for (const x of m.texte.matchAll(UN_BLOC)) { bouts.push([fin, x.index], [x.index, fin = x.index + x[0].length]); }
  if (!bouts.length) return [m];
  bouts.push([fin, m.texte.length]);
  const n = m.texte.length, c = Math.cos(m.a), s = Math.sin(m.a);
  return bouts.map(([i, j]) => ({ i, j, t: m.texte.slice(i, j).trim() })).filter(b => /[\p{L}\d]/u.test(b.t)).map(({ i, j, t }) => {
    const d = ((i + j) / 2 / n - 0.5) * m.w;
    return { ...m, texte: t, cx: m.cx + d * c, cy: m.cy + d * s, w: m.w * (j - i) / n };
  });
}
// Le bas de la feuille : la légende et la consigne aux préposés. Ce ne sont jamais des noms.
const estConsigne = t => /^\W*=\s*\w?\s*\p{L}{3}|GROUPE|PERSONNES|IMPORTANT|RESPECTER|HORAIRES|PARTIR|SPECTACLES|HEURE|JOURNEE/u.test(t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase()) || (t.match(/\p{L}{2,}/gu) || []).length > 4;

/** Repère l'en-tête du tableau. Sert aussi à savoir si l'image est dans le bon sens. */
export function reperes(mots) {
  const trouve = m => mots.filter(x => proche(nu(x.texte), m)).sort((a, b) => b.s - a.s)[0];
  return { vl: trouve("VOIELACTEE"), ch: trouve("CHAOS"), di: trouve("DINERS"), heures: mots.filter(m => lireHeure(m.texte)).length };
}

/** programme(iso) → [{ dome, time, title, lang }] ou null. nomsConnus : prénoms déjà vérifiés sur cet appareil. */
export function comprendre(mots, { programme = () => null, nomsConnus = [], aujourdhui = new Date() } = {}) {
  mots = mots.flatMap(detacher);
  const R = reperes(mots);
  const erreur = m => Object.assign(new Error(m), { code: "sheet" });
  if (!R.ch || !(R.vl || R.di) || R.heures < 4) throw erreur("Je ne reconnais pas un plan de jour sur cette image. Cadrez toute la feuille, bien à plat, puis reprenez la photo.");

  // Repère droit : u vers la droite, v vers le bas
  const longs = mots.filter(m => m.w > 3 * m.h), A = mediane(longs.map(m => m.a)), ca = Math.cos(A), sa = Math.sin(A);
  const M = mots.map(m => ({ ...m, u: m.cx * ca + m.cy * sa, v: m.cy * ca - m.cx * sa, pente: Math.tan(m.a - A), t: m.texte }));
  const at = r => M[mots.indexOf(r)], haut = Math.min(...[R.vl, R.ch, R.di].filter(Boolean).map(r => at(r).v));
  const H = mediane(M.map(m => m.h));

  // La date est au-dessus des en-têtes, à la même échelle
  const D = lireDate(M.filter(m => m.v < haut + H && m.v > haut - 12 * H).sort((a, b) => a.u - b.u), aujourdhui), notes = [];

  // Les deux colonnes d'heures : on cherche l'inclinaison qui les sépare le mieux
  const toutes = M.filter(m => m.v > haut && lireHeure(m.t)).map(m => ({ ...m, heure: lireHeure(m.t) }));
  // Une pause écrite en deux cases (« 12:00 | 12:45 ») n'est pas une heure de spectacle : deux heures côte à côte, ou un « : » sur une feuille qui écrit ses spectacles avec un H
  const enPaire = m => toutes.some(x => x !== m && Math.abs(x.u - m.u) < 2 * Math.max(m.w, x.w) && Math.abs(x.v - m.v) < 0.6 * H), avecH = toutes.filter(m => /H/i.test(m.t)).length;
  const heures = toutes.filter(m => !enPaire(m) && !(m.t.includes(":") && avecH >= 0.4 * toutes.length));
  let coupe = null;
  for (let k = -0.35; k <= 0.35; k += 0.01) {
    const l = heures.map(m => ({ m, x: m.u - k * m.v })).sort((a, b) => a.x - b.x);
    for (let i = 2; i <= l.length - 2; i++) {
      const g = l.slice(0, i), d = l.slice(i), vide = d[0].x - g[i - 1].x, large = Math.max(g[i - 1].x - g[0].x, d[d.length - 1].x - d[0].x, H / 2);
      if (!coupe || vide / large > coupe.q) coupe = { q: vide / large, g: g.map(x => x.m), d: d.map(x => x.m) };
    }
  }
  if (!coupe || coupe.q < 1) throw erreur("Je ne distingue pas les deux colonnes de spectacles. Reprenez la photo bien au-dessus de la feuille.");
  const uV = droite(coupe.g), uC = droite(coupe.d), W = v => uC(v) - uV(v), place = m => (m.u - uV(m.v)) / W(m.v);

  // Un gabarit peut mettre Chaos à gauche : les en-têtes décident
  const tV = R.vl && at(R.vl), tC = at(R.ch), inverse = !!tV && Math.abs(tV.v - tC.v) < 3 * H && tC.u < tV.u, GAUCHE = inverse ? "CHAOS" : "VOIE_LACTEE", DROITE = inverse ? "VOIE_LACTEE" : "CHAOS";
  const nomSalle = x => x === "CHAOS" ? "Chaos" : "Voie lactée";

  /* Jour et date discordants : on compare les heures de la feuille à la programmation des deux jours. La personne tranche. */
  let iso = D ? D.iso : null, datesPossibles = null;
  if (D?.possibles) {
    const lues = new Set([...coupe.g.map(m => GAUCHE + m.heure), ...coupe.d.map(m => DROITE + m.heure)]);
    datesPossibles = D.possibles.map(date => {
      const p = new Set((programme(date) || []).map(x => x.dome + x.time)), communes = [...lues].filter(x => p.has(x)).length;
      const ferme = !p.size && [-1, 1].every(sens => [1, 2, 3].some(k => programme(enIso(new Date(Date.parse(date) + sens * k * JOUR)))?.length)); // fermé : absent, mais entouré de jours ouverts
      return { date, accord: ferme ? 0 : p.size ? Math.round(100 * communes / (lues.size + p.size - communes)) / 100 : null, probable: false };
    });
    const [a, b] = datesPossibles;
    if (a.accord !== null && b.accord !== null && Math.abs(a.accord - b.accord) >= 0.1) {
      const mieux = a.accord > b.accord ? a : b;
      mieux.probable = true; iso = mieux.date;
    }
    notes.push(`Le jour et la date de la feuille ne vont pas ensemble : ${enMots(a.date)} ou ${enMots(b.date)} ? ` + (a.probable || b.probable ? `Les heures ressemblent plus à celles du ${enMots(iso)}. À confirmer.` : (a.accord === null || b.accord === null ? "Il me manque la programmation d’au moins un de ces jours pour comparer : choisissez la bonne date." : "Leurs programmations se ressemblent trop pour trancher : choisissez la bonne date.")));
  } else if (D?.sansAnnee) notes.push(`La feuille n’indique pas l’année : j’ai retenu ${iso.slice(0, 4)}.`);
  const prog = iso && programme(iso) || null;

  // Deux gabarits existent : avec les titres (le nom est sous le titre), ou sans titres (le nom est à côté de l'heure)
  const avecLangue = M.filter(m => m.v > haut && place(m) > 0.1 && place(m) < 1.78 && /[(\[]\s*(FR|EN)\s*[)\]]?/i.test(m.t)).length, sansTitres = avecLangue < 0.2 * heures.length;

  // Pente de la ligne à un endroit donné : celle des longs textes voisins (une feuille peut onduler)
  const pente = (liste, m) => {
    const l = liste.filter(x => x.w > 3 * x.h).map(x => ({ d: Math.abs(x.v - m.v), p: x.pente })).sort((a, b) => a.d - b.d).slice(0, 5);
    return mediane(l.map(x => x.p));
  };

  // Morceau d'image autour d'un endroit de la feuille, pour le montrer à côté d'une lecture douteuse
  const cadre = (u0, u1, v0, v1) => {
    const X = [], Y = [];
    for (const u of [u0, u1]) for (const v of [v0, v1]) { X.push(u * ca - v * sa); Y.push(u * sa + v * ca); }
    const x = Math.min(...X), y = Math.min(...Y);
    return { x, y, w: Math.max(...X) - x, h: Math.max(...Y) - y };
  };

  // Sur une photo floue, les lettres se touchent et tout semble barré : dans ce cas, on ne cherche pas de trait
  const imprimes = M.filter(m => place(m) >= 1.78 && m.v > haut + H && /^\p{L}[\p{L} '-]{2,}$/u.test(m.t) && !bandeau(m.t) && !estConsigne(m.t));
  if (imprimes.filter(m => m.trait >= BARRE).length > 0.4 * imprimes.length) {
    if (sansTitres) throw erreur("La photo est trop floue pour voir les corrections à la main. Reprenez-la bien nette, la feuille à plat.");
    M.forEach(m => { m.trait = 0; });
  }

  /* ---------- Spectacles ---------- */
  // Un nom barré suivi de son remplaçant peut dépasser sur la colonne Dîners : son début dit d'où il vient
  const deborde = m => m.trait >= BARRE && place(m) >= 1.78 && place({ ...m, u: m.u - m.w / 2 }) < 1.62;
  const spectacles = [], perdus = [];
  for (const [salle, bornes, colonne] of [[GAUCHE, [0.13, 0.85], coupe.g], [DROITE, [1.13, 1.78], coupe.d]]) {
    const corps = M.filter(m => m.v > haut && !lireHeure(m.t) && (deborde(m) ? salle === DROITE : place(m) > bornes[0] && place(m) < bornes[1]));
    const rangs = [...colonne].sort((a, b) => a.v - b.v).map(m => ({ heure: m.heure, v: m.v, u: m.u, s: m.s }));
    const attendu = prog ? prog.filter(s => s.dome === salle).map(s => s.time).sort() : [];
    /* Une heure barrée se lit mal (« 9H30 » devient « 0H30 »). La programmation du jour, ou le rythme de la colonne, donne la bonne. */
    if (rangs.length > 3) {
      const h = mediane(rangs.slice(1).map((r, i) => r.v - rangs[i].v)), saut = mediane(rangs.slice(1).map((r, i) => minutes(r.heure) - minutes(rangs[i].heure)));
      const k = rangs.map(r => Math.round((r.v - rangs[0].v) / h)), base = rangs.map((r, i) => minutes(r.heure) - saut * k[i]), zero = mediane(base), suivent = base.filter(b => b === zero).length;
      if (saut > 0 && suivent >= 0.5 * rangs.length) rangs.forEach((r, i) => {
        const m = zero + saut * k[i], heure = m > 0 && m < 1440 && enHeure(Math.floor(m / 60), String(m % 60).padStart(2, "0"));
        if (!heure || base[i] === zero || attendu.includes(r.heure) || (attendu.length && !attendu.includes(heure))) return;
        // Un écart isolé peut être un vrai changement d'horaire : on ne corrige que l'impossible, ou ce que la programmation confirme
        const a = rangs[i - 1], b = rangs[i + 1], impossible = minutes(r.heure) < 480 || (a && minutes(a.heure) >= 480 && a.heure >= r.heure) || (b && base[i + 1] === zero && b.heure <= r.heure);
        if (!attendu.length && !impossible) return;
        notes.push(`${nomSalle(salle)} : une heure mal lue (${r.heure}) est corrigée en ${heure}, à vérifier.`);
        r.heure = heure; r.devine = true;
      });
      rangs.filter(r => minutes(r.heure) < 480).forEach(r => { r.devine = true; notes.push(`${nomSalle(salle)} : une heure est illisible (lue ${r.heure}). À corriger.`); });
    }
    // Une heure illisible entre deux heures lues : la programmation dit laquelle, l'espacement dit où
    if (rangs.length > 2 && attendu.length > rangs.length && rangs.every(r => attendu.includes(r.heure))) {
      const lus = rangs.map(r => ({ i: attendu.indexOf(r.heure), v: r.v, u: r.u }));
      attendu.forEach((heure, i) => {
        if (lus.some(l => l.i === i)) return;
        const [a, b] = [...lus].sort((x, y) => Math.abs(x.i - i) - Math.abs(y.i - i)), k = (i - a.i) / (b.i - a.i);
        rangs.push({ heure, v: a.v + (b.v - a.v) * k, u: a.u + (b.u - a.u) * k, s: 0.5, devine: true });
      });
      rangs.sort((a, b) => a.v - b.v);
    }
    // Une heure qui casse un rythme régulier (« 0H30 » entre 9h30 et 11h30) est mal lue, sauf si la programmation la connaît
    const bond = mediane(rangs.slice(1).map((r, i) => minutes(r.heure) - minutes(rangs[i].heure)));
    rangs.forEach((r, i) => {
      const a = rangs[i - 1], b = rangs[i + 1], m = a && b && minutes(a.heure) + bond;
      if (!m || minutes(b.heure) - minutes(a.heure) !== 2 * bond || minutes(r.heure) === m || attendu.includes(r.heure)) return;
      const heure = enHeure(Math.floor(m / 60), String(m % 60).padStart(2, "0"));
      notes.push(`${salle === "CHAOS" ? "Chaos" : "Voie lactée"} : une heure mal lue (${r.heure}) est corrigée en ${heure}, à vérifier.`);
      r.heure = heure; r.devine = true;
    });
    // Une heure manque au milieu d'un rythme régulier, et la place d'une rangée est vide : on la remet, à vérifier
    if (bond && !attendu.length) for (let i = rangs.length - 1; i > 0; i--) {
      const a = rangs[i - 1], b = rangs[i], vide = mediane(rangs.slice(1).map((r, k) => r.v - rangs[k].v)), m = minutes(a.heure) + bond;
      if (minutes(b.heure) - minutes(a.heure) !== 2 * bond || Math.abs((b.v - a.v) / vide - 2) > 0.3) continue;
      const heure = enHeure(Math.floor(m / 60), String(m % 60).padStart(2, "0"));
      notes.push(`${salle === "CHAOS" ? "Chaos" : "Voie lactée"} ${heure} : l’heure est illisible, je l’ai déduite des heures voisines. À vérifier.`);
      rangs.splice(i, 0, { heure, v: (a.v + b.v) / 2, u: (a.u + b.u) / 2, s: 0.5, devine: true });
    }
    const pas = mediane(rangs.slice(1).map((r, i) => r.v - rangs[i].v));
    rangs.forEach(r => { r.mots = []; });
    corps.forEach(m => {
      const p = pente(corps, m), r = rangs.map(x => ({ x, d: m.v - x.v - p * (m.u - x.u) })).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0];
            // Un nom écrit à la main entre deux rangées appartient à celle du dessous
      const entre = sansTitres && r && rangs.length > 2 && Math.abs(r.d) >= 0.42 * pas && r.d > -0.62 * pas && r.d < 0.62 * pas;
      if (entre) {
        const i = rangs.indexOf(r.x), k = r.d > 0 ? i + 1 : i, serre = rangs[k] && (!k || rangs[k].v - rangs[k - 1].v < 1.5 * pas);
        if (serre) { rangs[k].mots.push({ ...m, d: (r.d > 0 ? r.d - pas : r.d) / pas }); return; }
      }
      if (r && Math.abs(r.d) < (sansTitres ? 0.42 : 0.56) * pas) r.x.mots.push({ ...m, d: r.d / pas });
      else if (sansTitres && r && /\p{L}{3}/u.test(m.t) && ![R.vl, R.ch].some(e => e && at(e).cx === m.cx && at(e).cy === m.cy) && m.v > rangs[0].v - 1.5 * pas && m.v < rangs[rangs.length - 1].v + 1.5 * pas) perdus.push(m);
    });
    rangs.forEach(r => {
      const estTitre = m => sansTitres ? false : /[(\[]?\s*(FR|EN)\s*[)\]]/.test(m.t.toUpperCase()) || m.d < 0.08;
      const T = r.mots.filter(estTitre).sort((a, b) => Math.abs(a.d - b.d) > 0.12 ? a.d - b.d : a.u - b.u), N0 = r.mots.filter(m => !estTitre(m) && (!sansTitres || /\p{L}{2}/u.test(m.t) || (/\p{L}/u.test(m.t) && !/^\W*[*(]/.test(m.t)))).sort((a, b) => a.u - b.u);
      // Sans titres, un deuxième texte plus haut ou plus bas dans la case est un nom ajouté à la main
      const raye = m => m.trait >= BARRE, imprime = sansTitres && [...N0].sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0], aCote = N0.some(raye) ? N0.filter(m => !raye(m) && /^\s*\p{L}{2}/u.test(m.t)) : [];
      // … ou bien il est écrit à côté du nom barré
      const ajout = [...new Set([...(imprime ? N0.filter(m => Math.abs(m.d - imprime.d) > 0.15) : []), ...(!sansTitres || (imprime && raye(imprime)) ? aCote : [])])], N = N0.filter(m => !ajout.includes(m));
      const barre = N.some(raye), sale = sansTitres && r.mots.length > 0 && (!N.length || Math.min(...N.map(m => m.s)) < (barre ? 0.95 : 0.6) || Math.min(...N.map(m => m.min ?? 1)) < (barre ? 0.6 : 0.3));
      const lu = T.map(m => m.t).join(" "), langue = /EN\s*[)\]]/i.test(lu) ? "EN" : "FR", brut = nu(lu.replace(/[(\[]?\s*(FR|EN)\s*[)\]]/gi, ""));
      // Le titre exact vient de la programmation quand il lui ressemble
      const connus = [...new Set((prog || []).map(s => s.title))].map(t => ({ t, e: ecart(brut, nu(t)) / Math.max(4, nu(t).length) })).sort((a, b) => a.e - b.e);
      const n = lireNom(N.map(m => m.t).join(" ")), s = N.length ? Math.min(...N.map(m => m.s)) : 1;
      const prevu = (prog || []).find(x => x.dome === salle && x.time === r.heure), salleNom = salle === "CHAOS" ? "Chaos" : "Voie lactée";
      if (!sansTitres && prevu && connus[0]?.e < 0.35 && (connus[0].t !== prevu.title || langue !== prevu.lang)) notes.push(`${salleNom} ${r.heure} : la feuille indique « ${connus[0].t} » (${langue}), la programmation « ${prevu.title} » (${prevu.lang}).`);
      spectacles.push({ salle, heure: r.heure, titre: sansTitres ? prevu?.title || "" : connus[0] && connus[0].e < 0.35 ? connus[0].t : lu.replace(/\s*[(\[]?\s*(FR|EN)\s*[)\]]/gi, "").trim(), langue: sansTitres && prevu ? prevu.lang : langue, nom: n.nom, dehors: "", parenthese: n.parenthese, groupes: n.groupes, personnes: n.personnes, s, milieu: N.length === 1 ? N[0].milieu : undefined, min: N.length ? Math.min(...N.map(m => m.min ?? 1)) : 1, sur: s >= 0.9 && !r.devine && !ajout.length && !sale, barre, ajout: ajout.length ? lireNom(ajout.map(m => m.t).join(" ")).nom || "?" : sale ? "?" : "", ajoutS: ajout.length ? Math.min(...ajout.map(m => m.s)) : 0, cadre: cadre(r.u + 0.1 * W(r.v), r.u + 0.86 * W(r.v), r.v - 0.62 * pas, r.v + 0.55 * pas) });
    });
  }

  // Une case vide entre deux cases remplies : un oubli, ou une écriture que je n'ai pas vue
  if (sansTitres) spectacles.forEach((l, i) => {
    const [a, b] = [spectacles[i - 1], spectacles[i + 1]];
    if (l.nom || l.ajout || a?.salle !== l.salle || b?.salle !== l.salle || !a.nom || !b.nom) return;
    l.sur = false; notes.push(`${l.salle === "CHAOS" ? "Chaos" : "Voie lactée"} ${l.heure} : je ne lis aucun nom dans cette case.`);
  });

  if (perdus.length > 2) throw erreur("Plusieurs heures de spectacles sont illisibles sur cette photo. Rapprochez-vous : la feuille doit remplir l’écran.");
  if (perdus.length) notes.push(`${perdus.map(m => lireNom(m.t).nom).join(", ")} : l’heure du spectacle à côté est illisible. À compléter dans l’Atelier.`);

  /* ---------- Nombres écrits à la main dans la marge de gauche ---------- */
  const vl = [...coupe.g].sort((a, b) => a.v - b.v), pasV = mediane(vl.slice(1).map((m, i) => m.v - vl[i].v)), pV = pente(M.filter(m => place(m) < 1), vl[vl.length >> 1]);
  M.filter(m => place(m) < -0.12 && place(m) > -0.6 && m.t.length <= 6 && (/\d/.test(m.t) || /^\W*[a-z]\W*$/i.test(m.t))).forEach(m => {
    const r = vl.map(x => ({ x, d: Math.abs(m.v - x.v - pV * (m.u - x.u)) })).sort((a, b) => a.d - b.d)[0];
    if (r.d < 0.56 * pasV) notes.push(`${nomSalle(GAUCHE)} ${r.x.heure} : une marque à la main dans la marge${/\d/.test(m.t) ? `, lue « ${m.t} »` : ""}. Si c’est la taille d’un groupe, ajoutez-la dans l’Atelier.`);
  });

  /* ---------- Colonne Dîners ---------- */
  const droiteCol = M.filter(m => !deborde(m) && m.v > haut + 0.5 * H && place(m) >= 1.78 && place(m) < (sansTitres ? 3.5 : 3.1)), uD = v => uC(v) + W(v);
  droiteCol.forEach(m => { m.v0 = m.v - pente(droiteCol, m) * (m.u - uD(m.v)); });
  droiteCol.sort((a, b) => a.v0 - b.v0);
  // Un bandeau aux lettres espacées est parfois lu en morceaux : « GESTION » + « DE FOULE »
  const tetes = [], enTete = new Set();
  droiteCol.forEach(m => {
    if (enTete.has(m)) return;
    if (estConsigne(m.t)) { enTete.add(m); tetes.push({ v0: m.v0, poste: "FIN" }); return; }
    const rang = droiteCol.filter(x => !enTete.has(x) && Math.abs(x.v0 - m.v0) < 0.45 * H).sort((a, b) => a.u - b.u);
    const poste = bandeau(rang.map(x => x.t).join("")), seul = bandeau(m.t);
    if (!poste && !seul) return;
    (poste ? rang : [m]).forEach(x => enTete.add(x));
    tetes.push({ v0: m.v0, poste: poste || seul });
  });
  // La fin de la colonne n'a aucun poste sous elle
  const dernier = Math.max(...tetes.filter(t => t.poste !== "FIN").map(t => t.v0));
  for (let i = tetes.length - 1; i >= 0; i--) if (tetes[i].poste === "FIN" && tetes[i].v0 < dernier) tetes.splice(i, 1);
  const fin = tetes.find(t => t.poste === "FIN")?.v0 ?? 1e9, plages = [], durees = [], rangsD = [];
  droiteCol.forEach(m => {
    if (enTete.has(m) || m.v0 > fin || !tetes.length || m.v0 < tetes[0].v0) return;
    if (estHoraire(m.t)) {
      const d = /(\d{2,3})\s*m[iíì]n/i.exec(m.t), voisin = plages.find(p => Math.abs(p.v0 - m.v0) < 0.45 * H);
      if (voisin) voisin.mots.push(m); else plages.push({ v0: m.v0, mots: [m] });
      if (d) durees.push({ v0: m.v0, d: +d[1] });
      return;
    }
    if (lireDuree(m.t)) return durees.push({ v0: m.v0, d: lireDuree(m.t) });
    if (!/\p{L}{2}/u.test(m.t) || (!sansTitres && place(m) > 2.35)) return;
    const meme = rangsD.find(r => Math.abs(r.v0 - m.v0) < 0.45 * H);
    if (meme) { meme.mots.push(m); return; }
    rangsD.push({ v0: m.v0, mots: [m] });
  });
  const pasD = mediane(rangsD.slice(1).map((r, i) => r.v0 - rangsD[i].v0).filter(d => d < 3 * H)) || 1.5 * H;
  // Chaque pause va au nom le plus proche, en commençant par les paires les plus nettes
  const unir = (l, cle) => {
    const ecarts = rangsD.flatMap(r => l.map(p => ({ r, p, d: p.v0 - r.v0 }))).filter(x => Math.abs(x.d) < 0.75 * pasD);
    const biais = mediane(rangsD.map(r => ecarts.filter(x => x.r === r).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0]?.d).filter(d => d !== undefined));
    ecarts.map(x => ({ ...x, e: Math.abs(x.d - biais) })).filter(x => x.e < 0.55 * pasD).sort((a, b) => a.e - b.e).forEach(x => {
      if (x.r[cle] || x.p.pris) return;
      x.r[cle] = x.p; x.p.pris = true;
      if (x.e > 0.35 * pasD) x.r.doute = true;
    });
  };
  plages.forEach(p => { p.t = p.mots.sort((a, b) => a.u - b.u).map(m => sansDuree(m.t)).join(p.mots.length > 1 && !p.mots.some(m => /-/.test(m.t)) ? "-" : ""); p.s = Math.min(...p.mots.map(m => m.s)); p.h = lirePlage(p.t); });
  unir(plages, "plage"); unir(durees, "duree");
  const postesLus = rangsD.map(r => {
    const poste = tetes.filter(t => t.v0 < r.v0).pop()?.poste, brut = r.mots.sort((a, b) => a.u - b.u).map(m => m.t).join(" "), nom = lireNom(brut).nom, s = Math.min(...r.mots.map(m => m.s));
    const p = r.plage, d = r.duree?.d;
    let { debut = null, fin = null, net = true } = p?.h || {}, sur = s >= 0.9 && !r.doute;
    if (p && d) {
      const juste = debut && fin && Math.abs(minutes(fin) - minutes(debut) - d) <= 1;
      if (!juste && !debut !== !fin) { // une seule des deux heures est lisible : la durée donne l'autre
        const m = debut ? minutes(debut) + d : minutes(fin) - d, h = enHeure(Math.floor(m / 60), String(m % 60).padStart(2, "0"));
        if (debut) fin = h; else debut = h;
        sur = false; notes.push(`${nom} : pause complétée avec sa durée (${debut} à ${fin}), à comparer avec la feuille.`);
      } else if (!juste) { sur = false; notes.push(debut ? `${nom} : la pause lue (${debut} à ${fin}) ne fait pas ${d} min.` : `${nom} : les heures de la pause sont illisibles.`); }
    } else if (p && (!net || !debut || !fin || p.s < 0.85)) { sur = false; notes.push(`${nom} : pause mal lue, à comparer avec la feuille.`); }
    else if (d) { sur = false; notes.push(`${nom} : une pause de ${d} min est inscrite, mais ses heures sont illisibles.`); }
    const g = Math.min(...r.mots.map(m => m.u - m.w / 2)), dr = Math.max(...r.mots.map(m => m.u + m.w / 2)), vm = r.mots[0].v;
    return { poste, nom, debut, fin, quart: null, releve: "", s, sur, barre: r.mots.some(m => m.trait >= BARRE), milieu: r.mots.length === 1 ? r.mots[0].milieu : undefined, min: /\d/.test(brut.replace(/\(.*?\)/g, "")) ? 0 : Math.min(...r.mots.map(m => m.min ?? 1)), cadre: cadre(g - 1.5 * H, dr + 1.5 * H, vm - 1.1 * H, vm + 0.9 * H) };
  }).filter(l => l.nom);
  // Un nom lu au-dessus de tout titre reconnu n'a pas de poste : on le dit au lieu de l'oublier
  const sansPoste = postesLus.filter(l => !l.poste), postes = postesLus.filter(l => l.poste);
  if (sansPoste.length) notes.push(`Poste illisible pour ${sansPoste.map(l => l.nom).join(", ")} : à ajouter dans l’Atelier.`);
  // Une pause sans nom est peut-être un oubli du manager : on dit laquelle
  plages.filter(p => !p.pris).forEach(p => {
    const poste = POSTE_LU[tetes.filter(t => t.v0 < p.v0).pop()?.poste] || "Dîners", { debut, fin } = p.h;
    notes.push(debut && fin ? `${poste} : une pause de ${debut} à ${fin} n’a pas de nom à côté.${debut >= fin ? " Ses heures sont aussi à vérifier." : ""}` : `${poste} : une pause sans nom, aux heures incomplètes (« ${p.t} »).`);
  });
  /* Feuille coupée ou cachée : des gens manquent sans que rien ne paraisse. On compare avec les postes qui sont sur toutes les feuilles. */
  const lusT = new Set(tetes.map(t => t.poste)), aNoms = new Set(postes.map(l => l.poste)), liste = l => l.map(x => POSTE_LU[x]).join(", ");
  const absents = ["MULTISERVICES", "VOLANTS", "INFO", "EXPO", "BOUTIQUE"].filter(x => !lusT.has(x)), theatres = ["THEATRES", "THEATRES_AM", "THEATRES_PM"].filter(x => lusT.has(x));
  if (!theatres.length) absents.push("THEATRES");
  else if (theatres.join() === "THEATRES_AM" && spectacles.some(l => l.nom && l.heure >= "19:00")) absents.push("THEATRES_PM");
  const vides = [...lusT].filter(x => POSTE_LU[x] && !aNoms.has(x));
  if (absents.length || !lusT.has("FIN")) notes.unshift(`${absents.length ? `Je n’ai pas vu ${absents.length > 1 ? "ces postes" : "ce poste"} sur la photo : ${liste(absents)}. Des noms peuvent manquer ou être rangés au mauvais poste.` : "Je n’ai pas vu le bas de la feuille : des noms peuvent manquer."} Toute la feuille est-elle dans le cadre ?`);
  if (vides.length) notes.push(`Aucun nom lu sous : ${liste(vides)}.`);
  if (!postes.length) throw erreur(spectacles.some(s => s.nom) ? "La colonne Dîners est illisible. Reprenez la photo avec toute la feuille dans le cadre." : "Cette feuille ne contient encore aucun nom.");

  // Un nom barré ou à peine lisible ne doit pas servir à corriger les autres
  const seuls = new Set([...spectacles.filter(l => l.sur && !l.barre).map(l => nu(l.nom)), ...postes.map(l => nu(l.nom))]), melange = n => new Set(n.split(/[\s-]+/).map(nu).filter(x => x.length > 2 && x !== nu(n) && seuls.has(x))).size > 1;
  const louches = postes.filter(l => l.barre || l.s < 0.8 || l.min < 0.3 || melange(l.nom)), sains = postes.filter(l => !louches.includes(l));
  // Deux noms dans la même case, dont un seul connu : sans doute un remplaçant, même si le trait n'a pas été vu
  const ecrits = new Set(postes.map(l => nu(l.nom))), simples = new Set([...postes, ...spectacles].filter(l => l.nom && !/[\s-]/.test(l.nom)).map(l => nu(l.nom)));
  spectacles.forEach(l => { if (!l.ajout && /[\s-]/.test(l.nom) && !ecrits.has(nu(l.nom)) && l.nom.split(/[\s-]+/).some(x => x.length > 2 && simples.has(nu(x)))) { l.sur = false; l.barre = l.double = true; } });
  accorder(sains, spectacles.filter(l => !l.ajout && !l.double), nomsConnus);
  const sansNom = remplacements(sains, louches, spectacles, notes, nomsConnus), gardes = postes.filter(l => !sansNom.includes(l));
  const doutes = [...postes, ...spectacles].filter(l => !l.sur && (!l.ajout || (l.ajout === "?" && !l.barre))).length, net0 = mediane(M.map(m => m.s));
  if (net0 < 0.93 || doutes > 0.25 * (postes.length + spectacles.length)) throw erreur("La photo est trop floue ou prise de trop loin pour une lecture sûre. Rapprochez-vous : la feuille doit remplir l’écran.");
  const net = ({ s, min, milieu, barre, double, ajout, ajoutS, cadre, ...x }) => x;
  // Chaque lecture douteuse, avec l'endroit où elle se trouve sur l'image
  const aVerifier = [
    ...spectacles.filter(l => !l.sur).map(l => ({ type: "spectacle", salle: l.salle, heure: l.heure, nom: l.nom, cadre: l.cadre })),
    ...postes.filter(l => !l.sur).map(l => ({ type: "diner", poste: l.poste, debut: l.debut, fin: l.fin, nom: sansNom.includes(l) ? "" : l.nom, cadre: l.cadre }))
  ];
  return { date: iso, datesPossibles, postes: gardes.map(net), spectacles: spectacles.map(net), notes: [], remarques: notes, aVerifier };
}

/* Un nom ajouté à la main remplace le nom imprimé, au-dessus ou à côté. L'écriture se lit mal : on propose le prénom
   de la feuille qui lui ressemble le plus, toujours « à vérifier ». Un nom barré sans remplaçant est gardé.
   Rend les lignes de Dîners dont le nom est illisible. */
function remplacements(sains, louches, spectacles, notes, connus) {
  const salleNom = l => `${l.salle === "CHAOS" ? "Chaos" : "Voie lactée"} ${l.heure}`, uniques = l => [...new Set(l)];
  const plusProche = (n, liste, max) => {
    const c = liste.map(x => ({ x, e: ecart(nu(n), nu(x)) / Math.max(3, nu(x).length) })).sort((a, b) => a.e - b.e);
    return c[0] && c[0].e <= max && (!c[1] || c[1].e - c[0].e >= 0.1) ? c[0].x : null;
  };
  // Seuls les noms lus nettement et sans trait servent de candidats
  const nets = spectacles.filter(l => l.nom && !l.ajout && !l.barre && l.sur), surs = uniques([...nets.map(l => l.nom), ...sains.filter(l => l.sur).map(l => l.nom), ...connus.map(n => n.toUpperCase())]);
  // « PRÉNOM-AUTRE » : le trait colle le remplaçant au nom barré. On coupe après le prénom connu.
  // Si le trait est du côté droit, c'est l'inverse : le remplaçant est devant.
  const couper = (t, milieu = 0) => {
    const L = t.replace(/[^\p{L}]/gu, "");
    let mieux = null;
    if (!surs.some(n => nu(n) === nu(t))) for (const nom of surs) for (let i = Math.max(3, nu(nom).length - 1); i <= L.length - 3; i++) {
      const e = ecart(nu(L.slice(0, i)), nu(nom)), note = e + 0.1 * Math.abs(i - nu(nom).length);
      if (milieu <= 0.6 && e <= nu(nom).length / 4 && (!mieux || note < mieux.note)) mieux = { note, nom, reste: L.slice(i) };
      const f = ecart(nu(L.slice(-i)), nu(nom)), noteF = f + 0.1 * Math.abs(i - nu(nom).length);
      if (milieu > 0.55 && f <= nu(nom).length / 4 && (!mieux || noteF < mieux.note)) mieux = { note: noteF, nom, reste: L.slice(0, -i) };
    }
    return mieux;
  };
  // Un nom hésitant qui ne ressemble à aucun autre : une case vide et la photo valent mieux qu'un prénom inventé
  spectacles.forEach(l => { if (l.nom && !l.ajout && !l.sur && !l.barre && l.s < 0.9 && !couper(l.nom, l.milieu) && !plusProche(l.nom, surs, 0.34)) l.ajout = "?"; });
  const lignes = [...spectacles.filter(l => l.ajout || (l.nom && (l.barre || (!l.sur && couper(l.nom, l.milieu))))), ...louches], barres = [], sansNom = [];
  lignes.forEach(l => {
    const spectacle = !!l.salle, ou = spectacle ? salleNom(l) : `${POSTE_LU[l.poste]}${l.debut && l.fin ? ` (pause de ${l.debut} à ${l.fin})` : ""}`, lu = l.nom;
    const duo = spectacle ? uniques(nets.filter(x => x.salle === l.salle).map(x => x.nom)) : [], coupe = (!l.ajout || l.ajout === "?") && couper(lu, l.milieu);
    // Le nom barré ne donne plus que deux ou trois lettres : l'autre nom est le remplaçant
    const bouts = l.double && !coupe ? lu.split(/[\s-]+/) : [], entier = bouts.find(x => surs.some(n => nu(n) === nu(x)));
    if (entier && bouts.every(x => x === entier || x.length < 4)) { l.nom = entier; l.ajout = "?"; notes.push(`${ou} : la case porte une correction à la main. Je propose ${entier}, à vérifier.`); return; }
    if (coupe) { l.nom = coupe.nom; l.ajout = coupe.reste; l.ajoutS = l.s; }
    // Barré, mais bien lu et sans rien d'autre : le nom reste
    if (!l.ajout && l.barre && (surs.some(n => nu(n) === nu(lu)) || (l.s >= 0.97 && l.min >= 0.8))) { if (!surs.some(n => nu(n) === nu(lu))) l.sur = false; barres.push(ou); return; }
    if (!l.ajout && !l.barre && !coupe) { // Dîners : lettres hésitantes, sans trait
      const v = surs.find(n => nu(n) === nu(lu)) || plusProche(lu, surs, 0.34);
      l.sur = l.sur && !!v && nu(v) === nu(lu);
      if (v) { l.nom = v; return; }
    }
    const imprime = coupe ? coupe.nom : plusProche(l.nom, surs, 0.34) || plusProche(l.nom, duo, duo.length < 4 ? 0.6 : 0.45), autres = x => x !== imprime, main = l.ajout && l.ajout !== "?" ? l.ajout : "";
    const propose = imprime && main ? plusProche(main, surs.filter(autres), 0.34) || plusProche(main, duo.filter(autres), duo.length < 4 ? 0.6 : 0.45) || (l.ajoutS >= 0.9 && main.length > 2 ? main : null) : null;
    l.nom = propose || imprime || ""; l.sur = false; l.ajout ||= "?";
    if (!spectacle && !l.nom) sansNom.push(l);
    notes.push(propose ? `${ou} : ${imprime} semble remplacé à la main. Je propose ${propose}, à vérifier.`
      : `${ou} : ${l.barre || spectacle ? "la case porte une correction à la main que je ne peux pas lire" : "le nom est illisible"}${imprime ? `. J’ai laissé ${imprime}, à vérifier` : lu ? ` (« ${lu} »). Nom à écrire` : ". Nom à écrire"}.`);
  });
  if (barres.length) notes.push(`${barres.length > 1 ? "Noms barrés" : "Nom barré"} sans remplaçant lu, gardé${barres.length > 1 ? "s" : ""} : ${barres.join(", ")}.`);
  return sansNom;
}

/* Le même prénom revient plusieurs fois sur la feuille : les lectures se corrigent entre elles. */
function accorder(postes, spectacles, connus) {
  const voix = new Map(); // forme lue → poids
  const vote = (n, p) => { if (n) voix.set(n, (voix.get(n) || 0) + p); };
  // Accents possibles dans un prénom français : pas de À ni de Á ; après un A, le point double (ANAÏS) et non le chapeau
  const propre = n => n.replace(/[ÀÁ]/g, "A").replace(/A[ÎÍ]/g, "AÏ").replace(/([AO])É(?=LL?E?$|LL?E?[^\p{L}])/gu, "$1Ë").replace(/Í/g, "Ï").replace(/Ó/g, "Ô").replace(/Ú/g, "Ù").replace(/AÊ/g, "AË").replace(/([QUI])Ï/g, "$1I").replace(/ÉVE(?![\p{L}])/gu, "ÈVE").replace(/^HÉLOIS/, "HÉLOÏS");
  postes.forEach(l => { l.nom = propre(l.nom); vote(l.nom, 2 * l.s); });
  spectacles.forEach(l => { l.nom = propre(l.nom); l.parenthese = propre(l.parenthese); vote(l.nom, l.s); vote(l.parenthese, l.s); });
  const sus = new Map(connus.map(n => [nu(n), n.toUpperCase()]));
  // Accents : un prénom déjà vérifié tranche ; sinon la forme accentuée, plus souvent perdue qu'inventée
  const forme = n => sus.get(nu(n)) || [...voix.keys()].filter(x => nu(x) === nu(n)).map(x => ({ x, p: voix.get(x) * (nu(x) !== x.replace(/[^\p{L}\d]/gu, "") ? 4 : 1) })).sort((a, b) => b.p - a.p)[0]?.x || n;
  const diners = new Set(postes.map(l => nu(l.nom)));
  const voisin = (n, liste) => {
    const k = nu(n), max = k.length >= 7 ? 2 : k.length >= 4 ? 1 : 0, c = [...liste].filter(x => x !== k && ecart(x, k) <= max);
    return c.length === 1 ? c[0] : null;
  };
  const retrouve = k => [...voix.keys()].find(x => nu(x) === k) || k;
  // Colonne Dîners : une lettre douteuse est corrigée par les prénoms déjà vérifiés, ou par les spectacles
  const vus = new Map(); spectacles.forEach(s => { if (s.nom) vus.set(nu(s.nom), (vus.get(nu(s.nom)) || 0) + 1); });
  postes.forEach(l => {
    if (l.s >= 0.97 || sus.has(nu(l.nom)) || vus.has(nu(l.nom))) return;
    const v = voisin(l.nom, sus.size ? new Set([...sus.keys(), ...vus.keys()]) : vus.keys());
    if (v) { if (!vus.has(v)) l.sur = false; diners.delete(nu(l.nom)); l.nom = sus.get(v) || retrouve(v); diners.add(v); }
  });
  spectacles.forEach(l => ["nom", "parenthese"].forEach(c => {
    if (!l[c] || diners.has(nu(l[c]))) { if (l[c] && c === "nom" && l.s > 0.75) l.sur = l.sur || l.s > 0.8; return; }
    const v = voisin(l[c], diners);
    if (v) { if (l.s >= 0.97) l.sur = false; else l.sur = true; l[c] = retrouve(v); }
  }));
  postes.forEach(l => { l.nom = forme(l.nom); });
  spectacles.forEach(l => { l.nom = l.nom && forme(l.nom); l.parenthese = l.parenthese && forme(l.parenthese); });
}

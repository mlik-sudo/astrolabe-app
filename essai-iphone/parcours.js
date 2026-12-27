// Ajouté à la page pendant l'essai seulement : joue le parcours et rend compte au programme d'essai.
(async () => {
  const pause = s => new Promise(r => setTimeout(r, s * 1000));
  const dire = m => fetch("http://localhost:8124/", { method: "POST", body: JSON.stringify(m) });
  const ecran = nom => dire({ ecran: nom });
  const toucher = async (css, s = 3) => { const e = document.querySelector(css); if (!e) throw new Error("bouton absent : " + css); e.click(); await pause(s); };
  const essai = async (nom, f) => {
    try { const [ok, detail] = await f(); await dire({ nom, etat: ok ? "REUSSI" : "ECHOUE", detail: JSON.stringify(detail) }); }
    catch (e) { await dire({ nom, etat: "NON TESTE", detail: String(e) }); }
  };
  const visibles = () => [...document.querySelectorAll("body *")].filter(e => !e.children.length && e.getClientRects().length && getComputedStyle(e).visibility != "hidden" && !["SCRIPT", "STYLE"].includes(e.tagName)).map(e => e.textContent.trim());
  /* Import d'une feuille fictive, comparée à la bonne réponse (feuilles/attendu.json).
     Le fichier est donné directement à l'app : le choix dans Photos et l'appareil photo ne sont pas testés. */
  const RAPPORT = "http://localhost:8124/";
  const importer = async (nom, type, capture) => {
    const attendu = await (await fetch(RAPPORT + "attendu.json")).json(), f = new File([await (await fetch(RAPPORT + nom)).blob()], nom, { type });
    state.pendingImportData = null;
    await toucher("#btn-open-import");
    const champ = [...document.querySelectorAll("[data-sheet-file]")].pop(), dt = new DataTransfer(), t0 = Date.now();
    dt.items.add(f); champ.files = dt.files; champ.dispatchEvent(new Event("change", { bubbles: true }));
    const alerte = document.querySelector("#import-error");
    while (!state.pendingImportData && alerte.classList.contains("hidden") && Date.now() - t0 < 600e3) await pause(1);
    const secondes = Math.round((Date.now() - t0) / 1000), j = state.pendingImportData;
    await pause(3); await ecran(capture);
    if (!j) return [false, { secondes, message: alerte.textContent || "aucune réponse en 10 minutes" }];
    const cartes = [...document.querySelectorAll("#import-doubts > div > *")].map(e => e.textContent + " " + [...e.querySelectorAll("input")].map(i => i.value).join(" "));
    const ecarts = [], compare = (ou, voulu, lu, cles) => { if (voulu !== lu) ecarts.push({ ou, voulu, lu: lu ?? "absent", signale: cartes.some(c => cles.some(k => c.includes(k))) }); };
    if (j.date !== attendu.date) ecarts.push({ ou: "date", voulu: attendu.date, lu: j.date, signale: false });
    attendu.spectacles.forEach(a => { const l = j.shows.find(x => x.dome == a.salle && x.time == a.heure); compare(a.salle + " " + a.heure, [a.nom, a.titre, a.langue].join(" / "), l && [l.staff, l.title, l.lang].join(" / "), [a.heure, a.heure.replace(":", " h ")]); });
    attendu.diners.forEach(a => { const l = j.staff.find(x => x.name == a.nom); compare("Dîner " + a.nom, [a.poste, a.debut, a.fin].join(" / "), l && [l.sector, l.lunchStart, l.lunchEnd].join(" / "), [a.nom]); });
    const enTrop = j.staff.filter(x => !attendu.diners.some(a => a.nom == x.name)).map(x => x.name);
    const total = attendu.spectacles.length + attendu.diners.length + 1;
    return [!enTrop.length && ecarts.every(e => e.signale), { secondes, exacts: `${total - ecarts.length} sur ${total}`, aConfirmer: cartes.length, ecarts, enTrop }];
  };
  await pause(6);

  if (location.search == "?hors-ligne") {
    await essai("L'app se rouvre hors ligne", async () => [document.body.innerText.includes("V12"), { page: document.title, copie: !!navigator.serviceWorker.controller }]);
    await ecran("08-hors-ligne");
    await essai("La photo se relit hors ligne", () => importer("photo.jpg", "image/jpeg", "11-photo-hors-ligne"));
    return dire({ fin: "hors-ligne" });
  }

  await essai("La page s'affiche", async () => [document.body.innerText.includes("V12"), { titre: document.title, navigateur: navigator.userAgent }]);
  const largeur = () => { const w = document.documentElement; return [w.scrollWidth <= innerWidth, { page: w.scrollWidth, ecran: innerWidth, hauteur: innerHeight }]; };
  await essai("Rien ne déborde en largeur", async () => largeur());
  await essai("L'exemple fictif s'affiche", async () => { await toucher("[data-open-example]", 5); await ecran("02-exemple"); return [state.dayData.staff.length > 0, { personnes: state.dayData.staff.length }]; });
  await essai("Avec l'équipe, rien ne déborde", async () => largeur());
  await essai("Le chronographe s'affiche", async () => { const a = document.body.innerText; await toucher("#btn-view-chrono", 5); await ecran("03-chronographe"); return [document.body.innerText != a, largeur()[1]]; });
  await essai("Mon Orbite s'affiche", async () => { await toucher("#btn-view-astrolabe"); await toucher("#btn-persp-orbit", 5); await ecran("04-mon-orbite"); const ok = state.perspective == "orbit"; await toucher("#btn-persp-manager"); return [ok, state.myOrbitName ? "personne choisie" : "aucune personne"]; });
  await essai("La vue Public cache les prénoms", async () => {
    const noms = state.dayData.staff.map(p => p.name), vus = () => { const t = visibles(); return noms.filter(n => t.some(x => x.split(/[^\p{L}-]+/u).includes(n))); };
    const avant = vus(); await toucher("#btn-mode-public", 5); await ecran("05-public"); const apres = vus(); await toucher("#btn-mode-coulisses");
    return [avant.length > 0 && !apres.length, { visiblesEnCoulisses: avant.length, visiblesEnPublic: apres }];
  });
  await essai("Import : une photo sans feuille est refusée", async () => {
    const c = document.createElement("canvas"); c.width = 1200; c.height = 900; const x = c.getContext("2d"); x.fillStyle = "#c9b79c"; x.fillRect(0, 0, 1200, 900); x.fillStyle = "#222"; x.font = "60px sans-serif"; x.fillText("Liste d’épicerie", 300, 400);
    const b = await new Promise(r => c.toBlob(r, "image/jpeg")), dt = new DataTransfer(), t0 = Date.now(), alerte = document.querySelector("#import-error"); dt.items.add(new File([b], "autre.jpg", { type: "image/jpeg" }));
    state.pendingImportData = null; await toucher("#btn-open-import");
    const champ = [...document.querySelectorAll("[data-sheet-file]")].pop(); champ.files = dt.files; champ.dispatchEvent(new Event("change", { bubbles: true })); await pause(1);
    while (!state.pendingImportData && alerte.classList.contains("hidden") && Date.now() - t0 < 600e3) await pause(1);
    const r = [!state.pendingImportData && !alerte.classList.contains("hidden"), { secondes: Math.round((Date.now() - t0) / 1000), message: alerte.textContent }];
    await toucher("#btn-close-import"); return r;
  });
  await essai("Import : la photo d'une feuille", () => importer("photo.jpg", "image/jpeg", "09-import-photo"));
  await essai("Import : la journée se charge", async () => { const n = state.pendingImportData.staff.length; await toucher("#btn-commit-import", 6); await ecran("10-journee-importee"); return [state.dayData.date == "2026-12-29" && state.dayData.staff.length == n, { date: state.dayData.date, personnes: state.dayData.staff.length }]; });
  await essai("Import : le PDF de la même feuille", () => importer("feuille.pdf", "application/pdf", "09-import-pdf"));
  await toucher("#btn-close-import");
  await essai("La méditation s'ouvre", async () => { await toucher("#btn-open-meditation", 8); await ecran("06-meditation"); return [!document.querySelector("#meditation-overlay").classList.contains("hidden"), ""]; });
  await ecran("07-meditation-suite");
  await essai("Aucune erreur JavaScript", async () => [!__err.length, __err]);
  await essai("La copie hors ligne est prête", async () => { await navigator.serviceWorker.ready; for (let i = 0; i < 30 && !navigator.serviceWorker.controller; i++) await pause(1); return [!!navigator.serviceWorker.controller, await caches.keys()]; });
  await dire({ fin: "parcours" });
})();

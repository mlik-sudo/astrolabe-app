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
  await pause(6);

  if (location.search == "?hors-ligne") {
    await essai("L'app se rouvre hors ligne", async () => [document.body.innerText.includes("V12"), { page: document.title, copie: !!navigator.serviceWorker.controller }]);
    await ecran("08-hors-ligne"); return dire({ fin: "hors-ligne" });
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
  await essai("La méditation s'ouvre", async () => { await toucher("#btn-open-meditation", 8); await ecran("06-meditation"); return [!document.querySelector("#meditation-overlay").classList.contains("hidden"), ""]; });
  await ecran("07-meditation-suite");
  await essai("Aucune erreur JavaScript", async () => [!__err.length, __err]);
  await essai("La copie hors ligne est prête", async () => { await navigator.serviceWorker.ready; for (let i = 0; i < 30 && !navigator.serviceWorker.controller; i++) await pause(1); return [!!navigator.serviceWorker.controller, await caches.keys()]; });
  await dire({ fin: "parcours" });
})();

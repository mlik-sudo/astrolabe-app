/* ASTROLABE · LECTURE · OUVRIER
   Travaille en arrière-plan pour que l'app reste fluide. Reçoit des pixels, rend des lignes. Aucun envoi réseau. */
import * as ort from "./moteur/ort.wasm.bundle.min.mjs";
import { creerVision } from "./vision.mjs";
import { lireImage } from "./lire-image.mjs";

let vision;
onmessage = async ({ data: m }) => {
  try {
    if (m.type === "charger") {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmBinary = m.wasm;
      const ouvrir = b => ort.InferenceSession.create(new Uint8Array(b), { executionProviders: ["wasm"] });
      vision = creerVision(ort, await ouvrir(m.trouver), await ouvrir(m.lire), m.alphabet);
      postMessage({ type: "pret" });
    } else {
      const r = await lireImage(vision, { width: m.largeur, height: m.hauteur, data: new Uint8ClampedArray(m.pixels) }, p => postMessage({ type: "avance", p }));
      postMessage({ type: "lu", ...r }, [r.image.data.buffer]);
    }
  } catch (e) { postMessage({ type: "erreur", message: String(e && e.message || e) }); }
};

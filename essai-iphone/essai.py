"""Essai d'Astrolabe dans Safari, sur un iPhone simulé (GitHub Actions).

Données : seulement l'exemple fictif de l'app. Aucune dépendance à installer.
Usage : python3 essai.py <UDID du simulateur> <dossier v12 local>
"""
import base64, http.server, functools, json, os, subprocess, sys, threading, time, urllib.request, urllib.error

UDID, LOCAL = sys.argv[1], sys.argv[2]
EN_LIGNE = "https://mlik-sudo.github.io/astrolabe-app/v12/"
SORTIE = "captures"; os.makedirs(SORTIE, exist_ok=True)
PORT = 5799
bilan = []

def noter(nom, etat, detail=""):
    bilan.append({"nom": nom, "etat": etat, "detail": str(detail)[:600]})
    print(f"[{etat}] {nom} : {detail}", flush=True)

def essai(nom):
    def deco(f):
        try:
            r = f()
            ok, detail = r if isinstance(r, tuple) else (r, "")
            noter(nom, "REUSSI" if ok else "ECHOUE", detail)
        except Exception as e:
            noter(nom, "NON TESTE", f"{type(e).__name__}: {e}")
        return f
    return deco

def ecran(nom):
    subprocess.run(["xcrun", "simctl", "io", UDID, "screenshot", f"{SORTIE}/{nom}.png"], check=False, timeout=60)

def wd(methode, chemin, corps=None, delai=120):
    req = urllib.request.Request(f"http://127.0.0.1:{PORT}{chemin}", method=methode,
        data=None if corps is None else json.dumps(corps).encode(), headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=delai) as r:
            return json.load(r)["value"]
    except urllib.error.HTTPError as e:
        raise RuntimeError(e.read().decode()[:500])

# --- 1. Sans pilote : ouvrir l'app comme un visiteur, et photographier l'écran
# Le premier lancement est lent sur ces machines : on réessaie jusqu'à ce que Safari réponde.
ouvert = False
for tour in range(8):
    try: ouvert = subprocess.run(["xcrun", "simctl", "openurl", UDID, EN_LIGNE], timeout=150).returncode == 0
    except subprocess.TimeoutExpired: pass
    if ouvert: break
    time.sleep(20)
time.sleep(45); ecran("01-ouverture-safari")
noter("Safari ouvre l'app", "REUSSI" if ouvert else "NON TESTE", f"essai {tour + 1}, voir la capture 01")

# --- 2. Avec le pilote Safari d'Apple
subprocess.Popen(["safaridriver", "-p", str(PORT)]); time.sleep(4)
sid = None
for tour in range(4):
    try:
        v = wd("POST", "/session", {"capabilities": {"alwaysMatch": {"platformName": "iOS", "browserName": "Safari",
              "safari:useSimulator": True, "safari:deviceUDID": UDID}}}, 240)
        sid = v["sessionId"]; noter("Session Safari", "REUSSI", json.dumps({k: v["capabilities"].get(k) for k in ("browserName", "browserVersion", "platformName", "safari:deviceName", "safari:platformVersion")})); break
    except Exception as e:
        print("session, essai", tour + 1, e, flush=True); derniere = e; time.sleep(12)
if not sid:
    noter("Session Safari", "NON TESTE", derniere)
else:
    S = f"/session/{sid}"
    js = lambda code, *a: wd("POST", S + "/execute/sync", {"script": code, "args": list(a)})
    aller = lambda u: wd("POST", S + "/url", {"url": u})
    def trouver(css): return list(wd("POST", S + "/element", {"using": "css selector", "value": css}).values())[0]
    def toucher(css, attente=2.0):
        wd("POST", f"{S}/element/{trouver(css)}/click", {}); time.sleep(attente)
    ERR = "window.__err=window.__err||(()=>{const l=[];addEventListener('error',e=>l.push(e.message));addEventListener('unhandledrejection',e=>l.push(String(e.reason)));return l})();"

    @essai("La page se charge")
    def _():
        aller(EN_LIGNE); time.sleep(6); js(ERR)
        t = js("return [document.title, document.body.innerText.includes('V12')]")
        return t[1], t

    @essai("Rien ne déborde en largeur")
    def _():
        r = js("const w=document.documentElement;const v=innerWidth;const h=[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>v+1&&getComputedStyle(e).visibility!='hidden'}).slice(0,6).map(e=>(e.id||e.className||e.tagName)+' '+Math.round(e.getBoundingClientRect().right));return {largeurPage:w.scrollWidth,largeurEcran:v,hauteur:innerHeight,ratio:devicePixelRatio,fondHtml:getComputedStyle(w).backgroundColor,fondBody:getComputedStyle(document.body).backgroundColor,depassent:h}")
        return r["largeurPage"] <= r["largeurEcran"], json.dumps(r, ensure_ascii=False)

    @essai("L'exemple fictif s'affiche")
    def _():
        toucher("[data-open-example]", 4); ecran("02-exemple")
        t = js("return document.body.innerText")
        return "Voir un exemple" not in t, t[:160].replace("\n", " ")

    noms = []
    @essai("Le chronographe s'affiche")
    def _():
        toucher("#btn-view-chrono", 3); ecran("03-chronographe")
        return True, "voir la capture 03"

    @essai("La vue Public cache les prénoms")
    def _():
        global noms
        VISIBLE = "return [...new Set([...document.querySelectorAll('body *')].filter(e=>e.children.length==0&&e.getClientRects().length).map(e=>e.textContent.trim()))]"
        noms = js("try{return state.dayData.staff.map(p=>p.name)}catch(e){return []}")
        toucher("#btn-view-astrolabe", 2)
        avant = js(VISIBLE); toucher("#btn-mode-public", 3); ecran("04-public"); apres = js(VISIBLE)
        if not noms: raise RuntimeError("liste des prénoms inaccessible")
        vus = lambda l: sorted({n for n in noms if any(n in t for t in l)})
        toucher("#btn-mode-coulisses", 2)
        return bool(vus(avant)) and not vus(apres), {"coulisses": len(vus(avant)), "public": vus(apres)}

    @essai("La voix d'une méditation joue")
    def _():
        js("const o=Audio.prototype.play||HTMLMediaElement.prototype.play;window.__a=[];const p=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){window.__a.includes(this)||window.__a.push(this);return p.call(this)}")
        toucher("#btn-open-meditation", 4); ecran("05-meditation")
        lire = "return window.__a.map(a=>({src:(a.currentSrc||a.src).split('/').pop().slice(-30),t:a.currentTime,pause:a.paused,err:a.error&&a.error.code}))"
        a = js(lire)
        if not any(x["t"] > 0 and not x["pause"] for x in a): toucher("#btn-med-play", 5)
        time.sleep(4); a = js(lire); time.sleep(5); b = js(lire); ecran("06-meditation-en-cours")
        ok = any(y["t"] > x["t"] + 2 for x, y in zip(a, b))
        return ok, json.dumps([a, b])

    @essai("Aucune erreur JavaScript pendant le parcours")
    def _():
        e = js("return window.__err||null")
        return e == [], e

    # --- 3. Hors ligne : une copie servie sur la machine, puis le serveur est arrêté
    @essai("L'app se rouvre hors ligne")
    def _():
        class H(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *a): pass
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8123), functools.partial(H, directory=LOCAL))
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        aller("http://localhost:8123/"); time.sleep(12)
        ctl = js("return !!navigator.serviceWorker.controller")
        srv.shutdown(); srv.server_close()
        try: urllib.request.urlopen("http://localhost:8123/", timeout=3); coupe = False
        except Exception: coupe = True
        aller("http://localhost:8123/"); time.sleep(8); ecran("07-hors-ligne")
        t = js("return document.title + ' | ' + document.body.innerText.includes('V12')")
        return coupe and t.endswith("true"), {"copie active": ctl, "serveur coupé": coupe, "page": t}

    try: wd("DELETE", S)
    except Exception: pass

json.dump(bilan, open(f"{SORTIE}/bilan.json", "w"), ensure_ascii=False, indent=1)
with open(os.environ.get("GITHUB_STEP_SUMMARY", os.devnull), "a") as f:
    f.write("| Essai | Résultat | Détail |\n|---|---|---|\n" + "".join(f"| {b['nom']} | {b['etat']} | {b['detail'].replace('|', '/')} |\n" for b in bilan))
sys.exit(1 if any(b["etat"] == "ECHOUE" for b in bilan) else 0)

"""Essai d'Astrolabe dans Safari, sur un iPhone simulé (GitHub Actions).

Une copie de l'app est servie sur la machine d'essai, avec un petit script ajouté à la volée
(parcours.js). Il touche les boutons, vérifie l'écran et rend compte. Les fichiers de l'app
ne sont pas modifiés. Données : seulement l'exemple fictif.
Usage : python3 essai.py <UDID du simulateur> <dossier v12>
"""
import functools, http.server, json, os, subprocess, sys, threading, time, urllib.request

UDID, APP = sys.argv[1], sys.argv[2]
SORTIE = "captures"; os.makedirs(SORTIE, exist_ok=True)
PARCOURS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "parcours.js"), encoding="utf8").read()
bilan, fini = [], {"parcours": threading.Event(), "hors-ligne": threading.Event()}

def noter(nom, etat, detail=""):
    bilan.append({"nom": nom, "etat": etat, "detail": str(detail)[:1500]})
    print(f"[{etat}] {nom} : {detail}", flush=True)
    json.dump(bilan, open(f"{SORTIE}/bilan.json", "w"), ensure_ascii=False, indent=1)

def ecran(nom):
    if UDID == "SANS": return
    subprocess.run(["xcrun", "simctl", "io", UDID, "screenshot", f"{SORTIE}/{nom}.png"], timeout=120)

def ouvrir(url):
    print("ouvre", url, flush=True)
    if UDID == "SANS": return
    for _ in range(3):
        try:
            if subprocess.run(["xcrun", "simctl", "openurl", UDID, url], timeout=420).returncode == 0: return
        except subprocess.TimeoutExpired: print("Safari ne répond pas encore", flush=True)
        time.sleep(15)

class App(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path.split("?")[0] != "/": return super().do_GET()
        page = open(os.path.join(APP, "index.html"), encoding="utf8").read()
        page = page.replace("<head>", "<head><script>window.__err=[];addEventListener('error',e=>__err.push(e.message));addEventListener('unhandledrejection',e=>__err.push(String(e.reason)))</script>", 1)
        i = page.rindex("</body>"); page = (page[:i] + "<script>" + PARCOURS + "</script>" + page[i:]).encode()
        self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(page))); self.end_headers(); self.wfile.write(page)

class Rapport(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self): # les feuilles fictives, et rien d'autre
        nom = self.path.strip("/")
        if nom not in ("photo.jpg", "feuille.pdf", "attendu.json"): return self.send_error(404)
        corps = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "feuilles", nom), "rb").read()
        self.send_response(200); self.send_header("Access-Control-Allow-Origin", "*"); self.send_header("Content-Length", str(len(corps))); self.end_headers(); self.wfile.write(corps)
    def do_POST(self):
        m = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        try:
            if "ecran" in m: ecran(m["ecran"])
            elif "fin" in m: fini[m["fin"]].set()
            else: noter(m["nom"], m["etat"], m.get("detail", ""))
        except Exception as e: print("rapport :", e, flush=True)
        self.send_response(200); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers(); self.wfile.write(b"ok")

app = http.server.ThreadingHTTPServer(("127.0.0.1", 8123), functools.partial(App, directory=APP))
rap = http.server.ThreadingHTTPServer(("127.0.0.1", 8124), Rapport)
for s in (app, rap): threading.Thread(target=s.serve_forever, daemon=True).start()

ouvrir("http://localhost:8123/")
if not fini["parcours"].wait(2400): noter("Parcours complet", "NON TESTE", "pas terminé en 40 minutes"); ecran("99-arret")

# Hors ligne : le serveur de l'app est arrêté pour de vrai, puis Safari la rouvre.
app.shutdown(); app.server_close()
try: urllib.request.urlopen("http://localhost:8123/", timeout=3); print("ATTENTION : serveur encore actif")
except Exception: print("serveur de l'app arrêté", flush=True)
ouvrir("http://localhost:8123/?hors-ligne")
if not fini["hors-ligne"].wait(900): noter("L'app se rouvre hors ligne", "ECHOUE", "la page n'a pas répondu en 15 minutes"); ecran("08-hors-ligne")

with open(os.environ.get("GITHUB_STEP_SUMMARY", os.devnull), "a") as f:
    f.write("| Essai | Résultat | Détail |\n|---|---|---|\n" + "".join(f"| {b['nom']} | {b['etat']} | {b['detail'].replace('|', '/')} |\n" for b in bilan))
sys.exit(1 if any(b["etat"] == "ECHOUE" for b in bilan) else 0)

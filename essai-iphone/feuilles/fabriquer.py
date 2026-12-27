"""Fabrique une feuille du jour entièrement fictive : une « photo », un PDF et la bonne réponse.

Les heures et les titres viennent de la programmation déjà publiée dans l'app. Les prénoms sont des
étoiles qui ne sont PAS dans l'exemple de l'app : le lecteur ne les a jamais vus.
Usage : python3 fabriquer.py <dossier de la version> [date]   (demande Pillow, numpy et reportlab)
"""
import json, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

APP, DATE = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "2026-12-29"
ICI = os.path.dirname(os.path.abspath(__file__))
html = open(os.path.join(APP, "index.html"), encoding="utf8").read()
i = html.index("REAL_DAYS =") + len("REAL_DAYS =")
jour = json.JSONDecoder().raw_decode(html[i:].lstrip())[0][DATE]
random.seed(7); np.random.seed(7)

POSTES = [("MULTISERVICES", "MULTISERVICES", ["DENEB"]), ("THÉÂTRES", "THEATRES", ["RIGEL", "CAPELLA", "PROCYON", "ÉLECTRE", "BELLATRIX", "HADAR"]),
          ("VOLANTS", "VOLANTS", ["MIZAR", "ALGOL"]), ("INFORMATION", "INFO", ["SCHEDAR", "THUBAN"]), ("EXPO / CONTACT 77", "EXPO", ["ALCYONE", "MÉROPE"]),
          ("BOUTIQUE", "BOUTIQUE", ["ELNATH"])]
PAUSES = [("11:30", "12:15"), ("12:00", "12:45"), ("12:45", "13:30"), ("13:00", "13:45"), ("14:00", "14:30"), ("17:00", "17:45")]
theatre = POSTES[1][2]
spectacles = []
for salle, pas in (("VOIE_LACTEE", 0), ("CHAOS", 3)):
    for k, s in enumerate(sorted((s for s in jour["shows"] if s["dome"] == salle), key=lambda s: s["time"])):
        spectacles.append({"salle": salle, "heure": s["time"], "titre": s["title"], "langue": s["lang"], "nom": theatre[(k + pas) % len(theatre)]})
diners, k = [], 0
for _, code, noms in POSTES:
    for n in noms:
        a, b = PAUSES[k % len(PAUSES)]; k += 1
        diners.append({"poste": code, "nom": n, "debut": a, "fin": b})
json.dump({"date": DATE, "spectacles": spectacles, "diners": diners}, open(f"{ICI}/attendu.json", "w"), ensure_ascii=False, indent=1)

# Une seule mise en page, dessinée deux fois : pixels et PDF
L, H, BLOCS = 1900, 1760, []
def t(x, y, texte, taille=30, gras=False): BLOCS.append((x, y, texte, taille, gras))
hm = lambda h: h.replace(":", "H")
minutes = lambda h: int(h[:2]) * 60 + int(h[3:])
t(640, 60, jour["dateLabel"], 44, True)
X = {"VOIE_LACTEE": 80, "CHAOS": 650}
for salle, titre in (("VOIE_LACTEE", "VOIE LACTÉE"), ("CHAOS", "CHAOS")):
    t(X[salle] + 130, 150, titre, 38, True)
    lignes = [s for s in spectacles if s["salle"] == salle]; pas = 1400 / max(len([s for s in spectacles if s["salle"] == x]) for x in X)
    for k, s in enumerate(lignes):
        y = 235 + k * pas
        t(X[salle], y, hm(s["heure"]), 30, True); t(X[salle] + 120, y, f"{s['titre']} ({s['langue']})", 20); t(X[salle] + 120, y + 0.36 * pas, s["nom"], 30, True)
t(1330, 150, "DÎNERS", 38, True)
y = 235
for titre, code, _ in POSTES:
    t(1290, y, titre, 28, True); y += 58
    for d in (d for d in diners if d["poste"] == code):
        t(1230, y, d["nom"], 28); t(1460, y, f"{hm(d['debut'])}-{hm(d['fin'])}", 28); t(1720, y, f"{minutes(d['fin']) - minutes(d['debut'])} min", 28); y += 58
    y += 12
t(1230, y + 10, "LÉGENDE", 26, True)
t(430, 1690, "FEUILLE FICTIVE POUR ESSAI", 26)

POLICE = {False: "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf", True: "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"}
im = Image.new("RGB", (L, H), "white"); d = ImageDraw.Draw(im)
pdfmetrics.registerFont(TTFont("N", POLICE[False])); pdfmetrics.registerFont(TTFont("G", POLICE[True]))
k = 0.4; pdf = canvas.Canvas(f"{ICI}/feuille.pdf", pagesize=(L * k, H * k), invariant=1)
for x, y, texte, taille, gras in BLOCS:
    d.text((x, y), texte, font=ImageFont.truetype(POLICE[gras], taille), fill=(25, 25, 30), anchor="lm")
    pdf.setFont("G" if gras else "N", taille * k); pdf.drawString(x * k, (H - y - taille * 0.35) * k, texte)
pdf.save()

# La « photo » : papier crème sur une table, un peu tournée, éclairage inégal, léger flou et grain
fond = Image.new("RGB", (L + 260, H + 260), (92, 74, 58))
papier = Image.new("RGBA", fond.size, (0, 0, 0, 0)); papier.paste(im, (130, 130))
papier = papier.rotate(1.6, resample=Image.BICUBIC); fond.paste(papier, (0, 0), papier)
a = np.asarray(fond).astype(np.float32); h, l = a.shape[:2]
lumiere = np.linspace(1.0, 0.78, l)[None, :, None] * np.linspace(1.0, 0.9, h)[:, None, None]
a = a * lumiere * np.array([1.0, 0.975, 0.92]) + np.random.normal(0, 4, a.shape)
Image.fromarray(a.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)).save(f"{ICI}/photo.jpg", quality=82)
print(len(spectacles), "spectacles,", len(diners), "dîners")

# Essai iPhone

Ouvre une copie d'Astrolabe dans Safari, sur un iPhone simulé par GitHub, et joue un parcours complet avec des données fictives : affichage, vue Public, import d'une feuille (photo et PDF), méditation, hors ligne.
Cette branche sert aux essais. Ne pas la fusionner dans `main` : l'app en ligne n'en dépend pas.

- Relancer : onglet Actions › Essai iPhone › Re-run all jobs.
- Résultat : le résumé de l'essai, et les captures dans `captures-iphone` (gardées 14 jours). Toujours regarder les captures.
- Nouvelle version : ajouter son dossier dans cette branche, remplacer `v12` dans `.github/workflows/essai-iphone.yml` et `V12` dans `parcours.js`.
- Feuille fictive : `python3 essai-iphone/feuilles/fabriquer.py v12 2026-12-29` refait la photo, le PDF et la bonne réponse (`attendu.json`). La date doit être dans la programmation de l'app ; si elle change, la changer aussi dans `parcours.js`.
- Import : l'essai échoue si une lecture est fausse et que l'app ne demande pas de la confirmer.
- Tout enlever : supprimer la branche `essai-iphone`.

Non testé ici : appareil photo et choix dans Photos, vraie feuille froissée ou annotée à la main, son, vrais gestes, écran d'accueil, mise en veille, batterie, chaleur, fluidité.

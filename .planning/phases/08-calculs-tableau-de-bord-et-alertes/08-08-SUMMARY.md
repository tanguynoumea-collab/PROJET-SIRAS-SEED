---
phase: 08-calculs-tableau-de-bord-et-alertes
plan: 08
subsystem: ui
tags: [tableau-de-bord, svg, stock-par-espece, react, vitest]

requires:
  - phase: 08-04
    provides: "FiltreStock, formats, ListeProgressive"
  - phase: 08-05
    provides: "StockParEspece, LigneEspece, Plants, Visuel"
provides:
  - "disposerSachets : géométrie pure des planches (section 16.2)"
  - "PlancheSachets et LegendeSachets : SVG décoratif, réutilisable par la fiche espèce"
  - "StockParEspeceCarte({ stock, onOuvrirStock }) : carte « Stock par espèce »"
affects: [assemblage du tableau de bord, fiche espèce (phase 9)]

tech-stack:
  added: []
  patterns:
    - "La forme dit l'état, une seule teinte (--ok), couleurs par classes CSS"
    - "Requête de conteneur : la disposition suit la largeur de la carte, pas seulement celle de l'écran"

key-files:
  created:
    - src/ui/tableau/planche.ts
    - src/ui/tableau/planche.test.ts
    - src/ui/tableau/PlancheSachets.tsx
    - src/ui/tableau/LigneEspeceVue.tsx
    - src/ui/tableau/StockParEspeceCarte.tsx
    - src/ui/tableau/StockParEspeceCarte.test.tsx
    - src/ui/tableau/stockParEspece.css
  modified: []

key-decisions:
  - "La planche passe sous le nom aussi quand la carte fait moins de 548 px, pas seulement sous 640 px d'écran"
  - "Le pied « lots hors liste » est un seul bouton dont le nom est la phrase entière"

requirements-completed: [TDB-01, TDB-02, TDB-04]

duration: 4min
completed: 2026-12-30
---

# Phase 8 Plan 08 : Stock par espèce en sachets

**La carte « Stock par espèce » dessine un sachet par lot encore en stock, avec grammes, plants, recherche dans toute la liste, repli et ouverture du Stock filtré.**

## Performance

- **Durée :** environ 4 min
- **Tâches :** 2 sur 2
- **Fichiers :** 7 créés, aucun modifié

## Commits

| Tâche | Commit | Sujet |
|---|---|---|
| 1 (RED) | `5e62275` | géométrie des planches de sachets, en échec |
| 1 (GREEN) | `aabca7f` | dessiner les planches de sachets |
| 2 (test) | `c3a041e` | carte du stock par espèce |
| 2 (code) | `318e9cf` | afficher le stock par espèce en sachets |

## Vérifications

- `npx vitest run src/ui/tableau` : 7 fichiers, 60 tests passés (inclut les fichiers alors présents des plans voisins).
- `npm run typecheck` : code 0.
- ESLint sur `src/ui/tableau` : aucune sortie. Sur tout le dépôt : 0 erreur, 35 avertissements (complexité, dans des fichiers hors plan).
- `npm run lint` : sa vérification Prettier signale `scripts/recette/reference-synthese.ts`, fichier non suivi d'un autre exécuteur. Prettier passe sur les fichiers de ce plan.
- Critères `grep` des deux tâches : respectés.

## Deviations from Plan

**1. [Règle 1 - Bug] Planche qui débordait sur une carte étroite**
- **Trouvé pendant :** tâche 2, calcul des largeurs.
- **Problème :** entre 1100 et 1279 px environ, la carte à côté de la colonne de 372 px n'a pas la place pour 30 sachets (246 px) entre le nom et les grammes.
- **Correction :** requête de conteneur `max-width: 547px` qui reprend la disposition téléphone ; `viewBox` et `max-width: 100%` sur le SVG pour les écrans de 320 px. La règle « sous 640 px » du plan est conservée.
- **Fichiers :** `stockParEspece.css`, `PlancheSachets.tsx` (commits `aabca7f`, `318e9cf`).

**Écart de méthode :** pour la tâche 2, le test et le code ont été écrits à la suite ; l'échec du test avant le code n'a pas été exécuté.

## Points à surveiller

- Non vérifié à l'écran (pas de serveur de dev, prévu après la phase) : bascule à 547 px, contour au focus, dessin des sachets.
- `.champ-recherche` et `.btn-discret` viennent de `src/ui/stock/stock.css`, chargé par l'écran Stock.
- Les styles des sachets sont dans `stockParEspece.css`, importé par la carte : la fiche espèce (phase 9) devra l'importer si elle utilise `PlancheSachets` seule.
- Le nom de l'espèce est un texte simple dans `LigneEspeceVue.tsx` : c'est le seul endroit à changer en phase 9.

## Known Stubs

Aucun.

## Self-Check: PASSED

Les 7 fichiers et les 4 commits existent.

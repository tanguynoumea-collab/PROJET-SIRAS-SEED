---
phase: 09-fiche-espece-editable
plan: 15
subsystem: ui
tags: [fiche-lot, fiche-espece, navigation, react, vitest]

requires:
  - phase: 09-fiche-espece-editable
    provides: "ligneEspeceDuLot (09-03), ouvrirEspece et écran Fiche espèce (09-09)"
provides:
  - "Bouton « Voir l'espèce » sous l'étiquette de la fiche d'un lot"
affects: [parcours complet (plan 13)]

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - src/ui/stock/FicheLotVue.espece.test.tsx
  modified:
    - src/ui/stock/FicheLotVue.tsx

key-decisions:
  - "Le bouton reprend le style lien-carte (44 px, discret) des liens vers un écran, et non btn-discret (48 px)"

requirements-completed: [ESP-01]

completed: 2026-12-30
---

# Phase 9 Plan 15 : lien du lot vers son espèce Summary

**Depuis la fiche d'un lot, « Voir l'espèce », placé sous l'étiquette, ouvre la fiche de l'espèce à sa ligne de TabEspeces ; sans espèce dans la liste, le bouton est absent (D-19).**

## Performance

- **Duration:** environ 3 min
- **Tasks:** 1
- **Files modified:** 2

## Task Commits

1. **Tâche 1, « Voir l'espèce »** : `b613346` (test), `8a7497e` (feat)

Les deux tests du bouton présent ont été constatés en échec avant l'implémentation. Les deux tests d'absence passaient déjà, comme attendu avant qu'il existe.

## Vérifications

- `npx vitest run src/ui/stock` : 11 fichiers, 103 tests réussis.
- `npm run typecheck` : code 0.
- `node scripts/verifier-tokens.mjs` : code 0. Prettier : conforme.
- ESLint sur les deux fichiers : code 0, un avertissement de complexité sur `FicheLotVue` (41 pour 20 au plus).
- `FicheLotVue.test.tsx` et `EtiquetteLot.tsx` inchangés ; `ouvrirEspece` présent dans `FicheLotVue.tsx`.

## Deviations from Plan

Aucun écart. `FicheLotVue` importe `cartesDroite.css` pour la classe `lien-carte`, comme `LotsEspeceVue`.

## Points à surveiller

- Rendu à l'écran non contrôlé (1280 et 375 px, clair et sombre).
- Le défilement à l'ouverture de la fiche espèce reste à traiter au plan 12 : ce bouton est en haut de la fiche du lot, mais la page garde sa position.
- Le parcours lot, espèce puis Précédent est à couvrir au plan 13 ; ici la fiche du lot est testée seule.

## Known Stubs

Aucun.

## Self-Check: PASSED

Fichiers présents ; commits `b613346` et `8a7497e` dans l'historique.

---
phase: 09-fiche-espece-editable
plan: 09
subsystem: ui
tags: [fiche-espece, navigation, react, zustand, vitest]

requires:
  - phase: 09-fiche-espece-editable
    provides: "construireFicheEspece (09-03), modifierEspece et MESSAGE_CASE_FORMULE (09-04), affichage des attributs (09-05), planche et jauge (09-14)"
provides:
  - "Adresse #espece/l<ligne> et action ouvrirEspece(ligne)"
  - "EcranEspece : attributs, stock et lots en lecture, états chargement, erreur et espèce absente"
  - "textesEspece.ts : textePlants et nomPlanche partagés"
affects: [modification des attributs (plan 11), liens vers la fiche (plan 12)]

tech-stack:
  added: []
  patterns: ["vues d'affichage sans store, l'écran seul lit les stores"]

key-files:
  created:
    - src/ui/espece/EcranEspece.tsx
    - src/ui/espece/EcranEspece.test.tsx
    - src/ui/espece/AttributsVue.tsx
    - src/ui/espece/StockEspeceVue.tsx
    - src/ui/espece/LotsEspeceVue.tsx
    - src/ui/espece/espece.css
    - src/ui/tableau/textesEspece.ts
  modified:
    - src/store/uiStore.ts
    - src/store/uiStore.test.ts
    - src/ui/shell/Rail.tsx
    - src/ui/shell/Shell.tsx
    - src/ui/shell/Shell.test.tsx
    - src/ui/shell/EmplacementAVenir.tsx
    - src/ui/tableau/LigneEspeceVue.tsx

key-decisions:
  - "Sur la fiche comme au tableau de bord, « Seuil à vérifier après le tri » ne s'affiche que pour un stock sous le seuil"
  - "« Voir les n lots dans le Stock » n'apparaît qu'au-delà de dix lots"

requirements-completed: [ESP-01]

completed: 2026-12-30
---

# Phase 9 Plan 09 : écran Fiche espèce en lecture Summary

**La fiche d'une espèce s'ouvre à `#espece/l<ligne>` et montre ses sept attributs, son stock, ses plants, son seuil et ses lots, avec le retour du navigateur.**

## Performance

- **Duration:** environ 5 min
- **Tasks:** 3
- **Files modified:** 14

## Task Commits

1. **Tâche 1, adresse et navigation** : `041c059` (test), `424518c` (feat)
2. **Tâche 2, attributs, stock et lots** : `750b9d5` (test), `efd52f7` (feat)
3. **Tâche 3, écran et états** : `f99cc3a` (test), `57223fd` (feat), `3315084` (refactor CSS)

Chaque test a été constaté en échec avant son implémentation.

## Vérifications

- `npx vitest run src/ui/espece src/ui/shell src/ui/tableau src/store/uiStore.test.ts` : 16 fichiers, 195 tests réussis.
- `npm run typecheck` : code 0 à la fin. Aux tâches 1 et 2 il sortait en 2, uniquement sur `scripts/recette/reference-synthese.test.ts` (autre exécuteur).
- `node scripts/verifier-tokens.mjs` : code 0. ESLint sur les dossiers touchés : code 0.
- Critères : `ouvrirEspece` dans le type et l'action ; une seule définition de `textePlants` ; `StockParEspeceCarte.test.tsx` inchangé ; `<EcranEspece` une ligne dans `Shell.tsx`.
- Le `grep` de `history.back` trouve deux lignes au lieu d'une : un parcours depuis le tableau, un depuis un lot.

## Deviations from Plan

Aucun écart de comportement demandé. Précisions :

- La légende des sachets (`LegendeSachets`) accompagne la planche de la fiche, comme sur la maquette.
- `espece.css` ramène le contour de focus des lignes de lot à l'intérieur : la liste (`overflow: hidden`) le coupait. L'écran Stock garde ce défaut, hors plan.
- `LotsEspeceVue` importe `cartesDroite.css` pour la classe `lien-carte`.

## Points à surveiller

- Rendu à l'écran non contrôlé (1280 et 375 px, clair et sombre) : jsdom ne mesure ni largeur ni débordement.
- Le défilement n'est pas remis en haut à l'ouverture de la fiche. Quand le plan 12 branchera les liens depuis le bas du tableau de bord, vérifier que la tête reste visible.
- L'adresse désigne une ligne : si la liste des espèces est réordonnée dans Excel, la même adresse montre l'espèce désormais à cette ligne.
- Aucun bouton « Modifier les attributs » (plan 11) et aucun lien vers la fiche (plan 12) : la fiche ne s'ouvre pour l'instant que par son adresse.

## Known Stubs

Aucun.

## Self-Check: PASSED

Fichiers créés présents ; commits `041c059`, `424518c`, `750b9d5`, `efd52f7`, `f99cc3a`, `57223fd`, `3315084` dans l'historique.

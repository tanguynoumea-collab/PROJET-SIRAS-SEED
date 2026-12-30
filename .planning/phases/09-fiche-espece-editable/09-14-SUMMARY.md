---
phase: 09-fiche-espece-editable
plan: 14
subsystem: ui
tags: [css, tableau-de-bord, histogramme, planche, jauge, vitest]

requires:
  - phase: 09-fiche-espece-editable
    provides: types de la synthèse et tests des cartes à jour (plan 03)
provides:
  - planche.css et jauge.css, importées par leur composant (D-24)
  - histogramme à 24 px par colonne, empiétement de --esp-3 sous 640 px (D-30)
  - dispositionTableau.test.ts, garde de largeur
affects: [fiche espèce (écran, plan 09), contrôle à l'écran de la phase 9]

tech-stack:
  added: []
  patterns: [une feuille de style par dessin réutilisable]

key-files:
  created:
    - src/ui/tableau/planche.css
    - src/ui/tableau/jauge.css
    - src/ui/tableau/dispositionTableau.test.ts
  modified:
    - src/ui/tableau/PlancheSachets.tsx
    - src/ui/tableau/Jauge.tsx
    - src/ui/tableau/stockParEspece.css
    - src/ui/tableau/cartesDroite.css

key-decisions:
  - "La légende des sachets suit la planche dans planche.css ; le placement de la planche dans la ligne d'une espèce reste dans stockParEspece.css"

requirements-completed: [ESP-01]

completed: 2026-12-30
---

# Phase 9 Plan 14 : Styles de la planche et de la jauge, histogramme à 24 px : Summary

**La planche et la jauge portent leur propre feuille de style, et les colonnes de l'histogramme font 24 px au moins, avec 318 px disponibles à 375 px pour 13 colonnes (312 px).**

## Tâches

| Tâche | Commit | Contenu |
| ----- | ------ | ------- |
| 1 (D-24) | df85623 | règles déplacées sans changement vers `planche.css` et `jauge.css` |
| 2 (D-30), RED | 244ca6a | test de garde, 2 échecs sur 3 constatés |
| 2 (D-30), GREEN | e5ee4a2 | `minmax(24px, 1fr)` et empiétement sous 640 px |

## Vérifications

- `vitest run dispositionTableau.test.ts StockParEspeceCarte.test.tsx` : 2 fichiers, 23 tests passés.
- `npm run typecheck` : code 0.
- `node scripts/verifier-tokens.mjs` : code 0.
- ESLint (fichiers TS touchés) et Prettier (tous les fichiers touchés) : sans remarque.
- Critères `grep` des deux tâches : conformes.

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

Aucun.

## Reste à contrôler

- Rendu à l'écran, 12 et 13 colonnes à 1280 et 375 px (orchestrateur). Les largeurs viennent des mesures 08-12, jsdom ne les vérifie pas. E2 de `08-VERIFICATION.md` se ferme avec ce contrôle.

## Self-Check: PASSED

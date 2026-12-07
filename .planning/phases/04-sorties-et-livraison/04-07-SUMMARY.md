---
phase: 04-sorties-et-livraison
plan: 07
subsystem: ui
tags: [fiche-lot, sorties, publication, vitest]
requires:
  - phase: 04-06
    provides: BoutonAnnulerSortie, écran Sorties
  - phase: 04-03
    provides: aide et bundle de l'app
provides:
  - fiche du lot reliée aux sorties (bouton préremplissant, annulation par ligne)
  - publication/ régénérée depuis le build final de la phase
affects: [04-08]
tech-stack:
  added: []
  patterns: [état d'annulation dérivé dans construireFiche, permission lue à chaque rendu]
key-files:
  modified:
    - src/domaine/fiche/construireFiche.ts
    - src/domaine/fiche/construireFiche.test.ts
    - src/ui/stock/FicheLotVue.tsx
    - src/ui/stock/FicheLotVue.test.tsx
    - publication/A_PUBLIER.json
    - publication/app/index.html
key-decisions:
  - "Numéro en double : message D-03 à la place du bouton, pas de bouton mort."
patterns-established:
  - "Un négatif historique dont la remarque n'est pas une rectification d'app reste non annulable."
requirements-completed: []
duration: 15min
completed: 2026-12-07
---

# Phase 4 Plan 07 : Fiche du lot et publication Summary

La fiche du lot ouvre l'écran Sorties prérempli, explique le blocage des numéros en double et propose « Annuler cette sortie » par ligne ; `publication/` est régénéré depuis le build final.

## Tâches

| Tâche | Commit | Contenu |
|---|---|---|
| 1 | 1cd9ac1 | `etat` sur `FicheLot.sorties`, bouton `ouvrirSortie(fiche.ligne)`, colonne Action, tests |
| 2 | 255f7c3 | `npm run publication`, ancien haché supprimé, nouveaux fichiers ajoutés |

Fichiers hachés publiés (app) : `index--CJJzmis.js`, `index-CTsj1MZH.css`, `xlsx-BN1j4uYL.js`, plus `index.html`.

## Vérification

typecheck, lint, `npm test` (71 fichiers, 678 tests), build (garde dist propre) et `tests/publication.test.ts` (10 tests) verts. Manifeste : `sample` avec `images: true`, `assets`, `db`, `downloads`. Aucun motif factice dans `publication/`, aucun `SIRAS_base*` suivi, rien sous `donnees/`.

Débordement horizontal à 375 px : le tableau des sorties reste dans `.fiche-defile` (`max-width: 100%`, `overflow-x: auto`) au sein de `.fiche` en colonne flex, sans grille ; pas de `minmax(0, 1fr)` nécessaire. Non vérifié à l'écran (pas d'outil navigateur) : à regarder par l'orchestrateur.

## Deviations from Plan

Aucune écart de fond. Un test a été ajusté : un négatif historique (remarque « Rectification ») donne `non_annulable` (conforme à `estRectification`), et non `rectification`.

## Exigences

SORT-01, SORT-02, LIVR-01 visibles, aucune case cochée : le vérificateur de phase tranche.

## Known Stubs

Aucun.

## Self-Check: PASSED

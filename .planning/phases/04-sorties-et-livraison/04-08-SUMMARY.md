---
phase: 04-sorties-et-livraison
plan: 08
subsystem: recette
tags: [recette, export, tabsorties, livraison]
requires:
  - phase: 04-07
    provides: fiche du lot et publication
provides:
  - contrôleur des sorties ajoutées dans un export (--sorties-depuis)
  - base de recette synthétique signée hors dépôt
  - protocole de recette réelle public
affects: []
tech-stack:
  added: []
  patterns: [contrôleur sans valeur de cellule, lecture XML par regex bornées en [0-9]]
key-files:
  created:
    - scripts/recette/sortiesAjoutees.ts
    - scripts/recette/sortiesAjoutees.test.ts
    - scripts/recette/produire-base-livraison.ts
    - docs/recette/RECETTE_LIVRAISON.md
  modified:
    - scripts/recette/verifier-export.ts
key-decisions:
  - "Seul indicateur numérique rendu par le contrôleur : le signe du poids."
requirements-completed: []
duration: 10min
completed: 2026-12-07
---

# Phase 4 Plan 08 : Préparation de la recette de livraison Summary

Contrôleur des lignes ajoutées à TabSorties (numéro en texte, colonnes A à E, formule F, poids négatif) sans aucune valeur rendue, base de recette synthétique signée et protocole public 04-D1 à 04-D8.

## Tâches

| Tâche | Commit | Contenu |
|---|---|---|
| 1 | ceb75c5 | `analyserSortiesAjoutees`, 5 tests, option `--sorties-depuis` de `verifier-export.ts` |
| 2 | 0b56ee2 | `produire-base-livraison.ts`, `docs/recette/RECETTE_LIVRAISON.md` |

Sortie de la base de recette (valeurs synthétiques) : `donnees/prepare/recette-livraison/SIRAS_base_RECETTE.xlsx`, 17268 octets, LOTS: 10, SHA256 `60d7603b56169b4345443bdcba4fee64d353564c64da8a7ecc000ce5fa8dbc8d`. Hors git (rien sous `donnees/` suivi, `git ls-files | grep SIRAS_base_RECETTE` vaut 0).

## Vérification

typecheck, lint, `npm test` (72 fichiers, 683 tests), build et `tests/publication.test.ts` (10 tests) verts. `publication/` non modifié.

## Items différés

- différé : 04-D1 Installation à blanc sur le second compte (LIVR-01), blocks publication
- différé : 04-D2 Sortie, refus et annulation réels dans TabSorties (SORT-01, SORT-02), blocks publication
- différé : 04-D3 Mise à jour : même adresse, annexe retirée après preuve du pointeur (LIVR-02), blocks publication
- différé : 04-D4 Republication sur l'artifact de Tanguy (go_publication), blocks publication
- différé : 04-D5 Deux onglets ouverts en même temps, en réel, blocks none
- différé : 04-D6 Quota Pro d'une lecture de fiche, blocks none
- différé : 04-D7 Guide suivi sans aide (LIVR-03), blocks publication
- différé : 04-D8 Contrôle visuel des écrans Sorties et Aide, blocks none

Détails (where, do, expected, if_fail) : bloc `<manual-items>` de `04-08-PLAN.md`. Aucun item exécuté, `04-HUMAN-UAT.md` non écrit.

## Deviations from Plan

None - plan exécuté comme écrit.

## Exigences

LIVR-01, LIVR-02, LIVR-03, SORT-01, SORT-02 : aucune case cochée, le vérificateur de phase tranche.

## Known Stubs

Aucun.

## Self-Check: PASSED

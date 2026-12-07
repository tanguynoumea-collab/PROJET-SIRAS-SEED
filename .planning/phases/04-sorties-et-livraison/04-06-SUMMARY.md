---
phase: 04-sorties-et-livraison
plan: 06
subsystem: ui
tags: [sorties, react, vitest, formulaire, historique]
requires:
  - phase: 04-05
    provides: sortiesStore (formulaire, controler, valider, annuler, relireBase, permission)
  - phase: 04-02
    provides: marquerAnnulations, contrôle pur d'une sortie
provides:
  - écran Sorties (carte Nouvelle sortie, carte Dernières sorties) branché dans le Shell
  - BoutonAnnulerSortie en deux temps, réutilisable par la fiche du lot (04-07)
affects: [04-07]
tech-stack:
  added: []
  patterns: [contrôle recalculé à chaque saisie depuis le store, icône plus texte pour chaque gravité]
key-files:
  created:
    - src/ui/sorties/BoutonAnnulerSortie.tsx
    - src/ui/sorties/HistoriqueSorties.tsx
    - src/ui/sorties/HistoriqueSorties.test.tsx
    - src/ui/sorties/ChampLot.tsx
    - src/ui/sorties/FormulaireSortie.tsx
    - src/ui/sorties/EcranSorties.tsx
    - src/ui/sorties/EcranSorties.test.tsx
    - src/ui/sorties/sorties.css
  modified:
    - src/ui/shell/Shell.tsx
    - src/ui/shell/Shell.test.tsx
    - src/ui/stock/baseDeTest.ts
key-decisions:
  - "Aucun choix silencieux d'un lot : les suggestions se choisissent par un clic."
  - "L'historique est trié par numéro de ligne décroissant, 20 lignes puis « Afficher plus »."
patterns-established:
  - "Les erreurs bloquent le bouton, les avertissements le laissent actif ; la couleur n'est jamais le seul signal."
requirements-completed: []
duration: 30min
completed: 2026-12-07
---

# Phase 4 Plan 06 : Écran Sorties Summary

Écran Sorties complet : formulaire guidé avec contrôle visible (stock insuffisant en erreur, stock inconnu en avertissement, lot introuvable, numéro en double, destination hors liste confirmable), historique avec annulation en deux temps, et branchement dans le Shell.

## Tâches

| Tâche | Commit | Contenu |
|---|---|---|
| 1 | 76a6288 | `BoutonAnnulerSortie`, `HistoriqueSorties`, `sorties.css`, tests |
| 2 | 01fffc7 | `ChampLot`, `FormulaireSortie`, `EcranSorties`, branche Shell, tests |

## Vérification

typecheck, lint, `npm test` (71 fichiers, 672 tests) et build verts.

Vérification visuelle sur `npm run dev` : non faite, aucun outil navigateur à ma disposition. L'orchestrateur doit regarder l'écran (formulaire, historique, deux thèmes).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocage] Fixture partagée sans listes de destinations**
- **Found during:** tâche 2 (test du Shell)
- **Issue:** `pret()` de `src/ui/stock/baseDeTest.ts` ne définissait pas `listes.destinations`, ce qui faisait planter le formulaire.
- **Fix:** ajout de `collecteurs: []` et `destinations: []` dans la fixture.
- **Commit:** 01fffc7

**2. Classe `visuellement-cache` absente** : l'en-tête de la colonne d'action s'appelle « Action » en clair, comme le plan le prévoyait en repli.

## Exigences

SORT-01 et SORT-02 sont visibles à l'écran. Aucune case cochée dans REQUIREMENTS.md : le vérificateur de phase tranche.

## Known Stubs

Aucun.

## Self-Check: PASSED

---
phase: 08-calculs-tableau-de-bord-et-alertes
plan: 12
subsystem: ui
tags: [tableau-de-bord, histogramme, estimation]
requires:
  - phase: 08-11
    provides: écran tableau de bord
provides:
  - formaterEstimation (trois chiffres significatifs)
  - histogramme de 12 colonnes sans défilement
affects: [09, 10]
key-files:
  modified: [src/ui/formats.ts, src/ui/tableau/LigneEspeceVue.tsx, src/ui/tableau/StockParEspeceCarte.tsx, src/ui/tableau/cartesDroite.css]
key-decisions:
  - "L'arrondi des plants est un choix d'affichage : le domaine garde le nombre exact, la parité 08-07 ne change pas"
requirements-completed: [TDB-01, TDB-02, TDB-03]
completed: 2026-12-30
---

# Phase 8 plan 12 : écarts relevés à l'écran

**L'histogramme de 12 colonnes tient dans sa carte, les plants s'écrivent en estimation, le compteur dit ce qu'il compte.**

## Commits

- Tâches 1 et 2 : `e058b8e`

## Contrôle à l'écran (deux bases fictives de 464 lots, hors dépôt)

- Avec alertes : 1280 px clair et sombre, 375 px clair. Premier jour sans attribut : 1280, 1100, 768 et 375 px, clair.
- Neuf visuels ouverts vers le Stock : le nombre de lots listés est égal au nombre affiché, et Précédent ramène au tableau.
- Histogramme après correction : largeur du contenu égale à celle du cadre, 322 px (écran de 1280 px) et 294 px (écran de 375 px, avec 12 puis 13 colonnes).
- À 375 px, aucun bouton ni lien visible de l'écran sous 44 px de haut, avant la correction des colonnes.
- Non contrôlé à l'écran : 375 px en thème sombre, 13 colonnes à 1280 px, contour de focus au clavier. À reprendre en DESIGN_REVIEW.

## Vérifications

1 806 tests verts (897 et 909, en deux parts), lint 0 erreur et 35 avertissements, build vert. Types verts avant le reformatage de `StockParEspeceCarte.tsx`.

## Deviations from Plan

Tests écrits avec le code, dans un seul commit, et non dans un commit d'échec préalable.

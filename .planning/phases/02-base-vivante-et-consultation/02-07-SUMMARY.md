---
phase: 02-base-vivante-et-consultation
plan: 07
subsystem: ui
tags: [stock, recherche, fiche, etiquette]
requires: ["02-02", "02-04", "02-06"]
provides:
  - "Écran Stock : recherche à une zone de saisie, liste paginée par 100, aucun résultat"
  - "Fiche d'un lot (#stock/l<ligne>) avec EtiquetteLot kraft, PhotoLot"
affects: [02-08, 02-09, phase 3]
key-files:
  created:
    - src/ui/stock/ListeLots.tsx
    - src/ui/stock/FicheLotVue.tsx
    - src/ui/stock/EtiquetteLot.tsx
    - src/ui/stock/PhotoLot.tsx
    - src/ui/stock/stock.css
    - src/ui/stock/baseDeTest.ts
    - src/ui/stock/EcranStock.test.tsx
    - src/ui/stock/FicheLotVue.test.tsx
    - src/store/uiStore.test.ts
  modified:
    - src/store/uiStore.ts
    - src/ui/stock/EcranStock.tsx
key-decisions:
  - "Le hash porte la ligne Excel (#stock/l<ligne>), pas le numéro, car les numéros peuvent être en double."
requirements-completed: []
metrics:
  tasks: 2
  files: 11
completed: 2026-12-04
---

# Phase 2 Plan 07 : Écran Stock et fiche du lot Summary

Recherche libre (useDeferredValue sur `rechercher`), compteur aria-live, pagination par 100, état « aucun résultat » avec effacement des filtres, et fiche du lot (étiquette kraft, stock calculé ou « Stock inconnu » sans rouge, graines, sorties, qualité, contrôles, photo d'origine, bouton sortie désactivé).

## Commits
- 52e7c8f feat(02-07): recherche et liste des lots
- cda21b3 feat(02-07): fiche du lot avec étiquette kraft et photo d'origine

## Deviations from Plan

**1. [Rule 3 - Lint] PhotoLot** : la règle `react-hooks/set-state-in-effect` interdit le setState direct dans l'effet ; l'état « base indisponible » est dérivé au rendu et la fiche remonte `PhotoLot` par `key` de ligne. Comportement inchangé.

**2. Fichier `baseDeTest.ts`** ajouté (fixtures partagées par les deux fichiers de test), non listé au plan.

Exigences STOCK-01 et STOCK-02 non cochées (consigne de l'orchestrateur).

## Différé : 02-D1
Écran Stock et fiche du lot, thèmes clair et sombre, PC et téléphone (375 px). Non inscrit dans `02-HUMAN-UAT.md` : la skill `gsd-file-manuelle` interdit à l'exécuteur d'écrire ce fichier ; l'orchestrateur ou le mod argos doit le créer (`result: pending`, ne bloque pas).

## Known Stubs
Aucun. Le bouton « Enregistrer une sortie » est désactivé volontairement (phase suivante).

## Self-Check: PASSED
Gate : typecheck, lint, 258 tests (avec SIRAS_BASE), build verts.

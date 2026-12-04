---
phase: 02-base-vivante-et-consultation
plan: 06
subsystem: ui
tags: [store, shell, base, zustand]
requires: ["02-02", "02-04"]
provides:
  - "baseStore, useEtatBase (chargement, pret, erreur)"
  - "EtatBase, CompteurLots dans le Shell"
  - "EcranStock, EcranExport, PageReglages (bouchons)"
affects: [02-07, 02-08]
key-files:
  created:
    - src/store/baseStore.ts
    - src/store/baseStore.test.ts
    - src/ui/shell/EtatBase.tsx
    - src/ui/stock/EcranStock.tsx
    - src/ui/export/EcranExport.tsx
    - src/ui/reglages/PageReglages.tsx
  modified:
    - src/main.tsx
    - src/ui/shell/Shell.tsx
    - src/ui/shell/Rail.tsx
    - src/ui/shell/Shell.test.tsx
    - src/ui/theme/base.css
key-decisions:
  - "Le démarrage de la base a lieu après le premier rendu ; en mode hors-claude, aucun dépôt n'est créé."
requirements-completed: []
metrics:
  tasks: 2
  files: 11
completed: 2026-12-04
---

# Phase 2 Plan 06 : Base branchée sur l'app Summary

Store Zustand de la base (index, anomalies par ligne, bienvenue unique mémorisée dans `app/preferences`), démarrage dans `main.tsx` après le premier rendu, bandeaux d'état dans le Shell (chargement, bienvenue, repli, erreur avec Réessayer ou Réparer), compteur de lots en en-tête et pied de rail, routage vers les écrans dédiés.

## Commits
- 2721122 feat(02-06): store de la base et démarrage
- d73924e feat(02-06): état de la base dans le shell et écrans dédiés

## Deviations from Plan
Aucune. Exigences PLAT-02 et PLAT-03 non cochées (consigne de l'orchestrateur).

## Known Stubs
- `EcranStock` et `EcranExport` rendent `EmplacementAVenir` (remplacés par 02-07 et 02-08) ; `PageReglages` rend `EtatApp` (02-08). Voulu par le plan.

## Self-Check: PASSED
Gate : typecheck, lint (dont verifier-tokens), 240 tests (avec SIRAS_BASE), build verts.

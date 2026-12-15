---
phase: 05-format-v2-et-migration-de-la-base
plan: 02
subsystem: domaine/stock
tags: [regles-partagees, statut, restant, identifiant, table-de-verite]
requires: []
provides:
  - arrondir, calculerRestantV2, calculerStatutV2, dernierTest, grainesDisponibles
  - cleIdentifiant, verifierIdentifiant, construireIdentifiant, indexerParIdentifiant
  - valeurs fixes v2 (CLOTURES, STATUTS_CALCULES, TYPES_MOUVEMENT, PORTE_SUR, MOTIFS_CLOTURE, TYPES_TEST)
  - verite.json (26 cas, oracle pour 05-06)
affects: [05-05, 05-06, 05-07, phase-6]
key-files:
  created:
    - src/domaine/stock/valeursV2.ts
    - src/domaine/stock/identifiant.ts
    - src/domaine/stock/identifiant.test.ts
    - src/domaine/stock/statut.ts
    - src/domaine/stock/statut.test.ts
    - src/domaine/stock/verite.json
  modified: []
decisions:
  - "stock.ts (v1) laissé intact ; les règles v2 vivent dans de nouveaux fichiers"
metrics:
  completed: 2026-12-08
---

# Phase 5 Plan 02 : règles partagées statut, restant, identifiant

Règles TypeScript pures (restant à 3 décimales loin de zéro, cascade de statut, derniers tests à la manière d'Excel, graines disponibles, identifiant du lot) et table de vérité de 26 cas fictifs, vérifiée par Vitest.

## Commits
- acb7b85 : identifiant du lot et valeurs fixes v2
- ba25119 : règles du restant et du statut, verite.json

## Tests
`npx vitest run src/domaine/stock/` : 3 fichiers, 56 tests verts. typecheck, prettier et eslint verts sur `src/domaine/stock`.

## Deviations from Plan
- Les deux commits test/feat prévus par tâche sont fusionnés en un commit `feat` par tâche (tests et code écrits ensemble) ; le cycle RED séparé n'a pas été commité.
- `identifiant.ts` reformaté par Prettier lors de la tâche 2 (inclus dans le second commit).
- Cas 22 et 23 : masse triée 10 fixée (non précisée par le plan), donc restant 10, Disponible.

## Known Stubs
Aucun.

## Self-Check: PASSED

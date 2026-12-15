---
phase: 06-l-app-sur-le-format-v2
plan: 03
subsystem: domaine/xlsx
tags: [format-v2, ecriture, jszip, atomicite]
requires: [06-01 (detecterFormat, lireTables saisieSeulement), SPEC_V2]
provides: [cellules.ts, ecrireLignesV2, verifierAccordV2, premiereLigneLibreV2, ajouterLignes]
affects: [06-04 a 06-15]
key-files:
  created:
    - src/domaine/xlsx/cellules.ts
    - src/domaine/xlsx/ecritureV2.ts
    - src/domaine/xlsx/ecritureV2.test.ts
    - src/domaine/xlsx/ecritureV2.proprietes.test.ts
    - src/domaine/xlsx/ajouterLignes.ts
    - src/domaine/xlsx/ajouterLignes.test.ts
  modified:
    - src/domaine/xlsx/ecriture.ts
decisions:
  - "ecriture.ts ré-exporte les primitives de cellules.ts : aucun importeur v1 ne change."
metrics:
  tasks: 2
  completed: 2026-12-14
---

# Phase 6 Plan 03 : écriture v2 par SPEC_V2

Primitives XML extraites dans `cellules.ts` (v1 intact), contrat d'écriture v2 dérivé de SPEC_V2 (noms, rôles, formats) et `ajouterLignes` : N lignes dans N tableaux, un seul zip régénéré, tout contrôlé avant la moindre écriture.

## Commits
- e58fda3 : cellules.ts, ecritureV2.ts et leurs tests
- 214a730 : ajouterLignes et ses tests

## Résultats
- Écriture refusée : colonne calculée, colonne inconnue, type non conforme au format, cellule non vide, lignes épuisées, classeur v1.
- Atomicité prouvée : un tableau sans ligne libre fait rejeter l'opération, le Stock n'est pas écrit.
- Intégrité : seules les feuilles cibles diffèrent ; relecture par nom d'en-tête (texte, nombre, date).
- Gate : typecheck, lint, test (117 fichiers, 1214 tests), build verts. Tests v1 d'écriture inchangés et verts.

## Deviations from Plan

None - plan executed exactly as written. (Attribution de commit : Claude Sonnet 5.5, selon le rappel système.)

## Known Stubs

None.

## Self-Check: PASSED

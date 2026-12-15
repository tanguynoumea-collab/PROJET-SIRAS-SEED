---
phase: 06-l-app-sur-le-format-v2
plan: 01
subsystem: domaine/xlsx
tags: [format-v2, lecture, zod, jszip]
requires: [colonnesV2 (SPEC_V2), lireTables]
provides: [ClasseurV2, lireClasseurV2, detecterFormat, classeurV1Vide, BaseChargee.classeurV2]
affects: [06-02 a 06-15]
key-files:
  created:
    - src/domaine/modele/typesV2.ts
    - src/domaine/modele/schemasV2.ts
    - src/domaine/modele/schemasV2.test.ts
    - src/domaine/modele/classeurV1Vide.ts
    - src/domaine/xlsx/format.ts
    - src/domaine/xlsx/format.test.ts
    - src/domaine/xlsx/lectureV2.ts
    - src/domaine/xlsx/lectureV2.test.ts
  modified:
    - src/domaine/xlsx/erreurs.ts
    - src/domaine/xlsx/tables.ts
    - src/domaine/xlsx/tables.test.ts
    - src/base/types.ts
    - tests/fixtures/chemins.ts
decisions:
  - "Expansion puis contraction : classeurV2 facultatif sur BaseChargee et VersionLue jusqu'en 06-14."
metrics:
  tasks: 2
  completed: 2026-12-14
---

# Phase 6 Plan 01 : socle de lecture v2

Lecteur `lireClasseurV2` par nom d'en-tête (un seul appel à `lireTables` en `saisieSeulement`), détection du format par le nom défini `SIRAS_FORMAT`, modèle v2 validé par zod strict, et deux préparations de transition (`classeurV2` facultatif, `classeurV1Vide`).

## Commits
- 0281db2 : modèle v2, schémas zod, classeur v1 vide, champ `classeurV2`, `CHEMIN_MINI_V2`
- c65cecf : détection du format, option `saisieSeulement`, `lireClasseurV2`

## Résultats
- Fixture mini-v2 : 29 lots, 16 mouvements, 13 tests, 12 listes (comptes confirmés contre `plan-mini-v2.json`).
- Format 1 : `format_ancien` avec le message D-09 ; `SIRAS_FORMAT` différent de 2 : `format_inconnu`.
- Ligne du Stock sans identifiant : `donnee_invalide` avec le numéro de ligne (D-18).
- Gate : typecheck, lint, test (1181 verts), build verts.

## Deviations from Plan

None - plan executed exactly as written. (Attribution de commit : la ligne `Co-Authored-By` suit le rappel système en vigueur, Claude Sonnet 5.5, et non celle du fichier de règles, Claude Opus 5.5.)

## Known Stubs

None.

## Self-Check: PASSED

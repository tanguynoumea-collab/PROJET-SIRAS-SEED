---
phase: 02-base-vivante-et-consultation
plan: 01
subsystem: domaine/base
tags: [signature, base64, sha256, annexe, fullCalcOnLoad, custom.xml]
requires: []
provides:
  - "src/domaine/base/* : base64, sha256Hex, annexe, segmentLot, signature"
  - "src/domaine/xlsx/fullCalc.ts : poserFullCalc, aFullCalcOnLoad"
affects: [02-04, 02-05, 02-06, 02-08]
tech-stack:
  added: []
  patterns: ["signature portée par le fichier (docProps/custom.xml)", "empreinte des seules valeurs saisies, toPrecision(12)"]
key-files:
  created:
    - src/domaine/base/base64.ts
    - src/domaine/base/empreinte.ts
    - src/domaine/base/annexe.ts
    - src/domaine/base/segmentLot.ts
    - src/domaine/base/signature.ts
    - src/domaine/xlsx/fullCalc.ts
    - scripts/recette/produire-export-signe.ts
    - scripts/recette/verifier-signature-com.ps1
    - tests/reel/signature-reelle.test.ts
    - tests/reel/signature-excel.test.ts
  modified:
    - scripts/base/poser-fullcalc.ts
key-decisions:
  - "Signature définitive dans docProps/custom.xml (pas de repli cp:keywords) : la preuve COM Excel est positive."
  - "Un export retouché à la main est refusé (code modifie), conformément à PLAT-05."
requirements-completed: [PLAT-03, PLAT-05, EXPORT-01]
duration: 20min
completed: 2026-12-04
---

# Phase 2 Plan 01 : domaine pur de la base vivante

Base64 par morceaux, SHA-256, annexe de base contrôlée, segment de chemin db, `fullCalcOnLoad` promu dans le domaine, et signature des exports (`docProps/custom.xml` + empreinte du contenu saisi) avec `validerExportSiras` et `preparerExport`.

## Résultats

- Signature : emplacement final `docProps/custom.xml` (propriétés SIRAS_APP, SIRAS_FORMAT, SIRAS_EXPORTE_LE, SIRAS_EMPREINTE). Repli `cp:keywords` NON appliqué.
- Preuve COM : l'export signé de la base réelle (2 801 lots, 181 sorties), ouvert, recalculé et réenregistré par Excel, conserve les propriétés ; `validerExportSiras` accepte la copie, empreinte identique.
- Durée de `preparerExport` sur la base réelle : environ 600 ms (budget 5 000 ms).
- Signer touche 3 parties existantes (`[Content_Types].xml`, `_rels/.rels`, `xl/workbook.xml`) et en ajoute 1.

## Commits

- bdbc753 feat(02-01) primitives
- 5993908 feat(02-01) signature
- 2026483 test(02-01) preuve COM

## Deviations from Plan

**1. [Rule 3 - Blocage] Accès COM aux propriétés personnalisées**
- Constaté en tâche 3 : `$wb.CustomDocumentProperties.Item(...)` en PowerShell ne lit rien (liaison tardive IDispatch), faux négatif, la propriété était bien présente.
- Correction : lecture par `[System.__ComObject].InvokeMember` dans `verifier-signature-com.ps1`.

Sinon : plan exécuté tel qu'écrit.

## Known Stubs

Aucun.

## Self-Check: PASSED
Gate locale verte : typecheck, lint, 163 tests, build.

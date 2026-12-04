---
phase: 01-plateforme-et-noyau-classeur
plan: 02
subsystem: domaine-xlsx
tags: [xlsx, jszip, sheetjs, zod, vitest, fixture]
requires: [01-01]
provides:
  - lireClasseur(bytes) : Classeur validé par zod, lecture par nom d'en-tête
  - ouvrirClasseur / regenererClasseur / lireTexte (JSZip aux bords)
  - lireSchemas : feuille, tableau, colonnes, colonnes à formule, par relations OOXML
  - Mini-classeur synthétique commité (fixture CI) et son générateur déterministe
affects: [01-05, 01-07, 01-08]
tech-stack:
  added: []
  patterns: [résolution par relations OOXML, regex bornées en [0-9], SheetJS en import dynamique lecture seule]
key-files:
  created:
    - scripts/fixtures/generer-mini-classeur.mjs
    - scripts/fixtures/verifier-mini-com.ps1
    - tests/fixtures/mini-classeur.xlsx
    - tests/fixtures/chemins.ts
    - src/domaine/xlsx/erreurs.ts
    - src/domaine/xlsx/zip.ts
    - src/domaine/xlsx/schema.ts
    - src/domaine/xlsx/lecture.ts
    - src/domaine/modele/schemas.ts
    - src/domaine/xlsx/zip.test.ts
    - src/domaine/xlsx/schema.test.ts
    - src/domaine/xlsx/lecture.test.ts
    - tests/reel/lecture-reelle.test.ts
  modified: []
key-decisions:
  - "ErreurLecture vit dans erreurs.ts (évite l'import circulaire zip <-> lecture) et est réexportée par lecture.ts"
  - "Une cellule de texte dans une colonne numérique ou date n'est pas convertie : zod la refuse et la lecture lève donnee_invalide avec le numéro de ligne"
  - "Le mini-classeur utilise des numéros de feuille et des r:id différents du vrai (Listes=sheet1, Stock=sheet2, Sorties=sheet3) pour prouver la résolution par relations"
metrics:
  duration: 25min
  completed: 2026-12-04
---

# Phase 1 Plan 02 : Lecture du classeur Summary

Lecture du classeur par nom d'en-tête (zip JSZip, schémas résolus par relations OOXML, SheetJS en lecture seule, validation zod), prouvée sur un mini-classeur synthétique commité et sur le vrai classeur : 2 801 lots, 181 sorties, premières lignes libres 2803 et 183.

## Réalisations

- Tâche 1 : générateur déterministe du mini-classeur (même SHA-256 sur deux exécutions : a053030874dc...). Il reproduit la structure du vrai : tableaux TabStock A1:R40 et TabSorties A1:G40, formules A/C/K/Q/R et F, Q en `t="e"` sur les lignes vides, validation x14 (extLst), validation standard, mise en forme conditionnelle, calcChain. Excel (COM) l'ouvre sans réparation et voit les deux tableaux. Aucune donnée réelle.
- Tâche 2 : `lireClasseur` ne lit que les colonnes de saisie (jamais le cache des formules) et repère les colonnes par en-tête. Codes d'erreur `partie_absente`, `table_absente`, `entete_manquante`, `donnee_invalide`.

## Vérifications

- `npm test` : 12 fichiers, 75 tests verts ; avec `SIRAS_CLASSEUR=absent.xlsx` le test réel est « skipped », code 0.
- `npm run typecheck` et `npm run lint` verts.
- Vrai classeur : 2 801 lots, 181 sorties, `premiereLigneLibre` { stock: 2803, sorties: 183 }, Stock en `xl/worksheets/sheet4.xml`, colonnes à formule A, C, K, Q, R.

## Commits

- 340a9e3 : test(01-02) mini-classeur synthétique de même structure
- d1f7c3a : feat(01-02) lecture du classeur par nom d'en-tête

## Deviations from Plan

Aucune règle de déviation déclenchée. Ajout mineur : `erreurs.ts` séparé pour `ErreurLecture` (le plan la place dans lecture.ts ; elle y reste exportée).

## Known Stubs

Aucun.

## Self-Check: PASSED

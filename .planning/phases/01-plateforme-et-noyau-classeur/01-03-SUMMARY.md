---
phase: 01-plateforme-et-noyau-classeur
plan: 03
subsystem: domaine
tags: [numero-lot, semaine-iso, stock, vitest]
requires:
  - phase: 01-plateforme-et-noyau-classeur
    provides: types Lot et Sortie (01-01)
provides:
  - Conversion série Excel 1900 et date UTC
  - semaineIso, proposerNumeroLot, analyserNumeroLot, ErreurRangEpuise
  - calculerStock, mentionsRemarque, extraireMasseOrigine, indexerSortiesParLot, libelleStock, MOTS_EPUISE
affects: [01-07, phase 2, phase 3]
tech-stack:
  added: []
  patterns: [domaine pur en UTC, stock recalculé sans cache]
key-files:
  created:
    - src/domaine/dates/serie.ts
    - src/domaine/lot/semaineIso.ts
    - src/domaine/lot/numeroLot.ts
    - src/domaine/stock/stock.ts
  modified: []
key-decisions:
  - "provisoire : 01-D2 : l'épuisement (Éliminé, Entièrement fourni, Entièrement semé) l'emporte sur « Masse triée d'origine »"
  - "provisoire : 01-D3 : numéro de lot = année ISO + semaine ISO + rang max + 1 (règle H2)"
metrics:
  duration: 8min
  completed: 2026-12-04
---

# Phase 1 Plan 03 : Règles métier du lot et du stock Summary

Numéro de lot AASSII en année et semaine ISO (rang max + 1) et stock recalculé avec statuts « Stock inconnu » et « Épuisé », en modules purs testés (23 tests verts).

## Décisions provisoires (items manuels, défauts appliqués)

- provisoire : 01-D2 : mention d'épuisement prioritaire sur la masse d'origine (constante `MOTS_EPUISE`), à confirmer par Tanguy.
- provisoire : 01-D3 : règle H2 du numéro de lot, à valider par l'utilisatrice (1er janvier 2027 numéroté 2653xx).

## Commits

- c5ed9b3 : feat(01-03) numéro de lot AASSII en semaine ISO
- 5ba05e7 : feat(01-03) calcul du stock et statut stock inconnu

## Deviations from Plan

Aucune sur le code. Prettier a reformaté mes fichiers avant le 2e commit (les fichiers de la tâche 1 y sont donc repassés).

## Vérifications

`npx vitest run src/domaine` vert. `npm run typecheck` et `npm run lint` échouent actuellement uniquement à cause de fichiers du plan parallèle 01-02 (`src/plateforme/resoudrePlateforme.ts` : module `./factice/installer` pas encore écrit, formatage Prettier), hors périmètre ; mes fichiers sont propres.

## Known Stubs

Aucun.

## Self-Check: PASSED

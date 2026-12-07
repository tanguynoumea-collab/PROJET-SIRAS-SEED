---
phase: 02-base-vivante-et-consultation
plan: 02
subsystem: domaine
tags: [recherche, fiche, stock, vitest]
requires: []
provides:
  - normaliserTexte (règle unique de normalisation)
  - indexerLots, rechercher (recherche libre en mémoire)
  - construireFiche, anomaliesParLigne, formaterDate
affects: [02-06, 02-07]
tech-stack:
  added: []
  patterns: [domaine pur sans DOM, index en mémoire sans bibliothèque de recherche]
key-files:
  created:
    - src/domaine/recherche/normaliser.ts
    - src/domaine/recherche/indexer.ts
    - src/domaine/recherche/rechercher.ts
    - src/domaine/recherche/recherche.test.ts
    - src/domaine/fiche/construireFiche.ts
    - src/domaine/fiche/construireFiche.test.ts
    - tests/reel/recherche-reelle.test.ts
  modified:
    - src/domaine/stock/stock.ts
    - QUESTIONS_UTILISATRICE.md
key-decisions:
  - "normaliserRemarque devient un alias de normaliserTexte (une seule règle)"
  - "Recherche : année seule = filtre année, 3 à 6 chiffres = préfixe de numéro, sinon sous-chaîne en ET"
requirements-completed: []
metrics:
  tasks: 2
  files: 9
completed: 2026-12-04
---

# Phase 2 Plan 02 : Recherche et fiche du lot Summary

Index et recherche libre des lots (jetons en ET, année, préfixe de numéro) et fiche d'un lot pure, câblées sur `calculerStock`/`libelleStock` (écart A2 de la phase 1 soldé).

## Commits

- 0b98810 feat(02-02): index et recherche des lots
- 5796c96 feat(02-02): fiche du lot et question des doublons pour l'utilisatrice

## Comptes réels sur la base préparée

- 2 801 lots ; statuts 745 connus / 1 790 inconnus / 266 épuisés (conformes).
- Numéros en double : 21 numéros (18 portés par 2 lots, 3 par 3 lots), soit 45 lignes `numeroEnDouble` (le plan attendait 48 ; 24 est l'excédent 2801 - 2777). Un seul numéro en double a des sorties.
- Recherche : 0,2 à 0,35 ms par requête (agathis 12 résultats, asi 2, 2021 537, routine 2022).
- La base ne contient aucun Agathis de 2019 (12 Agathis : 2021, 2025, 2026) : `agathis 2019` rend 0 ligne ; l'ET est vérifié sur `agathis 2021` (non vide) et la propriété sur 2019.
- « 26 49 » rend 0 résultat dans la base réelle (aucun numéro 2649xx).

## Deviations from Plan

**1. [Rule 1 - Données] Comptes de doublons et requête agathis 2019** - les valeurs du plan (48 lignes, 24 numéros, 2 lots avec sorties, agathis 2019 non vide) ne correspondent pas à la base réelle ; les tests réels et la question 22 utilisent les valeurs constatées (45 lignes, 21 numéros, 1 avec sorties). Aucun changement de code.

**2. [Rule 3] Formatage Intl** - `Intl.NumberFormat('fr-FR')` produit une espace fine insécable U+202F ; les tests l'attendent explicitement.

## Known Stubs

Aucun.

## Self-Check: PASSED

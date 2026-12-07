---
phase: 04-sorties-et-livraison
plan: 01
subsystem: domaine
tags: [sorties, controle, rectification, dates, vitest]
requires: []
provides:
  - controlerSortie / MESSAGES_SORTIE (contrôle d'une sortie)
  - marquerAnnulations / construireRectification (annulation dérivée du classeur)
  - analyserPoids, arrondirCentieme, valeursLigneSortie
  - serieDuJourLocal, serieDepuisIso, isoDepuisSerie
affects: [04-04, 04-05, 04-06, 04-07]
tech-stack:
  added: []
  patterns: [domaine pur testé en node, regex en [0-9], état dérivé du classeur sans db]
key-files:
  created:
    - src/domaine/sorties/saisieSortie.ts
    - src/domaine/sorties/valeurs.ts
    - src/domaine/sorties/rectification.ts
    - src/domaine/sorties/controlerSortie.ts
    - src/domaine/sorties/saisieSortie.test.ts
    - src/domaine/sorties/rectification.test.ts
    - src/domaine/sorties/controlerSortie.test.ts
  modified:
    - src/domaine/dates/serie.ts
    - src/domaine/dates/serie.test.ts
key-decisions:
  - "D-02 : l'état « annulée » est dérivé du classeur (remarque « Annule la sortie du JJ/MM/AAAA » et poids opposé), jamais d'un champ db."
  - "Stock insuffisant et lot épuisé bloquent ; stock inconnu avertit sans bloquer."
  - "Destination hors liste refusée sauf confirmation explicite."
duration: 15min
completed: 2026-12-07
---

# Phase 4 Plan 01 : Domaine pur des sorties Summary

Domaine pur des sorties : lecture du poids à la française, date du jour locale, contrôle d'une sortie (stock insuffisant bloquant, stock inconnu avertissant, lots en double, destination de la liste) et rectification dont l'annulation se déduit du seul classeur.

## Tâches

| Tâche | Commit | Contenu |
|---|---|---|
| 1 | 92a6eeb | serieDuJourLocal, serieDepuisIso, isoDepuisSerie, analyserPoids, valeursLigneSortie |
| 2 | aad35fa | rectification.ts : remarque, détection, marquerAnnulations, construireRectification |
| 3 | c6a44be | controlerSortie.ts et MESSAGES_SORTIE |

## Vérification

typecheck, lint, build et `npm test` verts (65 fichiers, 601 tests).

## Deviations from Plan

None - plan executed exactly as written.

Note : le contrôle de date de réception de la phase 3 (`verifierDateReception`, en UTC) n'est pas modifié (arbitrage 6).

## Known Stubs

Aucun.

## Self-Check: PASSED

Fichiers créés présents, commits 92a6eeb, aad35fa, c6a44be présents.

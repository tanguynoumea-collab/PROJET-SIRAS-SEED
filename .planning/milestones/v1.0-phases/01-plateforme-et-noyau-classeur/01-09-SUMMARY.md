---
phase: 01-plateforme-et-noyau-classeur
plan: 09
subsystem: plateforme
tags: [spike, publication, claude-ai, assets, db, sample, factice]
requires:
  - phase: 01-04
    provides: factice et limites provisoires
  - phase: 01-12
    provides: build du spike
provides:
  - Mesure réelle de la plateforme (S1 à S5, contrat C1 à C7)
  - Verdict D-05 CONTINUER
  - Factice calé sur les limites mesurées
affects: [01-10, 01-11]
tech-stack:
  added: []
  patterns: [publication par l'orchestrateur, résultats relus par ArtifactData]
key-files:
  created:
    - scripts/spike/preparer-publication.mjs
    - spike/A_PUBLIER.json
    - spike/resultats/s1-s5.json
    - spike/resultats/contrat-reel.json
    - .arthemis/reports/spike-1.md
  modified:
    - src/plateforme/factice/limites.ts
key-decisions:
  - "D-05 tranché : CONTINUER, aucun repli requis"
  - "Le classeur en texte base64 dans assets et la survie à la republication sont confirmés en réel"
requirements-completed: [PLAT-01, PLAT-04]
duration: n/a
completed: 2026-12-04
---

# Phase 1 Plan 09: Spike publié et factice calé Summary

Spike et app publiés en privé sur claude.ai ; S1 à S5 et C1 à C7 tous PASS, verdict D-05 CONTINUER, factice calé sur les limites mesurées.

## URLs

- Spike : https://claude.ai/artifact/7hwfpTkdEtxbFA8bFJKY1y
- App : https://claude.ai/artifact/3u3cun8dJATjB7VAWqpYes

## Verdict

`VERDICT: CONTINUER`, aucun repli (`singlefile`, `enveloppe-json`, `db-200k`) à appliquer.

## Mesures clés

assets maxBytes 1 073 741 824 et maxFiles 5000 ; images maxCount 4, maxInputBytes 20 000 000 ; maxPromptBytes 262 144 ; envoi 1 Mio en 734 ms, relecture 375 ms ; 4 capacités « Disponible » dans l'app.

## Tâches

1. Préparation des publications : 6e8d892, 47a9af0, c2405c2.
2. Checkpoint B3 : publication et séance par l'orchestrateur et Tanguy (aucun commit).
3. Consignation, verdict, calage du factice, rapport : e959930.

## Deviations from Plan

None - plan exécuté tel qu'écrit. Les assets non mesurés (taille max d'un asset, taille max d'un doc db) gardent leur valeur provisoire, commentée.

## Vérification

`npm test` : 23 fichiers, 133 tests verts. `tsc --noEmit` et prettier verts.

## Known Stubs

Aucun.

## Reste à faire

S6, S7, S8 et S9 pour 01-10 et 01-11.

## Self-Check: PASSED

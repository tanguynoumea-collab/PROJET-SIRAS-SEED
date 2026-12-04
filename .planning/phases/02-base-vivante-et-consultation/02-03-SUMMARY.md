---
phase: 02-base-vivante-et-consultation
plan: 03
subsystem: plateforme
tags: [factice, contrat, assets, bail]
requires: []
provides:
  - "Plateforme.lireAssetTexte (réel, factice, null hors Claude)"
  - "Factice à pannes injectées, journal(), inspecter(), compterAppels()"
  - "Suite de contrat C1 à C10"
affects: [02-04, 02-06, 02-08]
tech-stack:
  added: []
  patterns: ["passer() : compte, journalise et fait tomber en panne chaque appel plateforme du factice"]
key-files:
  created: [src/plateforme/lireAssetTexte.ts]
  modified:
    - src/plateforme/types.ts
    - src/plateforme/resoudrePlateforme.ts
    - src/plateforme/resoudrePlateforme.test.ts
    - src/plateforme/factice/creerClaudeFactice.ts
    - src/plateforme/factice/creerClaudeFactice.test.ts
    - src/plateforme/contrat/suiteContrat.ts
    - src/plateforme/contrat/contrat.factice.test.ts
    - src/ui/HorsClaude.test.tsx
    - src/ui/reglages/EtatApp.test.tsx
key-decisions:
  - "Les refus de capacité (not_granted, unavailable) passent avant le comptage des appels ; les refus métier internes (type, taille) sont comptés puis rejetés."
requirements-completed: []
duration: 15min
completed: 2026-12-04
---

# Phase 2 Plan 03 : Factice à pannes et relecture d'asset Summary

Le factice tombe en panne au n-ième appel (avant ou après effet), journalise et s'inspecte, ment comme le réel sur le bail (ttl borné 1 000 à 600 000 ms, renouvellement) et le cache ; la plateforme expose `lireAssetTexte`.

## Commits
- f253378 : factice à pannes injectées, journal et bail borné (C8, C9, C10)
- 30b23cc : relecture d'un asset texte par la plateforme

## Deviations from Plan

**1. [Rule 1 - cohérence] Test de bail existant adapté**
- Le test « bail : repris après expiration » utilisait ttlMs 100 ; le ttl étant désormais borné à 1 000 ms comme le réel, il passe à 1 000 et 1 001 ms d'avance. Fichier : creerClaudeFactice.test.ts.

Sinon, plan exécuté tel quel. Exigence PLAT-02 non cochée (consigne de l'orchestrateur).

## Known Stubs
Aucun.

## Self-Check: PASSED
Gate : typecheck, lint, 189 tests, build (dist propre, aucun factice) verts.

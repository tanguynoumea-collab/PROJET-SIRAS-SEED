---
phase: 01-plateforme-et-noyau-classeur
plan: 04
subsystem: plateforme
tags: [claude-ai, capacites, factice, contrat, vitest]
requires: [01-01]
provides:
  - resoudrePlateforme() : résolution unique, statuts explicites par capacité
  - creerClaudeFactice() : adaptateur factice fidèle aux refus réels
  - executerSuite() : suite de contrat C1 à C7 jouable contre le factice et le réel
affects: [01-06, 01-09, 01-13]
tech-stack:
  added: []
  patterns: [statut explicite jamais booléen, import dynamique sous import.meta.env.DEV, suite de contrat sans framework]
key-files:
  created:
    - src/plateforme/types.ts
    - src/plateforme/resoudrePlateforme.ts
    - src/plateforme/factice/creerClaudeFactice.ts
    - src/plateforme/factice/limites.ts
    - src/plateforme/factice/installer.ts
    - src/plateforme/contrat/suiteContrat.ts
  modified: []
key-decisions:
  - "Une capacité non disponible expose toujours null (rien « au cas où »)."
  - "Les requêtes db where/orderBy/limit du factice lèvent une erreur explicite plutôt que d'être ignorées."
metrics:
  duration: 12min
  completed: 2026-12-04
---

# Phase 1 Plan 04 : Couche plateforme Summary

Résolution unique des capacités claude.ai avec statuts explicites, factice fidèle aux refus réels (jamais embarqué en production) et suite de contrat C1 à C7 commune au factice et au réel.

## Réalisations

- Tâche 1 : `resoudreAvec`/`resoudrePlateforme` (mémoïsée), sondes en lecture seule avec délai de 5 000 ms, modes `reel | factice | hors-claude`. 10 comportements couverts.
- Tâche 2 : factice (assets, db avec baux et horloge injectée, sample avec limites et refus, downloads), `optionsDepuisUrl` (`?cap=`, `?erreur=`), suite de contrat 7 cas verte contre le factice.
- Vérifications : `vitest run src/plateforme` (25 tests verts), `tsc`, `eslint`, `prettier`, `npm run build` ; `SIRAS_FACTICE_7f3a` absent de `dist/` (preuve partielle : main.tsx n'importe pas encore la plateforme, garde complète au plan 01-13).

## Commits

- a2647ae : feat(01-04) résolution unique des capacités claude.ai
- cdadc54 : feat(01-04) adaptateur factice et suite de contrat

## Deviations from Plan

Mineure : `installer.ts` (tâche 2 dans le plan) est livré dans le commit de la tâche 1, car l'import dynamique de `resoudrePlateforme.ts` doit se résoudre pour que les tests de la tâche 1 passent. `installerFactice` lit `location` de façon défensive (absent en environnement node).

## Known Stubs

`limites.ts` : valeurs provisoires, `MESURE_LE = null` jusqu'au calage du plan 01-09 (intentionnel).

## Self-Check: PASSED

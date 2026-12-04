---
phase: 01-plateforme-et-noyau-classeur
plan: 13
subsystem: build
tags: [garde, dist, tokens, capacites]
requires: ["01-06"]
provides:
  - garde dist/ (factice, sourcemap, ressource externe)
  - garde des couleurs en dur
  - capabilities.json
affects: [01-09]
tech-stack:
  added: []
  patterns: [scripts de garde Node sans dépendance, branchés dans build et lint]
key-files:
  created: [scripts/verifier-dist.mjs, scripts/verifier-tokens.mjs, capabilities.json]
  modified: [package.json]
key-decisions:
  - "Gardes en Node pur (aucune dépendance), branchées dans les scripts build et lint"
requirements-completed: [PLAT-04]
duration: 10 min
completed: 2026-12-04
---

# Phase 1 Plan 13 : gardes de build et manifeste des capacités

Le build échoue si dist/ contient le factice, une sourcemap ou une ressource externe ; le lint échoue sur toute couleur en dur hors `tokens.css` ; `capabilities.json` déclare `sample.images`, `assets`, `db`, `downloads`.

## Tâches

1. Gardes de build et des tokens : commit `ee077aa`.
2. Manifeste de capacités : commit `1325c6e`.

## Preuve de la garde

`dist/essai.txt` contenant `SIRAS_FACTICE_7f3a` : `verifier-dist.mjs` sort en code 1 (« essai.txt : contient le factice »). Fichier supprimé, `npm run build` repasse en code 0. Aucun `.map` ni marqueur dans dist/.

## Gate D-21

typecheck, lint, test (22 fichiers, 125 tests), build : code 0. `npm ci` non lancé (consigne d'exécution parallèle avec 01-08, pour ne pas toucher node_modules).

## Deviations from Plan

Aucune, hormis `npm ci` omis sur consigne. Prettier a reformaté `verifier-tokens.mjs` (formatage seul).

## Known Stubs

Aucun.

## Self-Check: PASSED

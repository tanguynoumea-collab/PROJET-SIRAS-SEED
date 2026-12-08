---
phase: 04-sorties-et-livraison
plan: 03
subsystem: livraison
tags: [guide, installation, mise-a-jour, depot-public]
requires: []
provides:
  - GUIDE.md (installation, usage, mise à jour pour l'utilisatrice)
  - INSTALLATION.md §6 avec retrait de l'annexe après preuve du pointeur (D-07)
  - tests/livraison.test.ts (gardes de livraison)
affects: [CLAUDE.md, README.md, QUESTIONS_UTILISATRICE.md, .gitignore, .planning]
tech-stack:
  added: []
  patterns: [tests de documents lus depuis la racine, skipIf pour fichiers .planning absents]
key-files:
  created: [GUIDE.md, tests/livraison.test.ts]
  modified: [INSTALLATION.md, README.md, CLAUDE.md, QUESTIONS_UTILISATRICE.md, .gitignore, .planning/REQUIREMENTS.md, .planning/PROJECT.md, .planning/ROADMAP.md]
key-decisions:
  - "La mise à jour retire l'annexe base/SIRAS_base.json seulement après avoir lu base/pointeur (schema 1, courant, seq) ; sinon elle la garde."
  - "Dépôt GitHub public sans donnée partout (D-06) ; LIVR-01 reste non coché."
metrics:
  duration: court
  completed: 2026-12-07
---

# Phase 4 Plan 03 : Guide et livraison côté dépôt Summary

GUIDE.md à étapes courtes avec les deux phrases à coller, mise à jour qui retire l'annexe seulement sur preuve de `base/pointeur`, et reformulation « dépôt GitHub public, sans données » validée par un test.

## Tâches

1. GUIDE.md, INSTALLATION.md §6, lien dans README.md : commit 0cddcc5.
2. Reformulations D-06 (CLAUDE.md, QUESTIONS_UTILISATRICE.md, .gitignore, REQUIREMENTS, PROJECT, ROADMAP) et `tests/livraison.test.ts` : commit 08f0c78. Les vérifications qui lisent `.planning/` sont ignorées (`it.skipIf`) si ces fichiers manquent.

## Deviations from Plan

None - plan executed as written. (Le test a été écrit après les reformulations, sans cycle RED séparé : documents seulement.)

## Vérification

typecheck, lint, 616 tests et build au vert. `.arthemis/` et `donnees/` non touchés. LIVR-01 à LIVR-03 non cochés dans REQUIREMENTS.md (le vérificateur de phase tranche).

## Known Stubs

Aucun.

## Self-Check: PASSED

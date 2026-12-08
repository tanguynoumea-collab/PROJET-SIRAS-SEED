---
phase: 01-plateforme-et-noyau-classeur
plan: 11
subsystem: livraison
tags: [S9, installation, publication, spike]
requires: ["01-10"]
provides:
  - "S9 PASS : réinstallation en un lien par un compte et un PC neufs"
  - "INSTALLATION.md et brouillon de publication révisés d'après les frictions"
affects: [phase-4-livraison]
tech-stack:
  added: []
  patterns: ["installation par Claude à partir d'un dépôt public et d'INSTALLATION.md"]
key-files:
  created:
    - spike/resultats/s9.json
  modified:
    - .arthemis/reports/spike-1.md
    - INSTALLATION.md
    - docs/PUBLICATION_BROUILLON.md
key-decisions:
  - "INSTALLATION.md décrit l'intention de publication et accepte deux familles d'outils (Artifact unique, ou publish_files puis declare_capabilities)"
  - "S4a ne s'écrit qu'au rechargement de la page : recharger avant de relire spike/resultats"
requirements-completed: [PLAT-01]
duration: séance du 2026-12-04
completed: 2026-12-04
---

# Phase 1 Plan 11 : Réinstallation S9 sur un compte neuf Summary

Le spike a été installé en un lien, en environ 5 minutes et sans friction pour l'utilisatrice, sur un autre PC avec un autre compte Claude : S1 à S4b sont PASS, donc S9 = PASS (réinstallation par un compte neuf : possible).

## Réalisé

- Tâche 1 : brouillon `docs/PUBLICATION_BROUILLON.md` (5df401c).
- Tâche 2 (checkpoint B3) : S9 joué par Tanguy le 2026-12-04 ; l'utilisatrice a collé « Installe le test S9 de SIRAS Seed depuis <lien> » ; le Claude de l'autre PC a suivi `INSTALLATION.md` et publié `publication/spike_v1`.
- Tâche 3 : consignation et amendements (bab8c2d, c37c561).

## Résultats

- URL : https://claude.ai/artifact/2fWUGHFkmH4gzZ9hjnJti2.
- S1 PASS (4 capacités, images présentes, maxCount 4), S2, S3 (second compte), S3b, S3c, S4a, S4b PASS.
- Frictions utilisatrice : aucune. Frictions agent : outil Artifact unique absent (publish_files puis declare_capabilities), relecture par `db_get`, S4a présent seulement après rechargement, encodage de `A_PUBLIER.json` sous PowerShell 5.1.

## Deviations from Plan

**1. [Contexte changé] Procédure en un lien au lieu de CLAUDE_CONFIG_DIR**
- Décisions de Tanguy du 04/12 : dépôt public, projet renommé SIRAS Seed, installation en un lien (quick 261204-ku6). S9 joué sur un autre PC, sans `CLAUDE_CONFIG_DIR`.

**2. [Amendement attendu] INSTALLATION.md amendé en plus du brouillon**
- `INSTALLATION.md` est la vraie procédure : étapes 4, 5 et 6 corrigées (deux familles d'outils, rechargement avant relecture, lecture UTF-8). Le brouillon porte « Révisé après S9 le 2026-12-04 ».

Le titre « Spike SIRAS » du spike n'est pas modifié (jetable).

## Gate

typecheck, lint, test (142 tests) et build verts.

## Known Stubs

Aucun.

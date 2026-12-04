---
phase: 01-plateforme-et-noyau-classeur
plan: 01
subsystem: infra
tags: [vite, typescript, react, zustand, vitest, eslint, prettier, sheetjs, jszip]
requires: []
provides:
  - Socle Vite + TypeScript + React + Vitest avec gate D-21 vert
  - Contrats du modèle (Lot, Sortie, Listes, Classeur, SchemaTable, ValeurCellule)
  - En-têtes exacts et colonnes figées formule/saisie
  - Types du contrat runtime claude.ai 0.2.100
affects: [01-02, 01-03, 01-04, 01-05, 01-06, 01-12]
tech-stack:
  added: [vite@8.4.1, react@19.3.1, zustand@5.1.0, zod@4.6.7, jszip@3.10.2, xlsx@0.20.3, vitest@5.1.2, typescript@6.0.3, eslint@10.16.0, prettier@3.10.2, jsdom@26.1.0]
  patterns: [domaine pur sans DOM, lecture par nom d'en-tête]
key-files:
  created: [package.json, tsconfig.json, vite.config.ts, eslint.config.js, src/domaine/modele/types.ts, src/domaine/modele/colonnes.ts, src/types/claude/*.d.ts, .claude/launch.json]
  modified: [.gitignore, .gitattributes]
key-decisions:
  - "lecture: SheetJS 0.20.3 (tarball CDN accepté, fast-xml-parser non installé)"
  - "jsdom 26.1.0 (31 exige Node 24.15, le poste est en 24.14.1)"
metrics:
  duration: 10min
  completed: 2026-12-04
---

# Phase 1 Plan 01 : Socle et contrats partagés Summary

Socle Vite 8 / TypeScript 6.0.3 / React 19 / Vitest 5 au gate D-21 vert sous Node 24.14.1, plus les contrats du modèle de données et les types claude.ai 0.2.100.

**lecture: SheetJS 0.20.3** (le tarball `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` a été installé ; `fast-xml-parser` n'est pas installé).

## Réalisations

- Tâche 1 : `package.json` (scripts du gate et `spike:build`), tsconfig strict, config Vite (`base: './'`, `sourcemap: false`), ESLint flat, Prettier, `.gitignore` et `.gitattributes` complétés, page minimale, test de santé, `.claude/launch.json`. Gate `npm ci`, `typecheck`, `lint`, `test`, `build` : code 0. Node reste en v24.14.1.
- Tâche 2 : six `.d.ts` du contrat 0.2.100 copiés avec en-tête de version, `types.ts` et `colonnes.ts` du domaine, sans aucune référence à `window` ou `document`.

## Versions ajustées

Aucune version du plan n'a dû être changée : les `engines` de chaque paquet ont été vérifiés contre Node 24.14.1. Versions installées en exact (`--save-exact`) ; `@types/node` 24.19.4, `jsdom` 26.1.0, `@eslint/js` 10.0.1. `lucide-react` pris à la dernière version.

## Commits

- c71f069 : chore(01-01) socle Vite TypeScript et gate
- 0838526 : feat(01-01) contrats du modèle et types claude.ai

## Deviations from Plan

Aucune. `artifact.d.ts` compile sans `// @ts-nocheck`.

## Known Stubs

Aucun. `src/main.tsx` est volontairement minimal (le shell arrive au plan 01-06).

## Self-Check: PASSED

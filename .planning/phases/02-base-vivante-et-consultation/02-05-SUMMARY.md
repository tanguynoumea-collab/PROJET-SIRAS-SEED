---
phase: 02-base-vivante-et-consultation
plan: 05
subsystem: base-transmise-a-part
tags: [annexe, powershell, vite-plugin, installation, gardes]
requires: ["02-01"]
provides:
  - commande de production du fichier de base signé à transmettre
  - conversion PowerShell du classeur reçu en annexe base/SIRAS_base.json
  - annexe servie en développement (plugin Vite serve)
  - gardes dist/, publication/ et git contre la fuite de la base
affects: [02-04, INSTALLATION.md]
tech-stack:
  added: []
  patterns: ["plugin Vite apply: serve", "annexe JSON UTF-8 sans BOM hors dépôt"]
key-files:
  created:
    - scripts/base/preparer-transmission.ts
    - scripts/dev/annexeDev.ts
    - scripts/dev/annexeDev.test.ts
    - scripts/installation/preparer-annexe.ps1
    - tests/installation/preparer-annexe.test.ts
  modified:
    - vite.config.ts
    - INSTALLATION.md
    - .gitignore
    - scripts/verifier-dist.mjs
    - tests/publication.test.ts
key-decisions:
  - "Graine factice du spike S9 (1 Mio de remplissage) exemptée de la garde base64 du test de publication seulement ; la garde de dist/ reste intégrale."
requirements-completed: []
duration: 20min
completed: 2026-12-04
---

# Phase 2 Plan 05 : base transmise à part Summary

Commande `preparer-transmission.ts` (base signée + SHA-256), script PowerShell 5.1 `preparer-annexe.ps1` (annexe JSON UTF-8 sans BOM hors dépôt, sans Node), plugin Vite `annexeDev` servant `/base/SIRAS_base.json` en dev, et gardes contre toute fuite dans `dist/`, `publication/` et git.

## Fichier produit sur le poste (hors dépôt, sous donnees/)

- Nom : `SIRAS_base_20261204.xlsx`
- Octets : 684351
- SHA-256 : `2442ed4379d356e17097ddd2d3bb18ff9f94bef73f8e7d1a87962e90a19715fc`
- Lots : 2801

## Tâches et commits

1. Fichier à transmettre et annexe de dev : `041f3b0`
2. Conversion par l'installateur et INSTALLATION.md (§3 bis, §4, §6, §7 ; apports S9 conservés) : `7274060` puis amendé en `a0a013c`
3. Gardes (gitignore, verifier-dist, test publication) : `a737795`

## Écarts

- **[Rule 3] Faux positif de la garde base64** : `publication/spike_v1/assets/seed-factice-*.js` contient une suite de 1 048 576 caractères (graine synthétique du spike). Exemption limitée à ce fichier dans `tests/publication.test.ts` ; la garde de `scripts/verifier-dist.mjs` n'est pas touchée (dist/ de l'app propre).
- **[Rule 3] Mise en forme** : prettier a réécrit `scripts/dev/annexeDev.test.ts` (déjà committé en tâche 1), inclus dans le commit 3.
- Le commit de la tâche 2 a été amendé (non poussé) pour corriger des chemins `SIRAS_ANNEXE\base\…` abîmés par un échappement.
- Avertissement Vite bénin : le chargeur natif de config signale les imports sans extension du domaine importés par `vite.config.ts` (build et tests verts).

## Gate

`npm run typecheck`, `npm run lint`, `npm test` (225 tests), `npm run build` : verts. `dist/base` absent. Aucun fichier sous `donnees/` ni `SIRAS_*` dans git.

## Known Stubs

Aucun.

## Self-Check: PASSED

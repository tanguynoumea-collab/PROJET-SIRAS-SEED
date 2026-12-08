---
phase: 02-base-vivante-et-consultation
plan: 08
subsystem: ui
tags: [export, reglages, secours, downloads]
requires: ["02-01", "02-04", "02-06"]
provides:
  - "EcranExport : téléchargement d'un clic du classeur signé (EXPORT-01)"
  - "VersionsBase, Secours, lireOctets, PageReglages complète (PLAT-05)"
affects: [02-09]
key-files:
  created:
    - src/ui/export/export.css
    - src/ui/export/EcranExport.test.tsx
    - src/ui/reglages/VersionsBase.tsx
    - src/ui/reglages/Secours.tsx
    - src/ui/reglages/Secours.test.tsx
    - src/ui/reglages/lireOctets.ts
  modified:
    - src/ui/export/EcranExport.tsx
    - src/ui/reglages/PageReglages.tsx
key-decisions:
  - "L'export est préparé dans un effet (clé : assetId de la version) ; un export d'une version précédente n'est jamais proposé, et downloads.save est appelé directement dans le clic."
  - "« Versions gardées : 3 » compte la version en cours plus les 2 précédentes."
requirements-completed: []
metrics:
  tasks: 2
  files: 8
completed: 2026-12-04
---

# Phase 2 Plan 08 : Export et Réglages Summary

Écran « Exporter l'Excel » (Blob préparé à l'avance, refus expliqués calmement, bouton désactivé avec sa raison) et Réglages complets : état de l'app, version de la base avec versions gardées, Secours replié avec restauration en deux temps depuis un export signé.

## Commits
- 68f876f feat(02-08): téléchargement du classeur Excel d'un clic
- b7ca8ff feat(02-08): versions gardées et restauration de secours

## Deviations from Plan
- [Rule 3] Pas de `setState` synchrone dans l'effet (règle lint react-hooks) : le « périmé » est dérivé en comparant l'assetId de l'export préparé à celui de la base.
- [Rule 3] Tests : un rejet créé par `vi.fn().mockRejectedValue` échoue le test avant d'être consommé ; la fixture rejette à l'appel.
- Aucune autre déviation. Exigences EXPORT-01 et PLAT-05 non cochées (consigne de l'orchestrateur).

## Différé
- 02-D2 (recette humaine : lisibilité Réglages et Export, discrétion du Secours, thèmes clair et sombre, 1280 px et 375 px) : à écrire dans `02-HUMAN-UAT.md` par l'orchestrateur.

## Known Stubs
Aucun.

## Self-Check: PASSED
Gate : typecheck, lint (dont verifier-tokens), 273 tests (avec et sans SIRAS_BASE), build verts.

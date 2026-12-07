---
phase: 01-plateforme-et-noyau-classeur
plan: 10
subsystem: recette
tags: [recette-excel, spike, S6, S7, S8, xlsx-05]
requires: ["01-08", "01-09"]
provides:
  - "Recette Excel humaine XLSX-05 (porte 2) validée"
  - "Décision de lecture phase 3 : page entière, bandeaux en repli"
affects: [phase-2-export, phase-3-lecture-fiches]
tech-stack:
  added: []
  patterns: ["comparaison champ par champ avec normalisation (accents, casse, nombres)"]
key-files:
  created:
    - scripts/spike/comparer-s7.mjs
    - .arthemis/reports/recette-excel-1.md
    - spike/resultats/s6-s8.json
    - spike/resultats/s7-verite.json
    - spike/fiche-factice-s7.html
  modified:
    - .arthemis/reports/spike-1.md
key-decisions:
  - "Lecture des fiches : mode page entière par défaut (13/13, 1 image, 5,0 s), bandeaux en repli (13/13, 4 images, 10,5 s)"
  - "Recette Excel A1 à A6 réalisée par l'orchestrateur par captures dans Excel 16 sur délégation de Tanguy"
requirements-completed: [XLSX-05]
duration: séance du 2026-12-04
completed: 2026-12-04
---

# Phase 1 Plan 10 : Recette Excel humaine et S6 à S8 Summary

Le classeur de recette s'ouvre dans le vrai Excel 16 sans réparation (XLSX-05 validée), le téléchargement S6 fonctionne, et la lecture d'une CANVA1 depuis l'app Claude mobile est exacte à 13/13 en page entière comme en bandeaux.

## Réalisé

- Tâche 1 : séance préparée (e026262).
- Tâche 2 : checkpoint B3, séance humaine ; relevés commités (d790aab, 4f59351, 28ee0fc).
- Tâche 3 : recette Excel consignée (`.arthemis/reports/recette-excel-1.md`), `comparer-s7.mjs`, sections S6 à S8 de `spike-1.md` (e3f08d2, 8825c52).

## Résultats

- A1 à A6 : tous ok (porte 1 COM `ok: true` + porte 2 visuelle). Version : Microsoft 365 16.0, locale française.
- S6 PASS, S8 PASS (iPhone iOS 18.7, app Claude mobile 1.261123.51, écran 440x840).
- S7 : page 13/13 (5,0 s, 1 image), bandeaux 13/13 (10,5 s, 4 images) ; `MEILLEUR: page`. Numéro de lot signalé `a_verifier`, champs vides rendus `illisible` sans invention.

## Deviations from Plan

**1. [Adaptation] Recette Excel faite par l'orchestrateur**
- La recette A1 à A6 a été réalisée par l'orchestrateur par captures d'écran, sur décision de Tanguy (qui ne maîtrise pas le contenu métier). Consigné dans le rapport.

**2. [Adaptation] S7 sur fiche factice**
- Fiche CANVA1 factice en police manuscrite photographiée sur écran, au lieu d'une fiche imprimée remplie à la main. Réserve : plus facile qu'une vraie écriture ; calibrage final sur les vraies fiches de l'utilisatrice.

**3. [Rule 1 - Bug] Lint `no-irregular-whitespace` dans comparer-s7.mjs**
- Regex BOM remplacée par un test `charCodeAt`, formatage Prettier (8825c52).

## Findings (non bloquants, hors noyau)

- F1 : colonne Q affiche `#VALEUR!` sur les lignes vides préformatées (pas de garde IF).
- F2 : colonne R `#VALEUR!` en locale française (formule `TEXT(…;"0.00")`, question 21 à l'utilisatrice).
- F3 : entrées vides en fin de liste déroulante Espèce.
- Correction proposée pour une phase ultérieure, dans la préparation de la base.

## Known Stubs

Aucun.

## Gate

typecheck, lint, test (23 fichiers, 133 tests) et build verts.

## Self-Check: PASSED

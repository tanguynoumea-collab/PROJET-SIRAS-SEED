---
phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0
plan: 01
subsystem: domaine/xlsx
tags: [xlsx, ecriture-chirurgicale, atomicite, fusion]
requires: []
provides:
  - completerCellulesV2 (pure) et COLONNES_COMPLETABLES
  - completerLigne.ts (CompletionLigne, localiserLigneParIdentifiant, verifierAttendu, MESSAGE_LOT_CHANGE)
  - appliquerOperation (complétions et ajouts en un seul zip vérifié)
affects: [07-02, 07-05, 07-06]
tech-stack:
  added: []
  patterns: [noyau d'écriture unique, ajouterLignes en enveloppe]
key-files:
  created:
    - src/domaine/xlsx/completerLigne.ts
    - src/domaine/xlsx/operation.ts
    - src/domaine/xlsx/completerCellulesV2.test.ts
    - src/domaine/xlsx/completerCellulesV2.proprietes.test.ts
    - src/domaine/xlsx/operation.test.ts
    - tests/reel/gestes-reels.test.ts
  modified:
    - src/domaine/xlsx/cellules.ts
    - src/domaine/xlsx/ecritureV2.ts
    - src/domaine/xlsx/ajouterLignes.ts
key-decisions:
  - "Le contrôle annulerPatchs (réversibilité) se fait avant le crochet apresEcriture, pour que seule la relecture voie la corruption simulée."
metrics:
  completed: 2026-12-14
---

# Phase 7 Plan 01 : noyau de complétion et d'opération atomique

`appliquerOperation` écrit des complétions de cellules vides (ligne de lot retrouvée par identifiant) et des ajouts de lignes dans un seul zip régénéré, avec relecture des cellules écrites et du reste de la ligne. `ajouterLignes` en est l'enveloppe, ses tests sont inchangés.

## Commits

- 9990595 : completerCellulesV2, liste figée, nouveaux codes d'erreur
- a421afd : appliquerOperation, completerLigne, ajouterLignes en enveloppe
- a9e2824 : test réel des quatre gestes sur la vraie base v2

## Résultat réel

Les quatre complétions (tri, masse inconnue, fusion, annulation de clôture) passent sur la vraie base v2 écrite par Excel : aucune `cellule_introuvable` (Pitfall 1 écarté). Candidats disponibles : 22 lots À trier, 439 à masse inconnue, 699 disponibles, 278 clôturés. Le fichier n'est jamais écrit.

## Deviations from Plan

**1. [Rule 1 - Test] Relecture : colonne corrompue par le crochet**
- Le plan citait la cellule Espèce de la ligne 10 ; le crochet ne la modifiait pas (cellule déjà vide sur cette ligne de la fixture). Le test vide la cellule Identifiant, toujours remplie.

**2. Test « table autre que le Stock »** : utilise le schéma et la spec de TabMouvements (avec le schéma TabStock, `verifierAccordV2` refuse d'abord par `desaccord_colonnes`, comportement voulu).

Aucune autre divergence.

## Known Stubs

Aucun.

## Self-Check: PASSED

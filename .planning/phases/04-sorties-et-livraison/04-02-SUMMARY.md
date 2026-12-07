---
phase: 04-sorties-et-livraison
plan: 02
subsystem: ui
tags: [aide, navigation, uiStore, rail]
requires: []
provides:
  - "écran Aide (onze sections) accessible depuis le rail et Réglages"
  - "adresse #sorties/l<ligne> et action ouvrirSortie(ligne) pour 04-06 et 04-07"
affects: [04-06, 04-07]
tech-stack:
  added: []
  patterns: ["contenu d'aide en données (SECTIONS_AIDE)"]
key-files:
  created:
    - src/ui/aide/contenuAide.ts
    - src/ui/aide/EcranAide.tsx
    - src/ui/aide/aide.css
    - src/ui/aide/EcranAide.test.tsx
  modified:
    - src/store/uiStore.ts
    - src/store/uiStore.test.ts
    - src/ui/shell/EmplacementAVenir.tsx
    - src/ui/shell/Rail.tsx
    - src/ui/shell/Shell.tsx
    - src/ui/shell/Shell.test.tsx
    - src/ui/reglages/PageReglages.tsx
key-decisions:
  - "L'entrée Aide est dans le rail PC ; sur téléphone, accès par Plus › Réglages › Aide et guide (la barre garde 4 onglets)"
requirements-completed: []
duration: 15min
completed: 2026-12-07
---

# Phase 4 Plan 02: Écran Aide et navigation Summary

Écran Aide en onze sections d'étapes courtes (phrase de mise à jour mot pour mot, sans jargon), entrée Aide au rail et dans Réglages, adresse `#sorties/l<ligne>` avec `ouvrirSortie`.

## Réalisé
- `SECTIONS_AIDE` : réception, validation, saisie à la main, sortie, annulation, recherche, export, secours, mise à jour, messages, bon à savoir. Libellés vérifiés contre l'interface existante.
- `uiStore` : écran `aide`, analyse de `#sorties/l<n>`, `ouvrirSortie`.
- Rail, Réglages et Shell câblés ; l'annonce « à venir » des Sorties est retirée (la branche Sorties reste à câbler par 04-06).

## Deviations from Plan
None - plan exécuté comme écrit. Le test de `ouvrirSortie` stubbe `location` (environnement node), comme les tests existants.

## Vérification
typecheck, lint (prettier, tokens), 610 tests et build verts.

LIVR-03 : l'Aide dans l'app est livrée ; l'exigence reste à trancher par le vérificateur (GUIDE.md dans un autre plan). Non cochée.

## Commits
- 0154e18 feat(04-02): écran Aide
- c72709c feat(04-02): navigation Aide et ouverture d'une sortie depuis un lot

## Self-Check: PASSED

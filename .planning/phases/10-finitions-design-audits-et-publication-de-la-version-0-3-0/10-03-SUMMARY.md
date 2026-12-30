---
phase: 10-finitions-design-audits-et-publication-de-la-version-0-3-0
plan: 03
subsystem: ui
tags: [react, sorties, etats-erreur, accessibilite, vitest]

requires:
  - phase: 04.5
    provides: composant BaseIndisponible et action reessayer de baseStore
provides:
  - écran Sorties en erreur (BaseIndisponible nommé « Sorties »)
  - annulation d'un mouvement confirmée par « Confirmer l'annulation » ou quittée par « Revenir »
  - tests des états chargement et sans base de PhotoLot
affects: [10-07, revue de design, aide]

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - src/ui/sorties/EcranSorties.tsx
    - src/ui/sorties/EcranSorties.test.tsx
    - src/ui/sorties/BoutonAnnulerSortie.tsx
    - src/ui/sorties/HistoriqueSorties.test.tsx
    - src/ui/stock/PhotoLot.test.tsx

key-decisions:
  - "D-10 : HistoriqueSorties et FormulaireSortie gardent leur formateur (deux décimales, formats.ts en montre trois)"

requirements-completed: [FIN-02, FIN-03]

duration: 3min
completed: 2026-12-30
---

# Phase 10 Plan 03: États des Sorties et vocabulaire d'annulation Summary

**L'écran Sorties dit pourquoi la base manque (avec « Réessayer », sauf ancien format), l'annulation d'un mouvement reprend les mots d'une clôture, et les états de la photo d'un lot sont testés.**

## Accomplishments

- Base en erreur : `BaseIndisponible` remplace le formulaire désactivé ; en ancien format, le message seul, sans « Votre base n'est pas encore ouverte ».
- Quatre tests d'écran : injoignable, ancien format, chargement, retour à une base prête avec la saisie gardée.
- « Oui, annuler » et « Non » deviennent « Confirmer l'annulation » et « Revenir » ; la phrase de confirmation ne change pas.
- `PhotoLot` : tests « Recherche de la photo… » et sans base ; composant inchangé.

## Task Commits

1. **Task 1: Sorties en erreur et en chargement** : `21d42ba` (test, 3 échecs attendus), `4f22e8d` (feat)
2. **Task 2: Confirmation d'annulation et photo du lot** : `04efc0e` (test, 1 échec attendu), `4ba2540` (feat)

## Vérifications

- `npx vitest run src/ui/sorties src/ui/stock/PhotoLot.test.tsx` : 3 fichiers, 41 tests réussis.
- `npm run typecheck` : sans erreur.
- `eslint` sur les fichiers : 0 erreur, 1 avertissement de complexité sur `FormulaireSortie` (57 pour 20), fichier non modifié.
- `prettier --check` : conforme.
- Recherche de « Oui, annuler » et « Non » dans `src/ui/sorties` : aucun résultat.
- `git diff --stat f7a00ce` sur `PhotoLot.tsx`, `FormulaireSortie.tsx`, `HistoriqueSorties.tsx` : vide.
- Aucun `it(` retiré d'`EcranSorties.test.tsx`.
- Suite complète non lancée (règle des exécuteurs).

## Decisions Made

- D-10 : `HistoriqueSorties` et `FormulaireSortie` arrondissent à deux décimales, `formats.ts` en montre trois. Passer par `formats.ts` pourrait changer l'affichage (0,125 g) : ils gardent leur formateur, comme la décision le prévoit.

## Deviations from Plan

None - plan executed exactly as written.

Les tests de `PhotoLot` passent dès leur ajout : ils couvrent un comportement existant. De même pour le test « base en chargement » des Sorties.

## Known Stubs

Aucun.

## À contrôler à l'écran (non vérifié : jsdom ne met rien en page)

- Sorties, base en erreur et ancien format : rendu de la carte, à 375 px et sur les deux thèmes.
- « Confirmer l'annulation » est plus long que « Oui, annuler » : tenue des deux boutons dans la cellule de « Derniers mouvements » à 375 px, cibles d'au moins 44 px.

## Self-Check: PASSED

Les cinq fichiers modifiés existent ; les commits `21d42ba`, `4f22e8d`, `04efc0e`, `4ba2540` sont dans l'historique.

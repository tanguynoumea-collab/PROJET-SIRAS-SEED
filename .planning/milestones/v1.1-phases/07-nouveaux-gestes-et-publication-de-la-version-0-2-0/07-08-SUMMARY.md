---
phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0
plan: 08
subsystem: ui
tags: [gestes, panneau, accessibilite, tampon]
requires: [07-02, 07-05, 07-07]
provides:
  - "PanneauGeste et ses corps de geste (tri, masse triée, clôture, test, annulation de clôture)"
  - "ChampLot paramétrable (id, libellé)"
  - "EtiquetteLot : tamponSortant et tamponTombe"
affects: [07-09]
key-files:
  created:
    - src/ui/stock/PanneauGeste.tsx
    - src/ui/stock/champsGeste.tsx
    - src/ui/stock/GesteTri.tsx
    - src/ui/stock/GesteCloture.tsx
    - src/ui/stock/GesteTest.tsx
    - src/ui/stock/GesteAnnulerCloture.tsx
    - src/ui/stock/PanneauGeste.test.tsx
    - src/ui/stock/GesteCloture.test.tsx
  modified:
    - src/ui/sorties/ChampLot.tsx
    - src/ui/stock/EtiquetteLot.tsx
    - src/ui/stock/EtiquetteLot.test.tsx
    - src/ui/stock/stock.css
    - src/ui/stock/statut.css
requirements-completed: [APP-03, APP-04, APP-05]
completed: 2026-12-14
---

# Phase 7 Plan 08 : PanneauGeste et formulaires de geste

Le panneau de geste de la fiche du lot : titre, champs, « Annuler » et un bouton qui dit ce qu'il fait, branché sur `gesteStore`. Il n'est pas encore affiché dans la fiche (07-09).

## Commits

- 568bdd8 : PanneauGeste, gestes tri, masse triée, test et annulation de clôture, ChampLot paramétrable
- 9a22b59 : geste de clôture, tampon qui tombe

## Résultat

- Focus sur le premier champ à l'ouverture, Échap et « Annuler » ferment (`fermer()` puis `onFerme()`), bouton occupé « Enregistrement… », permission refusée avec la raison écrite, issue incertaine avec « Relire la base ».
- Erreurs liées aux champs (`aria-describedby`, `aria-invalid`), affichées après une première tentative ou dès que le champ est rempli ; avertissements toujours visibles.
- Annulation de clôture en deux temps (« Annuler la clôture… » puis « Revenir » ou « Confirmer l'annulation »).
- Clôture : « Fusionné » retiré si le lot n'est pas Disponible (avec la ligne qui le dit), récapitulatif de la masse avant le bouton, « Clôturer et fusionner ».
- Tampon : classes `tampon-sortant` (aperçu) et `tampon-tombe` (400 ms), aucune animation si l'utilisatrice réduit les animations.

## Deviations from Plan

- [Rule 3] Ajout de `src/ui/stock/champsGeste.tsx` (messages liés, champ Date partagé), non listé dans les fichiers du plan : évite de dupliquer le code dans les trois corps de geste.
- Le plan parlait de « l'élévation 2 de la feuille » : ce jeton n'existe pas dans `tokens.css`. `.panneau-geste` utilise `--carte`, `--bordure` et `--rayon-carte` (jetons existants).
- La réinitialisation de l'essai et de la confirmation au changement de geste se fait par réglage d'état pendant le rendu (règle `react-hooks/set-state-in-effect`), pas dans un effet.

## Gate

typecheck, lint (prettier et tokens compris) verts ; `src/ui/stock/` : 64 tests verts ; suite complète : 138 fichiers, 1418 tests verts ; build vert (dist propre).

## Known Stubs

Aucun. Le panneau n'est branché dans aucun écran avant 07-09, comme prévu.

## Self-Check: PASSED

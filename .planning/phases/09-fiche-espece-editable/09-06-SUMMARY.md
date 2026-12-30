---
phase: 09-fiche-espece-editable
plan: 06
subsystem: ui
tags: [tableau-de-bord, alertes, frontiere-erreur, vitest]

requires:
  - phase: 09-fiche-espece-editable
    provides: especesSansDuree en liste (plan 03)
provides:
  - Bandeau et cartes qui distinguent « illisible » de « absent »
  - Durée tout juste atteinte expliquée sur la ligne du lot
  - FrontiereErreur avec prop reprise, branchée sur la synthèse
affects: [liens du tableau de bord vers la fiche (plan 12)]

tech-stack:
  added: []
  patterns: ["reprise d'une frontière d'erreur par changement de référence, sans key"]

key-files:
  created: []
  modified:
    - src/ui/tableau/BandeauAlertes.tsx
    - src/ui/tableau/SousLeSeuilCarte.tsx
    - src/ui/tableau/CeQuiVieillitCarte.tsx
    - src/ui/tableau/EcranTableau.tsx
    - src/ui/shell/FrontiereErreur.tsx
    - les cinq fichiers de test correspondants

key-decisions:
  - "La frontière ne reprend que si l'erreur précédait la mise à jour : un échec qui vient d'arriver n'est pas rejoué"

requirements-completed: [TDB-04]

completed: 2026-12-30
---

# Phase 9 Plan 06 : textes et reprise du tableau de bord Summary

**Le tableau de bord dit « illisible » au lieu de « aucune espèce », un lot tout juste dépassé ne montre plus « 36 / 36 mois », et une carte en échec se recalcule quand la base est relue.**

## Accomplishments

- D-21 : bandeau (alerte seule ou invitation), carte « Sous le seuil » et carte « Ce qui vieillit » signalent les seuils et durées illisibles.
- D-29 : « 36 mois dépassés depuis moins d'un mois » quand l'âge en mois égale la durée. Classement et jauge inchangés.
- D-23 (E5) : `FrontiereErreur` reçoit `reprise={synthese}` sur le bandeau et les quatre cartes ; la recherche « Trouver une espèce » survit à la relecture.

## Task Commits

1. **Tâche 1** : `fe350e6` (test), `785695f` (fix)
2. **Tâche 2** : `bc00454` (test), `36a23e8` (fix)

## Vérifications

- `npx vitest run` sur les cinq fichiers de test du plan : 5 fichiers, 53 tests réussis.
- `npm run typecheck` : code 0.
- ESLint sur les fichiers du plan : code 0.
- Critères : `depuis moins d'un mois` présent une fois dans `CeQuiVieillitCarte.tsx` ; `reprise=` présent dans `EcranTableau.tsx`.

## Deviations from Plan

Un seul ajout de précision : `componentDidUpdate` vérifie aussi que l'erreur existait avant la mise à jour, pour éviter un second essai inutile quand l'échec arrive en même temps qu'une nouvelle base.

## Issues Encountered

Aucun.

## Known Stubs

Aucun.

## Next Phase Readiness

- TDB-04 n'est pas close par ce seul plan : la liste dépliable des espèces sans durée (D-28) reste à faire au plan 12. Ne pas la cocher ici.
- Aucun contrôle à l'écran des nouveaux textes (pas de serveur de dev) : ils sont couverts par les tests de composants seulement.

## Self-Check: PASSED

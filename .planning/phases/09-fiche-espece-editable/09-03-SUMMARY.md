---
phase: 09-fiche-espece-editable
plan: 03
subsystem: domaine
tags: [synthese, fiche-espece, vitest, domaine-pur]

requires:
  - phase: 08-calculs-tableau-de-bord-et-alertes
    provides: synthèse pure du stock (calculerSynthese) et prédicat du Stock (filtreStock)
provides:
  - stockEspece.ts, calculs d'une espèce partagés (grouperEnStock, ligneEspece, mesurerSeuil, parLots)
  - ficheEspece.ts, vue pure (construireFicheEspece, suivanteARenseigner, ligneEspeceDuLot)
  - ligne de TabEspeces dans LigneEspece, LigneSeuil et plusDeLots
  - Vieillissement.especesSansDuree en liste (EspeceSansDuree)
affects: [fiche espèce (écran), liens du tableau de bord vers la fiche, carte « Ce qui vieillit » (plan 12)]

tech-stack:
  added: []
  patterns: [une seule fonction de calcul pour la synthèse et la fiche]

key-files:
  created:
    - src/domaine/stock/stockEspece.ts
    - src/domaine/especes/ficheEspece.ts
    - src/domaine/especes/ficheEspece.test.ts
  modified:
    - src/domaine/stock/syntheseStock.ts
    - src/domaine/stock/syntheseTypes.ts
    - src/domaine/stock/syntheseStock.test.ts
    - src/ui/tableau/CeQuiVieillitCarte.tsx
    - src/ui/tableau/CeQuiVieillitCarte.test.tsx
    - src/ui/tableau/SousLeSeuilCarte.test.tsx
    - src/ui/tableau/BandeauAlertes.test.tsx
    - src/ui/tableau/StockParEspeceCarte.test.tsx

key-decisions:
  - "La fiche demandée à la ligne d'un nom répété rend celle de la première ligne du nom (attributs.ligne = cette première ligne)"

requirements-completed: [ESP-01, TDB-04]

duration: 5min
completed: 2026-12-30
---

# Phase 9 Plan 03 : calculs de la fiche espèce Summary

**La fiche d'une espèce est calculée par les fonctions mêmes du tableau de bord ; un test compare les deux pour chaque espèce, et la synthèse liste désormais les espèces en stock sans durée valide.**

## Performance

- **Duration:** environ 5 min
- **Completed:** 2026-12-30
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments

- `stockEspece.ts` : les calculs d'une espèce sont déplacés hors de `syntheseStock.ts`, et le calcul du seuil devient `mesurerSeuil` (comparaison stricte inchangée).
- `ficheEspece.ts` : vue pure sans « aujourd'hui », aucune somme recopiée, espèce suivante selon l'ordre de « Stock par espèce ».
- `especesSansDuree` : liste triée par nombre de lots puis nom, durée non renseignée ou illisible. L'affichage de la carte ne change pas (plan 12).

## Task Commits

1. **Tâche 1** : `d10c843` (test), `8f5eefe` (feat)
2. **Tâche 2** : `b68962c` (test), `c33f699` (feat)

## Vérifications

- `npx vitest run src/domaine/stock src/ui/tableau src/store/synthese.test.ts scripts/recette/reference-synthese.test.ts` : 19 fichiers, 207 tests réussis (tâche 1).
- `npx vitest run src/domaine/especes/ficheEspece.test.ts src/domaine/stock src/ui/tableau` : 18 fichiers, 216 tests réussis (fin de plan).
- `npm run typecheck` : code 0 en fin de plan. À la tâche 1 il sortait en 2, uniquement sur des fichiers d'un autre plan en cours (`attributs.test.ts`, `lectureEspeces.test.ts`, `tables.test.ts`).
- ESLint et Prettier sur les fichiers du plan : sans remarque.
- Critères : plus de `calculerPlants` ni `ligneEspece` définis dans `syntheseStock.ts` ; `syntheseStock.visuels.test.ts` et `scripts/recette` non modifiés ; `calculerSynthese(` présent dans le test de la fiche ; aucun `reduce(` dans `ficheEspece.ts`.

## Decisions Made

Voir `key-decisions`. La synthèse ignore les lignes répétées d'un nom : la fiche suit la même ligne, pour ne jamais contredire le tableau de bord.

## Deviations from Plan

Aucun écart de code. Deux précisions :

- `parLots` accepte tout objet `{ espece, lots }` pour trier aussi les espèces sans durée.
- Ligne de co-auteur : le plan demande celle de la session (Claude Sonnet 5.6), le fichier de règles des exécuteurs donne « Claude Opus 5.6 ». Le premier commit (`d10c843`) porte Opus 5.6 ; un autre exécuteur avait déjà committé par-dessus, l'historique n'a pas été réécrit. Les commits suivants portent Sonnet 5.6.

## Issues Encountered

Deux attentes fausses dans le nouveau test de la fiche (ordre alphabétique à nombre de lots égal, seuil d'une espèce fictive), corrigées avant le commit `feat`.

## Known Stubs

Aucun.

## Next Phase Readiness

- `ESP-01` et `TDB-04` reçoivent ici leurs données seulement : l'écran de la fiche et la liste dépliable restent à faire dans les plans suivants. L'orchestrateur ne devrait pas cocher ces exigences sur ce seul plan.

## Self-Check: PASSED

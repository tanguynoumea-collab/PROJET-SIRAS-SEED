---
phase: 05-format-v2-et-migration-de-la-base
plan: 05
subsystem: migration
tags: [transformation-v1-v2, plan-json, deterministe, fast-check, ajustement-reprise]
requires: [05-02, 05-03, 05-04]
provides:
  - construirePlan, serialiserPlan, condensatPlan, ErreurMigration (src/domaine/migration/plan.ts)
  - categoriserMasse, masseTrieeV2, ajustementReprise, restantV1, attribuerIdentifiants, transformerLot (lots.ts)
  - typerSortie, rattacherSorties, ligneAjustementReprise, cleNumero (mouvements.ts) ; testsDuLot (essais.ts)
  - decouperLieu, scinderClient, construireListes (listes.ts) ; types, ligneVide, poser, lire (types.ts)
  - classeurV1Synthetique, decisionsSynthetiques (tests/migration/fabrique.ts)
affects: [05-06, 05-07, 05-08]
key-files:
  created:
    - src/domaine/migration/types.ts
    - src/domaine/migration/listes.ts
    - src/domaine/migration/listes.test.ts
    - src/domaine/migration/lots.ts
    - src/domaine/migration/lots.test.ts
    - src/domaine/migration/mouvements.ts
    - src/domaine/migration/essais.ts
    - src/domaine/migration/mouvements.test.ts
    - src/domaine/migration/plan.ts
    - src/domaine/migration/plan.test.ts
    - tests/migration/fabrique.ts
decisions:
  - "05-D1 : doublons d'identifiant suffixés -B, -C dans l'ordre des lignes (défaut provisoire, réversible) ; une décision d'identifiant remplace le suffixe et tranche l'anomalie"
  - "Les lignes de tableau sont adressées par clé de colonne de SPEC_V2 (poser/lire), jamais par en-tête recopié"
  - "Sortie orpheline ou ambiguë : ligne de mouvement produite avec Identifiant vide (le compte TabMouvements = sorties + ajustements reste exact), anomalie au rapport"
metrics:
  completed: 2026-12-08
  tasks: 3
requirements: [LOT-01, LOT-02, LOT-03, LOT-04, LOT-05, MVT-02, GERM-01, LIST-02, MIGR-01, MIGR-03]
---

# Phase 5 Plan 05 : transformation pure v1 vers plan v2 Summary

`construirePlan(classeur, décisions, { sourceSha256 })` transforme un classeur v1 en plan v2 conforme au contrat et déterministe : masses selon D-10, ajustements « reprise historique » qui gardent le restant v1 (prouvé par fast-check, 200 exemples), identifiants figés, sorties typées, tests de germination et comptage, listes, onglet Reprise v1, anomalies et suivi par catégorie.

## Commits

- 3db2a26 : transformation des lots et des listes (types, listes, lots, fabrique)
- 1f50ffc : mouvements typés, reprise historique et tests
- edf635f : assemblage du plan, sérialisation canonique, condensat

## Tests

`npx vitest run src/domaine/migration tests/migration tests/anonymat-listes.test.ts` : 12 fichiers, 122 tests verts. typecheck, eslint et prettier verts sur `src/domaine/migration` et `tests/migration`. Aucun `Date.now`, `new Date()` ni `Math.random` dans les modules de transformation.

## Points d'attention pour la suite

- `ErreurMigration` vit dans `types.ts` et est réexportée par `plan.ts`.
- `transformerLot` rend en plus `lieu` et `secondClient` (utilisés pour le suivi et les comptes).
- Une décision `massesInconnues` impose toujours la masse décidée et la raison d'écart `decision_masse`.
- `restant_negatif` est signalé pour tout lot dont le restant v2 est négatif ; il peut venir d'un restant déjà négatif en v1.
- Lot dont la masse v1 est vide avec masse d'origine lue : pas d'ajustement (pas de masse v1 à conserver), raison d'écart `masse_reprise_remarque`.
- Item manuel 05-D1 (confirmation des suffixes -B, -C avec l'utilisatrice) : déclaré au plan, à traiter avec le rapport du plan 05-08, bloque la phase 7.

## Deviations from Plan

- Un commit `feat` par tâche (tests et code écrits ensemble), comme aux plans précédents ; pas de commit `test` séparé.
- Ajouts hors liste de fichiers : aucun fichier hors `files_modified`.
- Choix d'interprétation : « deux clôtures » = deux clôtures distinctes (la même clôture lue deux fois n'est pas signalée) ; anomalie `lieu_non_decoupe` posée quand un lieu sans parenthèses contient `/`, `,` ou `;`.

## Known Stubs

Aucun.

## Self-Check: PASSED
Fichiers présents ; commits 3db2a26, 1f50ffc, edf635f vérifiés.

---
phase: 06-l-app-sur-le-format-v2
plan: 15
subsystem: domaine
tags: [nettoyage, isolation, format-v1]
requires: [06-12, 06-13]
provides:
  - garde tests/isolation-v1.test.ts
affects: [src/domaine/sorties, src/domaine/mouvements, src/domaine/fiche]
key-files:
  created: [tests/isolation-v1.test.ts]
  modified:
    - src/domaine/sorties/rectification.ts
    - src/domaine/sorties/valeurs.ts
    - src/domaine/mouvements/masse.test.ts
metrics:
  tasks: 2
---

# Phase 6 Plan 15: Retrait du v1 sans importeur et garde d'isolation Summary

Les modules du format 1 que plus rien n'importe sont retirés, l'outillage conservé est rattaché aux modules neutres (`dates/formater`, `mouvements/masse`), et `tests/isolation-v1.test.ts` interdit tout import v1 depuis `src/ui`, `src/store`, `src/base`.

## Commits

- b9a83ee : refactor(06-15) retrait des modules v1 sans importeur
- 66ff68d : test(06-15) garde d'isolation du format 1

## Supprimés (aucun importeur, vérifié par grep dans src, scripts, tests)

- `domaine/fiche/construireFiche.ts` : test supprimé avec lui (SOC-02, décision datée en phase 7 : la fiche v2 est couverte par `ficheLot.test.ts`).
- `domaine/sorties/controlerSortie.ts` : test supprimé avec lui (SOC-02 ; remplacé par `mouvements/controlerMouvement`).
- `domaine/sorties/saisieSortie.ts` : ses tests ont été déplacés (`git mv`) vers `domaine/mouvements/masse.test.ts`, pas supprimés.
- `ui/stock/baseDeTest.ts` : fabrique v1, plus importée.

## Conservés comme outillage v1

- `sorties/rectification.ts` : `src/domaine/migration/mouvements.test.ts`
- `sorties/valeurs.ts` : `scripts/recette/sortiesAjoutees.test.ts`
- `recherche/indexer.ts`, `rechercher.ts` : `tests/reel/recherche-reelle.test.ts`
- `stock/stock.ts`, `anomalies/*` : `scripts/base/rapport-anomalies.ts`, tests réels, migration
- `xlsx/lecture.ts`, `ajouterLigne.ts`, `ecriture.ts` : migration, `scripts/recette`, tests réels
- `modele/{types,colonnes,schemas}.ts`

## Écarts

- La suppression de `src/domaine/modele/classeurV1Vide.ts`, indexée par le plan 06-14 en parallèle, a été embarquée dans le commit b9a83ee (le commit ne contenait que les fichiers déjà indexés). Aucun effet : le fichier n'a plus d'importeur.
- `npm run lint` signale deux fichiers non formatés (`src/store/baseStore.test.ts`, `src/ui/reglages/VersionsBase.tsx`) : travail en cours de 06-14, hors périmètre.

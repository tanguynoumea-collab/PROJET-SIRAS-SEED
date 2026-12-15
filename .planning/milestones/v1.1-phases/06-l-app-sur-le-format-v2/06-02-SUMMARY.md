---
phase: 06-l-app-sur-le-format-v2
plan: 02
subsystem: domaine/stock, recherche, fiche
tags: [format-v2, vue-calculee, recherche, controles, fiche]
requires: [ClasseurV2, lireClasseurV2, statut.ts, identifiant.ts]
provides: [calculerVue, familleStatut, STATUTS_FILTRE, rechercherLots, controlesLot, construireFicheLot, formaterDate (module neutre), fabriques classeurV2]
affects: [06-03 a 06-15]
key-files:
  created:
    - tests/fabriques/classeurV2.ts
    - src/domaine/stock/vueLots.ts
    - src/domaine/stock/vueLots.test.ts
    - src/domaine/stock/vueLots.parite.test.ts
    - src/domaine/stock/controlesLot.ts
    - src/domaine/stock/controlesLot.test.ts
    - src/domaine/recherche/rechercherLots.ts
    - src/domaine/recherche/rechercherLots.test.ts
    - src/domaine/fiche/ficheLot.ts
    - src/domaine/fiche/ficheLot.test.ts
    - src/domaine/dates/formater.ts
  modified:
    - src/domaine/fiche/construireFiche.ts
decisions:
  - "Les règles partagées (statut, restant, derniers tests) reçoivent les lignes dans l'ordre du classeur ; seuls les tableaux exposés (mouvements, tests du lot) sont triés par date décroissante."
metrics:
  tasks: 3
  completed: 2026-12-14
---

# Phase 6 Plan 02 : vue calculée, recherche, contrôles et fiche du lot

Modules purs du format v2 : `calculerVue` (restant, statut, derniers tests, graines, doublons, mouvements non rattachés, compteurs), `rechercherLots` avec filtre de statut, `controlesLot` et `construireFicheLot` (tampon, actions D-13/D-22/D-23, mouvements et tests typés).

## Commits
- 1a5c2e7 : fabriques v2, vue calculée et parité avec le cache Excel
- 6490d26 : recherche avec filtre de statut et contrôles de lot
- d529e9f : modèle de la fiche v2 et `formaterDate` dans `dates/formater.ts` (ré-exporté par construireFiche.ts)

## Résultats
- Parité vue / cache Excel : 0 écart sur les 29 lots de la fixture (7 colonnes calculées).
- Gate : typecheck, lint, test (1214 verts), build verts.
- `rechercher.ts` et `indexer.ts` (v1) inchangés.

## Deviations from Plan

None - plan executed exactly as written. (Attribution de commit : ligne `Co-Authored-By` Claude Sonnet 5.5, selon le rappel système.)

## Known Stubs

None.

## Self-Check: PASSED

---
phase: 08-calculs-tableau-de-bord-et-alertes
plan: 05
subsystem: domaine
tags: [synthese, stock, tableau-de-bord, vitest, fast-check]

requires:
  - phase: 08-02
    provides: "AttributsEspece, LotCalcule.cleEspece, estRenseignee, fabriques"
  - phase: 08-04
    provides: "FiltreStock, filtrerLots, ageRelatif, creerContexteStock"
provides:
  - "calculerSynthese(vue, attributs, aujourdhui) : quatre cartes pures et isolées"
  - "visuelsDe(synthese) : tous les visuels cliquables, nommés"
  - "Contrats Synthese, Carte, Visuel et les types des quatre cartes"
affects: [cartes du tableau de bord, bandeau d'alertes, parité CALC-01]

tech-stack:
  added: []
  patterns:
    - "Chaque carte est calculée sous tenter() : une exception donne { ok: false } pour elle seule"
    - "Un nombre cliquable vient toujours du prédicat du Stock"

key-files:
  created:
    - src/domaine/stock/syntheseTypes.ts
    - src/domaine/stock/syntheseStock.ts
    - src/domaine/stock/syntheseStock.test.ts
    - src/domaine/stock/syntheseStock.visuels.test.ts
  modified: []

key-decisions:
  - "Plants = somme de restant x graines/g x taux (fraction de 0 à 1, sans diviser par 100), arrondie une fois"
  - "Les visuels « Ce qui vieillit » portent enStock: true, ceux de « À compléter » statut: 'Disponible' ; hors liste couvre tous les statuts (D-13)"
  - "La liste des espèces est celle du contexte du filtre : première ligne par nom normalisé"

requirements-completed: [CALC-01, TDB-02, TDB-03, TDB-04, ALR-01, ALR-02, ALR-03]

duration: 4min
completed: 2026-12-30
---

# Phase 8 Plan 05 : synthèse du stock, résumé

**La synthèse pure répond aux quatre questions du tableau de bord (stock par espèce, sous le seuil, ce qui vieillit, à compléter), et chaque nombre cliquable est égal à la longueur de la liste filtrée.**

## Performance

- **Durée :** environ 4 min
- **Tâches :** 3
- **Fichiers :** 4 créés

## Commits

1. **Tâche 1, contrats :** `6018bb1` (feat)
2. **Tâche 2, calcul :** `0917b34` (test, en échec), `e108cd2` (feat)
3. **Tâche 3, test décisif D-17 :** `fa265f3` (test)

## Vérifications

- `npx vitest run src/domaine/stock src/domaine/especes tests/anonymat-depot.test.ts tests/anonymat-listes.test.ts` : 11 fichiers, 104 tests réussis.
- `syntheseStock.test.ts` : 14 tests réussis. `syntheseStock.visuels.test.ts` : 4 tests réussis.
- `npm run typecheck` : sans erreur.
- `npm run lint` : 0 erreur, 35 avertissements de complexité, aucun dans les fichiers de ce plan ; Prettier et tokens conformes.
- Critères d'acceptation : 12 `export` dans les types, ni `function` ni `const` ; aucun `Date.now()`, `new Date()` ni division par 100 ; `vueLots.ts` ne référence pas la synthèse ; `visuelsDe(` apparaît 2 fois dans le test décisif.

## Écarts au plan

- Signature des commits : `Co-Authored-By: Claude Sonnet 5.6`, le modèle qui a exécuté, au lieu de « Claude Opus 5.6 ».
- Tâche 3 : pas de commit en échec préalable, le code testé existait déjà depuis la tâche 2.
- Le test « un attribut qui lève » place le piège sur une espèce sans lot : « À compléter » lit aussi les attributs des espèces en stock (`estRenseignee`), et tomberait alors à juste titre avec « Sous le seuil ».
- Le test décisif exige en plus que chaque critère ait au moins un visuel non nul, pour que l'égalité ne soit pas prouvée sur des zéros.

## Points à surveiller

- `horsListe` compte les lots de tous les statuts (conforme au plan) : ce n'est pas la part hors liste de `lotsEnStock`, et les lots sans nom d'espèce y entrent.
- `vieillissement.rapports` porte sur les lots encore en stock seulement ; la liste du Stock triée par dépassement s'appuie, elle, sur `ageRelatif`.
- `calculerSynthese` n'est pas mémoïsée : la clé (vue, jour local) revient au store (D-06).
- La parité avec un calcul de référence écrit à part (D-14) n'est pas couverte par ce plan.

## Stubs connus

Aucun.

## Préparation de la suite

Les cartes de l'écran peuvent consommer `Synthese` sans rien recalculer. STATE.md, ROADMAP.md et REQUIREMENTS.md restent à tenir par l'orchestrateur ; les exigences listées sont servies côté calcul, leur affichage vient avec les cartes.

## Self-Check: PASSED

Les 4 fichiers créés sont présents et les commits `6018bb1`, `0917b34`, `e108cd2`, `fa265f3` sont dans l'historique.

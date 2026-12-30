---
phase: 08-calculs-tableau-de-bord-et-alertes
plan: 02
subsystem: domaine
tags: [xlsx, especes, attributs, vitest]

requires:
  - phase: 06
    provides: lecture du format 2 (lireTables, SPEC_V2, vue des lots)
provides:
  - "ClasseurV2.attributsEspeces : sept attributs par ligne de TabEspeces, en trois états"
  - "projeterAttributs, estRenseignee, compterEspecesRenseignees, CLES_ATTRIBUTS"
  - "LotCalcule.cleEspece : nom d'espèce normalisé"
  - "Fabriques de test : avecEspeces (octets), attributsV2 et 5e paramètre de classeurV2"
affects: [syntheseStock, signature des espèces, filtre du Stock, tableau de bord, fiche espèce]

tech-stack:
  added: []
  patterns:
    - "Attribut<T> : renseigné, non renseigné, illisible avec le texte lu"
    - "Attributs rangés hors de listes, pour ne pas toucher à l'empreinte"

key-files:
  created:
    - src/domaine/especes/attributs.ts
    - src/domaine/especes/attributs.test.ts
    - tests/fixtures/attributsV2.ts
  modified:
    - src/domaine/modele/typesV2.ts
    - src/domaine/xlsx/lectureV2.ts
    - src/domaine/xlsx/lectureV2.test.ts
    - src/domaine/stock/vueLots.ts
    - src/domaine/stock/vueLots.test.ts
    - tests/fabriques/classeurV2.ts

key-decisions:
  - "Une cellule en erreur Excel donne un attribut illisible dont le texte est le code lu (#VALUE!, forme anglaise du fichier)"
  - "Aucune vérification d'en-tête sur les colonnes d'attributs : une colonne absente donne non renseigné"

requirements-completed: [CALC-01, TDB-04]

duration: 4min
completed: 2026-12-30
---

# Phase 8 Plan 02 : attributs des espèces, résumé

**Les sept attributs de TabEspeces sont lus dans une collection séparée, en trois états, sans changer `listes` et sans jamais bloquer l'ouverture de la base.**

## Performance

- **Durée :** environ 4 min
- **Début :** 2026-12-29T23:57:35Z
- **Fin :** 2026-12-30T00:01:03Z
- **Tâches :** 2
- **Fichiers :** 9

## Commits

1. **Tâche 1 : types et projection** : `82e7395` (test, en échec), `10b1042` (feat)
2. **Tâche 2 : lecture, fabrique, clé d'espèce** : `555f689` (test, en échec), `d706562` (feat), `828ab8c` (refactor)

## Vérifications

- `npx vitest run src/domaine tests/isolation-v1.test.ts tests/anonymat-depot.test.ts` : 69 fichiers, 600 tests réussis (lancé avant `828ab8c`).
- Après `828ab8c` : `src/domaine/stock` et `lectureV2.test.ts`, 6 fichiers, 66 tests réussis.
- `npm run typecheck` : sans erreur.
- `npm run lint` : 0 erreur, 35 avertissements de complexité (lancé avant `828ab8c`, qui en retire un) ; Prettier et tokens conformes.
- Aucun test de signature existant modifié ; `src/domaine/base` : 3 fichiers, 25 tests réussis.
- Critères d'acceptation vérifiés : `attributsEspeces` déclaré, aucun en-tête d'attribut écrit en littéral dans `attributs.ts`, construction de `listes.especes` inchangée, aucune référence à `donnees/`.

## Écarts au plan

**1. [Règle 1] Complexité de `calculerVue`**
- **Trouvé en :** tâche 2.
- **Problème :** le ternaire ajouté portait une fonction à 21 pour un seuil de 20.
- **Correction :** `codes.get(cleEspece) ?? null`, sans ternaire sur le code (aucune clé vide dans la table des codes).
- **Commit :** `828ab8c`.

Le test d'intégration écrit `#VALUE!` (forme stockée dans le fichier) là où le plan cite `#VALEUR!`.

## Points à surveiller

- `lireClasseurV2` lit avec `saisieSeulement` : si une colonne d'attribut porte une formule sur la première ligne de TabEspeces (saisie à la main dans Excel), la colonne est tenue pour calculée et toutes ses valeurs se lisent « non renseigné », pas « illisible ». Le corriger demande de toucher à la lecture des tableaux, hors de ce plan.
- Le texte d'un attribut illisible issu d'une erreur Excel est en anglais (`#VALUE!`) : à traduire à l'affichage si besoin.

## Stubs connus

Aucun.

## Préparation de la suite

`attributsEspeces` et `cleEspece` sont disponibles pour la synthèse, le filtre et l'écran. STATE.md, ROADMAP.md et REQUIREMENTS.md restent à tenir par l'orchestrateur ; CALC-01 et TDB-04 ne sont que préparés par ce plan.

## Self-Check: PASSED

Fichiers créés présents et commits `82e7395`, `10b1042`, `555f689`, `d706562`, `828ab8c` trouvés dans l'historique.

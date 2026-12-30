---
phase: 09-fiche-espece-editable
plan: 01
subsystem: domaine
tags: [xlsx, ooxml, especes, formules, vitest]

requires:
  - phase: 08-calculs-tableau-de-bord-et-alertes
    provides: projection des attributs d'espèce (`projeterAttributs`, type `Attribut`)
provides:
  - "TabEspeces lue cellule par cellule : une formule ne rend illisible que sa propre cellule"
  - "Marque `formule: true` sur un attribut illisible"
  - "`src/domaine/especes/modification.ts` : contrat d'une modification d'espèce et comparaisons exactes"
affects: [09-04, 09-05, 09-07]

tech-stack:
  added: []
  patterns:
    - "`lireTables(..., { parCellule })` : lecture par cellule limitée à des en-têtes nommés, formules détectées dans le XML"

key-files:
  created:
    - src/domaine/especes/modification.ts
    - src/domaine/especes/modification.test.ts
    - src/domaine/xlsx/lectureEspeces.test.ts
  modified:
    - src/domaine/xlsx/schema.ts
    - src/domaine/xlsx/tables.ts
    - src/domaine/xlsx/tables.test.ts
    - src/domaine/xlsx/lectureV2.ts
    - src/domaine/especes/attributs.ts
    - src/domaine/especes/attributs.test.ts
    - src/domaine/modele/typesV2.ts
    - tests/fixtures/attributsV2.ts

key-decisions:
  - "Code et Espèce restent lus comme avant, même à formule : les lire autrement changerait `listes.especes`, donc SIRAS_EMPREINTE (D-12)"
  - "`attributApres` nettoie le texte sans retirer les espaces de bord, comme `construireCellule` : la validation de saisie s'en charge en amont"

requirements-completed: [ESP-01, ESP-02, ESP-03]

duration: 5min
completed: 2026-12-30
---

# Phase 09 Plan 01 : Lecture cellule par cellule et contrat de modification

**TabEspeces est lue cellule par cellule (une formule ne cache plus que sa case), et la modification d'une espèce a ses types et ses comparaisons exactes.**

## Performance

- **Durée :** environ 5 min
- **Terminé :** 2026-12-30
- **Tâches :** 2
- **Fichiers :** 11

## Accomplishments

- D-08, les deux cas : formule en première ligne (colonne classée calculée) et formule sur une autre ligne (valeur en cache lue comme une saisie). Les deux donnent « illisible, formule » sur la seule cellule.
- Listes et empreinte principale identiques avec et sans formules (test) ; lecture des trois autres tables inchangée.
- `modification.ts` : `ModificationEspece`, `ChampModifie`, `AttributEspece`, `memeAttribut`, `attributApres`, `estFormule`, `modificationRetrouvee`.

## Task Commits

1. **Tâche 1 : TabEspeces lue cellule par cellule** : `e95b93a` (test), `fee7c5d` (feat)
2. **Tâche 2 : contrat de la modification** : `5dadec8` (test), `81ece68` (feat)

## Vérifications

- `vitest` sur `tables`, `lectureEspeces`, `lectureV2`, `attributs` et `signature.v020` : 36 tests passés (après la tâche 1).
- `vitest` sur `attributs`, `modification`, `tables` et `lectureEspeces` : 35 tests passés (après la tâche 2).
- `npm run typecheck` : code 0. `eslint` sur les fichiers du plan : aucune erreur, un avertissement (ci-dessous).
- `grep parCellule lectureV2.ts` : une ligne. `lectureV2.test.ts` et `signature.v020.test.ts` non modifiés. 7 `export` dans `modification.ts`.
- Suite complète non lancée (l'orchestrateur la lance en fin de vague).

## Deviations from Plan

Aucune sur le code.

- La ligne `Co-Authored-By` des commits nomme Claude Sonnet 5.6 (consigne de la session, reprise par le plan), et non Opus 5.6 comme l'écrivent les règles communes des exécuteurs.

## Issues Encountered

- `eslint` signale `lireTables` à une complexité de 33 pour un maximum de 20 (avertissement, pas une erreur). La fonction n'a pas été découpée.
- Sans l'option `parCellule`, une erreur Excel dans une colonne restée « saisie » est déjà signalée : l'attente du test a été écrite en ce sens.

## Known Stubs

Aucun.

## Next Phase Readiness

- Les plans 04, 05 et 07 peuvent importer `especes/modification.ts`.
- Un attribut à formule se reconnaît par `estFormule` ; son `texte` vaut le code d'erreur, sinon la valeur en cache, sinon `''`.
- ESP-01 à ESP-03 ne sont que préparées par ce plan : ne pas les cocher avant la fin de la phase.

## Self-Check: PASSED

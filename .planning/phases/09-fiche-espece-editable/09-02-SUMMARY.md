---
phase: 09-fiche-espece-editable
plan: 02
subsystem: database
tags: [xlsx, jszip, ecriture-chirurgicale, spec-v2]

requires:
  - phase: 06-gestes
    provides: "appliquerOperation, patchs réversibles et contrôle des parties"
provides:
  - "Marqueur modifiable sur les sept attributs de TabEspeces"
  - "finaliserEcriture : fin commune des écritures chirurgicales"
affects: [09-04, modifierEspece]

tech-stack:
  added: []
  patterns:
    - "L'exception de réécriture est bornée par la spécification (ColonneV2.modifiable)"
    - "Toute écriture chirurgicale se termine par finaliserEcriture"

key-files:
  created:
    - src/domaine/xlsx/finEcriture.ts
    - src/domaine/xlsx/finEcriture.test.ts
  modified:
    - src/domaine/modele/colonnesV2.ts
    - src/domaine/modele/colonnesV2.test.ts
    - src/domaine/xlsx/operation.ts

key-decisions:
  - "finaliserEcriture ne modifie pas la carte reçue : le crochet de test agit sur une copie ; la relecture reste à la charge de l'appelant"

patterns-established:
  - "Aide locale modifiable(colonne) dans colonnesV2.ts ; aucune liste exportée, l'appelant filtre la spécification"

requirements-completed: [ESP-02, ESP-03]

duration: 4min
completed: 2026-12-30
---

# Phase 9 Plan 02: Noyau de la fiche espèce Summary

**Les sept attributs d'espèce sont marqués `modifiable` dans SPEC_V2, et la fin d'écriture (réversibilité, zip, contrôle des parties) vit dans `finaliserEcriture`, sans changement de comportement pour les lots.**

`requirements-completed` recopie le frontmatter du plan : ESP-02 et ESP-03 sont préparées ici, pas encore livrées
(l'opération `modifierEspece` et l'écran viennent dans les plans suivants).

## Performance

- **Duration:** environ 4 min
- **Completed:** 2026-12-30
- **Tasks:** 2
- **Files modified:** 5

## Task Commits

1. **Tâche 1, marqueur des colonnes modifiables** : `8799d5d` (test), `381df85` (feat)
2. **Tâche 2, fin d'écriture partagée** : `a9dbc07` (test), `1b2e8d6` (refactor)

## Vérifications

- Tâche 1 : `vitest` sur `src/domaine/modele`, `signature.v020.test.ts`, `planV2.test.ts` : 33/33.
- Tâche 2 : `finEcriture`, `operation`, `ajouterLignes` : 16/16.
- Contrôle final du plan (après les commits des plans 01 et 03) : 31/31, `npm run typecheck` code 0.
- `git diff` vide sur `operation.test.ts` et `ecritureV2.ts` ; `operation.ts` ne cite plus `comparerParties` ni `annulerPatchs`.
- ESLint sur les cinq fichiers : 0 erreur, 1 avertissement de complexité sur `appliquerOperation` (36 pour 20), fonction raccourcie par ce plan.

## Deviations from Plan

None - plan executed exactly as written.

La ligne `Co-Authored-By` des commits est celle de la session (`Claude Sonnet 5.6`), comme le demande le plan, et non celle
écrite dans les règles des exécuteurs (`Claude Opus 5.6`).

## Issues Encountered

Pendant la tâche 2, `npm run typecheck` a échoué sur des fichiers des plans 01 et 03 alors en cours (`attributs.test.ts`,
`lectureEspeces.test.ts`, `tables.test.ts`). Rien à corriger ici : code 0 à la passe suivante.

## Known Stubs

Aucun.

## Next Phase Readiness

`modifierEspece` peut filtrer `tableV2('TabEspeces').colonnes` sur `modifiable` et appeler
`finaliserEcriture(zip, Map<chemin, { origine, xml, patchs }>, apresEcriture?)`. La fonction ne relit pas le classeur :
la relecture de la table (D-05) reste à écrire dans l'opération.

## Self-Check: PASSED

Fichiers créés et quatre commits retrouvés.

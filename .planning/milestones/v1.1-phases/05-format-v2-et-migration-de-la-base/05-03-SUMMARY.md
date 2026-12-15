---
phase: 05-format-v2-et-migration-de-la-base
plan: 03
subsystem: domaine/modele, domaine/migration, domaine/xlsx
tags: [specification-v2, contrat-plan, lecteur-generique, zod]
requires: [05-01, 05-02]
provides:
  - SPEC_V2, LIGNES_MIN, tableV2, colonnesSaisie, instructionsV2
  - schemaPlanV2, verifierPlanContreSpec, canonique, MARQUEUR_MIGRATION_V2
  - lireSchemasTables, lireTables
affects: [05-05, 05-06, 05-07, phase-6]
key-files:
  created:
    - src/domaine/modele/colonnesV2.ts
    - src/domaine/modele/colonnesV2.test.ts
    - src/domaine/modele/instructionsV2.ts
    - src/domaine/migration/marqueur.ts
    - src/domaine/migration/planV2.ts
    - src/domaine/migration/planV2.test.ts
    - src/domaine/xlsx/tables.ts
    - src/domaine/xlsx/tables.test.ts
  modified:
    - src/domaine/xlsx/schema.ts
decisions:
  - "Noms de liste : plage dynamique INDEX/COUNTA sur la colonne du tableau (spike 05-01), pas de référence structurée"
  - "NomDefiniV2 porte en plus table et entete pour les listes, afin de relier le nom à sa colonne"
metrics:
  completed: 2026-12-08
---

# Phase 5 Plan 03 : spécification v2, contrat du plan, lecteur générique

SPEC_V2 décrit seule le classeur v2 (8 feuilles, 17 tableaux, formules anglaises gardées par l'identifiant, couleurs de statut en entiers, 12 noms de liste plus SIRAS_FORMAT). Le plan JSON a un contrat zod vérifié contre la spécification. `lireTables` relit tout tableau, colonnes calculées comprises, sans toucher `lireClasseur`.

## Commits
- 82a127e : spécification unique du classeur v2 et instructions
- b54e164 : contrat zod du plan de migration v2
- c8ab8aa : lecteur générique de tableaux avec colonnes calculées

## Tests
`npx vitest run src/domaine/` : 35 fichiers, 335 tests verts (tests v1 de `src/domaine/xlsx` compris : 49 verts). typecheck, eslint et verifier-tokens verts. `lecture.ts`, `ecriture.ts`, `ajouterLigne.ts` non modifiés. `src/domaine/migration` n'est importé par aucun fichier hors de son dossier.

## Deviations from Plan
1. **[Spike 05-01, prioritaire] Noms de liste** : `refersTo` vaut `='Feuille'!$X$2:INDEX('Feuille'!$X:$X,COUNTA('Feuille'!$X:$X))` au lieu de `=TabX[Col]` ; le test vérifie que la lettre correspond à l'ancre plus l'index de la colonne. Champs optionnels `table` et `entete` ajoutés à `NomDefiniV2`.
2. **Commits** : un seul commit `feat` par tâche (tests et code écrits ensemble), pas de commit RED séparé.
3. **lireTables** : la boucle va jusqu'à la dernière ligne du tableau (pas la longueur des données SheetJS), sinon les lignes vides de fin ne sont pas comptées.
4. Un échappement de commande a corrompu une première version de schema.ts ; restaurée par `git checkout` avant toute validation, puis refaite à l'outil Edit.

## Known Stubs
Aucun. (Les colonnes « à compléter » des espèces et des sites sont voulues : D-attributs vides.)

## Self-Check: PASSED
Fichiers présents et commits 82a127e, b54e164, c8ab8aa vérifiés. Avertissement Prettier hors périmètre : `npm run lint` signale des fichiers de `src/domaine/migration` (decisions*, remarques*) appartenant au plan 05-04.

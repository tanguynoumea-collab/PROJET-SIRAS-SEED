---
phase: 05-format-v2-et-migration-de-la-base
plan: 04
subsystem: migration
tags: [remarques, decisions, zod, fast-check, couverture]
requires: [05-02]
provides:
  - lireRemarque, formeRemarque, MOTIFS_REMARQUE (src/domaine/migration/remarques.ts)
  - schemaDecisions, chargerDecisions, ErreurDecisions (src/domaine/migration/decisions.ts)
  - scripts/migration/couverture-remarques.ts
affects: [05-05, 05-08]
key-files:
  created:
    - src/domaine/migration/remarques.ts
    - src/domaine/migration/remarques.test.ts
    - src/domaine/migration/decisions.ts
    - src/domaine/migration/decisions.test.ts
    - scripts/migration/couverture-remarques.ts
decisions:
  - "resteBrut a toujours fragments.length + 1 morceaux, ce qui rend l'entrelacement exact"
  - "Les motifs sont construits avec des groupes nommés ; NBSP et espace fine insécable écrits en séquences \\u"
metrics:
  completed: 2026-12-08
  tasks: 2
requirements: [LOT-01, LOT-02, LOT-04, LOT-05, GERM-01, MIGR-01, MIGR-03]
---

# Phase 5 Plan 04 : lecture des Remarques, décisions, couverture Summary

Les Remarques v1 se lisent en fragments typés avec provenance (motif, position, texte), la conservation de la remarque d'origine est prouvée par propriété fast-check (300 exemples), le fichier de décisions a un schéma zod strict, et un script de couverture mesure localement les formes non reconnues sans exposer de contenu.

## Réalisations

- `remarques.ts` : 10 motifs nommés (masse d'origine, sorties antérieures, germination, comptage, 4 clôtures, ancien numéro, sacs) plus lieu de stockage construit depuis le contexte ; alertes « ATTENTION : » signalées et gardées dans le reste.
- `decisions.ts` : schéma strict, identifiants vérifiés par `verifierIdentifiant`, doublons refusés (ligne, identifiant sans casse, valeur de lieu).
- `couverture-remarques.ts` : refuse toute sortie hors `donnees/migration/` (code 2), n'écrit que comptes et formes. Lancé seulement sur le mini-classeur ; le passage réel est la tâche 1 de 05-08.

## Tests

- `npx vitest run src/domaine/migration/` : 18/18 verts ; typecheck et eslint verts ; `tests/anonymat-listes.test.ts` vert.

## Deviations from Plan

- **[Info]** Les deux tâches sont livrées en un commit `feat` chacune (pas de commit `test` séparé).
- **[Rule 1 - Bug]** Le test de cohérence avec `extraireMasseOrigine` n'utilise pas « 1 000 g » : `extraireMasseOrigine` ne gère pas les séparateurs de milliers (retourne null), alors que `lireRemarque` les gère (1000). Écart à connaître pour 05-05 : privilégier `lireRemarque`.
- **[Rule 3]** Les espaces insécables du motif NOMBRE ont dû être écrits en ` ` / ` ` (ESLint refuse les espaces irréguliers littéraux).

## Known Stubs

Aucun.

## Self-Check: PASSED

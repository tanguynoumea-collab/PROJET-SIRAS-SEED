---
phase: 08-calculs-tableau-de-bord-et-alertes
plan: 01
subsystem: testing
tags: [signature, compatibilite, fixture, git-worktree, vitest]

requires: []
provides:
  - "Export signé par le code de la v0.2.0, figé en fixture (données fictives)"
  - "Empreinte principale de la mini-base figée en constante dans un test"
  - "Commande rejouable qui fait contrôler un export par le code de la v0.2.0"
affects: [lecture des attributs d'espèce, signature des exports, secours]

tech-stack:
  added: []
  patterns: ["worktree git temporaire d'un tag, hors dépôt, avec son propre npm ci"]

key-files:
  created:
    - scripts/fixtures/compat-v020.mjs
    - tests/fixtures/v2/export-v0.2.0.xlsx
    - src/domaine/base/signature.v020.test.ts
  modified:
    - tests/fixtures/chemins.ts

key-decisions:
  - "Empreinte principale figée à la v0.2.0 : 42a0c55abfce1e8a08f834505e83b852f75854c1f3d94499bcb67372931a15d7"

requirements-completed: [CALC-01]

duration: 5min
completed: 2026-12-30
---

# Phase 8 Plan 01 : preuve de compatibilité avec la v0.2.0

**Export signé par le code du tag v0.2.0 figé en fixture, et empreinte principale verrouillée par quatre tests.**

Empreinte figée (`EMPREINTE_V020`) : `42a0c55abfce1e8a08f834505e83b852f75854c1f3d94499bcb67372931a15d7`

## Performance

- **Durée :** environ 5 min
- **Tâches :** 2 sur 2
- **Fichiers :** 4

## Tâches et commits

1. **Script de compatibilité et fixture signée par la v0.2.0** : `627f2c4` (test)
2. **Test de garde de la compatibilité** : `eb802c1` (test)

## Vérifications (résultats réels)

- `compat-v020.mjs generer` : empreinte ci-dessus, code 0.
- `compat-v020.mjs verifier tests/fixtures/v2/export-v0.2.0.xlsx` : `v0.2.0 : export accepté`, code 0.
- `compat-v020.mjs verifier tests/fixtures/v2/mini-v2.xlsx` (non signé) : `v0.2.0 : export refusé (non_signe)`, code 1.
- `git worktree list` : aucun chemin `siras-v020-` ; aucun dossier temporaire restant ; rien sous `donnees/`.
- `vitest run` (v020, signature, anonymat-listes, anonymat-depot) : 21 tests passés.
- `vitest run src/domaine/base/ tests/anonymat-listes.test.ts` : 26 tests passés.
- `npm run typecheck` : code sans erreur. `npm run lint` : 0 erreur, 35 avertissements de complexité préexistants.

## Deviations from Plan

None - plan executed exactly as written.

Précision sur le TDD de la tâche 2 : test de caractérisation d'un comportement existant, il passe dès l'écriture. Il n'y a donc ni étape rouge ni commit `feat`.

## Issues Encountered

- Vitest affiche un avertissement de Vite (`configLoader: 'native'`, imports sans extension). Il vient du chargement de la configuration, hors de ce plan, et n'a pas été touché.

## Next Phase Readiness

- Tout changement de lecture ou de signature doit laisser `signature.v020.test.ts` vert. Corriger le code, jamais la constante.
- `compat-v020.mjs verifier` demande le réseau (`npm ci` dans le worktree).
- CALC-01 (parité de la synthèse) n'est que préparé ici ; il reste à couvrir par les plans suivants de la phase.

## Self-Check: PASSED

Fichiers créés suivis par git et commits `627f2c4`, `eb802c1` présents.

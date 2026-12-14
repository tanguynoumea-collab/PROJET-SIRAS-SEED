---
phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0
plan: 02
subsystem: domaine
tags: [gestes, tri, cloture, fusion, test, domaine-pur]
requires: []
provides:
  - 'src/domaine/gestes : controlerTri, controlerCloture, controlerAnnulationCloture, controlerTest'
  - 'contrat EcrituresGeste / ResultatGeste consommé par 07-05 à 07-08'
affects: [07-05, 07-06, 07-07, 07-08]
tech-stack:
  added: []
  patterns: ['contrôle pur renvoyant problèmes + écritures prêtes pour le noyau']
key-files:
  created:
    - src/domaine/gestes/types.ts
    - src/domaine/gestes/commun.ts
    - src/domaine/gestes/controlerTri.ts
    - src/domaine/gestes/controlerCloture.ts
    - src/domaine/gestes/controlerAnnulationCloture.ts
    - src/domaine/gestes/controlerTest.ts
    - src/domaine/gestes/controlerTri.test.ts
    - src/domaine/gestes/controlerCloture.test.ts
    - src/domaine/gestes/controlerAnnulationCloture.test.ts
    - src/domaine/gestes/controlerTest.test.ts
  modified:
    - src/domaine/stock/statut.test.ts
key-decisions:
  - 'verite.json non modifié : la table génère la fixture mini-v2 par COM, l étendre décalerait les lignes ; les deux cas de clôture annulée sont dans statut.test.ts'
  - 'Un lot dont la masse triée est remplie reçoit deja_trie avant statut_refuse (ordre du plan)'
  - 'Récapitulatif « partiront avec la clôture » aussi pour Introuvable avec restant'
requirements-completed: [APP-03, APP-04, APP-05]
duration: 15 min
completed: 2026-12-14
---

# Phase 7 Plan 02 : domaine pur des gestes Summary

Quatre contrôles purs (tri, clôture avec fusion et mouvement du restant, annulation de clôture, test) qui rendent leurs problèmes et des écritures prêtes pour `appliquerOperation`, sans importer le noyau parallèle, la migration ni la v1.

## Commits

- cbb8a65 : types, outils communs, contrôle du tri, deux cas de statut
- a2c363d : contrôle de la clôture (éliminé, fusionné, introuvable)
- 78161e2 : annulation de clôture et saisie d'un test

## Résultat

- Tri : masse > 0, date de tri non écrasée si déjà remplie, statut prévu par la règle partagée.
- Clôture : restant lu dans la vue (3 décimales, jamais arrondi au centième) ; fusion = sortie +restant et entrée -restant, somme exactement nulle (fast-check, 50 essais).
- Annulation : seule la cellule `Clôture annulée` est écrite.
- Test : comptage en graines/g, germination en fraction (`Math.round(t*100)/10000`).
- Tests du plan : 47 verts ; typecheck et lint verts.

## Deviations from Plan

None - plan executed exactly as written. Tous les messages des tâches 2 et 3 ont été déclarés dès la tâche 1 dans `MESSAGES_GESTE` (même fichier, pas de changement de contrat).

## Notes

- Fichier non suivi `tests/reel/gestes-reels.test.ts` présent dans l'arbre : appartient à un plan parallèle, non touché.

## Self-Check: PASSED

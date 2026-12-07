---
phase: 04-sorties-et-livraison
plan: 05
subsystem: store
tags: [sorties, zustand, verrou, vitest]
requires:
  - phase: 04-04
    provides: enregistrerSortie (issues enregistree / refusee / incertaine)
provides:
  - verrou d'écriture commun de l'onglet dans baseStore (prendreEcriture, libererEcriture, MESSAGE_ECRITURE_EN_COURS)
  - sortiesStore (formulaire, controler, valider, annuler, relireBase, permission)
affects: [04-06, 04-07]
tech-stack:
  added: []
  patterns: [verrou d'écriture unique par onglet, store fabriqué par une fonction avec dépendances injectées]
key-files:
  created:
    - src/store/sortiesStore.ts
    - src/store/sortiesStore.test.ts
  modified:
    - src/store/baseStore.ts
    - src/store/baseStore.test.ts
    - src/store/receptionStore.ts
    - src/store/receptionStore.test.ts
    - src/main.tsx
key-decisions:
  - "Une seule écriture à la fois dans l'onglet : réception et sorties passent par baseStore.prendreEcriture."
  - "Une issue incertaine bloque le formulaire jusqu'à ce que relireBase ait réussi."
patterns-established:
  - "La permission d'enregistrer est calculée à la demande et refuse par défaut (avant demarrer, sans base prête, sans db ou assets)."
requirements-completed: []
duration: 25min
completed: 2026-12-07
---

# Phase 4 Plan 05 : État de l'écran Sorties Summary

Verrou d'écriture commun dans `baseStore`, pris par la réception et par les sorties, et `sortiesStore` qui relie le formulaire au contrôle pur et à `enregistrerSortie`, sans affichage optimiste ni état permissif.

## Tâches

| Tâche | Commit | Contenu |
|---|---|---|
| 1 | 6ec808e | `ecritureEnCours`, `prendreEcriture`, `libererEcriture` ; `receptionStore.valider` prend et libère le verrou |
| 2 | 4b563af | `sortiesStore`, tests, démarrage dans `main.tsx` |

## Vérification

typecheck, lint, build et `npm test` verts (69 fichiers, 652 tests). `enregistrerFiche.ts` et ses tests inchangés.

## Deviations from Plan

None - plan executed exactly as written. Précision de test : `enregistrerSortie` traduit un échec d'écriture du dépôt en refus (« connexion interrompue ») au lieu de laisser remonter l'exception ; le test du verrou vérifie donc sa libération après ce refus. L'état incertain est posé directement dans le test de blocage et de relecture.

## Exigences

SORT-01 (contrôle en direct, saisie désactivée sans capacité) et SORT-02 (une écriture à la fois, base rafraîchie) sont couvertes côté état ; l'écran reste à construire. Aucune case cochée dans REQUIREMENTS.md : le vérificateur de phase tranche.

## Known Stubs

Aucun.

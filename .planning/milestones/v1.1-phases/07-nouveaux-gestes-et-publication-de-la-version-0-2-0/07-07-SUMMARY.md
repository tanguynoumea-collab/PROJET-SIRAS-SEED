---
phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0
plan: 07
subsystem: store
tags: [gestes, zustand, verrou, sortie-de-brut]
requires: [07-02, 07-05]
provides:
  - "gesteStore : ouverture d'un geste, contrôle en direct, enregistrement sous verrou 'geste'"
  - "brutDemande (uiStore) et preremplirLot(ligne, type, brut) : Sortie de brut préremplie"
affects: [07-08, 07-09]
key-files:
  created:
    - src/store/gesteStore.ts
    - src/store/gesteStore.test.ts
  modified:
    - src/store/baseStore.ts
    - src/store/baseStore.test.ts
    - src/store/uiStore.ts
    - src/store/uiStore.test.ts
    - src/store/sortiesStore.ts
    - src/store/sortiesStore.test.ts
    - src/ui/sorties/EcranSorties.tsx
    - src/main.tsx
key-decisions:
  - "gesteStore réutilise MESSAGE_BASE_A_RELIRE et MESSAGE_DEJA_EN_COURS de sortiesStore (importés, pas recopiés)"
  - "Le tri et la masse triée partagent controlerTri ; la distinction ne vit que dans la demande"
requirements-completed: [APP-03, APP-04, APP-05]
completed: 2026-12-14
---

# Phase 7 Plan 07 : gesteStore et Sortie de brut préremplie

Un store calqué sur `sortiesStore` ouvre un seul geste à la fois sur un lot, le contrôle par le domaine 07-02 et l'enregistre par `enregistrerGeste` (07-05) sous le verrou `'geste'`. Aucun affichage optimiste : seule la base relue remplace la base affichée.

## Commits

- 7bee49a : verrou `'geste'`, `brutDemande`, `preremplirLot(ligne, type, brut)`
- cc7f4ee : `gesteStore`, son test (17 cas), démarrage dans `main.tsx`

## Résultat

- Garde-fous identiques aux Sorties : permission (capacités, lecture seule), base à jour avant d'écrire (repli et échec refusés), verrou occupé, double appel refusé, issue incertaine bloquante jusqu'à une relecture réussie (levée par l'abonnement aux `relectures`).
- Annulation de clôture refusée localement sans confirmation (`MESSAGE_CONFIRMER_ANNULATION`).
- « Sortie de brut… » : `ouvrirSortie(ligne, type, true)` coche la case sur un lot À trier seulement ; toutes les autres navigations remettent `brutDemande` à false.

## Deviations from Plan

None - plan executed exactly as written. Précisions : `prettier --write` a reformaté d'anciennes lignes de `uiStore.ts` (fichier non formaté jusque-là), d'où un diff plus large que le sens du changement. Un cas de verrou `'geste'` a été ajouté à `baseStore.test.ts` (non listé dans les fichiers du plan).

## Gate

typecheck, lint (prettier et tokens compris) et build verts ; suite complète : 136 fichiers, 1391 tests verts. `tests/reel/signature-excel.test.ts`, signalé en échec par 07-05, passe désormais.

## Known Stubs

Aucun. `gesteStore` n'est consommé par aucun écran avant 07-08 et 07-09, comme prévu.

## Self-Check: PASSED

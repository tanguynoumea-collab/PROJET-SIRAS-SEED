---
phase: 06-l-app-sur-le-format-v2
plan: 07
subsystem: ui/stock
tags: [format-v2, stock, fiche-lot, filtre-statut, menu-actions]
requires: [06-02 (rechercherLots, construireFicheLot), 06-06 (PastilleStatut, tampon, etatPretV2)]
provides: [Stock a 4 colonnes avec filtre de statut, BlocMouvements, BlocTests, MenuAutresActions, fiche du lot v2]
affects: [06-10, 06-11, 06-13, 06-14]
key-files:
  created:
    - src/ui/stock/BlocsFicheLot.tsx
    - src/ui/stock/BlocsFicheLot.test.tsx
    - src/ui/stock/MenuAutresActions.tsx
    - src/ui/stock/MenuAutresActions.test.tsx
  modified:
    - src/ui/stock/EcranStock.tsx
    - src/ui/stock/EcranStock.test.tsx
    - src/ui/stock/ListeLots.tsx
    - src/ui/stock/FicheLotVue.tsx
    - src/ui/stock/FicheLotVue.test.tsx
    - src/ui/stock/PhotoLot.tsx
    - src/ui/stock/stock.css
decisions:
  - "Le Stock et la fiche testent etat.vue par verite : une base au format 1 affiche MESSAGE_FORMAT_ANCIEN."
  - "PhotoLot est cle sur l'identifiant du lot (prop cle)."
metrics:
  tasks: 3
  completed: 2026-12-14
---

# Phase 6 Plan 07 : Stock, fiche du lot et menu « Autres actions »

Le Stock liste chaque lot sur quatre colonnes (numero, espece et site, restant trie, pastille de statut) et se filtre par statut ; la fiche du lot v2 montre etiquette avec tampon, restant en grand, masses, graines estimees, mouvements typés, tests (dernier en tete), controles et fiche d'origine, avec les seules actions de la phase 6.

## Commits
- e2dba48, 9bbdd54 : liste a quatre colonnes, filtre de statut, etats vides
- c65a19d : BlocMouvements, BlocTests, MenuAutresActions
- 994ca12 : fiche du lot v2 et PhotoLot cle sur l'identifiant

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Test du restant sensible aux espaces insecables**
- **Found during :** tache 1 ; `Intl` produit une espace fine insecable.
- **Fix :** comparaison sans espaces. **Commit :** 9bbdd54

Sinon, plan execute comme ecrit.

## Gate
Voir le rapport de l'executeur : cibles `src/ui/stock` vertes (38 tests), eslint et prettier verts sur `src/ui/stock`, verifier-tokens vert. Le typecheck global est rouge sur `src/ui/sorties/*` (travail concurrent de 06-10), hors perimetre.

## Known Stubs
Aucun.

## Self-Check: PASSED

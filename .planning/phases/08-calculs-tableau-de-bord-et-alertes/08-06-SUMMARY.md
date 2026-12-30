---
phase: 08-calculs-tableau-de-bord-et-alertes
plan: 06
subsystem: ui
tags: [filtre, stock, zustand, react, vitest]

requires:
  - phase: 08-04
    provides: "FiltreStock, filtrerLots, creerContexteStock, useJourLocal, formaterNombre, pluriel"
  - phase: 08-02
    provides: "classeurV2.attributsEspeces"
provides:
  - "uiStore : filtre, filtrerStock (arrivée), changerFiltre (sur place), arrivee"
  - "PucesFiltre et libellesFiltre : conditions visibles et effaçables"
  - "rechercherLots(lots, requete), au-dessus du filtre"
  - "BaseIndisponible : erreur de base partagée"
affects: [tableau de bord, écran Stock, Sorties]

tech-stack:
  added: []
  patterns:
    - "Remise à zéro sur arrivée pendant le rendu, par comparaison du compteur arrivee, sans effet"

key-files:
  created:
    - src/ui/base/BaseIndisponible.tsx
    - src/ui/stock/PucesFiltre.tsx
  modified:
    - src/store/uiStore.ts
    - src/domaine/recherche/rechercherLots.ts
    - src/ui/sorties/ChampLot.tsx
    - src/ui/shell/EtatBase.tsx
    - src/ui/stock/EcranStock.tsx
    - src/ui/stock/stock.css

key-decisions:
  - "Retirer une puce remet la pagination à 100 et garde la recherche"

requirements-completed: [TDB-01, ALR-02, ALR-03]

duration: 12min
completed: 2026-12-30
---

# Phase 8 Plan 06 : Stock filtré, résumé

**Le Stock se filtre par statut, espèce, « Encore en stock » et critère cumulés, chaque condition venue d'un visuel est une puce effaçable, et la liste passe par le prédicat unique du domaine.**

## Performance

- **Durée :** environ 12 min
- **Tâches :** 2
- **Fichiers :** 2 créés, 10 modifiés

## Commits

- **Tâches 1 et 2 :** `cf98604` (un seul commit, demandé par le plan)

Les tests des deux tâches ont été écrits d'abord et vus en échec (8 tests en échec, plus `EcranStock.test.tsx` qui ne se chargeait pas), sans commit intermédiaire.

## Vérifications

- `npx vitest run src/ui/stock src/ui/sorties src/ui/shell src/store src/domaine/recherche` : 25 fichiers, 365 tests réussis.
- `npm run typecheck` : aucune erreur.
- `npm run lint` : code 0, 0 erreur, 34 avertissements de complexité (aucun dans les fichiers de ce plan), Prettier et tokens conformes.
- `filtreStatut` absent de `src` et `tests` ; `filtrerLots(` présent dans `EcranStock.tsx` ; aucun `useEffect` dans `EcranStock.tsx` ; les seuls `.statut ===` portent sur `etat.statut`.
- Aucun test existant supprimé. Les tests existants ne changent que par les signatures prévues (`filtrerStock`, `filtre.statut`, `rechercherLots`).
- Écran non vérifié à l'œil : pas de serveur de dev, l'orchestrateur le fait après la phase.

## Écarts au plan

- `StockVide`, composant local d'`EcranStock.tsx` : sans lui, `EcranStock` dépassait le seuil de complexité du lint (21 pour 20).
- `.stock-filtres`, conteneur non prévu dans `stock.css` : il met les puces « à côté du choix de statut » (design 16.7).
- « Effacer les filtres » de la barre et de l'état vide sans recherche rend aussi le focus au choix de statut, comme le retrait d'une puce.
- Signature du commit : `Co-Authored-By: Claude Sonnet 5.6`, le modèle qui a exécuté.

## Points à surveiller

- `ListeLots` garde son propre `Intl.NumberFormat`, et `EtatBase` son `nombre` : non migrés vers `src/ui/formats.ts`, hors de ce plan.
- Le tableau de bord ouvre le Stock par `filtrerStock({...})` : poser `enStock: true` ou `statut` avec le critère, qui est brut (voir 08-04).

## Stubs connus

Aucun.

## Self-Check: PASSED

`BaseIndisponible.tsx` et `PucesFiltre.tsx` sont dans le commit `cf98604`, présent dans l'historique.

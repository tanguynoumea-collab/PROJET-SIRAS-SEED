---
phase: 08-calculs-tableau-de-bord-et-alertes
plan: 04
subsystem: domaine
tags: [filtre, dates, react, vitest, fast-check]

requires:
  - phase: 08-02
    provides: "AttributsEspece, LotCalcule.cleEspece, fabriques attributsV2 et classeurV2"
provides:
  - "FiltreStock, ContexteStock, predicatDe, filtrerLots, ageRelatif : prédicat unique du Stock filtré"
  - "ajouterMois, moisEcoules, moisEcoulesExacts : mois calendaires sur les séries Excel"
  - "useJourLocal, formaterNombre, formaterGrammes, pluriel, ListeProgressive, identifiants des cartes"
affects: [syntheseStock, écran Stock, tableau de bord]

tech-stack:
  added: []
  patterns:
    - "Le domaine reçoit « aujourd'hui » en paramètre ; seul useJourLocal lit l'heure"
    - "Un critère est brut : le visuel ajoute lui-même statut ou enStock"

key-files:
  created:
    - src/domaine/dates/mois.ts
    - src/domaine/dates/mois.test.ts
    - src/domaine/stock/filtreStock.ts
    - src/domaine/stock/filtreStock.test.ts
    - src/store/jourLocal.ts
    - src/ui/formats.ts
    - src/ui/formats.test.ts
    - src/ui/tableau/ListeProgressive.tsx
    - src/ui/tableau/ListeProgressive.test.tsx
    - src/ui/tableau/identifiants.ts
  modified: []

key-decisions:
  - "duree_depassee ne restreint pas le statut, comme les autres critères : le visuel « Ce qui vieillit » doit ajouter enStock (D-10)"
  - "pluriel passe au pluriel à partir de 2 (0 et 1 au singulier)"

requirements-completed: [CALC-01, TDB-01, TDB-03, ALR-02, ALR-03]

duration: 4min
completed: 2026-12-30
---

# Phase 8 Plan 04 : filtre du Stock et briques partagées, résumé

**Un prédicat pur unique décide quels lots répondent à un filtre du Stock, sur des mois calendaires (12 mois pile reste récent), avec le jour local, les formats et la liste progressive que partageront les cartes.**

## Performance

- **Durée :** environ 4 min
- **Tâches :** 3
- **Fichiers :** 10 créés

## Commits

1. **Tâche 1, mois calendaires :** `80cadbb` (test, en échec), `9cab0dc` (feat)
2. **Tâche 2, prédicat unique :** `f15cc99` (test, en échec), `22ebb8e` (feat)
3. **Tâche 3, briques d'interface :** `9137374` (test, en échec), `3e47596` (feat)

## Vérifications

- `npx vitest run src/domaine/stock src/domaine/dates tests/anonymat-depot.test.ts tests/anonymat-listes.test.ts` : 10 fichiers, 94 tests réussis.
- `npx vitest run src/ui/formats.test.ts src/ui/tableau/ListeProgressive.test.tsx` : 2 fichiers, 5 tests réussis.
- `npm run lint` : 0 erreur, 34 avertissements de complexité (aucun dans les fichiers de ce plan) ; Prettier et tokens conformes.
- `npm run typecheck` : aucune erreur dans les fichiers de ce plan. Le projet entier ne passait pas au moment de la clôture : erreurs dans des fichiers de 08-03, en cours d'écriture en parallèle (`Secours.test.tsx`, puis `formaterVersion.test.ts`).
- Critères d'acceptation : aucun `Date.now()` ni `new Date()` sans argument dans `mois.ts` et `filtreStock.ts` ; `fc.`, `never`, `toBe(vue.lots)`, `useSyncExternalStore` et « Afficher plus » présents ; les sept critères sont nommés dans le test.

## Écarts au plan

- Signature des commits : `Co-Authored-By: Claude Sonnet 5.6`, le modèle qui a exécuté, au lieu de « Claude Opus 5.6 » indiqué par le plan.
- Sinon, plan exécuté tel qu'écrit.

## Points à surveiller

- 08-05 et 08-06 : `{ critere: { type: 'duree_depassee' } }` seul compte aussi les lots épuisés et clôturés. Le visuel et la liste doivent porter `enStock: true`. De même, « À compléter » ouvre `{ statut: 'Disponible', critere }`.
- `ListeProgressive` garde sa limite quand `elements` change : poser une `key` si une liste doit repartir à dix lignes.

## Stubs connus

Aucun.

## Self-Check: PASSED

Les 10 fichiers créés sont présents et les commits `80cadbb`, `9cab0dc`, `f15cc99`, `22ebb8e`, `9137374`, `3e47596` sont dans l'historique.

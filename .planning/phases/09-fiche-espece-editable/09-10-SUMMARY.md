---
phase: 09-fiche-espece-editable
plan: 10
subsystem: ui
tags: [especes, zustand, store, conflit, accuse-perdu, vitest]

requires:
  - phase: 09-fiche-espece-editable
    provides: "09-05 : controlerSaisie, rebaserSaisie ; 09-07 : enregistrerEspece, creerBancEspece"
provides:
  - "`especeStore`, `creerEspeceStore`, `useEspece` et `MESSAGE_AUCUN_CHANGEMENT`"
  - "Clé de verrou `'espece'`, store démarré dans `main.tsx`"
affects: [panneau de modification (plan 11), liens vers la fiche (plan 12)]

tech-stack:
  added: []
  patterns:
    - "Rebasage de la saisie seulement après un refus ou à la levée d'un blocage, jamais sur une simple relecture"

key-files:
  created:
    - src/store/especeStore.ts
    - src/store/especeStore.test.ts
    - src/store/especeStore.pannes.test.ts
  modified:
    - src/store/baseStore.ts
    - src/main.tsx

key-decisions:
  - "Aucun rebasage sur une base en repli : une version de secours ne devient jamais l'origine de la saisie"
  - "« Aucun changement à enregistrer » est un résultat de type `info`, effacé à la frappe suivante"

requirements-completed: [ESP-02, ESP-03]

completed: 2026-12-30
---

# Phase 9 Plan 10 : store de la fiche espèce Summary

**`especeStore` tient la saisie d'une fiche de l'ouverture à la relecture : une seule écriture sous le verrou `'espece'`, saisie gardée et « Avant » relu après un conflit, aucune écriture après une issue incertaine tant que la base n'est pas relue.**

## Performance

- **Tâches :** 2
- **Fichiers :** 5

## Task Commits

1. **Tâche 1, ouverture, saisie, enregistrement** : `326c3f2` (test), `e3f38d7` (feat)
2. **Tâche 2, conflit et incertitude** : `10e253e` (test), `e5662ee` (feat)

## Vérifications

- `vitest run` sur `especeStore.test.ts`, `especeStore.pannes.test.ts`, `baseStore.test.ts` et `executerEcriture.test.ts` : 4 fichiers, 73 tests réussis.
- `npm run typecheck` : code 0.
- ESLint et Prettier sur les fichiers du plan : sans remarque.
- `'espece'` dans `baseStore.ts`, `especeStore.getState().demarrer` dans `main.tsx`, une seule ligne `rebaserSaisie(`.
- `gesteStore.ts`, `executerEcriture.ts` et `disponibilites.ts` inchangés.
- Phase rouge observée : module absent à la tâche 1 (constaté en écartant le fichier, écrit en même temps que le test), 4 tests en échec sur 10 avant le rebasage à la tâche 2.
- Suite complète non lancée (consigne).

## Deviations from Plan

Aucun écart de comportement. Précision : la tâche 1 a été développée test et code ensemble, puis committée en deux temps.

## Points à surveiller pour l'écran (plan 11)

- `ouvrir(ligne)` ne fait rien si la permission manque, si la ligne est inconnue ou si un enregistrement est en cours.
- Après un refus « espèce renommée ou déplacée », l'édition garde l'ancienne origine. L'écran doit fermer quand la ligne, le code ou le nom de la fiche affichée ne sont plus ceux de `edition.origine` (la ligne seule ne suffit pas si la liste est réordonnée dans Excel).
- `bloqueJusquaRelecture` survit à `fermer()` et à `ouvrir()` : l'écran affiche `messageIncertain` et propose `relireBase()`.
- Le message de conflit dit « Relisez la base » alors que la base affichée et « Avant » sont déjà à jour : le texte vient du plan (D-10), à confirmer à la recette.
- `controler()` rend les erreurs en direct ; `tentative` dit quand les montrer.

## Known Stubs

Aucun.

## Self-Check: PASSED

Les trois fichiers créés existent ; les commits `326c3f2`, `e3f38d7`, `10e253e` et `e5662ee` sont dans l'historique.

---
phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0
plan: 09
subsystem: ui
tags: [fiche-lot, gestes, menu, tampon]
requires: [07-07, 07-08]
provides:
  - "ficheLot : actionPrincipale et autresActions par statut (§15.5), noteCloture"
  - "Fiche du lot câblée au PanneauGeste, au menu complet et au bloc Tests"
  - "Aperçu puis chute du tampon (400 ms, mouvement réduit respecté)"
key-files:
  modified:
    - src/domaine/fiche/ficheLot.ts
    - src/domaine/fiche/ficheLot.test.ts
    - src/ui/stock/FicheLotVue.tsx
    - src/ui/stock/FicheLotVue.test.tsx
    - src/ui/stock/MenuAutresActions.tsx
    - src/ui/stock/MenuAutresActions.test.tsx
    - src/ui/stock/BlocsFicheLot.tsx
    - src/ui/stock/BlocsFicheLot.test.tsx
requirements-completed: [APP-03, APP-04, APP-05]
completed: 2026-12-14
---

# Phase 7 Plan 09 : fiche du lot et gestes

La fiche propose une action principale par statut (sortie, tri, masse triée), un menu « Autres actions » complet (test, sortie de brut, correction, clôture, annulation de clôture), ouvre le panneau de geste à la place du bloc d'actions, et fait pâlir puis tomber le tampon À TRIER.

## Commits

- f0e6754 : actions de la fiche par statut et menu complet
- 40b0c88 : fiche câblée au panneau, tampon réactif, « Saisir un test » dans le bloc Tests

## Changements de règle D-10 dans les tests existants (SOC-02, 14/12/2026)

Les attentes de phase 6 ci-dessous sont remplacées volontairement (décision D-10 : les gestes de phase 7 entrent dans la fiche) :

- `ficheLot.test.ts` : Disponible et Épuisé : `autresActions` passe de `['corriger_masse']` à `['saisir_test', 'corriger_masse', 'cloturer']`. À trier / Masse inconnue : plus d'« aucune action » ni des textes « Ce lot n'est pas encore trié. » / « Aucune masse n'est enregistrée pour ce lot. » ; actions principales `enregistrer_tri` / `enregistrer_masse_triee`. Clôturé : `autresActions` passe de `[]` à `['annuler_cloture']`. Ajout du cas clôture annulée.
- `MenuAutresActions.test.tsx` : le menu n'est plus limité à « Corriger la masse » ; test du menu complet et de chaque cible.
- `FicheLotVue.test.tsx` : À trier n'a plus « aucun menu ni action » ; Éliminé n'a plus « aucun menu » (annulation de clôture seule) ; le test « aucun geste de phase 7 » (absence de « Saisir un test », « Enregistrer le tri », « Clôturer le lot », « Annuler la clôture ») est supprimé, ses contrôles de détails conservés.
- `BlocsFicheLot.test.tsx` : « Aucun test » sans bouton reste vrai sans `onSaisirTest` ; ajout du cas avec bouton.

## Écarts

Aucun écart au plan. Choix de mise en oeuvre : la chute du tampon retient le dernier tampon vu (par ligne) et se déclenche quand le tampon disparaît ET qu'un succès est enregistré pour la ligne, quel que soit l'ordre des mises à jour de store. La fiche s'abonne au formulaire du geste pour que l'aperçu suive la saisie. Le bouton « Saisir un test » du bloc Tests est posé sous le titre (pas de CSS ajouté).

## Gate

typecheck, lint (eslint, prettier, tokens) verts ; tests ciblés stock et fiche : 81/81 ; voir le retour pour la suite complète et le build.

## Reste

Item manuel 07-D2 (recette à l'écran, deux thèmes, 1280 et 375 px), non fait par l'exécuteur (pas de serveur de développement).

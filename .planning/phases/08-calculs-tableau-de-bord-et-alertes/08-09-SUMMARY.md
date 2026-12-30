---
phase: 08-calculs-tableau-de-bord-et-alertes
plan: 09
subsystem: ui
tags: [react, svg, tableau-de-bord, alertes, vitest]

requires:
  - phase: 08-04
    provides: "formats, ListeProgressive, identifiants des cartes"
  - phase: 08-05
    provides: "SousLeSeuil, Vieillissement, ACompleter et leurs visuels"
provides:
  - "SousLeSeuilCarte, CeQuiVieillitCarte, ACompleterCarte : composants de présentation, sans store"
  - "Jauge et Histogramme SVG, listeNoms"
affects: [08-11 écran Tableau de bord]

tech-stack:
  added: []
  patterns:
    - "SVG décoratif (aria-hidden), textes et boutons en HTML"
    - "La carte rend l'ordre reçu et passe visuel.filtre tel quel à onOuvrirStock"

key-files:
  created:
    - src/ui/tableau/Jauge.tsx
    - src/ui/tableau/listeNoms.ts
    - src/ui/tableau/SousLeSeuilCarte.tsx
    - src/ui/tableau/SousLeSeuilCarte.test.tsx
    - src/ui/tableau/Histogramme.tsx
    - src/ui/tableau/CeQuiVieillitCarte.tsx
    - src/ui/tableau/CeQuiVieillitCarte.test.tsx
    - src/ui/tableau/ACompleterCarte.tsx
    - src/ui/tableau/ACompleterCarte.test.tsx
    - src/ui/tableau/cartesDroite.css
  modified: []

key-decisions:
  - "Stock vide : « Ce qui vieillit » dit seulement « Aucun lot en stock », sans « Aucun lot n'a dépassé sa durée »"
  - "Aucun lot disponible : « À compléter » n'affiche ni barres de lots ni « Tous les lots sont comptés et testés »"

requirements-completed: [TDB-01, TDB-03, TDB-04, ALR-01, ALR-02, ALR-03]

duration: 3min
completed: 2026-12-30
---

# Phase 8 Plan 09 : cartes de droite du tableau de bord, résumé

**Les trois cartes « Sous le seuil », « Ce qui vieillit » et « À compléter » affichent la synthèse avec leurs états vides, et chaque nombre cliquable passe son filtre au Stock.**

## Performance

- **Durée :** environ 3 min
- **Tâches :** 3
- **Fichiers :** 10 créés

## Commits

1. **Tâche 1, Sous le seuil :** `528f312` (test, en échec), `3553d34` (feat)
2. **Tâche 2, Ce qui vieillit :** `ed5b29c` (test, en échec), `d4058ac` (feat)
3. **Tâche 3, À compléter :** `23ac11d` (test, en échec), `b36f893` (feat)

## Vérifications

- `npx vitest run src/ui/tableau tests/anonymat-depot.test.ts tests/anonymat-listes.test.ts` : 9 fichiers, 63 tests réussis (dont des fichiers d'autres plans présents à ce moment).
- Les trois fichiers de test de ce plan : 19 tests réussis.
- `npm run typecheck` : sans erreur à la fin de la tâche 3 ; une relance ensuite échoue sur `scripts/recette/verifier-synthese.ts` (import de `src/domaine/dates` introuvable), fichier d'un autre exécuteur.
- `npm run lint` : ESLint sans erreur ; Prettier signale seulement `scripts/recette/reference-synthese.ts` (autre exécuteur) ; `verifier-tokens.mjs` conforme.
- Critères d'acceptation : tous les `grep` donnent le résultat attendu.
- Écran non vérifié : les cartes ne sont montées qu'au plan 08-11.

## Écarts au plan

- Fichier ajouté, `src/ui/tableau/listeNoms.ts` : « trois noms au plus, puis et n autres », partagé par les seuils et les durées illisibles.
- Signature des commits : `Co-Authored-By: Claude Sonnet 5.6`, le modèle qui a exécuté, au lieu de « Claude Opus 5.6 ».
- Le test de la jauge compare la largeur à 23,6 % de façon approchée (arrondi flottant).

## Points à surveiller

- `ListeProgressive` garde sa limite quand la base est relue : aucune `key` posée, la liste ne revient à dix lignes que si la carte est remontée.
- `ACompleterCarte` et `SousLeSeuilCarte` supposent que `.btn-discret` (défini dans `stock.css`) reste chargé globalement pour « Afficher plus ».
- À voir à l'écran après 08-11 : défilement de l'histogramme avec beaucoup d'années, colonne « sans date » sur deux lignes, contraste des jauges dans les deux thèmes.

## Stubs connus

Aucun.

## Self-Check: PASSED

Les 10 fichiers créés et les 6 commits sont présents.

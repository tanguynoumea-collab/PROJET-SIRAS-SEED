---
phase: 10-finitions-design-audits-et-publication-de-la-version-0-3-0
plan: 06
subsystem: ui/stock
tags: [fiche-lot, renseignements, geste, etiquette, accessibilite]
requires:
  - phase: 10-01
    provides: "FicheLotV2.renseignements, ordonné et sans vides ; grainesTexte null sur un lot épuisé ou clôturé"
  - phase: 10-04
    provides: "PanneauGeste en formulaire"
provides:
  - "BlocRenseignements sur la fiche du lot, avec ouverture du lot de fusion"
  - "Panneau de geste sous l'étiquette, dont la masse suit la saisie"
  - "Contour de focus entier sur les lignes de lot (Stock et fiche espèce)"
affects: [10-finitions, revue de design]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - src/ui/stock/BlocsFicheLot.tsx
    - src/ui/stock/BlocsFicheLot.test.tsx
    - src/ui/stock/FicheLotVue.tsx
    - src/ui/stock/FicheLotVue.test.tsx
    - src/ui/stock/stock.css
    - src/ui/stock/dispositionStock.test.ts
    - src/ui/espece/espece.css
key-decisions:
  - "La masse de l'étiquette passe par formaterGrammes : même séparateur de milliers que le reste de l'app"
  - "Une seule règle de focus des lignes de lot, dans stock.css, chargé aussi par la fiche espèce"
requirements-completed: [FIN-01, FIN-02]
duration: 5min
completed: 2026-12-30
---

# Phase 10 Plan 06 : fiche du lot complète et geste sous l'étiquette

**La fiche d'un lot montre tous les champs enregistrés dans un bloc « Renseignements », et le panneau de geste s'ouvre sous une étiquette dont la masse suit la saisie.**

## Performance

- **Durée :** environ 5 min
- **Tâches :** 3
- **Fichiers modifiés :** 7

## Accomplissements

- Bloc « Renseignements » après Tests et avant Contrôles, absent s'il n'y a rien. « Fusionné dans » ouvre le lot de destination quand le modèle donne `ligneLot`. « Masse triée » a sa majuscule.
- Panneau de geste placé après « Voir l'espèce » et le message de succès, avant Stock. L'étiquette montre la masse saisie (tri et masse triée seulement, si lisible et supérieure à 0). « Saisir un test » du bloc Tests se cache tant que le panneau est ouvert.
- Contour de focus des lignes de lot rentré de 2 px ; la règle propre à la fiche espèce est retirée.

## Commits

1. **Tâche 1 :** `6d2c908` (test, rouge), `47e7f66` (feat)
2. **Tâche 2 :** `85a6d4a` (test, rouge), `1a1724a` (feat)
3. **Tâche 3 :** `c6c5de6` (fix)

## Vérifications

- `npx vitest run src/ui/stock src/ui/espece` : 15 fichiers, 186 tests passés (avec le travail de 10-07 présent dans le dossier, en partie non committé).
- `npm run typecheck` : code 0 au dernier passage. Après la tâche 1, deux erreurs venaient des tests de 10-07 en cours d'écriture ; disparues ensuite.
- `node scripts/verifier-tokens.mjs` : aucune couleur en dur.
- `npx eslint src/ui/stock` : 0 erreur, 2 avertissements de complexité (`FicheLotVue` 43 contre 41 avant le plan ; `PanneauGeste` 42, non touché).
- `npx prettier --check src/ui/stock src/ui/espece` : conforme.
- `git diff f7a00ce -- src/ui/stock/FicheLotVue.test.tsx | grep -c "^-  it("` : 0.

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

None.

## À contrôler à l'écran (rien de ceci n'est vérifié par jsdom)

- Bloc « Renseignements » à 375 px et dans la colonne de 440 px, deux thèmes, avec une remarque d'un seul mot très long.
- Bouton du lot de fusion : hauteur d'au moins 44 px (classe `lien-carte`) et police héritée.
- Après « Ouvrir le lot … », le bouton disparaît avec la fiche d'origine : aucune règle de focus n'est posée par ce plan. Regarder aussi la hauteur de page sous 1100 px.
- Ouverture d'un geste depuis le bloc Tests : le panneau est maintenant en haut de la fiche, le focus sur le premier champ doit l'amener à l'écran (y compris avec la fiche collante à partir de 1100 px).
- Contour de focus des lignes du Stock au clavier.

## Self-Check: PASSED

Les cinq commits et les sept fichiers modifiés existent.

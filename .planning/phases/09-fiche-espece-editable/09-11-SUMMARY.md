---
phase: 09-fiche-espece-editable
plan: 11
subsystem: ui
tags: [fiche-espece, formulaire, react, zustand, accessibilite, vitest]

requires:
  - phase: 09-fiche-espece-editable
    provides: "09-09 : écran Fiche espèce ; 09-10 : especeStore ; 09-05 : contrôle de la saisie"
provides:
  - "`PanneauEspece` et `ChampAttribut` : modification des sept attributs à la place de la liste"
  - "« Modifier les attributs », message de succès et « Espèce suivante à renseigner » dans la fiche"
affects: [liens vers la fiche (plan 12), parcours réel (plan 13)]

tech-stack:
  added: []
  patterns: ["le panneau n'est rendu que si ligne, code et nom correspondent à `edition.origine`"]

key-files:
  created:
    - src/ui/espece/ChampAttribut.tsx
    - src/ui/espece/PanneauEspece.tsx
    - src/ui/espece/PanneauEspece.test.tsx
    - src/ui/espece/EcranEspece.modification.test.tsx
  modified:
    - src/ui/espece/EcranEspece.tsx
    - src/ui/espece/espece.css
    - src/domaine/xlsx/modifierEspece.ts

key-decisions:
  - "« Annuler » efface le dernier résultat : un ancien refus ne reste pas sur la fiche après un abandon"
  - "Après un refus, le focus va au message ; à la validation d'une saisie refusée, au premier champ en erreur"

requirements-completed: [ESP-02, ESP-03]

completed: 2026-12-30
---

# Phase 9 Plan 11 : modification dans la fiche espèce Summary

**Depuis la fiche, les sept attributs se renseignent, se corrigent ou se vident avec « Avant : » et un récapitulatif, puis « Espèce suivante à renseigner » enchaîne sur la base relue.**

## Performance

- **Tâches :** 2
- **Fichiers :** 7

## Task Commits

1. **Écart demandé, message de conflit** : `30e8a15` (fix)
2. **Tâche 1, panneau de modification** : `514f8d8` (feat)
3. **Tâche 2, modification dans la fiche et espèce suivante** : `5c8f584` (feat)

## Vérifications

- `npx vitest run src/ui/espece src/domaine/xlsx/modifierEspece src/base/enregistrerEspece src/store/especeStore` : 10 fichiers, 126 tests réussis.
- `npm run typecheck` : code 0.
- `node scripts/verifier-tokens.mjs` : code 0. Prettier : conforme.
- ESLint sur `src/ui/espece` : code 0, trois avertissements de complexité (`ChampAttribut` 28, `PanneauEspece` 26, `EcranEspece` 31, pour un maximum de 20).
- Critères `grep` : aucun `type="number"` ; `<datalist` et les deux textes de l'enchaînement trouvés.
- Suite complète non lancée (consigne).

## Deviations from Plan

### Écarts demandés par l'orchestrateur

1. **D-10 a changé** : `MESSAGE_VALEUR_CHANGEE` devient « Cette valeur a changé depuis l'ouverture : vérifiez-la, puis enregistrez de nouveau ». Les tests existants citaient la constante, pas le texte ; le texte exact est vérifié dans `EcranEspece.modification.test.tsx`.
2. **Flèche de « Retour au tableau de bord »** : écart `var(--esp-2)`, comme les autres boutons à icône (`.fiche-espece > .btn`).

### TDD

Les tâches sont marquées `tdd="true"`, mais les tests ont été écrits après le code : ni phase rouge observée, ni commits de test séparés.

## Points à surveiller

- Rendu à l'écran non contrôlé (1280 et 375 px, clair et sombre) : jsdom ne mesure ni largeur ni débordement. Le contrôle revient à l'orchestrateur.
- `DESIGN_PLAN.md` section 16.8 porte encore l'ancien message de conflit (« Relisez la base »).
- Le même message sert quand l'espèce a été renommée ou déplacée : le panneau se ferme alors, et « enregistrez de nouveau » suppose de rouvrir la modification.
- « Retour à la liste » sur la fiche du lot a probablement la même flèche collée (`.btn` n'a pas d'écart) : hors du périmètre, non modifié.
- « Attributs enregistrés » reste sur la fiche de cette espèce jusqu'à la prochaine ouverture du panneau.

## Known Stubs

Aucun.

## Self-Check: PASSED

Les quatre fichiers créés existent ; les commits `30e8a15`, `514f8d8` et `5c8f584` sont dans l'historique.

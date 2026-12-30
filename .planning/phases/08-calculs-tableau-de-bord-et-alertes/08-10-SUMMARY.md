---
phase: 08-calculs-tableau-de-bord-et-alertes
plan: 10
subsystem: ui
tags: [zustand, react, memoisation, alertes, vitest]

requires:
  - phase: 08-04
    provides: "useJourLocal, formaterNombre, pluriel, ID_CARTE_SEUIL, ID_CARTE_VIEILLIT"
  - phase: 08-05
    provides: "calculerSynthese et les types Synthese"
provides:
  - "obtenirSynthese, useSynthese : une synthèse par base et par jour local"
  - "BandeauAlertes ({ synthese, versCarte }) : bandeau d'alertes et ses états"
affects: [assemblage du tableau de bord (08-11)]

tech-stack:
  added: []
  patterns:
    - "Mémoïsation à une entrée, comparée par référence sur la vue"

key-files:
  created:
    - src/store/synthese.ts
    - src/store/synthese.test.ts
    - src/ui/tableau/BandeauAlertes.tsx
    - src/ui/tableau/BandeauAlertes.test.tsx
    - src/ui/tableau/bandeauAlertes.css
  modified: []

key-decisions:
  - "Une carte en échec n'est jamais présentée comme « Aucune alerte » : seul « Alerte de … non calculée » s'affiche"

requirements-completed: [CALC-01, ALR-01, TDB-03, TDB-04]

duration: 9min
completed: 2026-12-30
---

# Phase 8 Plan 10 : synthèse vivante et bandeau d'alertes, résumé

**La synthèse n'est calculée qu'une fois par base et par jour local, et un bandeau compte les alertes, renvoie aux cartes, ou dit pourquoi aucune alerte n'est encore possible.**

## Performance

- **Durée :** environ 9 min
- **Tâches :** 2 (TDD)
- **Fichiers :** 5 créés

## Commits

1. **Tâche 1, synthèse mémoïsée :** `dcd1cf5` (test, en échec), puis `fda1de5` (feat)
2. **Tâche 2, bandeau d'alertes :** `760d51a` (test, en échec), puis `cda7ba1` (feat)

## Vérifications

- `npx vitest run src/ui/tableau src/store` : 15 fichiers, 261 tests passés
- `npm run typecheck` : sans erreur
- `npm run lint` : 0 erreur, 35 avertissements de complexité hors des fichiers de ce plan ; garde des couleurs passée
- `grep -c "new Map" src/store/synthese.ts` : 0
- `grep -nE "href=|location\.hash|Renseigner" src/ui/tableau/BandeauAlertes.tsx` : rien
- `import './bandeauAlertes.css'` présent dans `BandeauAlertes.tsx`
- Écran non vérifié : le bandeau n'est pas encore monté (08-11)

## Choix faits là où le plan ne disait rien

- Carte en échec et autre alerte à 0 : « Aucune alerte » n'est pas affiché.
- Les deux cartes en échec : les deux messages « non calculée ». Pour la durée, le texte est « Alerte de durée non calculée », symétrique de celui du plan.
- Une carte en échec et l'autre sans donnée : le message d'échec et la raison de l'alerte manquante, pas l'invitation.

## Deviations from Plan

None - plan executed exactly as written.

## Points à surveiller

- La maquette (et le tableau de 16.3) montrent un bouton « Renseigner … » au premier jour ; il est volontairement absent (D-23) et reviendra avec la fiche espèce (phase 9).
- `suivies` et `especesSuivies` ne comptent pas les valeurs illisibles : si les seuls seuils saisis sont illisibles, le bandeau dit qu'aucune espèce n'a de seuil. La carte « Sous le seuil » reste chargée de les signaler.
- 08-11 doit passer `useSynthese()` au bandeau (null tant que la base n'est pas prête) et fournir `versCarte` ; les cartes doivent porter `ID_CARTE_SEUIL` et `ID_CARTE_VIEILLIT`.

## Known Stubs

Aucun.

## Self-Check: PASSED

---
phase: 10-finitions-design-audits-et-publication-de-la-version-0-3-0
plan: 02
subsystem: ui
tags: [accessibilite, focus, entete, reception, formats]
requires: []
provides:
  - "src/ui/shell/titreEcran.ts : ID_TITRE_ECRAN et focaliserTitreEcran() (focus sans défilement)"
  - "Pastille « Base à l'ancien format » dans l'en-tête"
affects: [shell, reception, reglages]
tech-stack:
  added: []
  patterns: ["Après un bouton qui disparaît, le focus va au titre de l'écran avec preventScroll"]
key-files:
  created:
    - src/ui/shell/titreEcran.ts
  modified:
    - src/ui/shell/Shell.tsx
    - src/ui/shell/Shell.test.tsx
    - src/ui/shell/EtatBase.tsx
    - src/ui/shell/Rail.tsx
    - src/ui/reception/EcranReception.tsx
    - src/ui/reception/EcranReception.test.tsx
    - src/ui/reception/EcranValidation.tsx
    - src/ui/reception/EcranValidation.test.tsx
    - src/ui/reception/validation/BandeauxValidation.tsx
    - src/ui/reglages/BoutonRelire.tsx
    - src/ui/reglages/VersionsBase.tsx
    - src/ui/reglages/Secours.tsx
    - src/ui/base/formaterVersion.ts
key-decisions:
  - "Le compteur d'en-tête et le pied du Rail passent par pluriel : « 1 lot » (et « 0 lot ») au lieu de « 1 lots »"
requirements-completed: []
completed: 2026-12-30
---

# Phase 10 Plan 02: En-tête, bandeaux, Réception et formats partagés Summary

Après « Compris » le focus va au titre de l'écran sans défiler, l'en-tête signale une base à l'ancien format, la Réception ne dit plus deux fois la même chose, et six fichiers utilisent `formaterNombre` / `pluriel`.

## Commits

| Tâche | Commit | Sujet |
|---|---|---|
| 1 (RED) | 7bfe011 | `test(10-02)`: focus après « Compris » et pastille de l'ancien format |
| 1 (GREEN) | 0ea35bb | `feat(10-02)`: focus sur le titre après « Compris », pastille juste |
| 2 (RED) | a688fa6 | `test(10-02)`: un seul message et un seul lien sur la Réception |
| 2 (GREEN) | 1ced0d2 | `fix(10-02)`: un seul message et un seul lien sur la Réception |
| 3 | f8010e6 | `refactor(10-02)`: formats de nombres partagés sur six écrans |

## Vérifications

- `npx vitest run src/ui/shell src/ui/reception src/ui/reglages src/ui/base` : 14 fichiers, 179 tests réussis.
- `npm run typecheck` : sans erreur.
- `npx eslint` sur shell, reglages, base, reception : 0 erreur, 5 avertissements de complexité (`ChampFiche`, `EcranReception` à 25, `EcranValidation`, `ListeFiches`, `ChampsValidation`).
- Prettier : conforme sur les fichiers du plan.
- Critères des tâches : remplis (`focaliserTitreEcran()` dans les deux fichiers, une seule occurrence de « Voir la fiche du lot » dans `EcranValidation.tsx`, plus aucun `Intl.NumberFormat` dans shell, reglages, base).
- Suite complète non lancée (laissée à l'orchestrateur).

## Deviations from Plan

- Tâche 1 : le test de la bulle des champs en ocre dans le Shell est dans `Shell.test.tsx` et non dans `EcranValidation.test.tsx`. La mémoire de module « bulle déjà vue » aurait fait échouer le test existant « bulle unique ». Ce dernier couvre le cas `EcranValidation` monté sans titre.
- Tâche 3 : « 1 lots » corrigé par `pluriel` (permis par le plan). Effet aussi sur zéro : « 0 lot » au lieu de « 0 lots ».

## À contrôler à l'écran et au clavier (non vérifiable en jsdom)

- Après « Compris » (bandeau du format 2 et bulle en ocre) : la page ne bouge pas, et la tabulation repart du titre.
- Contour de focus du titre : non retiré, aucun style ajouté. Selon le navigateur, il peut ne pas apparaître après un clic à la souris ; au clavier il doit se voir, dans les deux thèmes.
- Pastille « Base à l'ancien format » à 375 px : pas de débordement de l'en-tête.

## Known Stubs

Aucun.

## Self-Check: PASSED

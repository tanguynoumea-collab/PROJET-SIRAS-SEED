---
phase: 01-plateforme-et-noyau-classeur
plan: 06
subsystem: ui
tags: [react, zustand, css-tokens, shell, capacites, diagnostic]
requires: [01-04]
provides:
  - tokens clair/sombre/système du plan de design v0.2 (seul fichier avec des couleurs littérales)
  - shell PC (rail 220 px, icônes seules, onglets mobiles) avec emplacements annoncés
  - Réglages > État de l'app (PLAT-01) et écran « Ouvrez l'app dans Claude » (PLAT-04)
  - diagnostic caché #diagnostic jouant la suite de contrat contre le réel
affects: [01-09, 01-13]
tech-stack:
  added: []
  patterns: [tokens CSS uniques, sélecteurs Zustand primitifs, plateforme résolue une fois avant le rendu]
key-files:
  created:
    - src/ui/theme/tokens.css
    - src/ui/theme/base.css
    - src/ui/shell/Shell.tsx
    - src/ui/shell/Rail.tsx
    - src/ui/shell/EmplacementAVenir.tsx
    - src/ui/reglages/EtatApp.tsx
    - src/ui/reglages/libellesCapacites.ts
    - src/ui/HorsClaude.tsx
    - src/ui/Application.tsx
    - src/ui/diagnostic/Diagnostic.tsx
    - src/store/capacitesStore.ts
    - src/store/uiStore.ts
  modified:
    - index.html
    - src/main.tsx
key-decisions:
  - "Hex en majuscules dans tokens.css protégés par prettier-ignore (le plan exige les valeurs exactes en majuscules)."
  - "--texte-rail vaut #E6F0E2 dans les deux thèmes (plan), pas #C9D6CC de la maquette sombre."
metrics:
  duration: 12min
  completed: 2026-12-04
---

# Phase 1 Plan 06 : Shell PC et écran État de l'app Summary

Shell PC vert SIRAS du plan de design v0.2 en tokens CSS, Réglages > État de l'app qui nomme chaque capacité et son repli, écran hors claude.ai et diagnostic caché qui joue la suite de contrat contre le réel.

## Réalisations

- Tâche 1 : tokens (13 couleurs plus `--fond-verif`/`--fond-erreur` de la maquette), thème posé avant le module, rail 220 px / icônes seules de 640 à 1099 px / onglets en bas sous 640 px (cibles >= 48 px), emplacements annoncés, pastille d'état dans l'en-tête. 2 tests.
- Tâche 2 : EtatApp (mot + icône, message par capacité manquante, détail entre parenthèses, bandeau factice), HorsClaude, Diagnostic (rien au montage, enregistrement dans `diagnostic/contrat` si `db` disponible), `resoudrePlateforme()` appelé une seule fois dans main.tsx. 7 tests.
- Vérifications : `vitest run` 116 tests verts (20 fichiers), `tsc` vert, eslint et prettier verts sur les fichiers du plan, `npm run build` vert, `SIRAS_FACTICE_7f3a` absent de `dist/`, aucune couleur littérale hors `tokens.css`.

## Commits

- 7d198c2 : feat(01-06) shell PC et tokens du plan de design
- 3faf5d2 : feat(01-06) écran état de l'app et diagnostic

## Deviations from Plan

**1. [Rule 3 - Blocage] `capacitesStore.ts` livré dans le commit de la tâche 1** : la pastille du Shell en dépend ; listé en tâche 2 dans le plan.

**2. [Rule 3 - Blocage] `src/ui/Application.tsx` ajouté** : composant d'aiguillage (hors-claude vers HorsClaude, sinon Shell), nécessaire pour tester le comportement « hors-claude » sans lancer main.tsx.

**3. Écarts mineurs** : `--fond-verif` et `--fond-erreur` repris de la maquette (bandeau factice) ; l'entrée « Plus » des onglets mobiles mène à Réglages (D-18).

## Éléments différés

01-D1 vérifié par capture par l'orchestrateur le 04/12 (1280/375, clair/sombre, capacités manquantes) ; libellé du rail corrigé.

- **différé : 01-D1** (verify, blocks=publication) : rendu à 1280 / 900 / 375 px et thème sombre, à comparer avec `docs/design/maquette.html` via `npm run dev` puis `http://localhost:5173/#reglages` (et `?cap=sans-sample,sans-db`). Si échec : `/gsd:plan-phase 1 --gaps`. Non vérifié visuellement par l'exécuteur.

## Issues hors périmètre

`prettier --check .` signalait `src/domaine/xlsx/ecriture.ts` (plan 01-05, exécution parallèle), non touché.

## Known Stubs

Les écrans Réception, Sorties, Stock, Exporter sont des emplacements annoncés (intentionnel, D-18 ; phases 2 à 4). Le pied de rail « Base : pas encore installée » est un texte fixe provisoire.

## Self-Check: PASSED

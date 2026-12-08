---
phase: 01-plateforme-et-noyau-classeur
plan: 07
subsystem: domaine-anomalies
tags: [anomalies, csv, markdown, base-02]
requires: [01-02, 01-03]
provides:
  - detecterAnomalies(classeur) pure, 10 catégories, sans correction
  - versCsv (BOM, séparateur ;) et versMarkdown
  - CLI scripts/base/rapport-anomalies.ts
affects: [01-08]
tech-stack:
  added: []
  patterns: [détection pure sur classeur gelé, CSV Excel avec BOM]
key-files:
  created:
    - src/domaine/anomalies/detecterAnomalies.ts
    - src/domaine/anomalies/detecterAnomalies.test.ts
    - src/domaine/anomalies/formats.ts
    - src/domaine/anomalies/formats.test.ts
    - scripts/base/rapport-anomalies.ts
    - tests/reel/anomalies-reelles.test.ts
  modified: []
key-decisions:
  - "Un défaut d'année (AA = année civile mais pas ISO) est une catégorie informative distincte de l'incohérence"
metrics:
  duration: 10min
  completed: 2026-12-04
requirements-completed: [BASE-02]
---

# Phase 1 Plan 07 : Rapport d'anomalies de la base Summary

Détection pure et testée des anomalies de la base (11 catégories) et CLI qui écrit `anomalies.csv` (BOM, séparateur `;`) et `RAPPORT_ANOMALIES.md` à partir du classeur du 15 octobre 2026, sans rien corriger ni toucher à la source (SHA-256 vérifié).

## Comptes par catégorie (vrai classeur, 2 801 lots)

| Catégorie | Lignes |
| --- | ---: |
| Numéro de lot en double | 45 |
| Numéro de lot hors format | 26 |
| Année incohérente avec la date de réception | 30 |
| Année en année civile (défaut de la formule) | 1 |
| Espèce absente de la liste | 26 |
| Espèce non renseignée | 0 |
| Masse triée à 0 | 2 031 (conforme à la mesure attendue) |
| Masse triée non renseignée | 25 |
| Double mention (épuisement et masse d'origine, pour 01-D2) | 145 |
| Client combiné (séparateur « / » avec ou sans espaces) | 100 |
| Client en casse différente (« routine ») | 1 |
| Total | 2 430 |

## Commits

- a119dae : feat(01-07) détection des anomalies de la base
- d0bd181 : feat(01-07) rapport d'anomalies CSV et Markdown

## Vérifications

- `npx vitest run src/domaine/anomalies` : 12 tests verts ; test réel vert (2 031, lignes entre 2 et 2994, source intacte).
- tsc, eslint et prettier propres sur les fichiers du plan.
- `anomalies.csv` commence par EF BB BF puis l'en-tête attendu ; le rapport contient « Aucune donnée n'a été corrigée » et « Numéro de lot en double ».
- `git status --porcelain donnees` : vide (donnees/prepare/ ignoré, D-14).

## Deviations from Plan

**[Rule 1 - Bug] Clients combinés non détectés** : la première version ne cherchait que « / » avec espaces et comptait 0. Corrigé (séparateur « / » sans espace), 100 cas (Client exemple A 34, Client exemple B 26, Client exemple C 19, Client exemple D 12, Client exemple E 7, Client exemple F 2). Ajout d'une 11e catégorie `client_casse` (variante de casse par rapport à la forme la plus fréquente, 1 cas : « routine »). Tests unitaires et test réel (≥ 60) ajoutés. Commit : 513b291. `espece_vide` ne trouve aucun cas.

## Items manuels

- différé : 01-D4 (lisibilité du rapport pour l'utilisatrice : CSV ouvert dans Excel, rapport Markdown). Fichiers dans `donnees/prepare/`, hors git.

## Known Stubs

Aucun.

## Self-Check: PASSED

---
phase: quick-261204-kkf
plan: 01
subsystem: livraison
tags: [renommage, publication, readme, portabilite]
requires: []
provides:
  - noms affichés SIRAS Seed
  - preparer-publication.mjs portable (chemins relatifs, clé app facultative)
  - README d'installation par clone du dépôt public
affects: [docs/PUBLICATION_BROUILLON.md, spike/A_PUBLIER.json]
key-files:
  created: [README.md]
  modified: [scripts/spike/preparer-publication.mjs, spike/A_PUBLIER.json, docs/PUBLICATION_BROUILLON.md, package.json, package-lock.json, index.html, src/ui/shell/Shell.tsx, src/ui/shell/Rail.tsx]
decisions:
  - "A_PUBLIER.json est committé formaté par Prettier (le script le réécrit en JSON.stringify : un nouveau passage de Prettier est nécessaire après chaque exécution)."
metrics:
  completed: 2026-12-04
---

# Phase quick-261204-kkf Plan 01 : renommage SIRAS Seed et procédure d'installation Summary

Noms affichés passés en « SIRAS Seed », préparation de publication indépendante du dossier local (chemins relatifs en « / », clé app facultative) et README d'installation par clone du dépôt public.

## Tâches

| Tâche | Commit | Contenu |
|---|---|---|
| 1 | 9a89add | Renommage (package, lock, titre, Shell, Rail, launch.json, CLAUDE.md, titres .planning, design dont 5 marques de maquette.html) |
| 2 | 1bfc048 | preparer-publication.mjs portable, A_PUBLIER.json régénéré sans chemin personnel |
| 3 | 05a33d9 | README.md, PUBLICATION_BROUILLON.md aligné, S9 par clone |

## Vérifications

- Script : code 0 sans dist/ (clé app omise) et avec dist/ (trois clés) ; tous les chemins relatifs existent.
- Gate : typecheck, lint, test (23 fichiers, 133 tests) et build verts.

## Écarts par rapport au plan

- Ajout demandé par le plan-checker : cinq marques `<b>SIRAS</b><span>Graines</span>` de maquette.html passées en Seed.
- Prettier a reformaté A_PUBLIER.json (le script écrit du JSON non conforme à Prettier) ; version formatée committée, comme prévu par le plan.
- Aucun autre écart.

## Known Stubs

Aucun.

## Self-Check: PASSED

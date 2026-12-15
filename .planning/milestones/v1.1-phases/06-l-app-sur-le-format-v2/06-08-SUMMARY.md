---
phase: 06-l-app-sur-le-format-v2
plan: 08
subsystem: base/ecriture
tags: [format-v2, mouvements, annulation, depot]
requires: [controlerMouvement, annulation (06-04), ajouterLignes (06-03), depot bilingue et fixtures (06-05)]
provides: [enregistrerMouvement, MESSAGE_MOUVEMENTS_EPUISES, DemandeMouvement, IssueMouvement]
affects: [06-11, 06-13, 06-14]
key-files:
  created:
    - src/base/enregistrerMouvement.ts
    - src/base/enregistrerMouvement.test.ts
decisions:
  - "Le chemin est additif : enregistrerSortie.ts et son test restent en place jusqu'à 06-11."
  - "classeurV2 est testé par vérité (règle de transition), jamais par comparaison à null."
metrics:
  tasks: 2
  completed: 2026-12-14
---

# Phase 6 Plan 08 : enregistrerMouvement, mouvement et annulation

`enregistrerMouvement` écrit un mouvement typé ou une annulation dans TabMouvements (par `ajouterLignes`, nom d'en-tête, première ligne libre) avec toutes les garanties du cycle 1 : refus en repli, `base_modifiee` (base relue jointe seulement si confirmée et hors repli), verrou, lecture seule, accusé perdu résolu par relecture (`relu.seq > base.seq` et ligne conforme), relecture ratée après succès = `base: null`. Une base sans classeur v2 est refusée (`format_ancien`, message D-09) sans aucun upload.

## Commits
- 5865901 : enregistrerMouvement et ses 31 tests (les deux tâches du plan portent sur les deux mêmes fichiers : un seul commit)

## Résultats
- 31 tests verts sur la fixture mini-v2 signée : mouvement, refus par stock, statut À trier (avec et sans brut) et clôturé, format 1, lignes épuisées, erreurs d'écriture typées, base modifiée, accusés perdus (mouvement et annulation), repli, relecture non confirmée, annulation (opposée, double annulation, ligne négative, ajustement, ligne absente, restant négatif, rectification migrée « Annule la sortie du »).
- Les tests choisissent leurs lots par famille de statut dans la vue calculée plutôt que par identifiant en dur.
- Un fichier de test dure environ 140 s sous la charge de la vague (lecture complète v2 lente, déjà signalée en 06-05).

## Deviations from Plan

None - plan executed exactly as written. Les deux tâches sont livrées dans un seul commit car elles modifient les mêmes fichiers.

## Issues Hors Périmètre
- `npm run lint` signale 2 erreurs `no-unused-vars` dans `src/base/enregistrerFiche.test.ts`, fichier modifié en parallèle par le plan 06-06 (non touché ici).

## Known Stubs

None.

## Self-Check: PASSED

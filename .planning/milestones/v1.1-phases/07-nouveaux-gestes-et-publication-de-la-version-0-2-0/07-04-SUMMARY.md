---
phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0
plan: 04
subsystem: migration
tags: [migration, rejeu, inventaire, powershell-com]
requires: []
provides:
  - "scripts/migration/rejeu.ts : preflightInventaire, etapesRejeu, executerRejeu, comparerRejeu, CHEMINS_REJEU, REFERENCES_PROTEGEES"
  - "scripts/migration/rejouer-inventaire.ts : commande --environnement / --inventaire"
affects: [07-11]
key-files:
  created:
    - scripts/migration/rejeu.ts
    - scripts/migration/rejeu.test.ts
    - scripts/migration/rejouer-inventaire.ts
  modified:
    - tests/reel/migration-v2.test.ts
    - tests/migration/gitignore-migration.test.ts
key-decisions:
  - "Les étapes tsx sont lancées par node --import tsx (pas de npx.cmd sans shell sous Windows)"
metrics:
  completed: 2026-12-14
---

# Phase 7 Plan 04 : orchestrateur de rejeu de l'inventaire Summary

Une seule commande (`rejouer-inventaire.ts --inventaire "<chemin>"`) enchaîne préflight, préparation COM, anomalies, plan seul, migration, porte COM, rejeu à l'identique et transmission signée, avec arrêt au premier code non nul et sorties uniquement sous des dossiers `inventaire/`.

## Réalisé

- Module pur `rejeu.ts` (aucun spawn ni écriture) testé sur les deux fixtures : 10 tests.
- Garde des références protégées : une sortie ou un argument égal à la base du 15 octobre (v1, v2, contrôle, plan) fait lever une erreur ; la commande refuse en code 2 si l'inventaire est lui-même une référence.
- Commande à deux modes. `--environnement` : tous les contrôles OK sur ce poste (décisions, quatre scripts, trois dossiers ignorés par git, Excel COM). `--inventaire` n'a pas été lancé (inventaire absent, plan 07-11) ; seul le refus code 2 sur `Stock_graines_v2.xlsx` a été vérifié, sans écriture.
- `SIRAS_CONTROLE` accepté par le test réel (défaut inchangé).
- Chemins `inventaire/` ajoutés au test d'ignorance git.

## Commits

- 410c81b : module pur du rejeu et test d'ignorance
- 70bda65 : commande et test réel paramétrable

## Deviations from Plan

Aucune écart de fond. Choix d'implémentation : lancement de tsx via `process.execPath --import tsx` plutôt que `npx.cmd`, car Node refuse de lancer un `.cmd` sans shell.

## Gate

typecheck, lint, build : verts. `npm test` : deux passes complètes sous charge (autres exécuteurs en parallèle) ont montré des timeouts (4 échecs non relevés à la première, 1 à la seconde : preparer-annexe, 30 s dépassées, vert seul en 4 s). Aucun test du plan en échec.

## Known Stubs

Aucun.

---
phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0
plan: 11
subsystem: migration
tags: [migration, rejeu, base-livree, transmission]
requires: ["07-04", "07-06", "07-10"]
provides:
  - "Base v2 signée SIRAS_base_20261215.xlsx (hors dépôt) issue de la base du 15 octobre rejouée"
affects: []
key-files:
  created: []
  modified: []
key-decisions:
  - "B1 résolu sans inventaire à jour (décision Tanguy 15/12/2026) : la base livrée vient de la base du 15 octobre"
requirements-completed: [APP-09]
metrics:
  completed: 2026-12-15
---

# Phase 7 Plan 11 : migration rejouée et base à transmettre Summary

La chaîne rejouable de 07-04 a été exécutée de bout en bout sur la base du 15 octobre : verdict positif, parité 0, rejeu identique, base signée « 2 » produite hors dépôt.

## Résultats (comptes et empreintes, aucune valeur réelle)

- Task 1 : `--environnement` code 0, tous les points OK ; `git status --porcelain donnees/` vide.
- Task 3 : `rejouer-inventaire.ts --inventaire "donnees/source/Stock_graines_15 oct 2026.xlsx"` code 0 (préflight, préparation, anomalies, plan-seul, migration, porte-com, rejeu, transmission : tous code 0).
- Lots 2801 -> 2801 ; mouvements 2006 (attendus 2006) ; tests 2404 ; anomalies : 2430 en préparation, 852 au plan.
- Contrôle : `verdict.ok` vrai, motifs vides ; parité 0 ; écarts au plan 0 ; écarts de restant 440, non expliqués 0 ; cellules en erreur 0.
- Porte COM : 65 contrôles, 0 écart, 0 cellule en erreur.
- Rejeu : condensat du plan et empreinte de contenu identiques entre `inventaire/` et `inventaire/rejeu/`.
  - condensat du plan : 00202ab340834a1d4d8f60eb52ab30338c8861f0331e930c71c56c330d600616
  - empreinte de contenu : daaaa8ef5c630d6828989deb323521e49cdcfeb95dd37b542a68cd7ddf5cb17c (102 869 cellules)
- sha256 du fichier source rejoué (base du 15 octobre) : 2339988f44819295ce5d05299173968b23d3e5a00bf023ba6d2be041897b876e, inchangé.
- Fichier transmis : `donnees/prepare/transmission/SIRAS_base_20261215.xlsx`, 1 251 016 octets, sha256 a4537c2246ee24e29f2a71dad8c4b59c8006ac73c06529992189dc704bb62d5b.
- `verifier-export` : `ok: true`, 2801 lots, 2006 mouvements (égaux au contrôle), empreinte 77fe89d70b9719de0d56f5cb7d4f6e67014d92d43d8aad5cc46e516aa6a39b3e.
- Tests réels avec `SIRAS_V2`/`SIRAS_CONTROLE` (migration-v2, lecture-v2-reelle, signature-reelle, gestes-reels) : 4 fichiers, 10 tests, tous passés, aucun sauté.
- Garde d'anonymat régénérée (673 empreintes, 6 exceptions) ; `anonymat-listes` et `anonymat-depot` : 3 tests passés.
- Références du 15 octobre (base v1, v2, controle.json) : sha256 identiques avant et après ; `git status --porcelain` sans aucun fichier sous `donnees/`.

## Deviations from Plan

**1. [Décision utilisateur] B1 résolu sans inventaire à jour**
- Décision Tanguy du 15/12/2026 (« non fait sans ») : il n'y a pas d'inventaire à jour ; la Task 2 (checkpoint) est levée sans dépôt de fichier. La base du 15 octobre a été rejouée (`donnees/source/Stock_graines_15 oct 2026.xlsx`) en Task 3.
- Conséquence : la base livrée n'intègre aucun mouvement postérieur au 15 octobre. Le critère « inventaire à jour » de la vérité 1 du plan n'est pas atteint, par décision.
- Aucun code modifié ; aucun commit de tâche.

## Hors périmètre

La transmission à l'utilisatrice (mail ou clé) et la réinstallation à neuf de l'artifact de test (D-20) relèvent du go et de la publication ARTHEMIS.

## Known Stubs

Aucun.

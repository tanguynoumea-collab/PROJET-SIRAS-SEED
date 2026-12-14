---
phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0
plan: 05
subsystem: base
tags: [gestes, depot, accuse-perdu, export, secours]
requires: [07-01, 07-02, 07-03]
provides:
  - 'confirmerEcriture : queue commune (depot.enregistrer, base_modifiee, verrou, accusé perdu, relecture finale)'
  - 'enregistrerGeste(demande, deps) pour tri, masse triée, clôture, annulation de clôture, test'
affects: [07-07]
key-files:
  created:
    - src/base/confirmerEcriture.ts
    - src/base/enregistrerGeste.ts
    - src/base/enregistrerGeste.test.ts
  modified:
    - src/base/enregistrerMouvement.ts
key-decisions:
  - 'Les gestes importent les contrôles fichier par fichier : src/domaine/gestes n’a pas de index.ts'
  - 'Le test compte les appels d’appliquerOperation par un vi.mock enveloppant le module réel'
requirements-completed: [APP-03, APP-04, APP-05, APP-09]
completed: 2026-12-14
---

# Phase 7 Plan 05 : chemin d'écriture des gestes

`enregistrerGeste` contrôle sur la base à jour, écrit complétion et ajouts en un seul zip (`appliquerOperation`), puis passe par `confirmerEcriture`, la queue extraite d'`enregistrerMouvement` et désormais partagée (aucune copie de l'accusé perdu).

## Commits

- a1c6b36 : extraction de `confirmerEcriture` ; `enregistrerMouvement` réécrit dessus, ses tests inchangés (59 verts avec sortiesStore)
- 1730aa3 : `enregistrerGeste` et son test (20 tests)

## Résultat

- Cinq gestes écrits : tri, masse triée, clôture (fusion atomique : lignes 18 et 19), élimination, introuvable, annulation de clôture, test.
- Accusé perdu : la base relue est comparée aux cellules complétées, aux mouvements (`mouvementConforme`) et à la ligne de test ; fusion retrouvée sans doublon, renvoi refusé par le contrôle.
- Précondition ou cellule non vide : « Ce lot a déjà une masse triée : corrigez-la par un ajustement ».
- Export signé, validation et restauration par le Secours prouvés après une fusion (mouvements + 2).

## Deviations from Plan

None - plan executed exactly as written. Précision : `enregistrerMouvement.test.ts` et `sortiesStore.test.ts` passent sans modification.

## Gate

typecheck, lint et build verts ; suite : 1370 verts sur 1371. Seul échec : `tests/reel/signature-excel.test.ts` (test sur données réelles, hors périmètre de ce plan). Il attend un export v1 refusé (`format_inconnu`), or `donnees/prepare/recette-signature/export-resauve-excel.xlsx` a été régénéré à 14:05 le 2026-12-14 par un autre exécuteur en un export v2 signé, que `validerExportSiras` accepte à juste titre. L'attente du test est périmée (à adapter à la recette COM v2 d'APP-09, plan 07-06 ou suivant). Non corrigé ici.

## Known Stubs

Aucun.

## Self-Check: PASSED

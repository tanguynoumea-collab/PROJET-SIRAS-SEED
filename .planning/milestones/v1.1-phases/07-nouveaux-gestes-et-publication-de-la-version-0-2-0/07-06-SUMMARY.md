---
phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0
plan: 06
subsystem: livraison-recette
tags: [transmission, recette, format-2, signature, excel-com]
requires: [07-01, 07-02, 07-03]
provides:
  - preparerTransmission (base v2 signée, refus du format 1)
  - base de recette de l'installation à blanc en format 2
  - classeur de recette v2 avec tous les gestes
affects: [scripts/base, scripts/recette, docs/recette]
key-files:
  created: [scripts/base/preparer-transmission.test.ts]
  modified:
    - scripts/base/preparer-transmission.ts
    - scripts/recette/produire-base-livraison.ts
    - scripts/recette/produire-export-signe.ts
    - scripts/recette/produire-classeur-recette-v2.ts
    - scripts/recette/verifier-export.ts
    - docs/recette/RECETTE_LIVRAISON.md
  removed:
    - scripts/recette/produire-classeur-recette.ts
    - scripts/recette/verifier-excel-com.ps1
    - scripts/recette/lignesAjoutees.ts (+ test)
    - scripts/recette/sortiesAjoutees.ts (+ test)
requirements-completed: [APP-09]
completed: 2026-12-14
---

# Phase 7 Plan 06 : transmission et recette en format 2

Transmission signée par défaut depuis la base v2 migrée, base de recette = fixture mini-v2 signée, preuve COM de la signature v2 rejouée, classeur de recette v2 couvrant les cinq gestes, outils de recette v1 retirés.

## Commits

- a5eef8b : transmission et base de livraison au format 2 (tâche 1)
- 014ea37 : classeur de recette v2 avec les gestes, retrait des outils v1, documentation (tâche 2)

## Résultats

- `preparerTransmission(octets, maintenant)` : `SOURCE_DEFAUT = donnees/migration/Stock_graines_v2.xlsx`, refus d'un classeur v1 (« format 1 »), exécution gardée par `process.argv[1]` (importer le module n'écrit rien). Test : mini-v2 donne `SIRAS_base_20261214.xlsx`, 29 lots, 16 mouvements, sha256 de 64 hex ; mini-classeur v1 rejeté.
- `produire-base-livraison.ts` : code 0, LOTS 29, MOUVEMENTS 16. `produire-export-signe.ts` : code 0 (base v2 migrée).
- Preuve COM (`verifier-signature-com.ps1`, instance Excel propre) : code 0, `SIRAS_APP` lu = `siras-seed`, empreinte de 64 caractères présente après réenregistrement par Excel : la signature v2 survit.
- `produire-classeur-recette-v2.ts` : code 0. Réception (TabStock ligne 31, TabTests 15 à 17), mouvements 18 à 22, complétions de TabStock (lignes 10, 28, 2, 28). Statuts : tri Disponible, test de germination Disponible, élimination Éliminé, fusion Fusionné, annulation de clôture Épuisé (restant déjà sorti par le mouvement d'élimination, donc statut calculé Épuisé).
- Gate : typecheck, lint, build verts ; `npm test` : 1350/1351 au premier passage (un test avec délai de 120 s dépassé sous charge, d'autres exécuteurs en parallèle), suite complète verte à la relance. `git status --porcelain donnees/` vide.

## Outils v1 retirés (décision datée, SOC-02)

14/12/2026 : tests `lignesAjoutees` et `sortiesAjoutees` retirés avec leurs modules, outils de recette du format 1 (TabStock v1, TabSorties) devenus sans objet ; la recette v2 compare les comptes `lots` et `mouvements` de `verifier-export` avant et après, et relit le classeur par `produire-classeur-recette-v2`.

Retirés : `lignesAjoutees.ts`, `lignesAjoutees.test.ts`, `sortiesAjoutees.ts`, `sortiesAjoutees.test.ts`, `produire-classeur-recette.ts`, `verifier-excel-com.ps1`, options `--depuis` et `--sorties-depuis` de `verifier-export.ts`. `src/domaine/sorties/valeurs.ts` conservé.

## Écarts

- Aucun écart de fond. Les commits de ce plan ont été intercalés avec ceux du plan 07-05 (index partagé) : les suppressions de l'outillage v1 figurent dans 014ea37 (et un fichier supprimé apparaît dans l'entrée de log voisine de 07-05, sans incidence).
- `RECETTE_LIVRAISON.md` : identifiants synthétiques v1 remplacés par `<lot A>` / `<lot B>` (la fixture v2 a d'autres identifiants), ajout de la section 07-D2 « Gestes du format 2 ».

## Point manuel en attente

07-D1 : ouvrir `donnees/recette/recette-v2.xlsx` dans Excel (aucune réparation, statuts et restants cohérents, aucun #VALEUR!).

## Known Stubs

Aucun.

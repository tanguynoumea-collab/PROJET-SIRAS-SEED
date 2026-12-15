---
phase: 06-l-app-sur-le-format-v2
plan: 12
subsystem: base/depot, domaine/base/signature, recette
tags: [format-v2, contraction, signature, confidentialite]
requires: [06-09, 06-10]
provides: [refus du format 1 au depot et a la signature, garde donnees/recette ignore, test reel de lecture v2, classeur de recette Excel v2]
affects: [06-13, 06-14]
requirements: [APP-01]
key-files:
  created:
    - tests/gitignore-recette.test.ts
    - tests/reel/lecture-v2-reelle.test.ts
    - scripts/recette/produire-classeur-recette-v2.ts
  modified:
    - src/base/depot.ts
    - src/base/depot.demarrer.test.ts
    - src/domaine/base/signature.ts
    - src/domaine/base/signature.test.ts
    - tests/installation/preparer-annexe.test.ts
    - tests/reel/signature-reelle.test.ts
    - tests/reel/signature-excel.test.ts
    - .gitignore
decisions:
  - "Le refus d'une annexe v1 se fait dans demarrer (detecterFormat) avant validerExportSiras, pour distinguer format_ancien d'annexe_illisible."
  - "empreinteContenu (v1) et FORMAT_SIGNATURE ('1') sont supprimes de signature.ts : plus aucun consommateur."
metrics:
  tasks: 3
  completed: 2026-12-14
---

# Phase 6 Plan 12 : le format 1 est refusé, la recette v2 est outillée

Le dépôt lève `format_ancien` (message D-09) sur une base ou une annexe au format 1, sans repli sur une version précédente ni écriture ; la signature ne produit et n'accepte que le format 2 ; `donnees/recette/` est ignoré par git et gardé par un test ; la vraie base v2 se lit et se signe sur le poste de Tanguy.

## Commits
- 6fd34bb : dépôt et signature réservés au format 2 (tests adaptés, tests réels de signature sur la base v2)
- 84e4195 : `donnees/recette/` ignoré, avec sa garde
- 075902f : test réel de lecture v2 et script de classeur de recette

## Résultats mesurés (poste de Tanguy)
- Signature réelle : `preparerExport` en 1 504 ms (seuil 10 000 ms), export validé, compte de lots et de mouvements égal à celui de `lireClasseurV2`, une ligne ajoutée refusée (`modifie`).
- `signature-excel` : la signature survit au réenregistrement par Excel ; l'export v1 est refusé (`format_inconnu`).
- Lecture réelle v2 : 1 test vert (seuil 5 000 ms, plus de 2 000 lots, somme des compteurs égale au nombre de lots).
- Script de recette : écrit `donnees/recette/recette-v2.xlsx` (1 lot, 2 tests, 2 mouvements) ; `git status donnees/` vide, `git check-ignore` confirme.

## Tests retirés ou transformés (SOC-02, décision datée en phase 7)
- depot.demarrer « transition : base v1 encore lue » : remplacé par « annexe v1 : format_ancien » et « pointeur v1 : format_ancien sans repli » (la règle a changé, D-09/D-25).
- signature.test : cas v1 acceptés et empreinte v1 retirés (le v1 n'est plus signé) ; ajoutés « signer un v1 lève » et « export signé 1 refusé ». Les cas de signature sont rejoués sur la fixture v2.
- preparer-annexe : source = `miniV2Signee()` écrite dans le dossier temporaire du test.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocage] Lecture du plan : la fixture `mini-classeur.xlsx` de preparer-annexe est v1**
- **Fix :** fixture v2 signée générée en `beforeAll` dans le dossier temporaire ; le fichier v1 de `tests/fixtures` n'est pas touché.
- **Commit :** 6fd34bb

Sinon : plan exécuté tel qu'écrit. Les deux sorties v1 (`lireClasseur` dans depot et signature) sont retirées ; les types de la base chargée ne changent pas (06-14).

## Points ouverts
- Recettes humaines 06-D6 (ouvrir `donnees/recette/recette-v2.xlsx` dans Excel) et 06-D7 (app sur la vraie base) restent à faire par Tanguy.
- Pas de stub.

## Self-Check: PASSED

Commits 6fd34bb, 84e4195, 075902f presents ; fichiers crees presents ; gate : typecheck, lint, 1299 tests (127 fichiers), build verts.

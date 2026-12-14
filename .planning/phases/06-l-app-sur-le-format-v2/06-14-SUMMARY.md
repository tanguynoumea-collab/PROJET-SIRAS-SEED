---
phase: 06-l-app-sur-le-format-v2
plan: 14
subsystem: base
tags: [types, depot, signature, contraction]
requires: ["06-12", "06-13"]
provides:
  - "BaseChargee.classeurV2 et VersionLue.classeurV2 obligatoires, plus de champ classeur v1"
  - "ResultatValidation ok = { octets, classeurV2, resume }"
  - "Chemins d'ecriture et stores sans branche pour une base sans classeur v2"
key-files:
  modified:
    - src/base/types.ts
    - src/base/depot.ts
    - src/domaine/base/signature.ts
    - src/store/baseStore.ts
    - src/base/enregistrerFiche.ts
    - src/base/enregistrerMouvement.ts
    - src/store/receptionStore.ts
    - src/store/sortiesStore.ts
    - src/ui/reglages/VersionsBase.tsx
    - src/ui/stock/baseDeTestV2.ts
  deleted:
    - src/domaine/modele/classeurV1Vide.ts
requirements-completed: [APP-01]
completed: 2026-12-14
---

# Phase 6 Plan 14 : types a modele unique Summary

La base chargee et les versions lues ne portent plus que `classeurV2` (obligatoire) ; `classeurV1Vide` est supprime et les branches « base sans classeur v2 » ont disparu.

## Realisations

- `types.ts` : `classeurV2: ClasseurV2` obligatoire sur `BaseChargee` et `VersionLue`, champ `classeur` et import v1 retires.
- `depot.ts` : `lireContenu` rend directement le `ClasseurV2` (v1 -> `format_ancien`, inconnu -> `format_inconnu`).
- `signature.ts` : `FORMAT_SIGNATURE = '2'` (constante `FORMAT_SIGNATURE_V2` supprimee) ; `ResultatValidation` ok sans `format` ni `classeur`.
- `baseStore.calculer` sans garde defensive ; `enregistrerFiche` / `enregistrerMouvement` sans refus `format_ancien` (code retire de `CodeRefus` et `CodeRefusMouvement`) ; `receptionStore` et `sortiesStore` sans refus lie a un classeur v2 absent ; `VersionsBase` lit `classeurV2` seul (libelle « mouvement(s) »).

## Tests retires (justification)

- `enregistrerFiche.test.ts` « base au format 1 : refus format_ancien » : une base sans classeur v2 est desormais impossible ; le refus du format 1 est prouve au depot (06-12).
- `enregistrerMouvement.test.ts` « base sans classeur v2 : refus format_ancien » : meme raison.
- `receptionStore.test.ts` « base au format 1 : controler rend null... » : meme raison.
- `schemasV2.test.ts` « classeurV1Vide rend un classeur... » : la fonction n'existe plus.

## Deviations from Plan

**1. [Rule 3 - Blocage] Fichiers de test hors liste du plan**, ajustes pour que le typecheck passe : `src/store/baseStore.test.ts`, `src/store/receptionStore.test.ts`, `src/base/depot.demarrer.test.ts`, `src/ui/reglages/Secours.test.tsx`, `src/ui/reglages/VersionsBase.test.tsx` (fausses bases sans `classeur`, `format`, ou avec `classeurV2: null` ; textes « mouvements »), `src/domaine/modele/schemasV2.test.ts` (import de `classeurV1Vide`).

**2. Constante de signature** : le plan supposait `FORMAT_SIGNATURE = '1'` existante ; seul `FORMAT_SIGNATURE_V2` existait, renomme en `FORMAT_SIGNATURE`.

## Gate

`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` : voir le rapport de l'executeur.

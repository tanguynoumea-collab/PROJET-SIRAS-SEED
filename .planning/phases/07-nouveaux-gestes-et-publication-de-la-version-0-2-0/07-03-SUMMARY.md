---
phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0
plan: 03
subsystem: base
tags: [export, secours, versions, vocabulaire]
requirements: [APP-09]
key-files:
  modified:
    - src/domaine/base/signature.ts
    - src/ui/reglages/Secours.tsx
    - src/ui/base/formaterVersion.ts
    - src/ui/reglages/VersionsBase.tsx
    - scripts/recette/verifier-export.ts
metrics:
  completed: 2026-12-14
---

# Phase 7 Plan 03 : ResumeExport.mouvements Summary

`ResumeExport.sorties` devient `mouvements`, et le Secours comme le retour de version comptent en lots et mouvements (D-11), sans toucher à la logique.

## Commits

- 58fb65e : ResumeExport.mouvements (signature, Secours, verifier-export, tests)
- 1c527c7 : phraseEcart et VersionsBase en lots et mouvements

## Assertions de texte modifiées (SOC-02 : vocabulaire D-11, aucun test retiré)

- `formaterVersion.test.ts` : « 2 sorties » devient « 2 mouvements », « 1 sortie » devient « 1 mouvement », « de sorties que » devient « de mouvements que ».
- `Secours.test.tsx` : `sorties: 181` et `sorties: 4` deviennent `mouvements`. Le champ mort `classeur` est retiré des fausses bases.
- `signature.test.ts` et `signature-reelle.test.ts` : `resume.mouvements`.

## Écarts

Aucun écart de logique. `phraseEcart` perd son paramètre `mot`. `FORMAT_ANNEXE` est inchangé.

## Gate

- Tests ciblés : 5 fichiers, 42 tests verts. Le test réel de signature s'est exécuté.
- typecheck : vert.
- lint : en échec à cause de `src/domaine/gestes/types.ts` (prettier --check). Ce fichier appartient à un autre exécuteur de la vague et est hors périmètre.
- test et build : voir le rapport de l'orchestrateur.

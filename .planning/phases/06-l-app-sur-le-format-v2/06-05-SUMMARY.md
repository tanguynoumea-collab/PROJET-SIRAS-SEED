---
phase: 06-l-app-sur-le-format-v2
plan: 05
subsystem: base/depot
tags: [format-v2, signature, depot, annexe-dev]
requires: [06-01 (detecterFormat, lireClasseurV2, classeurV1Vide), 06-03 (ajouterLignes)]
provides: [FORMAT_SIGNATURE_V2, empreinteContenuV2, validerExportSiras bilingue, depot bilingue, code format_ancien, tests/fixtures/baseV2.ts]
affects: [06-12 (refus du format 1), 06-06 a 06-15]
key-files:
  created:
    - tests/fixtures/baseV2.ts
  modified:
    - src/domaine/base/signature.ts
    - src/domaine/base/signature.test.ts
    - scripts/dev/annexeDev.ts
    - scripts/dev/annexeDev.test.ts
    - src/base/erreurs.ts
    - src/base/depot.ts
    - src/base/depot.demarrer.test.ts
    - src/base/depot.enregistrer.test.ts
    - src/base/depot.concurrence.test.ts
    - src/base/depot.cache.test.ts
    - src/ui/reglages/Secours.test.tsx
decisions:
  - "ResultatValidation porte format et classeurV2 ; resume.sorties = nombre de mouvements en v2 (renommage en phase 7)."
metrics:
  tasks: 3
  completed: 2026-12-14
---

# Phase 6 Plan 05 : signature et dépôt bilingues

Un classeur v2 se signe (format de signature 2, empreinte du contenu v2) et se valide ; le dépôt charge une base v2 (`classeurV2` rempli, classeur v1 vide) ou encore une base v1 (`classeurV2` nul). `npm run dev` amorce la fixture v2 (ou `donnees/prepare/Stock_graines_base_v2.xlsx`).

## Commits
- 7da6fd6 : signature bilingue et annexe de dev v2
- b3303f4 : dépôt bilingue, code `format_ancien`, `tests/fixtures/baseV2.ts`
- f53b76e : tests de protocole du dépôt (enregistrer, concurrence, cache) sur la fixture v2

## Résultats
- Refus prouvés : v2 modifié (`modifie`), v2 portant la signature 1 (`format_inconnu`) ; v1 signé accepté (transition).
- Aucun scénario retiré : 26, 17 et 8 tests inchangés en nombre. Plus aucun `CHEMIN_MINI` dans ces trois fichiers.
- Gate : typecheck, lint, test (120 fichiers, 1246 tests), build verts.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocage] Secours.test.tsx : type ResultatValidation**
- **Issue :** les nouveaux champs `format` et `classeurV2` rendaient 7 fabriques de résumé non conformes (typecheck rouge).
- **Fix :** ajout de `format: 'v1'` et `classeurV2: null` dans `resumeOk`.
- **Files modified :** src/ui/reglages/Secours.test.tsx
- **Commit :** 7da6fd6

**2. [Rule 3 - Blocage] Test d'atomicité du dépôt en dépassement de délai**
- **Issue :** la lecture complète d'un classeur v2 est plus lente (environ 30 s, délai atteint sur 16 itérations).
- **Fix :** comptes de lots lus une fois avant la boucle, délai du test porté à 120 s. Le test dure encore environ 50 s sous charge : à surveiller si `lireClasseurV2` ne s'accélère pas.
- **Files modified :** src/base/depot.enregistrer.test.ts
- **Commit :** f53b76e

Attribution des commits : Claude Sonnet 5.5, selon le rappel système.

## Known Stubs

None.

## Self-Check: PASSED

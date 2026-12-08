---
phase: 01-plateforme-et-noyau-classeur
plan: 12
subsystem: infra
tags: [spike, vite, claude-ai, assets, db, sample, d-05]
requires: [01-01]
provides:
  - Page jetable du spike, construite en deux versions multi-fichiers (spike/dist-v1, spike/dist-v2)
  - Tests S1 à S8 (dont S3b et S3c) écrivant dans le document db spike/resultats
  - Évaluateur du critère d'abandon D-05 (scripts/spike/evaluer.mjs)
affects: [01-09]
tech-stack:
  added: []
  patterns: [build Vite à racine spike/ avec SPIKE_VERSION et SPIKE_OUT, résultats lus puis réécrits en document complet]
key-files:
  created:
    - vite.spike.config.ts
    - spike/index.html
    - spike/capabilities.json
    - spike/src/main.ts
    - spike/src/globals.d.ts
    - spike/src/xlsxMinimal.ts
    - spike/src/bandeaux.ts
    - spike/src/resultats.ts
    - spike/src/tests.ts
    - scripts/spike/generer-seed.mjs
    - scripts/spike/build.mjs
    - scripts/spike/evaluer.mjs
    - scripts/spike/evaluer.d.mts
    - scripts/spike/evaluer.test.ts
  modified: []
key-decisions:
  - "Le pointeur spike/pointeur stocke aussi l'url de l'asset (en plus de assetId) : S4a et S5 relisent par /_blob/ puis par url en repli"
  - "S7 écrit S7-page / S7-bandeaux et un agrégat S7 (dernier essai) que lit l'évaluateur ; S8 réécrit S8 avec ua et écran"
metrics:
  duration: 15min
  completed: 2026-12-04
requirements-completed: [PLAT-01]
---

# Phase 1 Plan 12 : Page jetable du spike Summary

Page de spike S1 à S8 construite en deux versions multi-fichiers par le vrai pipeline Vite, avec les replis S3b (enveloppe JSON) et S3c (db en 6 morceaux de 200 Kio) et un évaluateur D-05 testé. Rien n'est publié (plan 01-09).

## Réalisations

- Tâche 1 (601b932) : seed factice déterministe de 1 048 576 caractères (SHA-256 `7029d748...14e6`), `vite.spike.config.ts`, `build.mjs` (deux builds, listes de fichiers), manifeste, xlsx minimal JSZip, découpe en bandeaux, squelette avec message « Ouvrez cette page dans Claude ».
- Tâche 2 (f5b4291) : tests S1, S2, S3, S3b, S3c, S4a, S4b, S5, S6, S7 (page et bandeaux), S8 ; `resultats.ts` (lecture puis `set` du document complet, repli textarea et bouton « Copier le JSON ») ; `evaluer.mjs` et 11 tests Vitest verts.

## Vérifications

- `npm run spike:build` : `spike/dist-v1` et `spike/dist-v2` produits, chacun avec `index.html` et `.js` sous `assets/`, aucun `src="http` ni `href="http`.
- `npx vitest run scripts/spike/evaluer.test.ts` : 11 cas verts. ESLint, Prettier et `tsc` verts sur le périmètre du plan.
- Le seed est importé en chunk séparé (`seed-factice-*.js`), le seed reste hors git (`spike/src/seed/` ignoré).

## Deviations from Plan

**1. [Rule 3 - Bloquant] Déclaration de type pour `evaluer.mjs`**
- Ajout de `scripts/spike/evaluer.d.mts` pour que `evaluer.test.ts` importe `evaluer.mjs` sous tsc strict.

**2. [Rule 3 - Bloquant] `__SPIKE_VERSION__` dans `spike/src/globals.d.ts`**
- Déclaré globalement (plusieurs modules l'utilisent) au lieu d'un `declare const` dans `main.ts`.

**3. [Rule 3 - Bloquant] Type de `creerXlsxMinimal`**
- Retour typé `Uint8Array<ArrayBuffer>` (cast) pour être accepté comme `BlobPart` sous TypeScript 6.

**4. [Ajout mineur] `url` dans `spike/pointeur`**
- Champ supplémentaire utile au repli de lecture de S4a ; ne change pas la règle « un seul `set` du pointeur ».

## Hors périmètre constaté

`npm run typecheck` global échouait pendant l'exécution sur `src/plateforme/resoudrePlateforme.ts` (module `./factice/installer` encore absent), fichier d'un plan exécuté en parallèle. Non touché. `npm run lint` et `npm test` globaux non relancés sur tout le dépôt (fichiers d'autres plans en cours d'écriture).

## Known Stubs

Aucun.

## Points pour le plan 01-09

- `spike/capabilities.json` n'est pas copié dans `spike/dist-*` : le publier tel quel depuis `spike/`.
- Le spike écrit ses résultats dans `spike/resultats` ; passer le JSON exporté à `node scripts/spike/evaluer.mjs <fichier.json>`.

## Self-Check: PASSED

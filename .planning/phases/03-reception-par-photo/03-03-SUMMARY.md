---
phase: 03-reception-par-photo
plan: 03
subsystem: plateforme
tags: [bail, sample, assets, factice, contrat-0.2.103, C11, depot]

requires:
  - phase: 02-base-vivante-et-consultation
    provides: depot.enregistrer, bail base/verrou, réserve bail non relâché
provides:
  - contrat runtime 0.2.103 (db, sample, assets) copié
  - limitesSample.modelTiers et Plateforme.lireAssetBlob (réel et factice)
  - factice de sample : erreurs, délai, annulation, modelTiers, appelsSample, lireBlob
  - cas C11 de la suite de contrat (bail raccourci par le même détenteur)
  - bail du dépôt de 30 s, renouvelé avant le pointeur, relâché au mieux
affects: [03-04, 03-05, 03-06, 03-09]

key-files:
  created:
    - src/plateforme/lireAssetBlob.ts
  modified:
    - src/types/claude/db.d.ts
    - src/types/claude/sample.d.ts
    - src/types/claude/assets.d.ts
    - src/plateforme/types.ts
    - src/plateforme/resoudrePlateforme.ts
    - src/plateforme/resoudrePlateforme.test.ts
    - src/plateforme/factice/creerClaudeFactice.ts
    - src/plateforme/factice/creerClaudeFactice.test.ts
    - src/plateforme/contrat/suiteContrat.ts
    - src/plateforme/contrat/contrat.factice.test.ts
    - src/base/depot.ts
    - src/base/depot.enregistrer.test.ts

key-decisions:
  - "Finding bail-non-relache traité : raccourcissement au mieux (acquire du même détenteur, ttl 1 000 ms), effet réel mesuré par C11 en 03-09"
  - "revoked traduit en lecture_seule dans le dépôt"

requirements-completed: []
requirements-covered: [RECEP-02, RECEP-06]

completed: 2026-12-07
---

# Phase 3 Plan 03 : Plateforme et bail du dépôt Summary

**Limites réelles de `sample` (images, niveaux de modèle), relecture d'une photo en Blob, factice de `sample` à erreurs et annulation, cas C11, et bail du dépôt renouvelé avant le pointeur puis raccourci au mieux (D-10).**

## Task Commits

1. **Tâche 1 : limites de sample et lecture d'un asset en Blob** - `53009e0` (feat)
2. **Tâche 2 : factice de sample et contrat C11** - `f217df9` (feat)
3. **Tâche 3 : bail du dépôt renouvelé puis raccourci au mieux** - `d0bcff1` (fix)

## Accomplishments

- Copie versionnée du contrat 0.2.103 (en-tête mis à jour pour les trois fichiers ; seul `db.d.ts` diffère par des commentaires).
- `limitesSample.modelTiers` recopié de `limits()` (null si absent) ; `lireAssetBlob` en réel (`/_blob/<id>`, rejet `introuvable` si non ok ou HTML) et en factice.
- Factice : sept codes d'erreur de `sample` (aussi par `?erreur=` en URL), délai simulé, `cancelled` par signal (déjà abandonné ou abandonné pendant le délai), `reponsesSample(input, {images, modelTier})`, `appelsSample()`, `modelTiers` configurable.
- C11 ajouté (11 cas PASS sur le factice). C11 est une mesure : un FAIL en réel ne casse rien.
- `depot.enregistrer` : acquire 30 s, renouvellement du même détenteur avant le `set` du pointeur (refus : `verrou_occupe`, asset retiré, `set` non appelé), relâchement `ttlMs: 1_000` dans un `finally` protégé (seulement si le bail a été pris), sur succès comme sur échec. `demarrer` inchangé (120 s).

## Deviations from Plan

**1. [Rule 3 - Blocage] `lireBlob` du factice ajouté dès la tâche 1**
- Le test factice de `lireAssetBlob` (tâche 1) en avait besoin ; le plan le plaçait en tâche 2. Commit 53009e0.

**2. [Rule 3 - Blocage] Littéraux `Plateforme` de trois tests UI** (`EcranExport.test.tsx`, `HorsClaude.test.tsx`, `EtatApp.test.tsx`) complétés par `lireAssetBlob: null`, comme le plan le prévoyait (`grep limitesSample`) sans lister ces fichiers.

**3. Test de panne adapté sans être affaiblis** : la séquence compte désormais 7 appels (acquire, get, upload, lireTexte, acquire, set, acquire) ; le seuil passe de 5 à 7, la boucle reste indexée sur N et couvre chaque appel, avant et après effet. Journal de référence mis à jour ; aucun cas retiré, 7 cas ajoutés.

Aucune autre déviation.

## Portail

`npm run typecheck`, `npm run lint`, `npm test` (371 tests, 49 fichiers) et `npm run build` (dist propre) verts. Tests réels `npx vitest run tests/reel` : 7 fichiers, 16 tests, ont tourné et passent (ils sont aussi inclus dans `npm test`). Tests ajoutés : 24 (347 + 24 = 371).

## Manual items

Le plan ne contient aucun bloc `<manual-items>`. Rappel de suivi : C11 se joue en réel depuis `#diagnostic` (03-09).

## Known Stubs

Aucun.

## Self-Check: PASSED

`src/plateforme/lireAssetBlob.ts` présent ; commits `53009e0`, `f217df9`, `d0bcff1` présents.

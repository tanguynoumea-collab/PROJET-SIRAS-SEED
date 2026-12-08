---
phase: 03-reception-par-photo
plan: 04
subsystem: lecture-fiche
tags: [canvas, sample, bandeaux, archive, zod, confiance]

requires:
  - phase: 03-reception-par-photo
    provides: gabarit, planDecoupe, schemaLecture, prompt (03-02) ; factice de sample, limitesSample (03-03) ; contrôles (03-01)
provides:
  - creerMoteurCanvas (MoteurImage réel)
  - preparerArchive, preparerImagesLecture
  - lireFiche, decisionErreur, types NiveauLecture et ResultatLecture
  - saisieDepuisLecture, ZONE_DU_CHAMP, IndiceChamp
affects: [03-05, 03-06, 03-08, 03-09]

key-files:
  created:
    - src/plateforme/image/canvasMoteur.ts
    - src/domaine/image/preparer.ts
    - src/domaine/image/preparer.test.ts
    - src/plateforme/lireFiche.ts
    - src/plateforme/lireFiche.test.ts
    - src/domaine/fiche-papier/versSaisie.ts
    - src/domaine/fiche-papier/versSaisie.test.ts
  modified: []

key-decisions:
  - "La valeur de Claude pour une masse est lue dans l'unité cochée (point décimal, sans unité, comme le prompt) puis convertie en grammes par l'app ; toute divergence avec la relecture du brut passe le champ à vérifier"
  - "Date ou nombre : la valeur de Claude n'est retenue que si la relecture du brut par l'app la confirme, sinon le brut est gardé avec l'indice à vérifier"

requirements-completed: []
requirements-covered: [RECEP-01, RECEP-02]

completed: 2026-12-07
---

# Phase 3 Plan 04 : Chaîne de lecture d'une fiche Summary

**Moteur canvas réel, archive JPEG 2 000 px / 0,82 (HEIC refusé avant décodage), bandeaux issus de l'archive, un seul appel `sample.json` (cache false, niveau réglé, aucun réessai) avec table de décision des erreurs, et pont vers la saisie avec indices de confiance.**

## Task Commits

1. Tâche 1 : moteur canvas et préparation des photos : `ea61979`
2. Tâche 2 : lecture d'une fiche par sample.json : `1ac6aa8`

## Tests et portail

- Tests ajoutés : preparer (7), lireFiche (26 avec les cas paramétrés), versSaisie (8) ; suite complète : 52 fichiers, 409 tests verts.
- `typecheck`, `lint` (garde verifier-tokens), `test`, `build` (garde verifier-dist) verts.
- `grep "cache: false"` : 1 ligne ; aucun nom de modèle dans `lireFiche.ts`.

## Deviations from Plan

Aucun écart de fond.

- `canvasMoteur.ts` utilise `OffscreenCanvas` quand il existe, sinon `<canvas>` : conforme à l'action, non testé en node (preuve en recette 03-09).
- Le message « Claude n'a pas donné de réponse exploitable… » et celui du schéma invalide sont rédigés par moi (le plan ne fixait que les messages quota, session, transitoire et image rejetée).
- Pour les masses, l'exemple du plan (`valeur: '1250'` avec kg) est traité comme divergent (1 250 kg contre 1,25 kg) donc à vérifier, ce qui suit le prompt (valeur sans unité, dans l'unité cochée).

## Manual items (différés)

<manual-items>
  <item id="03-D1" kind="verify" source="03-04/T2" blocks="none">
    <titre>Calage de la lecture sur de vraies fiches remplies par les collecteurs (D-03)</titre>
    <where>App publiée sur claude.ai, photos de vraies fiches reçues de l'utilisatrice</where>
    <do>Lire au moins 5 vraies fiches, compter par champ les valeurs justes, à vérifier et fausses ; noter les zones du gabarit mal cadrées</do>
    <expected>Aucun champ faux marqué « sûr » ; taux de champs justes et corrections du gabarit ou du prompt consignés</expected>
    <if_fail>gap, /gsd:plan-phase 3 --gaps</if_fail>
  </item>
</manual-items>

Différé : 03-D1.

## Known Stubs

Aucun.

## Self-Check: PASSED

Fichiers et commits `ea61979`, `1ac6aa8` vérifiés.

---
phase: 03-reception-par-photo
plan: 02
subsystem: domaine
tags: [fiche-papier, gabarit, decoupe, zod, prompt, image, vitest]

requires:
  - phase: 01-noyau-xlsx
    provides: zod, conventions src/domaine/
provides:
  - gabarit CANVA1 (NOMS_CHAMPS_PAPIER, ZONES_FICHE, BANDEAUX, constantes d'archive et de bandeau)
  - planDecoupe(largeur, hauteur, maxCount, mode)
  - schemaLecture zod, types ChampLu et ChampsLus
  - construirePrompt(bandeaux)
  - detecterFormat, calculerEchelle, tailleBandeau
  - interface MoteurImage, ErreurPhoto, faux moteur de test
affects: [03-04, 03-05, 03-06, 03-08]

tech-stack:
  added: []
  patterns:
    - "Calcul d'image pur en node, appel canvas derrière l'interface MoteurImage"
    - "Retour de sample.json validé par zod : illisible ou vide => valeur nulle, champ absent => illisible"

key-files:
  created:
    - src/domaine/fiche-papier/gabarit.ts
    - src/domaine/fiche-papier/planDecoupe.ts
    - src/domaine/fiche-papier/schemaLecture.ts
    - src/domaine/fiche-papier/promptLecture.ts
    - src/domaine/fiche-papier/fichePapier.test.ts
    - src/domaine/image/formats.ts
    - src/domaine/image/echelle.ts
    - src/domaine/image/moteurImage.ts
    - src/domaine/image/fauxMoteur.ts
    - src/domaine/image/image.test.ts
  modified: []

key-decisions:
  - "Les unités kg/g partagent la zone de leur masse dans ZONES_FICHE"
  - "planDecoupe : mode 'page' ou maxCount 1 donne la page seule ; maxCount absent ou < 1 donne aucune découpe (pas de lecture)"

requirements-completed: []
requirements-covered: [RECEP-01, RECEP-02]

duration: 10min
completed: 2026-12-07
---

# Phase 3 Plan 02 : Gabarit CANVA1 et calcul de lecture Summary

**Gabarit CANVA1 (18 champs, zones, bandeaux), plan de découpe selon `maxCount`, schéma zod du retour de `sample.json`, prompt de lecture et calcul d'image pur (format par octets, échelle, interface de moteur et faux moteur).**

## Performance

- **Tasks:** 2
- **Files:** 10 créés
- **Tests ajoutés :** 21 (347 au total dans le dépôt)

## Accomplishments

- Détection du format par les octets (JPEG, PNG, WebP, HEIC), sans se fier au type ni à l'extension.
- `tailleBandeau` vise 1 Mpx sans jamais agrandir ; `planDecoupe` adapte 4, 3, 2, 1 ou 0 image.
- `schemaLecture` applique la règle D-06 par le code : un champ illisible ou vide perd sa valeur, une confiance inconnue devient `a_verifier`.
- `construirePrompt` tire champs et description des images du gabarit, moins de 8 Kio.
- `creerFauxMoteur` prêt pour les tests de 03-04 et 03-06.

## Task Commits

1. **Tâche 1 : calcul d'image pur et faux moteur** - `871421d` (feat)
2. **Tâche 2 : gabarit CANVA1, découpe, schéma et prompt de lecture** - `264030f` (feat)

## Deviations from Plan

None - plan executed exactly as written.

Portail : `npm run typecheck`, `npm run lint`, `npm test` (347 tests), `npm run build` verts ; aucun `document.`, `window.`, canvas dans `src/domaine/image` ni `src/domaine/fiche-papier`.

## Manual items

Recopiés du plan, différés, sans HUMAN-UAT :

- **03-D2** (`verify`, source `03-02/T2`, `blocks: none`) : Comparer la lecture page entière et la lecture par bandeaux sur de vraies fiches.
  - Où : app publiée sur claude.ai (après 03-09), photos de vraies fiches remplies par les collecteurs.
  - À faire : lire les mêmes 3 fiches en mode bandeaux (défaut) puis en mode page (constante `MODE_LECTURE_DEFAUT` passée à `'page'` dans une version de test), comparer les champs justes et la durée.
  - Attendu : mode retenu consigné avec le nombre de champs justes et la durée par fiche dans chaque mode.
  - Si échec : gap, `/gsd:plan-phase 3 --gaps`.

## Known Stubs

Aucun. Les zones du gabarit sont des valeurs de départ à caler (item 03-D1, hors de ce plan).

## Self-Check: PASSED

Dix fichiers présents ; commits `871421d` et `264030f` présents.

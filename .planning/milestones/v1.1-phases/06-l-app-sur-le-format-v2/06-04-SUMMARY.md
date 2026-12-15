---
phase: 06-l-app-sur-le-format-v2
plan: 04
subsystem: domaine/mouvements, domaine/controles
tags: [format-v2, mouvements, annulation, reception]
requires: [calculerVue, LotCalcule, identifiant.ts, valeursV2.ts, fabriques classeurV2]
provides: [controlerMouvement, MESSAGES_MOUVEMENT, TYPES_SAISIS, marquerAnnulationsMouvements, construireAnnulation, estAnnulation, controlerReception, SOURCE_FICHE_RECEPTION]
affects: [06-06 a 06-15]
key-files:
  created:
    - src/domaine/mouvements/masse.ts
    - src/domaine/mouvements/controlerMouvement.ts
    - src/domaine/mouvements/controlerMouvement.test.ts
    - src/domaine/mouvements/annulation.ts
    - src/domaine/mouvements/annulation.test.ts
    - src/domaine/controles/controlerReception.ts
    - src/domaine/controles/controlerReception.test.ts
  modified:
    - src/domaine/sorties/saisieSortie.ts
    - src/domaine/controles/types.ts
    - src/domaine/controles/controlerFiche.ts
decisions:
  - "06-D1 (provisoire) : pour l'ajustement et l'élimination, le motif ouvre les Remarques, suivi de « — remarque »."
  - "06-D2 (provisoire) : l'annulation s'écrit « Annule le mouvement du jj/mm/aaaa » ; la forme « Annule la sortie du … » du cycle 1 reste reconnue."
metrics:
  tasks: 3
  completed: 2026-12-14
---

# Phase 6 Plan 04 : mouvement typé, annulation, contrôle de réception

Règles pures des deux chemins d'écriture du v2 : `controlerMouvement` (refus par statut, sortie de brut, ajustement signé, élimination avec motif, valeurs de la ligne TabMouvements), annulation d'une sortie dérivée du classeur, et `controlerReception` (ligne TabStock plus 0 à 2 lignes TabTests).

## Commits
- 85b184e : contrôle du mouvement typé et valeurs TabMouvements (`arrondirCentieme` et `analyserPoids` déplacés dans `mouvements/masse.ts`, ré-exportés par `saisieSortie.ts`)
- faecdc6 : annulation portée sur TabMouvements
- 2ec8704 : contrôle de réception ; `ChampListe` étendu, `analyserTaux` et `NOMS_LISTE` exportés

## Décisions provisoires (à confirmer, bloquent la phase 7)
- 06-D1 : motif en tête des Remarques.
- 06-D2 : texte « Annule le mouvement du jj/mm/aaaa ».

## Résultats
- Gate : typecheck, lint, test (1246 verts), build verts. Le premier `npm test` a montré un échec isolé non reproduit aux deux relances suivantes (probablement lié aux fichiers du plan 06-05 en cours d'écriture).
- Aucun importeur v1 modifié en comportement.

## Deviations from Plan

None - plan executed exactly as written. Précisions d'interprétation : l'élimination est traitée comme un type de sortie pour les refus par statut ; le brut coché sur un ajustement est ignoré (un ajustement porte toujours sur le trié) ; dans les tests de réception, les dates de suivi sont postérieures à la réception fictive (les contrôles de dates de suivi v1 l'exigent).

## Known Stubs

None.

## Self-Check: PASSED

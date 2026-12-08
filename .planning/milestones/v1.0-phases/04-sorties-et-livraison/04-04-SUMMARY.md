---
phase: 04-sorties-et-livraison
plan: 04
subsystem: base
tags: [sorties, depot, ajouterLigne, rectification, vitest]
requires:
  - phase: 04-01
    provides: controlerSortie, marquerAnnulations, construireRectification, valeursLigneSortie, serieDuJourLocal
provides:
  - enregistrerSortie (sortie et annulation dans TabSorties, issue enregistree / refusee / incertaine)
  - messages MESSAGE_SORTIES_EPUISEES, MESSAGE_DEJA_ANNULEE, MESSAGE_INTERROMPU_SORTIE, etc.
affects: [04-05, 04-06, 04-07]
tech-stack:
  added: []
  patterns: [reprise par relecture de la base sans journal db, contrôle refait sur la base reçue]
key-files:
  created:
    - src/base/enregistrerSortie.ts
    - src/base/enregistrerSortie.test.ts
  modified: []
key-decisions:
  - "Pas de journal db : un accusé perdu se résout en relisant la base (seq avancé et ligne conforme)."
  - "Une annulation n'est jamais bloquée par le stock ni par un numéro en double (D-02)."
patterns-established:
  - "L'appelant bloque la saisie sur une issue 'incertaine' tant que la base n'est pas relue (Pitfall 6)."
requirements-completed: []
duration: 15min
completed: 2026-12-07
---

# Phase 4 Plan 04 : Enregistrement d'une sortie Summary

`enregistrerSortie` écrit une sortie ou une ligne de rectification dans TabSorties par le seul chemin `ajouterLigne`, après un contrôle refait sur la base à jour, avec enregistrement atomique par le dépôt et résolution par relecture d'un accusé perdu, sans doublon.

## Tâches

| Tâche | Commit | Contenu |
|---|---|---|
| 1 | 936245b | enregistrerSortie : sortie, annulation, refus traduits, lignes épuisées, base modifiée |
| 2 | fc51e90 | accusé perdu : ligne retrouvée par relecture, refus franc ou issue incertaine |

## Vérification

typecheck, lint, build et `npm test` verts (68 fichiers, 633 tests). `enregistrerFiche.ts` et ses tests inchangés.

## Deviations from Plan

None - plan executed exactly as written. Note de test : pour simuler un autre onglet, l'horloge factice doit avancer au-delà du bail (10 s), comme dans `enregistrerFiche.test.ts`.

## Exigences

SORT-02 couvert côté écriture par ce plan ; SORT-01 (contrôle) reste à compléter côté interface. Aucune case cochée dans REQUIREMENTS.md : le vérificateur de phase tranche.

## Known Stubs

Aucun.

## Self-Check: PASSED

Fichiers créés présents, commits 936245b et fc51e90 présents.

---
phase: 02-base-vivante-et-consultation
plan: 04
subsystem: base
tags: [depot, pointeur, atomicite, amorcage, restauration]
requires: ["02-01", "02-03"]
provides:
  - "creerDepot : demarrer, charger, enregistrer, restaurer"
  - "ErreurDepot, MESSAGES_DEPOT, creerLecteurAnnexe, lirePhotoLot"
affects: [02-06, 02-08]
tech-stack:
  added: []
  patterns: ["pointeur unique = seule vérité", "bascule atomique après vérification de l'asset"]
key-files:
  created:
    - src/base/types.ts
    - src/base/erreurs.ts
    - src/base/depot.ts
    - src/base/annexe.ts
    - src/base/photos.ts
    - src/base/depot.enregistrer.test.ts
    - src/base/depot.demarrer.test.ts
key-decisions:
  - "Aucun asset téléversé n'est supprimé une fois db.set appelé (accusé perdu possible)."
  - "En repli, BaseChargee.seq = seq du courant, pour que le prochain enregistrement ne soit pas refusé."
requirements-completed: []
duration: 25min
completed: 2026-12-04
---

# Phase 2 Plan 04 : dépôt de la base Summary

Dépôt de la base : enregistrement atomique (verrou, contrôle de séquence, upload, relecture SHA, un seul set du pointeur, ménage, 3 versions), chargement avec repli, amorçage unique sous bail depuis l'annexe, restauration d'un export signé, lecture de la photo d'un lot.

## Atomicité

N = 5 appels plateforme par enregistrement. Ordre du journal : `db.acquire base/verrou`, `db.get base/pointeur`, `assets.upload`, `lireTexte <id>`, `db.set base/pointeur`. Le test de panne injectée couvre n = 1 à 5, avant effet et après effet (10 cas) : le chargement suivant rend toujours v1 ou v2, et v1 figure dans les précédentes si le pointeur a basculé.

## Commits
- b05fad2 : enregistrement atomique et chargement avec repli
- f42cd71 : amorçage unique, restauration, photo d'un lot

## Deviations from Plan
Aucune : plan exécuté tel qu'écrit. Exigences PLAT-02, PLAT-03, PLAT-05 non cochées (consigne de l'orchestrateur). Tests réels SIRAS_BASE non utilisés : le dépôt se teste sur le mini-classeur.

## Known Stubs
Aucun.

## Self-Check: PASSED
Gate : typecheck, lint, 217 tests, build verts.

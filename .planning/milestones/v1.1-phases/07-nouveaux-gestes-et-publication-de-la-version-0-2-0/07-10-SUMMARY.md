---
phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0
plan: 10
subsystem: documentation et publication
tags: [aide, guide, installation, publication]
requires: ["07-06", "07-09"]
provides: ["Aide, guide et consignes au format 2", "publication/ régénéré"]
key-files:
  modified:
    - src/ui/aide/contenuAide.ts
    - src/ui/aide/EcranAide.test.tsx
    - GUIDE.md
    - INSTALLATION.md
    - publication/
metrics:
  completed: 2026-12-14
---

# Phase 7 Plan 10 : Aide, guide, installation et publication Summary

L'aide de l'app (15 sections) décrit les gestes du format 2 avec les libellés réels de l'interface, GUIDE.md et INSTALLATION.md annoncent la base au format 2, et `publication/` est régénéré en dernier.

## Réalisé

- Aide : sections `sortie` et `annulation` réécrites (Nouveau mouvement, Enregistrer le mouvement, Derniers mouvements, « Annule le mouvement du JJ/MM/AAAA »), ajout de `tri`, `test`, `cloture`, `annulation-cloture`, deux messages (ancien format, masse triée déjà enregistrée). Test mis à jour (15 sections).
- GUIDE.md : phrase sur le format 2, gestes ajoutés, « vos mouvements » à la place de « vos sorties ».
- INSTALLATION.md : consigne sur l'ancien format ajoutée à la section 3 bis, sans toucher aux phrases gardées.
- publication/ régénéré (`npm run publication`), version de package.json inchangée (0.1.0).

## Commits

- 4e46dea : docs(07-10) aide, guide, installation
- 62547fc : chore(07-10) publication régénérée

## Gate

typecheck, lint (prettier, tokens), 138 fichiers / 1429 tests, build (dist propre) : verts. tests/publication.test.ts : 10 verts.

## Écarts

Aucun. Élément manuel 07-D3 (installation à blanc avec la base de recette) reste à faire par l'humain.

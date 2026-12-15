---
id: SEED-002
status: dormant
planted: 2026-12-15
planted_during: v1.1 Amélioration du tableau (clôture, retour roadmap)
trigger_when: si SIRAS transmet un inventaire à jour au format 1 avant que la base installée ait beaucoup vécu
scope: Small
---

# SEED-002: Rejouer la migration sur un inventaire à jour

## Why This Matters

La v0.2.0 a été livrée avec la base du 15 octobre, sans inventaire à jour (décision de Tanguy du 15/12/2026). La chaîne
de rejeu (`rejouer-inventaire.ts`) est prête et prouvée. Mais une fois la base installée et vivante chez l'utilisatrice,
un nouvel inventaire ne peut plus la remplacer sans perdre ce qu'elle a saisi : il faudrait une fusion, pas un rejeu.

## When to Surface

**Trigger:** inventaire à jour reçu, ou question sur la fraîcheur de la base installée.

This seed should be presented during `/gsd:new-milestone` when the milestone scope matches any of these conditions:
- reprise ou correction de données de la base ;
- écart signalé par l'utilisatrice entre son stock réel et l'app.

## Scope Estimate

**Small** si la base installée n'a presque rien reçu (rejeu puis Secours) ; **Medium** sinon (fusion à concevoir).

## Breadcrumbs

- `scripts/migration/rejouer-inventaire.ts`, `scripts/migration/rejeu.ts`
- `.planning/milestones/v1.1-phases/` après cleanup : `07-11-SUMMARY.md`
- `docs/roadmap/AMELIORATION_TABLEAU.md`

## Notes

Le fichier source du 15 octobre en place est l'export du 07/12 de la base amorcée sans geste (original écrasé au cycle 1) :
même empreinte de contenu que la migration de phase 5.

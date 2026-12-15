---
id: SEED-001
status: dormant
planted: 2026-12-15
planted_during: v1.1 Amélioration du tableau (clôture, retour roadmap)
trigger_when: dès que 10 à 20 vraies fiches de collecteurs sont photographiées, ou au lancement du milestone « Fiche papier v2 »
scope: Small
---

# SEED-001: Mesurer la lecture des fiches par Claude sur de vraies fiches (IA-102)

## Why This Matters

Le repli des champs « sûrs » à l'écran de validation dépend du taux de champs justes par champ. Sans mesure, la liste
`CHAMPS_TOUJOURS_A_VERIFIER` reste la liste D-09 prudente. La mesure (07.1-D1) a été sautée par décision de Tanguy le
15/12/2026 : l'outil est prêt, il manque les fiches.

## When to Surface

**Trigger:** vraies fiches photographiées disponibles, ou milestone « Fiche papier v2 ».

This seed should be presented during `/gsd:new-milestone` when the milestone scope matches any of these conditions:
- refonte de la fiche papier (la mesure sert de référence avant / après) ;
- travail sur la lecture par Claude ou l'écran de validation.

## Scope Estimate

**Small** : protocole joué par Tanguy (une à deux heures), puis report des taux et décision par champ.

## Breadcrumbs

- `docs/recette/mesure-lecture.md` (protocole, IA-106 corrigé le 15/12)
- `scripts/recette/comparer-lectures.ts`, `src/domaine/fiche-papier/mesureLecture.ts`
- `src/domaine/fiche-papier/versSaisie.ts` (`CHAMPS_TOUJOURS_A_VERIFIER`)
- modèle vide `donnees/recette/paires-modele.json` (hors dépôt)
- artifact privé « SIRAS Seed – mesure » (build du code, sans base)

## Notes

Ne jamais construire la référence à partir des photos par Claude : la mesure comparerait Claude à Claude.

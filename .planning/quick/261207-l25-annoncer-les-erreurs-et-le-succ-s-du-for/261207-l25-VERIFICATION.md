---
phase: quick-261207-l25
verified: 2026-12-07T15:20:00Z
status: human_needed
score: 7/7 must-haves verified
---

# Quick 261207-l25 : vérification (DR1-B1)

**Objectif :** annoncer erreurs, avertissements et succès du formulaire des sorties aux technologies d'assistance.
**Re-vérification :** non.

## Vérités observables

| # | Vérité | Statut | Preuve |
|---|--------|--------|--------|
| 1 | Champ en erreur : aria-invalid + aria-describedby | VÉRIFIÉ | helper `aria()` (FormulaireSortie.tsx l.36-43), ChampLot l.39-40 (props `invalide`/`decritPar`), tests DR1-B1 verts |
| 2 | Poids, stock inconnu : describedby vers sortie-stock-avertissement, sans aria-invalid | VÉRIFIÉ | `aria-invalid` seulement si gravité erreur ; test dédié vert |
| 3 | Champ sans problème : aucun attribut | VÉRIFIÉ | valeurs `undefined` ; test sur date et remarque |
| 4 | Ids stables et uniques | VÉRIFIÉ | `idProbleme` (l.11), dédoublonnage dans `Problemes` (l.19) ; test d'unicité vert |
| 5 | Succès/annulation dans un role="status" permanent | VÉRIFIÉ | `<div role="status" className="sortie-annonce">` l.148, toujours rendu ; une seule occurrence |
| 6 | Refus en role="alert" | VÉRIFIÉ | l.135 hors de la région status ; blocage l.153 en alert |
| 7 | Moment d'affichage inchangé | VÉRIFIÉ | diff limité aux attributs et à la région ; contrôles non touchés |

**Score :** 7/7

## Artefacts et liens

- `FormulaireSortie.tsx`, `ChampLot.tsx`, `EcranSorties.test.tsx` : existent, substantiels, câblés (`ChampLot` reçoit `invalide`/`decritPar` calculés depuis `de('lot')` ; `idProbleme`/`idsDe` utilisés des deux côtés).
- `publication/` régénérée dans le commit 5463901 (A_PUBLIER.json, index.html, bundle haché).

## Vérifications exécutées

| Commande | Résultat |
|----------|----------|
| `npm run typecheck` | OK |
| `npm run lint` (eslint, prettier, tokens) | OK |
| `npm test` | 72 fichiers, 690 tests passés |
| `npx vitest run tests/publication.test.ts` | 10/10 passés |

## Exigences

DR1-B1 : satisfaite. Commits d9e82a7 et 5463901 présents ; `git status` : seul le dossier de la tâche est non suivi (VERIFICATION/PLAN/SUMMARY, à la charge de l'orchestrateur).

## Anti-patterns

Aucun TODO ni stub dans les fichiers modifiés.

## Vérification humaine requise

1. **Annonces au lecteur d'écran (261207-l25-D1)**
   - Test : parcourir l'écran Sorties au clavier avec un lecteur d'écran ; poids supérieur au stock ; enregistrer puis annuler une sortie ; provoquer un refus.
   - Attendu : champ annoncé invalide avec son message ; succès et annulation annoncés poliment ; refus annoncé immédiatement.
   - Pourquoi humain : le rendu réel par les lecteurs d'écran n'est pas vérifiable par jsdom. Non bloquant (blocks: none).

## Synthèse

Aucun écart. Tous les contrôles automatiques passent ; seule la recette lecteur d'écran reste différée.

_Vérifié : 2026-12-07 — Claude (gsd-verifier)_

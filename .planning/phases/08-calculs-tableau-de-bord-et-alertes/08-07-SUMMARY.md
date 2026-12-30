---
phase: 08-calculs-tableau-de-bord-et-alertes
plan: 07
subsystem: recette
tags: [parite, synthese, recette, confidentialite]
requires:
  - phase: 08-02
    provides: avecEspeces, projeterAttributs
  - phase: 08-05
    provides: calculerSynthese, syntheseTypes
provides:
  - calculerReference, calcul de référence indépendant de la synthèse
  - aplatirSynthese et comparer, comparaison muette sur le contenu
  - base fictive baseSyntheseV2
  - recette de parité sur la base réelle (verifier-synthese.ts)
affects: [09, 10]
key-files:
  created:
    - scripts/recette/reference-synthese.ts
    - scripts/recette/comparer-synthese.ts
    - scripts/recette/reference-synthese.test.ts
    - scripts/recette/verifier-synthese.ts
    - tests/fixtures/baseSyntheseV2.ts
  modified: []
key-decisions:
  - "« Type » et « Porte sur » se comparent sans casse, comme les formules Excel du classeur et statut.ts"
  - "« Testé », « test ancien » et « test sans date » désignent le test de germination (D-12)"
requirements-completed: [CALC-01]
duration: 8min
completed: 2026-12-30
---

# Phase 8 Plan 07 : parité de la synthèse

**La synthèse est égale à un second calcul écrit à part depuis les cellules brutes, sur une base fictive versionnée et sur la base réelle (six rubriques, deux passes).**

## Tâches

| Tâche | Commit | Contenu |
| --- | --- | --- |
| 1. Référence indépendante et parité fictive | 86d3176 | référence, comparateur, fixture, 4 tests |
| 2. Recette sur la base réelle | 9c0044a | verifier-synthese.ts |

La référence a été écrite sans ouvrir `syntheseStock.ts`, `filtreStock.ts`, `mois.ts`, `vueLots.ts` ni `statut.ts`. Son seul import est un import de types de `src/domaine/xlsx/tables`, vérifié par un test.

## Écart trouvé sur la base fictive

Un seul, dans « À compléter » : jamais testés, 21 pour la synthèse et 22 pour la référence.

- Cause : la mini-base porte un test de type « Germination », avec une majuscule. La référence comparait le mot à la lettre près.
- Décision appliquée : D-07 (« statuts de statut.ts ») et D-01 (SPEC_V2 fait foi). Les formules Excel du classeur et l'app comparent ces mots sans tenir compte de la casse.
- Fautif : la référence, corrigée pour « Type » et « Porte sur ». Cette règle manquait au bloc `<interfaces>` du plan. `src/` n'a pas été modifié.

## Sortie de la recette sur la base réelle

Base présente, code 0.

```
Passe 1, base telle quelle
  especes : 147 éléments, égal
  horsListe : 25 éléments, égal
  sousSeuil : 0 éléments, égal
  depasses : 0 éléments, égal
  histogramme : 12 éléments, égal
  aCompleter : 7 éléments, égal
  Lots Disponible : 699, À trier : 22, Masse inconnue : 439, hors liste : 25
  Jamais comptés : 382, jamais testés : 467, tests anciens : 213
  calculerSynthese : 6 ms

Passe 2, avec attributs fictifs en mémoire
  especes : 147 éléments, égal
  horsListe : 25 éléments, égal
  sousSeuil : 535 éléments, égal
  depasses : 559 éléments, égal
  histogramme : 12 éléments, égal
  aCompleter : 7 éléments, égal
  Lots Disponible : 699, À trier : 22, Masse inconnue : 439, hors liste : 25
  Jamais comptés : 382, jamais testés : 467, tests anciens : 213
  calculerSynthese : 17 ms
```

## Vérifications

- `npx vitest run scripts/recette tests/anonymat-listes.test.ts tests/anonymat-depot.test.ts` : 6 fichiers, 23 tests verts.
- `npm run typecheck` : sans erreur.
- `npm run lint` : 0 erreur, 35 avertissements, dont un dans ce plan (complexité de `calculerReference`, laissé : le style linéaire est voulu).
- Les trois commandes de recette sortent en code 0 ; la deuxième imprime `Recette sautée`.
- Les deux `grep` des critères d'acceptation ne renvoient rien ; rien sous `donnees/` dans `git status`.

## Écarts au plan

1. La règle de casse ci-dessus, absente du plan.
2. Pas de commit RED séparé : la synthèse existait déjà, la référence se compare à du code écrit.
3. Co-auteur des commits : `Claude Sonnet 5.6`, modèle qui a réellement travaillé, au lieu de la ligne écrite dans le plan.

## Points à surveiller

- La passe 1 compare « sous le seuil » et « durée dépassée » à vide tant qu'aucun seuil ni durée n'est rempli ; seule la passe 2 les éprouve.
- « À trier » et « Masse inconnue » affichés par la recette viennent de la vue de l'app : ce sont des comptes d'information, la comparaison par espèce porte sur « especes ».

## Known Stubs

Aucun.

## Self-Check: PASSED

Cinq fichiers et deux commits présents.

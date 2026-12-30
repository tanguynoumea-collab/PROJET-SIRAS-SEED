---
phase: 09-fiche-espece-editable
plan: 08
subsystem: testing
tags: [signature, export, parite, recette, excel, vitest]

requires:
  - phase: 09-fiche-espece-editable
    provides: "09-03 : espèces sans durée, espèce la plus fournie ; 09-04 : modifierEspece"
provides:
  - "Preuve de l'aller-retour export après modification d'une espèce"
  - "`scripts/recette/produire-classeur-espece.ts` : classeurs témoin et modifié pour Excel"
  - "Parité étendue : âge et durée en mois des lots dépassés, rubrique `suivi`"
affects: [recette de la phase 9, verifier-synthese]

tech-stack:
  added: []
  patterns: ["Témoin et classeur modifié signés à la même date, pour isoler l'écriture d'espèce"]

key-files:
  created:
    - src/domaine/base/signature.especeModifiee.test.ts
    - scripts/recette/produire-classeur-espece.ts
    - scripts/recette/produire-classeur-espece.test.ts
  modified:
    - scripts/recette/reference-synthese.ts
    - scripts/recette/reference-synthese.test.ts
    - scripts/recette/comparer-synthese.ts

key-decisions:
  - "Le script refuse un dossier de sortie situé dans le dépôt"
  - "Le témoin vide le seul seuil de Genre-test beta : la base fictive n'a aucun nombre vide à renseigner"

requirements-completed: [ESP-02, ESP-03, TDB-04]

duration: environ 8 min
completed: 2026-12-30
---

# Phase 09 Plan 08 : Contrôles hors des tests Summary

**L'export reste importable après modification d'une espèce (empreinte principale inchangée), un script fabrique le classeur à ouvrir dans Excel, et la parité couvre les âges, les durées et le suivi des espèces.**

## Tâches et commits

1. **Export après modification (D-12)** : `0159523` (test). Aucun changement dans `signature.ts`.
2. **Classeurs pour Excel (D-27)** : `00cc1f5` (feat).
3. **Parité étendue (D-31)** : `6259536` (test, 7 cas en échec observés), `50603d9` (feat).

## Contrôle à faire par l'orchestrateur

```
npx tsx scripts/recette/produire-classeur-espece.ts "<dossier hors du dépôt>"
```

Écrit `espece-temoin.xlsx` et `espece-modifiee.xlsx`. Dans la feuille « Espèces » du second :

| Cellule | Ancienne | Nouvelle |
|---|---|---|
| C3 | vide | `Famille d'été & <à vérifier>` |
| I3 | vide | 12,5 |
| I2 | 5000 | 250,5 |
| H5 | `deux ans` | 24 |
| H6 | 24 | vide |

Partie modifiée par `modifierEspece` : `xl/worksheets/sheet5.xml`.

## Vérifications

- `npx vitest run scripts/recette src/domaine/base/signature.especeModifiee.test.ts` : 6 fichiers, 34 tests réussis.
- `signature.v020.test.ts` lancé avec la tâche 1 : réussi ; `git diff` vide sur ce fichier, `signature.ts` et `verifier-synthese.ts`.
- `npm run typecheck` : code 0.
- Script lancé vers un dossier temporaire : deux fichiers, code 0, dossier supprimé ensuite ; sans argument : usage et code 1. Aucun `.xlsx` nouveau dans `git status`.
- Prettier sans remarque. ESLint : un avertissement de complexité sur `calculerReference` (49, maximum 20), aucune erreur.
- Non lancés (consigne) : Excel, `verifier-synthese.ts`, la suite complète.

## Deviations from Plan

**1. [Rule 3 - Blocage] Un nombre à renseigner n'existait pas dans la base fictive**
- **Constat :** les cinq espèces de `baseSyntheseV2()` ont déjà une durée et un seuil.
- **Correction :** le script part de `baseSyntheseV2()` et réécrit TabEspeces à l'identique, sauf le seuil de Genre-test beta, laissé vide avant le témoin. Le témoin ne passe toujours pas par `modifierEspece`. La fixture partagée n'est pas modifiée.
- **Commit :** `00cc1f5`

**2. [Rule 2 - Garde-fou] Refus d'un dossier de sortie dans le dépôt**
- Le script ne peut écrire ni dans le dépôt ni dans son dossier de données. **Commit :** `00cc1f5`

Tâche 1 : tests seuls, réussis dès la première exécution (aucune phase rouge attendue).

## Points à surveiller

- `verifier-synthese.ts` compare maintenant aussi `depasses` (ligne, âge, durée) et `suivi` (4 champs) sur la vraie base : à lancer par l'orchestrateur. En passe 2, toutes les espèces reçoivent une durée, donc `sansDuree` n'y est comparé qu'à vide ; la passe 1 le couvre.
- La référence ne lit pas les formules des attributs (D-08) : une case d'attribut à formule sur la vraie base ressortirait en écart.

## Known Stubs

Aucun.

## Self-Check: PASSED

Les trois fichiers créés existent ; les quatre commits sont dans l'historique.

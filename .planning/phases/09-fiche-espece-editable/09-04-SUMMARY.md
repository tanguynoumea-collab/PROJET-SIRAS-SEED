---
phase: 09-fiche-espece-editable
plan: 04
subsystem: database
tags: [xlsx, ooxml, ecriture-chirurgicale, especes, fast-check]

requires:
  - phase: 09-fiche-espece-editable
    provides: "09-01 : lecture par cellule et contrat de modification ; 09-02 : marqueur modifiable et finaliserEcriture"
provides:
  - "`modifierEspece(bytes, modification, options?)` : renseigner, corriger, vider les attributs d'une espèce"
  - "`MESSAGE_VALEUR_CHANGEE`, `MESSAGE_CASE_FORMULE`"
affects: [09-07, fiche-espece]

tech-stack:
  added: []
  patterns:
    - "Relecture de toute la table, puis identité de la feuille hors des cellules visées (annulation des patchs sur le fichier relu)"

key-files:
  created:
    - src/domaine/xlsx/modifierEspece.ts
    - src/domaine/xlsx/modifierEspece.test.ts
    - src/domaine/xlsx/modifierEspece.refus.test.ts
    - src/domaine/xlsx/modifierEspece.proprietes.test.ts
  modified: []

key-decisions:
  - "La ligne est reconnue avec la même lecture que lireClasseurV2 (colonnes de saisie, attributs cellule par cellule) : on compare à ce que l'écran a montré"
  - "La relecture vérifie aussi que la feuille relue, patchs annulés, est identique à l'origine au caractère près"
  - "Un texte vide après nettoyage, un nombre nul, négatif ou infini sont refusés par l'écriture, sans compter sur la saisie"

requirements-completed: [ESP-02, ESP-03]

duration: non mesurée
completed: 2026-12-30
---

# Phase 09 Plan 04 : Écriture des attributs d'espèce

**`modifierEspece` réécrit les seuls attributs de TabEspeces : la feuille « Espèces » est la seule partie du fichier qui change, et tout écart refuse l'ensemble.**

## Performance

- **Terminé :** 2026-12-30
- **Tâches :** 2
- **Fichiers :** 4 créés

## Accomplishments

- Aucun paramètre de table. Les colonnes admises sont celles marquées `modifiable`, contrôlées à l'exécution.
- Ordre : champs, format et en-têtes, ligne/code/nom, formule et valeur d'avant, toutes les cellules, puis écriture par `finaliserEcriture` et relecture propre à l'opération.
- Critère 5 prouvé sur les octets : `comparerParties` ne rend que la feuille « Espèces » ; lots, mouvements, tests et listes relus égaux.
- Refus testés : ligne, code, nom, valeur périmée, Code et Espèce, formule, cellule absente, valeurs non admises, écriture altérée avant relecture.

## Task Commits

1. **Tâche 1 : opération et preuve d'isolement** : `8da090b` (feat, avec son test)
2. **Tâche 2 : refus et propriétés** : `fbfe45f` (test)

## Vérifications

- `vitest` sur les trois fichiers `modifierEspece*` : 38 tests passés (3 fichiers).
- `npm run typecheck` : code 0. `eslint` et `prettier --check` sur les quatre fichiers : rien à signaler.
- `comparerParties(` présent dans le test ; aucune mention de TabStock, TabMouvements ou TabTests dans `modifierEspece.ts` ;
  `git diff` vide sur `ecritureV2.ts` et `completerLigne.ts` ; `fc.assert` présent.
- Suite complète non lancée (consigne). Excel non lancé, rien lu sous `donnees/`.

## Deviations from Plan

Aucune sur le comportement demandé.

- TDD : le code de la tâche 1 a été écrit avec son test avant la première exécution. La phase rouge n'a pas été observée et il n'y a
  qu'un commit par tâche.
- Contrôle ajouté à la relecture (identité de la feuille hors des cellules visées) : il couvre aussi les styles, les lignes et les
  cellules que la lecture des valeurs ne voit pas.
- Critère `grep -c "it(\|it.each("` ≥ 8 : il rend 4, parce que les déclarations typées s'écrivent `it.each<…>(` et ne
  correspondent pas au motif. Le fichier a bien plus de 8 cas exécutés. Le code n'a pas été tordu pour le motif.

## Issues Encountered

Aucune.

## Points à surveiller

- Formule matricielle : seule sa cellule d'ancrage porte `<f>`. Les autres cellules de sa plage seraient vues comme des saisies.
  Cas jugé très improbable dans TabEspeces, non traité.
- `modifierEspece` ne force pas `fullCalcOnLoad` (il vit dans `workbook.xml`, et D-05 veut une seule partie modifiée), comme les
  écritures de lots.
- Un texte à retours à la ligne `\r\n` relu autrement serait refusé à la relecture (rien n'est écrit). La fiche saisit sur une ligne.
- `attributApres` ne retire pas les espaces de bord et la longueur de 200 caractères n'est pas contrôlée ici : c'est la saisie
  (09-05) qui le fait.

## Known Stubs

Aucun.

## Next Phase Readiness

Le store de la fiche peut appeler `modifierEspece`. Codes d'erreur à distinguer : `precondition_echouee` (valeur changée,
`MESSAGE_VALEUR_CHANGEE`), `ligne_introuvable`, `colonne_formule` (`MESSAGE_CASE_FORMULE`), `relecture`.
Partir de `fiche.attributs.ligne` pour la ligne écrite.

## Self-Check: PASSED

Les quatre fichiers existent ; les commits `8da090b` et `fbfe45f` sont dans l'historique.

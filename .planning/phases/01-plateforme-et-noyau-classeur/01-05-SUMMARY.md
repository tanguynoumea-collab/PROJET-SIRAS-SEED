---
phase: 01-plateforme-et-noyau-classeur
plan: 05
subsystem: domaine-xlsx
tags: [xlsx, ecriture, integrite, jszip, fast-check, vitest]
requires: [01-02]
provides:
  - ecrireLigne, annulerPatchs, ErreurEcriture, echapperTexteXml, formaterNombre (chaînes pures)
  - comparerParties (octets décompressés)
  - ajouterLigne(bytes, table, valeurs) avec contrôle d'intégrité et relecture
affects: [01-07, 01-08]
tech-stack:
  added: []
  patterns: [chaînes ciblées sans DOM, contrôle avant modification, relecture avant de rendre]
key-files:
  created:
    - src/domaine/xlsx/ecriture.ts
    - src/domaine/xlsx/ecriture.test.ts
    - src/domaine/xlsx/ecriture.proprietes.test.ts
    - src/domaine/xlsx/integrite.ts
    - src/domaine/xlsx/ajouterLigne.ts
    - src/domaine/xlsx/ajouterLigne.test.ts
    - tests/reel/ecriture-reelle.test.ts
  modified: []
key-decisions:
  - "nettoyerTexte est exporté en plus : la relecture compare au texte nettoyé des caractères interdits XML 1.0 et des surrogates isolées"
  - "Un texte vide après nettoyage est refusé (valeur_invalide), car la lecture traite le blanc comme une cellule vide"
  - "La sonde de cellule accepte `/` après `r=\"X12\"` (cellule auto-fermante), en plus de l'espace et de `>`"
metrics:
  duration: 25min
  completed: 2026-12-04
---

# Phase 1 Plan 05 : Écriture chirurgicale du classeur Summary

`ajouterLigne` écrit une ligne dans la première ligne préformatée libre de TabStock ou TabSorties par remplacement de chaînes ciblées, vérifie que seule la feuille cible a changé (octets décompressés) et relit la ligne écrite avant de rendre le classeur.

## Réalisations

- Tâche 1 : `ecrireLigne` pure (aucun JSZip ni DOM). Garde-fous : `desaccord_colonnes` (formules détectées différentes de la liste figée), `colonne_inconnue`, `colonne_formule`, `colonne_non_saisissable`, `cellule_introuvable`, `occurrences_multiples`, `cellule_non_vide`, `valeur_invalide` (numéro de lot non texte, nombre exponentiel), `lignes_epuisees` avec le message prévu. Cible = dernière ligne saisie + 1 (aucun trou bouché). `annulerPatchs` redonne la feuille d'origine. Propriété fast-check sur 200 chaînes : XML bien formé, réversible.
- Tâche 2 : `comparerParties`, `ajouterLigne` (écriture, régénération, réouverture, comparaison, relecture par `lireClasseur`, valeurs comparées une à une). Hook `apresEcriture` pour les tests de corruption. `fullCalcOnLoad` non posé ici (plan 01-08).

## Vérifications

- `npx vitest run src/domaine/xlsx tests/reel` : 9 fichiers, 43 tests verts avec le vrai classeur ; avec `SIRAS_CLASSEUR=absent.xlsx` : 38 verts, 5 « skipped », code 0.
- Mini-classeur : seule `sheet2.xml` (Stock) ou `sheet3.xml` (Sorties) change ; 29 écritures puis `lignes_epuisees` ; relecture SheetJS indépendante : B12 = « 265304 » en texte ; corruption injectée refusée (`integrite` ou `relecture`).
- Vrai classeur (en mémoire, `donnees/` intact) : écriture ligne 2803 (Stock) et 183 (Sorties), seule la feuille cible diffère, `calcChain`, `sharedStrings`, `table1`, `workbook` identiques octet pour octet ; 50 écritures successives (2803 à 2852) relues, premiere ligne libre 2853 ; patch inverse identique à `sheet4.xml`.
- Durée mesurée d'une écriture complète sur le vrai classeur (ouverture, écriture, régénération, réouverture, comparaison, relecture SheetJS) : environ 540 ms ; 50 écritures successives : 22,6 s.
- `npm run typecheck` vert. `npm run lint` : mes fichiers sont propres ; seul `scripts/base/_tmp.mts` (plan parallèle) signale un défaut Prettier, hors périmètre.

## Commits

- d4b72a5 : feat(01-05) écriture chirurgicale d'une ligne
- fb275ec : feat(01-05) ajout de ligne avec intégrité et relecture

## Deviations from Plan

Aucune règle de déviation déclenchée. Le test de corruption par troncature prévu initialement laissait la ligne lisible (SheetJS tolère la fin tronquée) ; remplacé par une altération de la valeur écrite, détectée par la relecture.

## Known Stubs

Aucun.

## Self-Check: PASSED

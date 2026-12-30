---
phase: 10-finitions-design-audits-et-publication-de-la-version-0-3-0
plan: 01
subsystem: domaine
tags: [fiche-lot, tests-de-lot, signature, fixtures, vitest]

requires:
  - phase: 07-gestes-de-vie-du-lot
    provides: contrôle de saisie d'un test et fiche du lot v2
  - phase: 09-fiche-espece-editable
    provides: seconde empreinte SIRAS_EMPREINTE_ESPECES
provides:
  - liste ordonnée `renseignements` sur `FicheLotV2` (avec `ligneLot` pour « Fusionné dans »)
  - "`rangDernierTest`, choix partagé par le calcul et la mention « dernier »"
  - avertissement `test_meme_date`
  - export fictif signé et figé avec les deux empreintes
affects: [10-06 affichage de la fiche du lot]

tech-stack:
  added: []
  patterns:
    - "Fixture signée figée : écriture avec `flag: 'wx'`, constantes relevées dans le test"

key-files:
  created:
    - scripts/fixtures/figer-export-especes.ts
    - src/domaine/base/signature.especes.test.ts
    - tests/fixtures/v2/export-especes.xlsx
  modified:
    - src/domaine/fiche/ficheLot.ts
    - src/domaine/stock/statut.ts
    - src/domaine/gestes/controlerTest.ts
    - src/domaine/gestes/types.ts
    - src/domaine/gestes/controlerTri.ts
    - src/domaine/controles/masses.ts
    - tests/fixtures/chemins.ts

key-decisions:
  - "La mention « dernier » vient de rangDernierTest, appliqué aux tests remis dans l'ordre du classeur"
  - "D-15 : règle inchangée, expliquée par un commentaire aux deux endroits"

patterns-established:
  - "Le modèle de la fiche porte les libellés et les valeurs déjà formatées ; l'écran n'ajoute aucun calcul"

requirements-completed: []

duration: 5min
completed: 2026-12-30
---

# Phase 10 Plan 01 : modèle complet de la fiche du lot et compatibilité des exports

**La fiche du lot porte les treize renseignements enregistrés, sa mention « dernier » suit le test que les calculs retiennent, un second test du même jour est signalé sans bloquer, et un export signé avec l'empreinte des espèces est figé.**

## Performance

- **Durée :** environ 5 min
- **Terminé :** 2026-12-30
- **Tâches :** 3
- **Fichiers modifiés :** 13 (tests compris)

## Accomplissements

- `renseignements` : treize couples libellé et valeur dans l'ordre de D-01, vides exclus, « Fusionné dans » lié au lot désigné s'il est unique.
- `dernierTest` s'appuie sur `rangDernierTest` ; les tests de parité avec Excel sont inchangés.
- Plus de nombre de graines sur un lot épuisé ou clôturé.
- `test_meme_date` sur le champ `date`, présent avant même la saisie de la valeur ; le doublon exact l'emporte.
- Fixture `export-especes.xlsx` : 47 lots, 22 mouvements, 5 espèces renseignées, deux empreintes figées.

## Commits des tâches

1. **Tâche 1 : renseignements, graines, mention « dernier »** : `ca70e3a` (test, rouge), `b6ac186` (feat)
2. **Tâche 2 : test de même date, D-15** : `741135e` (test, rouge), `83831c0` (feat)
3. **Tâche 3 : export figé** : `2673138` (test)

## Vérifications (résultats réels)

- `npx vitest run src/domaine/{fiche,stock,gestes,controles} src/domaine/base/signature.especes.test.ts` : 25 fichiers, 292 tests réussis.
- `signature.especes`, `signature.v020`, `anonymat-depot`, `anonymat-listes` : 4 fichiers, 10 tests réussis.
- `npx vitest run src/ui/stock` (contrôle en plus) : 11 fichiers, 107 tests réussis.
- `npm run typecheck` : code 0. `prettier --check src/domaine scripts/fixtures` : conforme.
- `eslint src/domaine scripts/fixtures` : 0 erreur, 15 avertissements de complexité (`controlerTest` passe de 24 à 21).
- Relance du script de fixture : échec `EEXIST` (code 1), fixture inchangée.
- `git diff --stat f7a00ce` sur `export-v0.2.0.xlsx` et `signature.ts` : vide.
- `statut.test.ts` : aucune ligne retirée.

## Écarts au plan

Aucun écart de comportement. D-15 : les deux tests de règle existaient déjà (`masses.test.ts`, ligne 64 ; `controlerTri.test.ts`, ligne 57), aucun n'a été ajouté. La recherche de même date est sortie dans `controlerMemeDate` pour ne pas alourdir `controlerTest`.

La suite complète n'a pas été lancée (règle de la phase). Aucun serveur de dev ni Excel.

## Points à surveiller

- D-14 : le message « Un autre test du même type porte cette date : à date égale, les calculs gardent le premier saisi. » et les libellés des renseignements n'apparaissent pas tels quels dans `docs/design/DESIGN_PLAN.md` (seul « Renseignements » est cité ligne 626). À compléter par l'orchestrateur ou le plan qui les affiche.
- L'avertissement `test_meme_date` porte sur le champ `date` : son affichage à l'écran n'a pas été vérifié ici.
- FIN-01 et FIN-02 ne sont pas cochées : l'affichage des renseignements revient au plan 10-06.

## Known Stubs

Aucun. `renseignements` est calculé à partir des données du lot ; il n'est pas encore affiché (plan 10-06, prévu).

## Préparation de la suite

Le plan 10-06 peut lire `fiche.renseignements` sans autre calcul.

## Self-Check: PASSED

Trois fichiers créés et cinq commits retrouvés.

---
quick: 261207-gka
subsystem: controles, plateforme/contrat
tags: [rapprochement, D-02, recette-03-09, contrat, bail]
key-files:
  modified:
    - src/domaine/controles/rapprocher.ts
    - src/domaine/controles/rapprocher.test.ts
    - src/domaine/controles/controlerFiche.test.ts
    - src/plateforme/contrat/suiteContrat.ts
    - src/plateforme/contrat/contrat.factice.test.ts
    - publication/app/index.html
    - publication/app/assets/index-CEvWlAV-.js
    - publication/A_PUBLIER.json
decisions:
  - "Rapprochement : exact seulement si égalité normalisée (accents, casse, espaces) ou code (repli 0/O, 1/I/l, 5/S) ; sinon candidats, sans valeur retenue. SCORE_EXACT et ECART_EXACT supprimés."
  - "Égalité de nom prioritaire sur le code ; deux égalités distinctes ne sont jamais exactes."
  - "C8 : durée du bail mesurée depuis t0 (avant acquire), seuil 1 000 - 300 ms."
completed: 2026-12-07
---

# Quick 261207-gka : rapprochement exact seulement si égalité, C8 robuste

Une espèce lue à une lettre près (espèce B (nom de la liste), terminaison différente, score 0,967) n'est plus remplacée sans rien dire : elle passe en candidats, et l'utilisatrice choisit ou garde son texte.

## Tâche 1 : défaut 3 de la recette réelle 03-09 (D-02)

- `rapprocher` rend `exact` uniquement si le texte normalisé est égal à une entrée, ou s'il correspond à un code avec le repli des confusions. Dans tous les autres cas, il rend `candidats`, du plus proche au moins proche, sans `valeur`.
- `rapprocherLieu` (combinaisons « Commune (site) »), le client et le collecteur passent par `rapprocher` et suivent donc la même règle.
- Écran de validation : il n'y a rien à changer. `controlerFiche` produit `choisir_dans_liste` avec les candidats, et `ChampFiche` les affiche avec « Garder mon texte ». Le premier candidat est mis en avant par l'action « Utiliser « … » », qui ne choisit rien d'office.
- Tests fictifs ajoutés :
  - terminaison différente (score supérieur à 0,95) : candidats ;
  - deux noms proches : candidats triés ;
  - égalité casse et accents : exact ;
  - code : exact ;
  - lieu proche : candidats ;
  - contrôle de fiche : espèce non remplie et premier candidat proposé.
- Aucun test existant ne supposait l'ancien seuil : tous passaient sans modification.

Commit : c13fe54

## Tâche 2 : cas C8 de la suite de contrat

- `t0 = Date.now()` est noté avant `acquire`, et le cas vérifie `expiresAt - t0 >= PLANCHER_BAIL_MS - TOLERANCE_HORLOGE_MS` (1 000 - 300 ms). Le sens du cas ne change pas : on demande 500 ms et on vérifie que le plancher est appliqué.
- Deux tests contre le factice :
  - horloge serveur 250 ms en retard : le cas passe ;
  - bail réel de 500 ms, simulé par une horloge 500 ms en retard : le cas échoue.

Commit : 3c5c20c

## Fin

- Portail : typecheck, lint et build verts. Les tests passent : 62 fichiers, 569 tests.
- `npm run publication` régénéré et commité (87d8f94). `grep -rl SIRAS_FACTICE_7f3a publication` ne renvoie rien. `tests/publication.test.ts` : 10/10.
- Fichiers de `publication/app/assets` : `index-CEvWlAV-.js`, `index-D1VI4Zfg.css`, `xlsx-BN1j4uYL.js`.

## Deviations from Plan

None - plan executed exactly as written.

## Self-Check: PASSED

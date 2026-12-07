---
quick: 261207-gka
type: quick
autonomous: true
---

# Quick 261207-gka : rapprochement exact seulement si égalité, C8 robuste

## Objectif

Corriger le défaut 3 de la recette réelle 03-09 (D-02 « proposer, sinon texte libre ») et la fragilité du cas C8 de la suite de contrat.

## Tâche 1 : rapprochement exact seulement si égalité

- `src/domaine/controles/rapprocher.ts` : `exact` uniquement si le texte normalisé (accents, casse, espaces) est égal à une entrée, ou si le texte correspond à un code espèce (repli 0/O, 1/I/l, 5/S). Tous les autres cas : `candidats`, du plus proche au moins proche, sans valeur retenue. Suppression de `SCORE_EXACT` et `ECART_EXACT`.
- `rapprocherLieu`, client et collecteur passent par `rapprocher` : même règle.
- Écran de validation : les candidats s'affichent déjà (`ChampFiche`), le premier est mis en avant par l'action « Utiliser « … » » sans être choisi.
- Tests fictifs : terminaison différente → candidats ; égalité casse/accents → exact ; code exact → exact.
- Commit : `fix(quick-261207-gka): exact seulement si égalité normalisée ou code`.

## Tâche 2 : cas C8 robuste au décalage d'horloge

- `src/plateforme/contrat/suiteContrat.ts`, C8 : `t0 = Date.now()` avant `acquire`, puis `expiresAt - t0 >= 1000 - 300`.
- Adapter le factice ou les tests si besoin.
- Commit : `fix(quick-261207-gka): cas C8 mesuré depuis l'appel, tolérance d'horloge`.

## Fin

Portail typecheck, lint, test, build ; `npm run publication` commité ; contrôle `SIRAS_FACTICE_7f3a` ; `tests/publication.test.ts` ; SUMMARY et STATE.

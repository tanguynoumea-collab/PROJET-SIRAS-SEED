---
phase: 09-fiche-espece-editable
plan: 07
subsystem: database
tags: [depot, especes, accuse-perdu, conflit, vitest]

requires:
  - phase: 09-fiche-espece-editable
    provides: "09-03 : calculs partagés de la synthèse ; 09-04 : modifierEspece et ses messages"
provides:
  - "`enregistrerEspece(m, { depot, base })` et le type `IssueEspece`"
  - "`creerBancEspece`, banc de test partagé (dépôt factice, pannes, second onglet)"
affects: [store de la fiche espèce, panneau de modification]

tech-stack:
  added: []
  patterns:
    - "Queue commune `confirmerEcriture` réutilisée telle quelle ; les règles propres à l'espèce se décident sur son issue"

key-files:
  created:
    - src/base/enregistrerEspece.ts
    - src/base/enregistrerEspece.test.ts
    - src/base/enregistrerEspece.pannes.test.ts
    - tests/fabriques/bancEspece.ts
  modified: []

key-decisions:
  - "Après un accusé perdu, modification absente et version avancée de deux ou plus : issue incertaine, pas « non enregistrée »"
  - "Après un conflit, un seul champ dont la valeur d'avant n'est plus là, ou une espèce déplacée ou renommée, donne valeur_changee avec la base relue"

requirements-completed: [ESP-02, ESP-03]

duration: 6min
completed: 2026-12-30
---

# Phase 9 Plan 07 : enregistrement d'une fiche espèce Summary

**`enregistrerEspece` écrit la fiche par la queue commune des lots : la valeur affichée vient de la base relue, et un conflit ou un accusé perdu ne donne jamais un succès ni un échec sans preuve.**

## Performance

- **Duration:** environ 6 min
- **Completed:** 2026-12-30
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- Renseigner, corriger et vider : `seq` avancé de 1, lots, mouvements et tests relus égaux.
- Critère 4 vérifié avec `calculerSynthese` sur la base relue : entrée sous le seuil, sortie après vidage, lots dépassés après correction d'une durée illisible.
- Conflits : `valeur_changee` avant tout envoi ou après un autre onglet ; `base_modifiee` si autre chose a changé.
- Accusé perdu : retrouvé (valeur corrigée et vidée) avec un seul envoi, `injoignable` si rien n'a été écrit, `incertaine` sinon.

## Task Commits

1. **Tâche 1** : `73b2887` (test), `4aee3b9` (feat)
2. **Tâche 2** : `38dedd9` (test), `04f3172` (feat)
3. **Correction** : `0f02f51` (fix)

## Vérifications

- `npx vitest run src/base/enregistrerEspece.test.ts src/base/enregistrerEspece.pannes.test.ts` : 2 fichiers, 21 tests réussis.
- `npm run typecheck` : code 0 en fin de plan (à la tâche 1, erreurs seulement dans `uiStore`, plan 09-09 en cours).
- ESLint et Prettier sur les quatre fichiers : sans remarque.
- `calculerSynthese(` présent dans le test ; 12 lignes `it(` ou `it.each(` dans le fichier de pannes ; `git diff` vide sur
  `confirmerEcriture.ts`, `enregistrerGeste.ts` et `enregistrerFiche.test.ts`.
- Phase rouge observée aux deux tâches et pour la correction.
- Suite complète non lancée (consigne).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Une écriture faite puis recouverte était annoncée comme non enregistrée**
- **Found during:** tâche 2, relecture de `confirmerEcriture`.
- **Issue:** accusé perdu après écriture, puis un autre onglet réécrit le même champ avant la relecture : la queue commune rend `injoignable`, « la modification n'a pas été enregistrée ».
- **Fix:** dans `enregistrerEspece` seulement, si la base relue a avancé de deux versions ou plus, l'issue est `incertaine`. Test ajouté, rouge avant la correction.
- **Files modified:** `src/base/enregistrerEspece.ts`, `src/base/enregistrerEspece.pannes.test.ts`
- **Commit:** `0f02f51`

## Issues Encountered

Aucune.

## Points à surveiller

- `enregistrerGeste` et `enregistrerMouvement` passent par la même queue et gardent le comportement corrigé ici pour l'espèce. Hors du périmètre de ce plan ; à décider.
- Pour le store : `valeur_changee` porte `baseRelue` quand le conflit est vu pendant l'enregistrement, et aucune quand il est vu avant (la base ouverte est alors celle qui porte la nouvelle valeur).
- Une erreur qui n'est pas une `ErreurEcriture` (classeur illisible) remonte à l'appelant, comme pour les gestes. Elle survient avant tout envoi.

## Known Stubs

Aucun.

## Next Phase Readiness

Le store peut appeler `enregistrerEspece` sous `executerEcriture` avec la clé de verrou `'espece'`.

## Self-Check: PASSED

Les quatre fichiers existent ; les commits `73b2887`, `4aee3b9`, `38dedd9`, `04f3172` et `0f02f51` sont dans l'historique.

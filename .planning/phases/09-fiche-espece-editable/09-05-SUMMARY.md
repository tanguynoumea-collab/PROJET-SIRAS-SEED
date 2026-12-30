---
phase: 09-fiche-espece-editable
plan: 05
subsystem: domaine
tags: [especes, saisie, controles, vitest]

requires:
  - phase: 09-fiche-espece-editable (09-01)
    provides: "`ModificationEspece`, `memeAttribut`, `attributApres`, `estFormule`"
provides:
  - "`affichage.ts` : ordre, libellés et texte français de chaque état d'un attribut"
  - "`saisieEspece.ts` : contrôle de la saisie, récapitulatif, modification à écrire, reprise après relecture, propositions"
affects: [09-07]

tech-stack:
  added: []
  patterns:
    - "Un champ dont le texte initial est intact n'est jamais contrôlé"
    - "Rebasage : seuls les champs touchés (changement ou erreur) sont gardés"

key-files:
  created:
    - src/domaine/especes/affichage.ts
    - src/domaine/especes/affichage.test.ts
    - src/domaine/especes/saisieEspece.ts
    - src/domaine/especes/saisieEspece.test.ts
  modified: []

key-decisions:
  - "Une formule sans résultat en cache s'affiche « illisible : formule », pour ne jamais laisser un texte vide"
  - "À fréquence égale, la proposition garde la première orthographe lue"

requirements-completed: [ESP-02, ESP-03]

duration: 3min
completed: 2026-12-30
---

# Phase 09 Plan 05 : Saisie d'une espèce sans écran

**Deux modules purs décident ce qu'une saisie change : contrôle champ par champ sans arrondi ni correction silencieuse, récapitulatif, `ModificationEspece` prête à écrire, et reprise de la saisie quand la base a changé.**

## Performance

- **Durée :** environ 3 min
- **Terminé :** 2026-12-30
- **Tâches :** 3
- **Fichiers :** 4

## Task Commits

1. **Tâche 1 : texte des attributs** : `05acf74` (test), `f50055f` (feat)
2. **Tâche 2 : contrôle de la saisie** : `548076c` (test), `d033996` (feat)
3. **Tâche 3 : base changée et propositions** : `47944a5` (test), `141594f` (feat)

## Vérifications

- `vitest` sur `affichage.test.ts` et `saisieEspece.test.ts` : 2 fichiers, 77 tests passés.
- `npm run typecheck` : code 0.
- `eslint` et `prettier --check` sur les quatre fichiers : aucune remarque.
- Critères `grep` : « erreur de calcul Excel » et « utilisez Vider » trouvés ; six appels à `rebaserSaisie(` dans les tests ; aucun import de React ni de zip.
- Suite complète non lancée (l'orchestrateur la lance entre deux vagues).

## Deviations from Plan

Aucune. Deux cas que le plan ne fixait pas sont tranchés dans `key-decisions`.

## Points à surveiller pour l'écran (09-07)

- `controlerSaisie` rend `modification: null` pour une erreur comme pour l'absence de changement : lire `erreurs` avant d'afficher « Aucun changement à enregistrer ».
- Après `rebaserSaisie`, un champ marqué « vider » et relu déjà vide garde `vider: true` sans produire de changement : l'écran doit se fier à `changements`, pas au seul drapeau, pour annoncer « Sera vidé ».
- Une case à formule est ignorée par le contrôle : l'écran la rend non modifiable avec `estFormule`.
- Les nombres affichés portent l'espace fine insécable (U+202F) comme séparateur de milliers ; la saisie l'accepte.

## Issues Encountered

Aucun.

## Known Stubs

Aucun.

## Self-Check: PASSED

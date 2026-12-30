---
phase: 10-finitions-design-audits-et-publication-de-la-version-0-3-0
plan: 07
subsystem: ui
tags: [react, navigation, memoire-ecran, stock, tableau-de-bord]

requires:
  - phase: 10 (plan 05)
    provides: hauteur de page rendue par `useDefilement` dans un `useLayoutEffect` du Shell
provides:
  - "`MemoireEcrans` et `useEtatGarde` : état d'écran gardé en mémoire"
  - Stock et tableau de bord retrouvés tels qu'on les a laissés
  - "« Afficher plus » sur le Stock, « Effacer les filtres » qui rend le focus à la recherche"
affects: [aide, design-review]

tech-stack:
  added: []
  patterns:
    - "État à retrouver : `useEtatGarde('ecran.nom', initial)`, lu dès le premier rendu, un composant par clé"
    - "État périmé par une arrivée : gardé avec `arrivee`, ignoré au rendu si elle a changé"

key-files:
  created:
    - src/ui/navigation/memoireEcrans.tsx
    - src/ui/navigation/memoireEcrans.test.tsx
  modified:
    - src/ui/shell/Shell.tsx
    - src/ui/stock/EcranStock.tsx
    - src/ui/stock/ListeLots.tsx
    - src/ui/tableau/ListeProgressive.tsx
    - src/ui/tableau/StockParEspeceCarte.tsx
    - src/ui/tableau/CeQuiVieillitCarte.tsx
    - src/ui/tableau/SousLeSeuilCarte.tsx

key-decisions:
  - "`useEtatGarde` ne prend qu'une valeur, pas une fonction : l'écriture en mémoire reste hors du rendu"
  - "Un repli refermé puis rouvert garde son nombre de lignes (il repartait de dix)"

requirements-completed: [FIN-02, FIN-03]

duration: 4min
completed: 2026-12-30
---

# Phase 10 Plan 07 : Mémoire d'écran et états du Stock

**Au retour, le tableau de bord et le Stock retrouvent listes dépliées, nombre de lignes et recherche, sans rien écrire dans le navigateur.**

## Performance

- **Durée :** environ 4 min
- **Fin :** 2026-12-30T03:27Z
- **Tâches :** 2
- **Fichiers :** 13 (tests compris)

## Accomplishments

- `MemoireEcrans` entoure l'écran dans le Shell, au-dessus de la `FrontiereErreur` ; les valeurs sont là dès le premier rendu, avant que la hauteur soit écrite (testé par le journal des écritures de `scrollTop`).
- Stock : un seul état gardé `{ arrivee, requete, limite }`. Une arrivée par un visuel repart d'un écran neuf, et Précédent puis Suivant ne ramènent pas l'ancienne recherche. `arriveeVue` a disparu.
- Stock : « Afficher plus », grammes par `formaterGrammes`, et « Effacer les filtres » (recherche sans résultat) rend le focus au champ de recherche.

## Task Commits

1. **Tâche 1 : mémoire d'écran et tableau de bord**
   - `11d77e5` test(10-07) : en échec avant le code (3 tests et le fichier `memoireEcrans.test.tsx`)
   - `ad9d1f2` feat(10-07)
2. **Tâche 2 : le Stock**
   - `a47aeb1` test(10-07) : 5 tests en échec avant le code
   - `586feb3` feat(10-07)

## Vérifications

- `npx vitest run src/ui/stock/EcranStock.test.tsx src/ui/tableau src/ui/navigation src/ui/shell src/ui/espece` : 21 fichiers, 267 tests, tous passés.
- `npm run typecheck` : aucune erreur.
- `npx eslint src/ui/stock src/ui/tableau src/ui/navigation src/ui/shell` : 0 erreur, 2 avertissements de complexité hors de ce plan (`FicheLotVue.tsx`, `PanneauGeste.tsx`).
- `npx prettier --check` : conforme.
- Critères `grep` : conformes (« Voir tout » n'apparaît que dans `BlocsFicheLot.tsx`).
- Suite complète non lancée.

## Deviations from Plan

None - plan executed exactly as written.

Les tests existants qui citaient « Afficher 100 de plus » disent « Afficher plus » ; aucun test retiré ni affaibli.

## Issues Encountered

None.

## Known Stubs

Aucun.

## Limites connues

- Le filtre du Stock est commun à toute l'app, pas propre à une entrée d'historique. Un Précédent lointain peut rendre une hauteur sur une liste filtrée autrement ; le navigateur la rogne.
- La mémoire d'écran n'est pas vidée quand la base change (relecture, restauration) : recherche et listes dépliées restent.

## À contrôler à l'écran (jsdom ne met rien en page)

- Tableau de bord : déplier « sans durée » et « Afficher plus », descendre, ouvrir une fiche espèce, Précédent : même hauteur, rien de rogné.
- Stock : chercher, « Afficher plus », descendre, aller à l'Aide, Précédent : même recherche, même hauteur.
- Recherche sans résultat puis « Effacer les filtres » : contour de focus visible sur le champ.
- Les mêmes retours dans l'iframe de claude.ai.

## Self-Check: PASSED

- `src/ui/navigation/memoireEcrans.tsx` et `memoireEcrans.test.tsx` présents.
- Commits `11d77e5`, `ad9d1f2`, `a47aeb1`, `586feb3` présents dans l'historique.

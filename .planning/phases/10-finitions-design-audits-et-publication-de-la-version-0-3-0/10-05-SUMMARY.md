---
phase: 10-finitions-design-audits-et-publication-de-la-version-0-3-0
plan: 05
subsystem: ui
tags: [defilement, history, zustand, navigation]

requires:
  - phase: 10-02
    provides: titre d'écran focalisable dans le Shell
provides:
  - useDefilement, seul endroit de src/ui qui écrit la hauteur de page
affects: [10-07, 10-08]

tech-stack:
  added: []
  patterns:
    - "Abonnement synchrone au store pour lire l'écran quitté avant le rendu"

key-files:
  created:
    - src/ui/navigation/defilement.ts
    - src/ui/navigation/defilement.test.tsx
  modified:
    - src/ui/shell/Shell.tsx
    - src/ui/espece/EcranEspece.tsx
    - src/ui/tableau/tableauVersStock.test.tsx

key-decisions:
  - "Mémoire des hauteurs dans un objet pur (creerSuivi, choisirCible) ; le hook fait seul les lectures et les écritures"
  - "Si history.state ne se lit pas, aucun replaceState : l'état existant ne peut pas être écrasé"

requirements-completed: [FIN-02]

duration: 10min
completed: 2026-12-30
---

# Phase 10 Plan 05 : défilement entre les écrans

**Une nouvelle page s'ouvre en tête, Précédent et Suivant rendent la hauteur laissée, et un seul fichier règle la hauteur de page.**

## Commits

| Tâche | Commit | Sujet |
|---|---|---|
| 1 (tests en échec) | 6cd5835 | test(10-05): le défilement entre les écrans, tests en échec |
| 1 (module et Shell) | 4a22a40 | feat(10-05): hauteur de page réglée en un seul endroit |
| 2 | 7f0a502 | refactor(10-05): la fiche espèce ne règle plus la hauteur de page |
| retouche | a6bdccc | refactor(10-05): le Shell ne suit que le statut de la base |

## Vérifications

- Tests en échec avant le module : 15 sur 18 (les 3 autres sont des tests Shell qui passaient déjà).
- `npx vitest run src/ui/navigation src/ui/shell src/ui/espece src/ui/tableau` : 19 fichiers, 237 tests passés.
- `npx vitest run src/ui` après la dernière retouche : 46 fichiers, 549 tests passés.
- `npm run typecheck` : code 0. Prettier : conforme.
- eslint : 0 erreur. 3 avertissements de complexité dans `ChampAttribut.tsx`, `EcranEspece.tsx` et `PanneauEspece.tsx` (hors de ce plan, sauf le retrait d'un effet dans `EcranEspece`).
- `grep -c "useDefilement()" src/ui/shell/Shell.tsx` : 1.
- Aucun `addEventListener('scroll'` ni `scrollTo(` dans `src/ui`.
- `scrollTop` hors tests : `src/ui/navigation/defilement.ts` seulement.

## Écarts au plan

Aucun écart au mécanisme : le code ne l'a contredit nulle part.

- Le commit 4a22a40 pris seul laisse un test en échec (« 0 est écrit avant le focus ») : l'ancien effet d'`EcranEspece`, retiré au commit suivant, écrivait un second 0.
- a6bdccc : le Shell s'abonnait à tout l'état de la base ; il ne suit plus que son statut.
- Le test « écran espèce ouvert en modification » force la permission d'écriture dans le store : sans elle les champs sont désactivés et aucun ne prend le focus.

## À contrôler à l'écran (jsdom ne met rien en page)

- Les hauteurs réelles au retour : tableau de bord, Stock, « Retour à la liste » à moins de 1100 px.
- Le rognage quand un écran court remplace un long, puis Précédent.
- « Renseigner » : champ focalisé visible en haut de la fiche espèce.
- Ouvrir et fermer un lot à 1100 px et plus : la page ne bouge pas.
- Le tout dans l'iframe de claude.ai.
- Les listes dépliées et la recherche reviennent au plan 10-07 : d'ici là, la hauteur rendue peut être rognée par une liste repliée. Si 10-07 rétablit un état par un `useEffect` (et non au premier rendu), la hauteur sera posée avant le contenu : à vérifier.

## Limites connues

Lues dans le code, non testées. Dans les deux cas l'app marche, et la hauteur peut être fausse ou en tête.

- Une entrée dont l'adresse change sans changer le store (adresse vide puis `#reception`) reste sans marque : un Précédent ou Suivant vers elle mène en tête.
- Un saut de plusieurs entrées d'un coup vers la même adresse (menu long du bouton Précédent) n'émet pas `hashchange` : la hauteur n'est pas rendue.

## Known Stubs

Aucun.

## Self-Check: PASSED

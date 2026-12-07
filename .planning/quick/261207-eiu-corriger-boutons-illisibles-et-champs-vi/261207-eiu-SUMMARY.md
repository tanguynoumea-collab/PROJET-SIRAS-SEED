---
phase: quick-261207-eiu
plan: 01
subsystem: ui/reception
tags: [css, theme-sombre, validation, accessibilite]
requires: []
provides:
  - ".btn-secondaire et son état :disabled dans le socle base.css"
  - "Mode sansLecture de EcranValidation (saisie manuelle, lecture impossible, aucun indice)"
affects: [03-09 recette, 03-D6]
key-files:
  modified:
    - src/ui/theme/base.css
    - src/ui/reception/reception.css
    - src/ui/reception/validation.css
    - src/ui/reception/EcranValidation.tsx
    - src/ui/reception/ChampFiche.tsx
    - src/ui/reception/PhotoZoom.tsx
    - src/ui/reception/EcranValidation.test.tsx
    - src/ui/reception/EcranReception.test.tsx
decisions:
  - "Sans lecture, un avertissement de contrôle garde l'ocre et son message : il vient des contrôles, pas de la lecture (décision de l'orchestrateur)."
metrics:
  completed: 2026-12-07
  tasks: 2
  tests: 549
---

# Quick 261207-eiu : boutons lisibles et champs neutres sans lecture

Chaque bouton de la réception porte désormais une classe du design (`btn`, `btn-secondaire`), et une fiche saisie à la main ou dont la lecture a échoué n'affiche plus ni compteur, ni pli « champs sûrs », ni bulle ocre.

## Tâche 1 : classes de bouton (526d0f9)

- `.btn-secondaire` et `.btn:disabled, .btn-secondaire:disabled` déplacés de `reception.css` vers `base.css` (déclarations identiques, aucun changement visuel pour Stock et file).
- `validation.css` : suppression des règles descendantes qui stylaient des boutons sans classe (couleurs de fond et de texte venant du navigateur, illisibles en sombre) ; mise en page conservée.
- `EcranValidation`, `ChampFiche`, `PhotoZoom` : tous les `<button>` classés (`btn validation-valider` pour « Valider et ajouter au stock », `btn-secondaire` pour les autres).
- Tests : un test « classe de bouton » dans `EcranValidation.test.tsx` (fiche lue, confirmation de rejet, lecture impossible, « Relire », introuvable, enregistrée) et un dans `EcranReception.test.tsx` (file remplie et vide).

## Tâche 2 : mode sans lecture (9e167c9, 850554b)

- `sansLecture = manuelle || erreurLecture || indices === undefined`. Il neutralise `douteux`, le compteur « N champs à vérifier », le pli `<details>` et la bulle ocre. Tous les champs restent dépliés.
- `ChampFiche` inchangé : seuls les champs portant un problème de contrôle sont mis en évidence.
- Fiche lue par Claude : comportement inchangé (test existant intact).
- Tests pour les deux cas (lecture impossible, saisie manuelle) ; 850554b corrige le typage du test.

## Point de recette 03-09

Sans lecture, un avertissement de contrôle (gravité `avertissement`) reste en ocre avec son message. Il vient des contrôles et non de la lecture ; seuls les champs en erreur passent en rouge. À garder en tête pour 03-D6.

## Deviations from Plan

Aucune dans le code. Le contrôle visuel (`npm run dev`, thème sombre) n'a pas été fait par l'exécutant : il est assuré par l'orchestrateur.

## Portail

`npm run typecheck`, `lint` (ESLint, Prettier, verifier-tokens), `test` (60 fichiers, 549 tests) et `build` (avec verifier-dist) : tous verts.

## Known Stubs

Aucun.

## Self-Check: PASSED

Commits 526d0f9, 9e167c9, 850554b présents.

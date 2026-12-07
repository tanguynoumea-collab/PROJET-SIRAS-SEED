---
phase: 03-reception-par-photo
plan: 01
subsystem: domaine
tags: [controles, rapprochement, masses, dates, numero-lot, fast-check, vitest]

requires:
  - phase: 01-noyau-xlsx
    provides: proposerNumeroLot, analyserNumeroLot, semaineIso, ENTETES_STOCK, normaliserTexte
provides:
  - contrat SaisieFiche / ContexteControle / Probleme / ResultatControle (src/domaine/controles/types.ts)
  - rapprocher, preparerListe, rapprocherLieu (listes du classeur, candidats, jamais de choix silencieux)
  - analyserMasse, controlerMasses (kg vers g exact)
  - analyserDateFiche, verifierDateReception, verifierDateSuivi (horloge injectée)
  - controlerNumeroLot (lu, sinon proposé)
  - controlerFiche (agrégat partagé lecture et saisie manuelle)
affects: [03-04, 03-05, 03-06, 03-08]

tech-stack:
  added: []
  patterns:
    - "Modules purs sans Date.now() : l'horloge vient de ContexteControle.aujourdhui"
    - "Un résultat de contrôle = valeurs typées + problèmes nommés (code, gravité, message, action)"

key-files:
  created:
    - src/domaine/controles/types.ts
    - src/domaine/controles/rapprocher.ts
    - src/domaine/controles/masses.ts
    - src/domaine/controles/datesFiche.ts
    - src/domaine/controles/numeroLotFiche.ts
    - src/domaine/controles/controlerFiche.ts
    - src/domaine/controles/rapprocher.test.ts
    - src/domaine/controles/masses.test.ts
    - src/domaine/controles/datesFiche.test.ts
    - src/domaine/controles/numeroLotFiche.test.ts
    - src/domaine/controles/controlerFiche.test.ts
  modified:
    - QUESTIONS_UTILISATRICE.md

key-decisions:
  - "Une case de lieu seule (commune ou site) ne donne jamais un rapprochement exact quand l'autre est remplie : elle est proposée (score plafonné à 0,9)"
  - "Une masse triée à 0 est admise par analyserMasse (avertissement stock_inconnu), une masse brute nulle est refusée"
  - "Numéro absent ou origine 'propose' : le numéro proposé devient le numéro retenu ; numéro illisible : numéro nul, proposition et action « Utiliser … »"

patterns-established:
  - "Rapprochement : exact seulement si score >= 0,95 et écart >= 0,1 avec le suivant"

requirements-completed: []
requirements-covered: [RECEP-03, RECEP-07]

duration: 25min
completed: 2026-12-07
---

# Phase 3 Plan 01 : Contrôles de réception Summary

**Contrôles métier purs de la réception (rapprochement des listes, masses kg vers g, dates, numéro de lot lu sinon proposé) agrégés dans `controlerFiche`, partagé par la lecture Claude et la saisie manuelle.**

## Performance

- **Duration:** 25 min
- **Tasks:** 2
- **Files modified:** 12 (11 créés, 1 modifié)
- **Tests ajoutés :** 53 (326 au total dans le dépôt)

## Accomplishments

- `rapprocher` : normalisation, repli des confusions 0/O, 1/I/l, 5/S sur les codes, Damerau-Levenshtein écrit à la main, 5 candidats au plus de score >= 0,6.
- `analyserMasse` : conversion par chaîne, `1.005 kg` vaut 1005 g exactement, unité obligatoire, `1.250 g` signalé à vérifier ; propriété fast-check sur n grammes.
- `controlerNumeroLot` : format AASSII, cohérence avec la semaine ISO (avertissement année civile), doublon base et file, rangs consécutifs pour deux fiches de la même semaine.
- `controlerFiche` : valeurs limitées aux en-têtes des colonnes de saisie (propriété fast-check), jamais A, C, K, Q, R, ni nombre de sacs ni lieu de stockage.

## Task Commits

1. **Tâche 1 : contrat, rapprochement, masses et dates** - `83b9f76` (feat)
2. **Tâche 2 : numéro de lot lu sinon proposé et controlerFiche** - `3d87872` (feat)

**Plan metadata :** commit `docs(03-01)` à suivre.

## Écart A2 de la phase 1 levé

`controlerNumeroLot` est le premier appelant de `proposerNumeroLot` : la fonction n'était plus orpheline.

## Hypothèse en attente de l'utilisatrice

Lieu de collecte : l'app écrit « Commune (site) » hors liste, la commune seule si le site est vide. Question 23 ajoutée à `QUESTIONS_UTILISATRICE.md` ; la question 13 est corrigée (la masse brute a sa colonne).

## Deviations from Plan

### Auto-fixed / précisions

**1. [Rule 1 - Cohérence] Masse triée à 0**
- **Problème :** le plan demande « '0' → erreur » pour `analyserMasse` et « triée = 0 → avertissement » pour `controlerMasses`, deux règles incompatibles sur la même valeur.
- **Fix :** zéro refusé pour la masse brute seulement ; zéro admis pour la masse triée (avertissement `stock_inconnu`).
- **Commit :** 83b9f76

**2. Signatures élargies, sans changer le contrat de `types.ts`**
- `analyserMasse(brut, unite, champ = 'masseBrute')` et `analyserDateFiche(brut, champ = 'dateReception')` prennent un champ optionnel pour porter le bon `champ` dans les problèmes.
- La plausibilité des dates est séparée en `verifierDateReception` et `verifierDateSuivi` (elles ont besoin de l'horloge et de la réception) ; `analyserDateFiche` ne fait que lire et valider le calendrier.
- Une unité écrite dans le texte (« 1250 g ») est reprise quand aucune case n'est cochée.

**3. Plafond des cases seules du lieu** (voir décisions) : ajout non prévu, pour respecter « jamais de choix silencieux ».

Aucune autre déviation. Portail : `npm run typecheck`, `npm run lint`, `npm test` (326 tests), `npm run build` tous verts.

## Manual items

Le plan ne contient aucun bloc `<manual-items>`.

## Known Stubs

Aucun.

## Self-Check: PASSED

Fichiers des 6 modules et 5 fichiers de tests présents ; commits `83b9f76` et `3d87872` présents.

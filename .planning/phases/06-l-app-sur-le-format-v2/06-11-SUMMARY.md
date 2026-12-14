---
phase: 06-l-app-sur-le-format-v2
plan: 11
subsystem: store/ui (Sorties)
tags: [format-v2, mouvements, sorties, formulaire, historique]
requires: [controlerMouvement (06-04), enregistrerMouvement (06-08), etat.vue et PastilleStatut (06-06)]
provides: [sortiesStore sur le mouvement typé, formulaire Nouveau mouvement, Derniers mouvements]
affects: [06-13, 06-14]
key-files:
  modified:
    - src/store/sortiesStore.ts
    - src/store/sortiesStore.test.ts
    - src/ui/sorties/EcranSorties.tsx
    - src/ui/sorties/FormulaireSortie.tsx
    - src/ui/sorties/ChampLot.tsx
    - src/ui/sorties/HistoriqueSorties.tsx
    - src/ui/sorties/BoutonAnnulerSortie.tsx
    - src/ui/sorties/sorties.css
    - src/ui/sorties/EcranSorties.test.tsx
    - src/ui/sorties/HistoriqueSorties.test.tsx
    - src/ui/shell/Shell.test.tsx
  deleted:
    - src/base/enregistrerSortie.ts
    - src/base/enregistrerSortie.test.ts
decisions:
  - "Les refus par statut (champ 'type') et de brut s'affichent près du champ Lot, en role alert."
  - "Le bouton Enregistrer porte toujours sa raison écrite à côté quand il est désactivé."
  - "BoutonAnnulerSortie garde l'ancienne prop ligneSortie en alias de ligneMouvement, le temps que FicheLotVue (06-07) quitte le format 1."
metrics:
  tasks: 3
  completed: 2026-12-14
---

# Phase 6 Plan 11 : Sorties sur le mouvement typé

Le sous-système Sorties passe sur le v2 : formulaire « Nouveau mouvement » à type (Type en premier, champs commandés par lui), contrôle par `controlerMouvement` sur la vue calculée, écriture par `enregistrerMouvement`, champ Lot par identifiant avec pastille et restant (DR1-M2), case « Sortie de brut (exception) » pour un lot À trier, refus parlants, « Derniers mouvements » avec annulation.

## Commits
- be446d7 : store des Sorties sur le mouvement typé (30 tests)
- f577391 : formulaire Nouveau mouvement, ChampLot, EcranSorties, Shell.test
- 7889d2c : Derniers mouvements, mouvements non rattachés, annulation

## Retrait d'enregistrerSortie
`enregistrerSortie.ts` et son test sont supprimés : plus aucun importeur, et leurs scénarios (verrou, repli, base modifiée, accusés perdus, annulation) sont portés par `enregistrerMouvement.test.ts` (06-08, 31 tests). La suppression est partie dans le commit e2dba48 d'un exécuteur parallèle (06-07), l'index git étant partagé.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocage] Prop de BoutonAnnulerSortie**
- **Issue :** `FicheLotVue.tsx` (06-07, en parallèle, encore au format 1) passe `ligneSortie` ; renommer la prop seule aurait cassé le typecheck.
- **Fix :** `ligneMouvement` est la prop du plan, `ligneSortie` reste en alias facultatif. À retirer quand FicheLotVue n'importe plus le bouton (06-07 le prévoit).
- **Fichier :** src/ui/sorties/BoutonAnnulerSortie.tsx

**2. [Rule 2 - Raison du bouton] Ligne de raison sous « Enregistrer le mouvement »**
- Le plan impose qu'un bouton désactivé ne soit jamais muet : ajout d'un paragraphe (permission refusée, base à relire, « Complétez les champs signalés ci-dessus. »).

## Écarts mineurs d'interprétation
- Le motif est vidé quand le Type change (le motif d'une élimination est une valeur de liste, celui d'un ajustement un texte libre).
- Historique trié par ligne décroissante côté écran (la vue trie par date).
- Bouton d'annulation absent pour un mouvement non rattaché.

## Résultats
Gate complet vert : typecheck, lint (eslint, prettier, tokens), `npm test` (124 fichiers, 1296 tests), `npm run build` (dist propre).
Recette manuelle 06-D5 (types, sortie de brut, refus, ajustement depuis la fiche, annulation) : non faite, à passer sur `npm run dev` ; le lien « Corriger la masse » dépend de 06-07.

## Known Stubs
Aucun.

## Self-Check: PASSED

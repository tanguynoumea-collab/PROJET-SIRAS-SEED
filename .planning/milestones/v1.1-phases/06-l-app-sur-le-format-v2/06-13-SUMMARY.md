---
phase: 06-l-app-sur-le-format-v2
plan: 13
subsystem: etat-de-base
tags: [zustand, bandeau-format-2, compteurs, format_ancien]
requires: ["06-07", "06-10", "06-11"]
provides:
  - "EtatBase.pret = { base, vue, bandeauFormat2 } (modèle unique)"
  - "Bandeau D-16 de première ouverture en format 2"
  - "Erreur format_ancien sans action de relecture"
affects: [06-14]
key-files:
  modified:
    - src/store/baseStore.ts
    - src/ui/shell/EtatBase.tsx
    - src/ui/shell/Rail.tsx
    - src/ui/reglages/BoutonRelire.tsx
    - src/ui/reglages/Secours.tsx
    - src/ui/stock/EcranStock.tsx
    - src/ui/stock/FicheLotVue.tsx
    - src/ui/sorties/EcranSorties.tsx
    - src/ui/stock/baseDeTestV2.ts
  created:
    - src/ui/shell/EtatBase.test.tsx
decisions:
  - "calculer(base) lève ErreurDepot('format_ancien') si classeurV2 est absent : jamais d'état pret sans vue (garde défensive, retirée en 06-14)."
  - "Le bandeau D-16 ne se masque pas au clic sur un lien : seul « Compris » le ferme et écrit formatV2Vu."
metrics:
  tasks: 3
  completed: 2026-12-14
---

# Phase 6 Plan 13 : état de base à modèle unique Summary

L'état de base ne porte plus que la base chargée, sa vue v2 et le drapeau du bandeau : l'index, les anomalies et la bienvenue du format 1 ont disparu, le bandeau « Votre base est au format 2 : N lots » (D-16) mène au Stock filtré, et les compteurs lisent enfin la vue.

## Commits

- c936e6f feat(06-13) : état de base à modèle unique
- f2aed14 feat(06-13) : bandeau format 2, erreur format_ancien, compteurs
- 520bf86 refactor(06-13) : consommateurs sans repli v1


## Réalisé

- `baseStore` : `pret = { base, vue, bandeauFormat2 }` ; `remplacer` rattrape l'ErreurDepot et pose l'état d'erreur ; `lirePreferences` ne rend plus que `formatV2Vu` ; `masquerBienvenue` supprimé.
- `EtatBase` : bandeau D-16 (liens « N lot(s) à trier » et « N lot(s) à masse inconnue », « Compris »), erreur `format_ancien` sans Réessayer, Relire la base ni Réparer.
- Compteur de l'en-tête et du rail : `vue.lots.length` (constat de l'orchestrateur « 0 lots » corrigé, couvert par un test Shell sur l'état v2 : 12 lots attendus, jamais 0). Rail : « Base : 12 lots · format 2 ».
- Secours : « Votre base actuelle : N lots, M mouvements. » depuis la vue ; plus de `format` ni de repli `classeur`.
- EcranStock, FicheLotVue, EcranSorties : branches « pas de vue » supprimées ; EcranStock affiche le message D-09 seul pour `format_ancien`.

## Tests retirés ou remplacés (justifications)

- baseStore : « démarre avec index, anomalies et bienvenue », « bienvenue déjà vue », « masquerBienvenue écrit la préférence », « masquerBienvenue : erreur db silencieuse » : concernaient le modèle v1 supprimé ; remplacés par format_ancien (dépôt et garde défensive) et par la vue v2.
- baseStore : « base v1 : vue nulle » : cas impossible désormais.
- Shell.test « bienvenue : message et Compris » : remplacé par EtatBase.test (bandeau format 2) et un test de compteur.
- FicheLotVue.test et EcranSorties.test « base au format 1 : message de transition » : ne vérifiaient que la branche morte ; le message D-09 est couvert par EcranStock.test et EtatBase.test.

## Écarts au plan

- [Rule 3] `baseStore.test.ts` : la base commune du test porte maintenant `classeurV2` et les octets v2 (le dépôt réel refuse le format 1 depuis 06-12).
- [Rule 3] `Secours.test.tsx` et `VersionsBase.test.tsx` (hors liste du plan) : états passés sur `vue` et `classeurV2` (plus d'index ni de bienvenue).
- `src/ui/stock/baseDeTest.ts` (fabrique v1, utilisée par d'autres tests) garde un champ `bienvenue` : hors périmètre, à retirer avec la fabrique en 06-14.
- Les erreurs de syntaxe passagères de `tests/reel/signature-excel.test.ts` (plan 06-12 en parallèle) ont brièvement masqué le typecheck ; hors de ce plan.

## Known Stubs

Aucun.

## Self-Check: PASSED

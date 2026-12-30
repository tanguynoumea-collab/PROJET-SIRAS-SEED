---
phase: 08-calculs-tableau-de-bord-et-alertes
plan: 11
subsystem: ui
tags: [tableau-de-bord, navigation, frontiere-erreur, react, vitest]

requires:
  - phase: 08-06
    provides: "filtrerStock, ouvrirLot, BaseIndisponible"
  - phase: 08-08
    provides: "StockParEspeceCarte"
  - phase: 08-09
    provides: "SousLeSeuilCarte, CeQuiVieillitCarte, ACompleterCarte"
  - phase: 08-10
    provides: "useSynthese, BandeauAlertes"
provides:
  - "Écran « Tableau de bord » (#tableau) : rail après Stock, cinquième onglet « Tableau »"
  - "FrontiereErreur avec repli : une carte en échec ne prend que sa place"
  - "Test du parcours visuel, Stock filtré, Précédent"
affects: [fiche espèce (phase 9), finitions (phase 10)]

tech-stack:
  added: []
  patterns:
    - "Emplacement : carte en échec au calcul ou au rendu, même message, les autres restent"

key-files:
  created:
    - src/ui/tableau/EcranTableau.tsx
    - src/ui/tableau/EcranTableau.test.tsx
    - src/ui/tableau/tableauVersStock.test.tsx
    - src/ui/tableau/tableau.css
  modified:
    - src/store/uiStore.ts
    - src/store/uiStore.test.ts
    - src/ui/shell/Rail.tsx
    - src/ui/shell/Shell.tsx
    - src/ui/shell/Shell.test.tsx
    - src/ui/shell/EmplacementAVenir.tsx
    - src/ui/shell/FrontiereErreur.tsx
    - src/ui/shell/FrontiereErreur.test.tsx
    - src/ui/theme/base.css

key-decisions:
  - "Le bandeau en échec au rendu affiche la même carte d'échec, titrée « Alertes »"

requirements-completed: [TDB-01, TDB-02, TDB-03, TDB-04, ALR-01, ALR-02, ALR-03]

duration: 12min
completed: 2026-12-30
---

# Phase 8 Plan 11 : écran Tableau de bord, résumé

**Le tableau de bord s'ouvre depuis le menu et l'onglet « Tableau », tient dans tous ses états, et chaque visuel ouvre le Stock filtré avec le même nombre, Précédent ramenant au tableau de bord.**

## Performance

- **Durée :** environ 12 min, dont 6 min de suite complète
- **Tâches :** 3 sur 3
- **Fichiers :** 4 créés, 9 modifiés

## Commits

| Tâche | Commit | Sujet |
|---|---|---|
| 1 (RED) | `a465232` | adresse du tableau de bord et repli de frontière |
| 1 (GREEN) | `d8ebf27` | tableau de bord dans la navigation et repli par carte |
| 2 (RED) | `eeafbdf` | écran tableau de bord et ses états, en échec |
| 2 (GREEN) | `7c98656` | écran tableau de bord et ses états |
| 3 | `5dc2ff8` | parcours visuel vers Stock puis Précédent |

## Gate de la phase

| Commande | Résultat |
|---|---|
| `npm run typecheck` | code 0 |
| `npm run lint` | code 0 : 0 erreur, 35 avertissements de complexité, Prettier et tokens conformes |
| `npx vitest run` | code 0 : 166 fichiers, 1 805 tests réussis, 356 s |
| `npm run build` | code 0 : « dist/ propre : aucun factice, aucune sourcemap, aucune ressource externe » |

- **Poids de `dist/` :** 1 225 148 octets. JS principal 707 Ko (212 Ko gzip), lecture xlsx 488 Ko (160 Ko gzip), CSS 29 Ko. Vite signale un morceau de plus de 500 Ko, sans échec.
- `signature.v020.test.ts` et `reference-synthese.test.ts` font partie de la suite verte.
- `git diff --stat main -- package.json package-lock.json` : vide.
- Autres critères `grep` des trois tâches : respectés.
- `.champ-recherche` et `.btn-discret` : présents dans l'unique CSS du build, donc chargés aussi à l'ouverture directe de `#tableau` (le Shell importe `EcranStock` statiquement).

## Écarts au plan

- Tests du rail et des cinq onglets placés dans `Shell.test.tsx`, avec la tâche 2.
- La tâche 3 ne porte que des tests : ses 33 cas sont passés au premier lancement, aucun code n'a été corrigé. Seul le typecheck a repris un nom de type faux dans le test (`Attribut`).
- Signature des commits : `Co-Authored-By: Claude Sonnet 5.6`, le modèle qui a exécuté, au lieu de « Claude Opus 5.6 ».

## Points à surveiller

- Écran non vérifié à l'œil (pas de serveur de dev) : 1280 px et 375 px, deux thèmes, premier jour, cinq onglets.
- Si l'écran Stock est un jour chargé à la demande, `.champ-recherche` et `.btn-discret` devront passer dans `base.css`.
- Une carte qui a levé au rendu reste en échec jusqu'à ce qu'on quitte l'écran, même si la base est relue.
- Base en erreur : le bandeau du Shell et la carte de l'écran disent tous deux la raison, comme sur le Stock (M13, phase 10).
- `npx tsx scripts/recette/verifier-synthese.ts` n'a pas été lancé : l'orchestrateur le relance depuis le dépôt principal.

## Stubs connus

Aucun.

## Self-Check: PASSED

Les 4 fichiers créés et les 5 commits sont présents.

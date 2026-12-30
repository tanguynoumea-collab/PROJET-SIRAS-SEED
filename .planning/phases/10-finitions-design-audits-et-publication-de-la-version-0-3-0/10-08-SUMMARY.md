---
phase: 10-finitions-design-audits-et-publication-de-la-version-0-3-0
plan: 08
subsystem: ui
tags: [aide, vocabulaire, plan-de-design, vitest]

requires:
  - phase: 10 (plans 03, 06, 07)
    provides: vocabulaire d'annulation, fiche du lot complète, mémoire d'écran
provides:
  - "17 sections d'aide, dont « Voir l'état du stock » et « Renseigner une espèce »"
  - "Garde des libellés cités par l'Aide contre les écrans rendus par le Shell"
  - "Vocabulaire 15.9 et 16.11 du plan de design complété"
affects: [revue de design, audits, publication]

tech-stack:
  added: []
  patterns:
    - "Un libellé cité par l'Aide est retrouvé sur l'écran rendu, section par section"

key-files:
  created:
    - src/ui/aide/libellesCites.test.tsx
  modified:
    - src/ui/aide/contenuAide.ts
    - src/ui/aide/EcranAide.test.tsx
    - docs/design/DESIGN_PLAN.md

key-decisions:
  - "Chaque section de l'Aide n'est comparée qu'à ses propres écrans, et une citation doit égaler un libellé entier"

requirements-completed: [FIN-01, FIN-02, FIN-03]

duration: 8min
completed: 2026-12-30
---

# Phase 10 Plan 08 : Aide à jour et fermeture du code de la phase

**L'Aide explique le tableau de bord et la fiche espèce, ne cite plus « Annuler cette sortie », et un test échoue si elle cite un libellé absent de l'écran.**

## Accomplissements

- Deux sections après « Retrouver un lot » : « Voir l'état du stock » et « Renseigner une espèce ».
- « Corriger une sortie » et « Bon à savoir » : « Annuler » puis « Confirmer l'annulation », dans « Derniers mouvements ».
- Plan de design : libellés manquants ajoutés aux sections 15.9 et 16.11, sans rien réécrire.

## Commits

1. **Tâche 1 :** `ecd2d1e` (test, rouge : 5 échecs sur 9), `eeced45` (feat)
2. **Tâche 2 :** `af490f7` (docs(arthemis), `DESIGN_PLAN.md` seul)
3. **Tâche 3 :** aucun commit, les contrôles n'ont rien demandé à corriger

## Vérifications (résultats réels)

- `npx vitest run src/ui/aide` : 2 fichiers, 9 tests réussis.
- `npm run typecheck` : code 0.
- `npm run lint` : 0 erreur, 38 avertissements de complexité ; Prettier conforme ; tokens conformes.
- `npm run build` : code 0, `dist/` propre. Avertissement de Vite : deux chunks, dont un de plus de 500 ko (742 ko).
- `grep` de « Annuler cette sortie » hors tests : rien.
- Suite complète : `suite.mjs` au premier essai, 191 fichiers, 2204 tests réussis sur 2204, 0 échec, 220 s. Le gate (SOC-01 à SOC-03) reste à l'orchestrateur.

## Contrôle final (D-06, D-17, D-27 à D-30)

- **D-28 :** nombre de `it(` par fichier de test comparé à `f7a00ce` : aucune baisse, aucune ligne `it(` retirée.
- **D-06, D-17, D-27 :** `git diff --stat f7a00ce` vide sur `src/base`, `controlesLot.ts`, `tokens.css`, `package.json`, `package-lock.json`. « Retour à la liste » garde son écart (`.fiche > .btn { gap: var(--esp-2) }`).
- **D-29 :** sur les commits portant un numéro de plan, aucun fichier touché par deux plans d'une même vague.
- **D-30 :** `verifier-tokens` passe ; aucun nouveau token ni dépendance. `src/ui/theme/base.css` a changé de deux lignes (`z-index` de la barre d'onglets), sans token.

## Écarts au plan

Aucun écart de comportement. Précisions de rédaction :

- « Voir l'état du stock » cite aussi « Tableau », le nom de l'onglet sur téléphone.
- Les nombres du bandeau des alertes mènent à leur carte, pas aux lots : l'Aide ne dit « mène aux lots » que des sachets et des liens qui comptent des lots.

## Known Stubs

Aucun.

## Contrôles laissés à l'orchestrateur

1. Suite complète des tests et gate (SOC-01 à SOC-03).
2. Écran à 1280 et 375 px, thèmes clair et sombre : fiche d'un lot complet, d'un lot fusionné, d'un lot sans renseignement ; remarque longue ; panneau ouvert sous l'étiquette ; aucun débordement.
3. Défilement réel, aux deux largeurs : tableau (listes dépliées, en bas) → Stock → Précédent ; tableau → fiche espèce → Précédent ; Stock → lot → « Retour à la liste » ; Précédent rapide deux fois ; « Renseigner » laisse le champ visible ; bandeau des alertes vers sa carte ; Réglages, dont une partie arrive après l'affichage.
4. À 1280 px, ouvrir et fermer un lot en bas de la liste : elle ne bouge pas.
5. Clavier réel : Entrée dans chaque panneau, maintenue puis pressée deux fois ; fusion avec une puis plusieurs propositions ; annulation d'une clôture ; contour de focus des lignes du Stock ; « Compris » dans les deux bandeaux.
6. Base à l'ancien format : en-tête, Réception, Sorties, Stock.
7. Dans l'iframe de claude.ai, à la publication : navigation, Précédent, aucune erreur en console.
8. Revue de design (UX-01 à UX-03), audits (AUD-01 à AUD-03, avec les points reportés de la phase 9), publication (PUB-01 à PUB-05).

À ajouter au point 2 : écran Aide à 375 px (deux sections neuves, rien n'a été vu à l'écran pour ce plan).

## Self-Check: PASSED
Fichiers et commits retrouvés.

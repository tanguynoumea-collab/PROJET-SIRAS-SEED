---
phase: 04-sorties-et-livraison
verified: 2026-12-07T22:00:00Z
status: passed
score: 4/4 critères vérifiés
human_verification:
  - test: "04-D4 : republication sur l'artifact principal de Tanguy (go_publication ARTHEMIS), retrait de l'annexe"
    expected: "Pointeur au même seq avant et après, annexe retirée, photo du lot d'essai affichée, écrans Sorties et Aide présents"
    why_human: "Geste sur un compte (publication), en attente du go de Tanguy"
  - test: "04-D6 : relevé de quota Pro"
    expected: "Relevés transmis par Tanguy"
    why_human: "Mesure sur compte réel, non transmise (blocks none, non bloquant)"
---

# Phase 4 : Sorties et livraison. Rapport de vérification

**Objectif :** l'utilisatrice enregistre ses sorties, et peut réinstaller, mettre à jour et utiliser l'app seule grâce au dépôt et au guide.
**Statut :** human_needed (tout est vérifié, reste le geste de publication 04-D4)
**Re-vérification :** non, vérification initiale

## Vérités observables

| # | Vérité (critère ROADMAP) | Statut | Preuves |
|---|---|---|---|
| 1 | Saisie d'une sortie, « stock insuffisant » distinct de « stock inconnu », ligne TabSorties visible dans l'historique du lot | VERIFIE | `src/domaine/sorties/controlerSortie.ts`, `src/base/enregistrerSortie.ts`, `src/ui/sorties/`; 683 tests verts; 04-D2 passed sur le second compte (sortie, refus, annulation, export vérifié) ; fiche du lot vérifiée à l'écran par l'orchestrateur |
| 2 | Installation par Claude Code depuis le dépôt public sans données, sur son compte, propriétaire | VERIFIE | `INSTALLATION.md`, `publication/A_PUBLIER.json`, `publication/app`; 04-D1 passed ; aucun fichier `donnees/` suivi (0), seule fixture `tests/fixtures/mini-classeur.xlsx` suivie |
| 3 | Mise à jour sur la même URL sans perdre base ni photos | VERIFIE (second compte) | INSTALLATION.md étape 6 (pointeur prouvé avant retrait de l'annexe) ; 04-D3 passed. Même opération sur l'artifact principal : 04-D4 en attente |
| 4 | Guide en français à étapes courtes, installation et usage quotidien | VERIFIE | `GUIDE.md`, `README.md`, écran Aide `src/ui/aide/` (EcranAide + test) ; écran Aide vérifié à l'écran par l'orchestrateur |

**Score :** 4/4

## Contrôles demandés

| Contrôle | Résultat |
|---|---|
| `npm run typecheck` | OK |
| `npm run lint` (eslint, prettier, tokens) | OK |
| `npm test` | 72 fichiers, 683 tests, tous verts (dont `tests/publication.test.ts`, cohérence `publication/` et build) |
| `npm run build` | OK ; « dist/ propre : aucun factice, aucune sourcemap, aucune ressource externe » (avertissements de taille de chunk et d'extension d'import : informatifs) |
| Données dans git | `git ls-files` : rien sous `donnees/`; `.gitignore` exclut `donnees/source/` et `donnees/prepare/` |
| `src/base/enregistrerFiche.ts` inchangé | Un seul commit l'a touché (0abfd2b, phase 3) ; aucun changement en phase 4 |
| Boutons sans classe | 58 balises `<button>` en .tsx hors tests, 0 sans `className` |

## Exigences

| ID | Plans | Statut | Preuve |
|---|---|---|---|
| SORT-01 | 04-01, 04-04 à 04-08 | SATISFAIT | contrôle stock distinct, 04-D2 |
| SORT-02 | 04-04 à 04-08 | SATISFAIT | ligne TabSorties écrite, historique du lot, 04-D2 |
| LIVR-01 | 04-03, 04-07, 04-08 | SATISFAIT | 04-D1, dépôt sans données |
| LIVR-02 | 04-03, 04-08 | SATISFAIT sur second compte ; 04-D4 en attente sur l'artifact principal | 04-D3 |
| LIVR-03 | 04-02, 04-03, 04-08 | SATISFAIT | GUIDE.md, écran Aide |

Aucun ID orphelin : les cinq ID de REQUIREMENTS.md pour la phase 4 sont tous déclarés dans des plans.
Note de suivi : REQUIREMENTS.md marque encore SORT-02, LIVR-01, LIVR-02 et LIVR-03 « Pending » et SORT-02 / LIVR-01..03 non cochés ; à mettre à jour à la clôture.

## Anti-patterns

Aucun bloquant relevé. Le correctif 581815b (débordement à 375 px) est vérifié à l'écran.

## Réserves

- Les preuves 04-D1, D2, D3, D5, D7, D8 sont déclarées par Tanguy sur le second compte, non rejouées ici.
- 04-D4 (republication sur l'artifact principal) en attente du go de publication.
- 04-D6 (quota) non transmis, non bloquant.

## Synthèse

Le but est atteint dans le code et par la recette sur le second compte. Seul reste le geste humain 04-D4 (publication sur l'artifact principal), d'où `human_needed`. Aucun écart (gap).

_Vérifié : 2026-12-07 — Claude (gsd-verifier)_

## Mise à jour après publication (2026-12-07)

04-D4 passed : artifact principal republié (version 1796651883-4af5), fichiers identiques à `publication/`, annexe `base/SIRAS_base.json` retirée après preuve de `base/pointeur` (seq 5 avant et après), `photos/*` conservés, app rouverte par Tanguy avec Sorties et Aide. Statut passé à `passed`. Reste 04-D6 (quota, blocks none), non bloquant.

Écart de procédure noté : la session d'installation a d'abord appliqué l'ancienne procédure de mise à jour (annexe gardée) ; relancée sur INSTALLATION.md §6, elle a retiré l'annexe. Le §6 est correct ; une session d'installation réutilisée doit relire INSTALLATION.md.

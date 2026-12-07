---
phase: 03-reception-par-photo
plan: 09
subsystem: recette-reelle
tags: [recette, publication, claude-ai, sample, anonymat]

requires:
  - phase: 03-reception-par-photo
    provides: plans 03-01 à 03-08 (contrôles, lecture, store, écrans)
provides:
  - publication/ régénérée (916d953) puis republiée après les correctifs de séance
  - scripts/recette (lignesAjoutees, verifier-export --depuis, verifier-anonymat)
  - .arthemis/reports/recette-reception-3.md (rapport anonymisé)
affects: []

key-files:
  created:
    - scripts/recette/lignesAjoutees.ts
    - scripts/recette/lignesAjoutees.test.ts
    - scripts/recette/verifier-anonymat.ts
    - .arthemis/reports/recette-reception-3.md
  modified:
    - scripts/recette/verifier-export.ts
    - publication/A_PUBLIER.json

key-decisions:
  - "Les correctifs de séance (quick 261207-eiu avant, 261207-fs2 pendant) font partie de la recette"
  - "Le défaut 3 (rapprochement d'espèce « exact » silencieux) reste ouvert et sera corrigé par une quick séparée"

requirements-completed: []
requirements-covered: [RECEP-01, RECEP-02, RECEP-03, RECEP-04, RECEP-05, RECEP-06, RECEP-07]

completed: 2026-12-07
---

# Phase 3 Plan 09 : Recette réelle de la réception par photo Summary

**Recette jouée sur claude.ai avec 3 fiches d'essai photographiées : lecture en bandeaux (~7 s par fiche), deux lots validés en série (lignes 2803 et 2804, seq 3 puis 4), photo rattachée, export ouvert dans Excel sans réparation, base remise à l'état d'avant (seq 2 restauré en seq 5). Trois défauts trouvés, deux corrigés en séance, un ouvert. Étape 10 non prouvée.**

## Task Commits

1. Tâche 1 : préparation de la recette, contrôleurs et bundle : `916d953`
2. Tâche 2 : checkpoint B3 (publication et séance humaine), rempli par Tanguy le 2026-12-07, sans commit propre. Correctifs de séance : quick 261207-eiu (avant) et 261207-fs2 (`902d7f4`, `5eb45c1`, `aa58518`)
3. Tâche 3 : rapport de recette anonymisé : `704c7c7`

## Verdicts par étape

| Étape | Verdict |
|---|---|
| 1. Publication (deux versions : bundle 916d953, puis après correctifs) | PASS |
| 2. Ouverture, base et écran Réception | PASS |
| 3. Sauvegarde (684 312 o, 2 801 lots, 181 sorties) | PASS |
| 4. Contrat C1 à C11 | PASS sauf C8 FAIL (voir plus bas) |
| 5-6. Ajout et lecture des 6 documents `reception/*` | PASS, défauts 1 et 2 trouvés |
| Relecture après correctif (3 fiches, ~7 s chacune, photos 695 à 768 Ko) | PASS |
| 7. Validations en série : A ligne 2803 seq 3, B ligne 2804 seq 4, C rejetée, photo dans la fiche du lot | PASS, défaut 3 constaté |
| 8. États de la saisie manuelle | PASS (constat humain global, messages des quatre contrôles non recopiés) |
| 9. Export : Excel sans réparation, `verifier-export --depuis 2803` ok, `numeroLotTexte` true, `colonnesFormuleIntactes` true | PASS |
| 10. Deux onglets | NON PROUVÉE : sautée par Tanguy. C11 PASS ne couvre que le relâchement du bail |
| 11. Approfondie | NON JOUÉE (03-D3 différé) |
| 12. Remise en état par les versions gardées : seq 5, sha identique à seq 2 | PASS |

Critères de la phase 3 : 1 PASS (arrêt et reprise non relevés), 2 PASS avec réserve (défaut 3), 3 PASS, 4 PASS (réouverture non relevée comme geste distinct), 5 PASS pour la saisie manuelle (quota épuisé non provoqué).

Non relevé : quota Pro (avant et après, Standard et Approfondie) ; messages de l'étape 8 ; arrêt puis reprise de la lecture ; réouverture de l'app comme geste distinct.

## Défauts trouvés et corrigés

1. Numéro pré-imprimé « 26 » lu comme numéro de lot (origine `lu` au lieu de `propose`) : corrigé par quick 261207-fs2, constaté à la relecture.
2. Photos d'archive au-dessus de 1 Mo : corrigé par quick 261207-fs2, 695 à 768 Ko à la relecture.

## Défaut ouvert

3. Rapprochement d'espèce « exact » silencieux : l'espèce B mal orthographiée (score 0,967 au-dessus de `SCORE_EXACT` 0,95, écart supérieur à 0,1) a été corrigée sans proposition, contraire à D-02. Risque réel, la liste contenant des espèces qui ne diffèrent que par leur terminaison. Correctif prévu en quick séparée (« exact » seulement si égalité normalisée ou code). Non corrigé dans ce plan.

## C8 FAIL

C8 compare l'`expiresAt` du serveur à `Date.now()` local avec un ttl de 500 ms : « Échéance trop proche : 874 ms ». Le résultat dépend de l'horloge et de la latence ; il était PASS en phase 2. C'est une fragilité du contrôle, pas un défaut de la plateforme. C11 PASS (le même détenteur raccourcit son bail à 1 000 ms, relâchement effectif).

## Éléments d'interface

03-D5 et 03-D6 passent en `passed` dans `03-HUMAN-UAT.md` (constat de l'orchestrateur sur npm run dev après quick 261207-eiu, puis de Tanguy sur l'app publiée). 03-D1 à 03-D4 restent `pending` : statut `partial`.

## Deviations from Plan

- Les fiches d'essai ont été générées sur le gabarit CANVA1 avec une police manuscrite et photographiées à l'écran : pas de vrai manuscrit (reste 03-D1). La photo sur iPhone n'est pas relevée.
- Le téléchargement de l'étape 9 a écrasé la sauvegarde de l'étape 3 (même nom) : la remise en état a utilisé les versions gardées de l'app et non le Secours.
- Le numéro 264903 de la fiche C, réservé tant qu'elle était dans la file, a décalé le rang de A (264904) et laisse un trou après le rejet de C.
- `photos/264904` et `photos/264905` restent dans db après la restauration (orphelines, sans effet).

## Anonymat

`verifier-anonymat` sur le rapport : 0 valeur trouvée, code 0. Aucun fichier sous `donnees/` committé.

## Known Stubs

Aucun.

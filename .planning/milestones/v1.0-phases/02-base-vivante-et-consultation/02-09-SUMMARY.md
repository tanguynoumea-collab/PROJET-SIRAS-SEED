---
phase: 02-base-vivante-et-consultation
plan: 09
subsystem: recette
tags: [recette, publication, claude-ai, base, export, secours]
requires: ["02-01", "02-02", "02-03", "02-04", "02-05", "02-06", "02-07", "02-08"]
provides:
  - "Recette réelle de la phase 2 sur claude.ai : les 5 critères PASS et le contrat C1 à C10 PASS en réel"
  - "scripts/recette/verifier-export.ts : validerExportSiras en ligne de commande"
  - "publication/ régénérée après les plans 02-01 à 02-08"
affects: [phase-3]
key-files:
  created:
    - scripts/recette/verifier-export.ts
    - .arthemis/reports/recette-base-2.md
  modified:
    - publication/A_PUBLIER.json
    - publication/app/
    - .planning/phases/02-base-vivante-et-consultation/02-HUMAN-UAT.md
key-decisions:
  - "La lecture de l'annexe par fetch relatif marche en réel : le repli .js (Pitfall 4) est inutile."
  - "La signature SIRAS_EMPREINTE survit au réenregistrement par Excel, mais Excel retire fullCalcOnLoad : la restauration le repose (D-10)."
  - "La recette a suivi le parcours d'installation réel dans un artifact neuf (EeucsgD4FJNneXsUhXuh7P), pas l'artifact 3u3cun8dJATjB7VAWqpYes prévu."
requirements-completed: []
metrics:
  tasks: 3
  files: 5
completed: 2026-12-07
---

# Phase 2 Plan 09 : Recette réelle de la base vivante Summary

Sur claude.ai, l'app installée en une phrase dans un artifact privé neuf s'est amorcée seule avec 2 801 lots par `fetch` relatif de l'annexe. Elle a gardé sa base au rechargement et à la mise à jour de l'artifact, puis exporté un classeur signé qui s'ouvre dans Excel sans réparation. Elle a restauré depuis la copie réenregistrée par Excel et refusé un fichier non signé. Le contrat C1 à C10 est entièrement PASS en réel.

- Adresse : https://claude.ai/artifact/EeucsgD4FJNneXsUhXuh7P
- Rapport : `.arthemis/reports/recette-base-2.md`

## Verdicts

| Critère de la phase 2 | Verdict |
|---|---|
| 1. Amorçage seul, base retrouvée à chaque ouverture | PASS (pointeur `seq 1 amorcage`, inchangé après F5 et après la mise à jour) |
| 2. Enregistrement sans jamais perdre de classeur valide | PASS (restauration `seq 2`, `precedentes` = seq 1 ; deux onglets OK ; C10 PASS) |
| 3. Recherche puis fiche du lot | PASS |
| 4. Export d'un clic | PASS (sans réparation ; `verifier-export` ok, 2801 lots, 181 sorties) |
| 5. Secours : restaure un export de l'app, refuse le reste | PASS (refus `non_signe` confirmé sur un fichier non signé) |

Éléments différés 02-D1 et 02-D2 : validés par Tanguy le 2026-12-07 (`02-HUMAN-UAT.md` en `complete`).

## Commits

- f835073 chore(02-09): publication régénérée pour la recette (tâche 1)
- tâche 2 : checkpoint humain B1+B3, sans commit (recette jouée par Tanguy le 2026-12-07)
- 83dd3ca docs(arthemis): rapport de recette base 2 (tâche 3)

## Deviations from Plan

- **Adresse** : la recette a été jouée dans un artifact neuf créé par le parcours d'installation réel (session neuve dans `Documents\SIRAS-TEST`), et non dans l'artifact `3u3cun8dJATjB7VAWqpYes`. Ce parcours couvre en plus l'installation par une phrase.
- **Ordre des étapes** : la mise à jour de l'artifact (étape 6) a été jouée après la restauration (étape 9). Le pointeur relevé est inchangé (`seq 2`).
- **Étape 7** : la recherche jouée est « agathis 2021 » (comme dans 02-D1), pas « agathis 2019 ». Le nombre de lots trouvés n'a pas été relevé.
- **Étape 9, incident** : `donnees/source/Stock_graines_15 oct 2026.xlsx` a été écrasé à 08:32 par une copie de l'export (fausse manipulation). L'app l'a accepté à juste titre, puisqu'il était signé. Le refus a été rejoué avec `SIRAS_test_non_signe.xlsx`, copie de `donnees/prepare/Stock_graines_base_v1.xlsx` : PASS. **Tanguy doit récupérer l'original.**
- **Réenregistrement Excel** : il a été fait par Claude via COM (`verifier-signature-com.ps1`) et non à la main.
- Aucun code modifié dans la tâche 3. Les exigences de REQUIREMENTS.md ne sont pas cochées : la vérification de phase s'en charge.

## Remarques et pistes

- Après l'amorçage, l'artifact sert encore l'annexe `base/SIRAS_base.json` (912 624 o), une copie figée de la base dans l'artifact privé. C'est sans effet fonctionnel. Piste : retirer l'annexe à la mise à jour quand `base/pointeur` existe.
- `#diagnostic` est un outil de recette et peut dérouter l'utilisatrice.

## Gaps

Aucun.

## Known Stubs

Aucun.

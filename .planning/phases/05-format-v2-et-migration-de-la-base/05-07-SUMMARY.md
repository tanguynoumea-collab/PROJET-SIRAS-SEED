---
phase: 05-format-v2-et-migration-de-la-base
plan: 07
subsystem: migration
tags: [cli, controle-avant-apres, parite-excel, rapports, empreinte-contenu, porte-com, garde-dist]
requires: [05-04, 05-05, 05-06]
provides:
  - controlerV2 (src/domaine/migration/controle.ts)
  - rapportControleMarkdown, ecartsCsv, anomaliesV2Markdown, anomaliesV2Csv (rapports.ts)
  - empreinteContenu (contenu.ts)
  - scripts/migration/{migrer.ts, controler-v2.ts, commun.ts, verifier-v2-com.ps1}
  - sentinelle de migration dans scripts/verifier-dist.mjs ; tests/migration/{bout-en-bout,isolation}.test.ts
affects: [05-08, phase-6]
key-files:
  created:
    - src/domaine/migration/controle.ts
    - src/domaine/migration/controle.test.ts
    - src/domaine/migration/rapports.ts
    - src/domaine/migration/rapports.test.ts
    - src/domaine/migration/contenu.ts
    - src/domaine/migration/contenu.test.ts
    - scripts/migration/commun.ts
    - scripts/migration/migrer.ts
    - scripts/migration/controler-v2.ts
    - scripts/migration/verifier-v2-com.ps1
    - tests/fixtures/v2/decisions-mini.json
    - tests/migration/bout-en-bout.test.ts
    - tests/migration/isolation.test.ts
  modified:
    - scripts/verifier-dist.mjs
decisions:
  - "Masse expliquée : calculée depuis le suivi du plan (v2 - v1), comparée à la différence mesurée dans le fichier ; le résidu détecte toute divergence entre plan, source et fichier"
  - "Empreinte de contenu : cellules (formule + valeur résolue), noms définis triés, tableaux triés ; styles, docProps et calcChain ignorés"
metrics:
  completed: 2026-12-08
  tasks: 3
requirements: [MIGR-01, MIGR-02, MIGR-03]
---

# Phase 5 Plan 07 : commande de migration, contrôle, rapports et gardes

`npx tsx scripts/migration/migrer.ts` lit une base v1 (sha256 vérifié avant et après), refuse sans décisions ou vers un dossier suivi par git, écrit le plan, fait construire le classeur par Excel, puis le contrôle par oracle Excel et produit les rapports. Prouvé de bout en bout sur `tests/fixtures/mini-classeur.xlsx` (synthétique). La vraie base n'a pas été touchée (plan 05-08).

## Commits
- 7586e10 : contrôle avant/après, parité, rapports de contrôle et d'anomalies
- 6a877ec : commande migrer, controler-v2, empreinte de contenu, bout en bout
- c384ccf : porte COM de réouverture, sentinelle de build, isolation des imports

## Résultats
- `npm test` : 105 fichiers, 1 165 tests verts. typecheck, `npm run lint` (eslint, prettier, tokens) et `npm run build` ("dist/ propre") verts.
- Chaîne complète Excel sur le mini-classeur, lancée deux fois : verdict POSITIF, 10 lots -> 10, 5 mouvements (attendus 5), 8 tests, parité 0 écart, écarts au plan 0, 2 lots en écart de restant tous expliqués, 0 cellule en erreur, résidu de masse 0 (440,84 g -> 453,34 g, différence 12,5 g entièrement expliquée).
- Condensat du plan (identique aux deux exécutions) : `3ae3afceebfa71940e14e81283243b04e87dd6d1816949f9406792f6d0c5b313`.
- Empreinte de contenu (identique aux deux exécutions, alors que les octets du xlsx diffèrent) : `d4266e92a2e33bbefbb0a63f3b3e52242a9483d208c2621db8a90d66338b4657` (35 408 cellules).
- Porte COM sur `donnees/migration/mini/Stock_graines_v2.xlsx` : 65 contrôles, 0 écart, ouverture 2 s, recalcul 19 ms ; instance Excel propre, aucun processus préexistant, aucun tué.

## Deviations from Plan

**1. [Écart mineur] Un commit `feat` par tâche** (tests et code écrits ensemble), comme aux plans 05-05 et 05-06 ; pas de commit `test` séparé.

**2. [Rule 3 - Adaptation] Comparaison des noms définis dans la porte COM** : `RefersTo` rendu par Excel est en anglais et sans apostrophes inutiles (`=Listes!$C$2:INDEX(...)`) ; la comparaison retire apostrophes et espaces des deux côtés.

**3. Précision de lecture** : `controlerV2` compte les mouvements en lignes non vides de `TabMouvements` (une sortie orpheline a un identifiant vide mais compte, cohérent avec 05-05).

## Known Stubs
Aucun. Les rapports sous `donnees/migration/` ne sont jamais committés (dossier ignoré).

## Self-Check: PASSED
Fichiers présents ; commits 7586e10, 6a877ec, c384ccf vérifiés ; `controle.json` du mini avec `"ok": true`.

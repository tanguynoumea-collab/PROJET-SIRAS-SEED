# Definition of Done : PROJET SIRAS SEED, cycle 2 (milestone GSD v1.1, version cible 0.2.0)

> Instanciée à l'ouverture du cycle 2 (08/12/2026), gelée à la clôture. Seul critère de sortie de l'IMPLEMENTATION et porte
> bloquante avant tout tag. Toute modification après instanciation est une décision datée dans `.arthemis/events.jsonl`.

## Marqueurs (les seuls admis)

- `- [ ]` : à faire. Une seule case restante bloque la CLOTURE_MILESTONE.
- `- [x] … (preuve: <sha|chemin|REQ>)` : fait.
- `- [~] renoncé le <AAAA-MM-JJ> : <motif>` : renoncé, jamais fait.

## Socle commun [tous profils]

- [x] Toutes les phases de `gsd.phases[]` ont un SUMMARY par PLAN, VERIFICATION `passed` ou `human_needed` soldé, aucun UAT pending (preuve: SUMMARY = PLAN dans chaque phase : 05 8/8, 06 15/15, 07 11/11, 07.1 21/21, 07.2 3/3, 07.3 2/2, 07.4 2/2, 07.5 1/1 ; VERIFICATION 07.2 à 07.5 `passed`, 05, 06, 07 et 07.1 `human_needed` soldés par leurs `*-HUMAN-UAT.md` en `status: complete`)
- [x] Aucun `*-UAT.md` ni `*-HUMAN-UAT.md` du cycle en `testing`, `partial` ou `diagnosed` ; aucun `result: pending` (preuve: grep de `result: pending` et de `status: testing|partial|diagnosed` dans `.planning/phases/` : aucune occurrence ; les quatre `*-HUMAN-UAT.md` sont `status: complete`)
- [x] Aucune VERIFICATION en `gaps_found` sans phase de gaps exécutée (preuve: grep `gaps_found` dans `.planning/phases/` : aucune occurrence, donc aucune phase de gaps requise)
- [x] Gate du profil vert, journal dans `.arthemis/reports/gate-2-<phase>.log` (preuve: `.arthemis/reports/gate-2-cloture.log`, commit 8dbaabf, 15/12/2026 : npm ci, typecheck, lint, test, build tous `=== code 0`, `=== fin 0`)
- [x] Tests 100 % verts ; aucun test retiré ou ignoré sans décision datée (preuve: `gate-2-cloture.log` : `Test Files  148 passed (148)`, `Tests  1598 passed (1598)`, aucun test sauté ; modifications de tests de la phase 6 consignées avec décision datée en 07-06 et 07-09, voir `07-VERIFICATION.md`)
- [x] Aucune valeur visuelle en dur hors `tokens.css` (preuve: `package.json` script `lint` = `eslint . && prettier --check . && node scripts/verifier-tokens.mjs` ; lint `=== code 0` dans `gate-2-cloture.log`)
- [x] Les nouvelles chaînes visibles respectent le vocabulaire du plan de design (preuve: `.arthemis/reports/design-review-2-3.md`, d9032e3 : 8 écrans conformes à §15.9, 0 bloquant, mineurs DR2-M15 à M18 au backlog 999.5)
- [x] Aucun secret introduit (preuve: `git diff v0.1.0..HEAD` hors `donnees/` et `package-lock.json`, lignes ajoutées passées au grep `sk-…`, `api_key`/`password` affectés, `BEGIN PRIVATE`, `ghp_…`, `AKIA…` : aucune occurrence, 15/12/2026)
- [x] Aucune valeur réelle des listes ni donnée de l'utilisatrice dans le dépôt public (preuve: `npx vitest run tests/anonymat-listes.test.ts` relancé au premier plan le 15/12/2026 : 1 fichier, 1 test vert, non sauté ; `donnees/garde/empreintes-listes.json` présent ; `gate-2-cloture.log` sans test sauté)
- [x] Chaque finding critique du cycle est corrigé et re-vérifié (preuve: `state.json` : `pending_bloquant` nul, aucun item bloquant ; `events.jsonl` : fermeture ARCH-101 `caac6d6`, fermeture DS2-01 (bloquant) `ff3dcd2` re-vérifiée par `dev-senior-2-2.md`, fermeture DS2-13 re-vérifiée par `dev-senior-2-5.md` : zéro bloquant, zéro majeur)
- [x] `.planning/REQUIREMENTS.md` : chaque exigence est `[x]` ou `Dropped` avec ligne Out of Scope datée (preuve: 42 cases `[x]`, 0 `[ ]` ; table Traceability : 42 lignes `Complete`)

## Socle web_saas [web_saas]

- [x] Les 8 portes du GATE sont vertes ou NON COUVERTES avec motif et item `porte_non_couverte` (preuve: `.arthemis/reports/gate-2-cloture.md`, 0f84f8f : portes 1 à 5, 7, 8 vertes au commit 8dbaabf ; porte 6 non couverte, item GATE-2-P6)
- [x] Tout nouvel écran porteur de données a ses états vide, chargement, erreur, aucun résultat s'il est filtrable (preuve: `.arthemis/reports/design-review-2-3.md`, tableau écran × état ; tests manquants DR2-M19 à M21 au backlog 999.5)
- [x] Aucune route ni action serveur (app sans backend) : sans objet, confirmé au cadrage (preuve: `.arthemis/reports/cadrage-1.md:23` « OUT : tout serveur », périmètre non rouvert par `cadrage-2.md` ; socle sans backend dans `CLAUDE.md`)
- [x] Tout nouvel appel `sample`, `db` ou `assets` a un délai ou un état d'attente borné (preuve: `src/plateforme/resoudrePlateforme.ts` `DELAI_SONDE_DEFAUT_MS = 5000` avec `avecDelai` sur `use`, `limits` et sondes ; `src/base/depot.ts` `ATTENTE_MAX_MS = 30_000` pour les écritures `db` ; `src/store/receptionStore.ts:309` un `AbortController` neuf par appel `sample`, arrêt par l'utilisatrice et états `arret` / `annulee`, sans minuteur propre à `sample`)
- [x] Migration rejouable : le script v1 vers v2 s'applique à la base du 15 octobre et se rejoue à l'identique sur un autre classeur v1 (preuve: rapports de contrôle des SUMMARY `05-0x` et `07-04` ; `07-11-SUMMARY.md` : rejeu sur la base du 15 octobre, condensat du plan et empreinte de contenu identiques entre `inventaire/` et `inventaire/rejeu/`, 15/12/2026 ; base livrée issue de la base du 15 octobre sans inventaire à jour, décision de Tanguy du 15/12 dans `.arthemis/events.jsonl`)
- [x] Caractère de la migration validé au cadrage : nouvelle base livrée, fichier v1 conservé, aucune base de production migrée (preuve: `.arthemis/reports/cadrage-2.md` section « Impact sur l'existant » : « une nouvelle base v2 est produite ; le fichier v1 est conservé. Aucune base en production » ; `checkpoints.cadrage` validé par Tanguy le 08/12/2026, commit fcb8b2a)
- [x] `publication/` régénéré sur le commit tagué : `npm run verifier-publication` vert (ajout du 14/12/2026, décision D-06 de la phase 07.2, DS2-02) (preuve: 7ca8bda, tag v0.2.0 ; « publication/ est à jour : son empreinte correspond aux sources actuelles. » sur l'arbre propre)
- [x] Plan de retour arrière écrit dans `exploitation.plan_retour_arriere` avant le go (preuve: `.arthemis/state.json`, plan v0.2.0 du 15/12, 0f84f8f : retour par l'historique de l'artifact ou le dernier tag 0.2.x, jamais v0.1.0, `code_avant_compatible_base_apres: false`)
- [x] Recette Excel humaine du classeur v2 : ouverture sans réparation, formules, tableaux, listes et couleurs (preuve: `.planning/phases/05-format-v2-et-migration-de-la-base/05-HUMAN-UAT.md` test 05-D2 `result: pass` ; recette jouée par Claude à la demande de Tanguy le 14/12/2026)

## Par exigence du milestone [tous profils]

- [x] **MIGR-01** : le script produit la base v2 sans toucher au v1 et se rejoue à l'identique (preuve: REQ)
- [x] **MIGR-02** : rapport de contrôle avant et après, restants identiques sauf écarts justifiés (preuve: REQ)
- [x] **MIGR-03** : rapport d'anomalies v2 pour l'utilisatrice (preuve: REQ)
- [x] **MIGR-04** : classeur v2 ouvert dans Excel sans réparation, recette humaine (preuve: recette Excel du classeur v2 jouée par Claude à la demande de Tanguy, test 05-D2 `pass` dans `.planning/phases/05-format-v2-et-migration-de-la-base/05-HUMAN-UAT.md`, REQ)
- [x] **LOT-01** : masses brute et triée séparées, masse triée finale reprise des Remarques (preuve: REQ)
- [x] **LOT-02** : statut calculé ou clôture visible dans Excel et dans l'app (preuve: REQ)
- [x] **LOT-03** : commune et site séparés, référentiel des sites (preuve: REQ)
- [x] **LOT-04** : sacs, lieu de stockage, ancien numéro, second client en colonnes ; Remarques purgées (preuve: REQ)
- [x] **LOT-05** : identifiant unique utilisé partout, doublons signalés (preuve: REQ)
- [x] **LOT-06** : plus aucun `#VALEUR!`, colonnes mortes retirées (preuve: REQ)
- [x] **MVT-01** : mouvements typés, sortie de brut en exception explicite (preuve: REQ)
- [x] **MVT-02** : ajustements d'inventaire de reprise, restants inchangés (preuve: REQ)
- [x] **MVT-03** : mouvements rattachés à l'identifiant unique (preuve: REQ)
- [x] **GERM-01** : historique des comptages et tests, reprise des Remarques (preuve: REQ)
- [x] **GERM-02** : dernier comptage et dernier test visibles au Stock (preuve: REQ)
- [x] **LIST-01** : listes en tableaux nommés, menus qui suivent (preuve: REQ)
- [x] **LIST-02** : tableau des espèces avec colonnes d'attributs (preuve: REQ)
- [x] **CLAS-01** : assistant retiré, Instructions v2, 5 000 lots et 10 000 mouvements préformatés (preuve: REQ)
- [x] **APP-01** : l'app lit et écrit le v2 par en-tête, écriture chirurgicale (preuve: REQ)
- [x] **APP-02** : réception enrichie, remplie aussi par la lecture photo (preuve: REQ)
- [x] **APP-03** : enregistrer le tri d'un lot, passage À trier vers Disponible (preuve: REQ)
- [x] **APP-04** : clôturer un lot (preuve: REQ)
- [x] **APP-05** : saisir un comptage ou un test (preuve: REQ)
- [x] **APP-06** : mouvement typé, refus hors Disponible sauf brut en exception (preuve: REQ)
- [x] **APP-07** : stock et statut depuis les mouvements, « inconnu » seulement sans masse (preuve: REQ)
- [x] **APP-08** : fiche du lot complète (preuve: REQ)
- [x] **APP-09** : export, restauration, installation sur base v2 (preuve: REQ)
- [x] **SOC-01** : gate du profil vert (preuve: .arthemis/reports/gate-2-cloture.log)
- [x] **SOC-02** : tests 100 % verts (preuve: .arthemis/reports/gate-2-cloture.log : 148 fichiers, 1598 tests verts)
- [x] **SOC-03** : findings critiques corrigés et re-vérifiés (preuve: .arthemis/events.jsonl : fermetures ARCH-101 caac6d6, DS2-01 ff3dcd2, DS2-13 ; state.json `pending_bloquant` nul)
- [x] **SOC-04** : migration rejouée sur la base du tag précédent (preuve: 07-11-SUMMARY.md : rejeu sur la base du 15 octobre, condensat et empreinte identiques ; rapports des SUMMARY 05-0x et 07-04)
- [x] **UX-01** : plan de design validé, `checkpoints.plan_design` daté (preuve: ca2e932 ; `checkpoints.plan_design` validé le 2026-12-14)
- [x] **UX-02** : DESIGN_REVIEW sans écart bloquant (preuve: .arthemis/reports/design-review-2-2.md : zéro bloquant à l'itération 2 (DR2-B1 à DR2-B6 corrigés))
- [x] **UX-03** : tokens, vocabulaire, états non nominaux (preuve: `verifier-tokens` dans le lint de `gate-2-cloture.md` ; `.arthemis/reports/design-review-2-3.md`)
- [x] **AUD-01** : council passé, triage daté (preuve: audits/saas-council-2026-12-14.md ; triage daté 2026-12-14 dans `checkpoints.triage` ; audits/saas-council-reverification-2026-12-14.md)
- [x] **AUD-02** : findings reportés au backlog, aucun bloquant ouvert (preuve: state.json `pending_bloquant` nul ; mineurs au backlog 999.1 à 999.4 dans `.planning/phases/`)
- [x] **AUD-03** : dev-senior sans bloquant (preuve: .arthemis/reports/dev-senior-2-5.md : zéro bloquant, zéro majeur)
- [x] **PUB-01** : version 0.2.0 et CHANGELOG depuis les SUMMARY (preuve: 7ca8bda `release(v0.2.0): bump + changelog`)
- [x] **PUB-02** : go publication daté (preuve: b4050ac, `checkpoints.go_publication` du 15/12/2026)
- [x] **PUB-03** : tag v0.2.0 poussé, `livraisons[]`, ligne Version produit (preuve: tag v0.2.0 sur 7ca8bda poussé ; `livraisons[]` df566c0 ; ligne Version produit dans `.planning/MILESTONES.md`, 248fe41)
- [x] **PUB-04** : vérification 11a en production chez l'utilisatrice (preuve: `.arthemis/reports/publication-0.2.0.md`, 11a ok le 15/12/2026)
- [x] **PUB-05** : plan de retour arrière écrit avant le go (preuve: `.arthemis/state.json` `exploitation.plan_retour_arriere`, version 0.2.0, 0f84f8f)

## Clôture

À la CLOTURE_MILESTONE, ARTHEMIS relit ce fichier ligne par ligne et annonce les comptes au go publication. Fichier gelé ensuite.

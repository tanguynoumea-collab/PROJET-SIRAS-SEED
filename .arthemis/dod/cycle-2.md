# Definition of Done : PROJET SIRAS SEED, cycle 2 (milestone GSD v1.1, version cible 0.2.0)

> Instanciée à l'ouverture du cycle 2 (08/12/2026), gelée à la clôture. Seul critère de sortie de l'IMPLEMENTATION et porte
> bloquante avant tout tag. Toute modification après instanciation est une décision datée dans `.arthemis/events.jsonl`.

## Marqueurs (les seuls admis)

- `- [ ]` : à faire. Une seule case restante bloque la CLOTURE_MILESTONE.
- `- [x] … (preuve: <sha|chemin|REQ>)` : fait.
- `- [~] renoncé le <AAAA-MM-JJ> : <motif>` : renoncé, jamais fait.

## Socle commun [tous profils]

- [ ] Toutes les phases de `gsd.phases[]` ont un SUMMARY par PLAN, VERIFICATION `passed` ou `human_needed` soldé, aucun UAT pending (preuve : liste des `NN-SUMMARY.md` et statuts des `NN-VERIFICATION.md`)
- [ ] Aucun `*-UAT.md` ni `*-HUMAN-UAT.md` du cycle en `testing`, `partial` ou `diagnosed` ; aucun `result: pending` (preuve : grep)
- [ ] Aucune VERIFICATION en `gaps_found` sans phase de gaps exécutée (preuve : sha du SUMMARY de gaps)
- [ ] Gate du profil vert, journal dans `.arthemis/reports/gate-2-<phase>.log` (preuve : chemin du journal)
- [ ] Tests 100 % verts ; aucun test retiré ou ignoré sans décision datée (preuve : extrait du journal de gate)
- [ ] Aucune valeur visuelle en dur hors `tokens.css` (preuve : `scripts/verifier-tokens.mjs` dans le lint)
- [ ] Les nouvelles chaînes visibles respectent le vocabulaire du plan de design (preuve : rapport de DESIGN_REVIEW)
- [ ] Aucun secret introduit (preuve : grep)
- [ ] Aucune valeur réelle des listes ni donnée de l'utilisatrice dans le dépôt public (preuve : `tests/anonymat-listes.test.ts` vert avec la garde locale)
- [ ] Chaque finding critique du cycle est corrigé et re-vérifié (preuve : extrait de `state.json`)
- [ ] `.planning/REQUIREMENTS.md` : chaque exigence est `[x]` ou `Dropped` avec ligne Out of Scope datée (preuve : table Traceability)

## Socle web_saas [web_saas]

- [ ] Les 8 portes du GATE sont vertes ou NON COUVERTES avec motif et item `porte_non_couverte` (preuve : journal de gate)
- [ ] Tout nouvel écran porteur de données a ses états vide, chargement, erreur, aucun résultat s'il est filtrable (preuve : rapport de DESIGN_REVIEW)
- [ ] Aucune route ni action serveur (app sans backend) : sans objet, confirmé au cadrage (preuve : `.arthemis/reports/cadrage-2.md`)
- [ ] Tout nouvel appel `sample`, `db` ou `assets` a un délai ou un état d'attente borné (preuve : grep)
- [ ] Migration rejouable : le script v1 vers v2 s'applique à la base du 15 octobre et se rejoue à l'identique sur un autre classeur v1 (preuve : rapports de contrôle)
- [ ] Caractère de la migration validé au cadrage : nouvelle base livrée, fichier v1 conservé, aucune base de production migrée (preuve : `.arthemis/reports/cadrage-2.md`)
- [ ] `publication/` régénéré sur le commit tagué : `npm run verifier-publication` vert (ajout du 14/12/2026, décision D-06 de la phase 07.2, DS2-02) (preuve : sortie de la commande)
- [ ] Plan de retour arrière écrit dans `exploitation.plan_retour_arriere` avant le go (preuve : extrait de `state.json`)
- [ ] Recette Excel humaine du classeur v2 : ouverture sans réparation, formules, tableaux, listes et couleurs (preuve : rapport de recette)

## Par exigence du milestone [tous profils]

- [ ] **MIGR-01** : le script produit la base v2 sans toucher au v1 et se rejoue à l'identique (preuve: REQ)
- [ ] **MIGR-02** : rapport de contrôle avant et après, restants identiques sauf écarts justifiés (preuve: REQ)
- [ ] **MIGR-03** : rapport d'anomalies v2 pour l'utilisatrice (preuve: REQ)
- [ ] **MIGR-04** : classeur v2 ouvert dans Excel sans réparation, recette humaine (preuve: REQ)
- [ ] **LOT-01** : masses brute et triée séparées, masse triée finale reprise des Remarques (preuve: REQ)
- [ ] **LOT-02** : statut calculé ou clôture visible dans Excel et dans l'app (preuve: REQ)
- [ ] **LOT-03** : commune et site séparés, référentiel des sites (preuve: REQ)
- [ ] **LOT-04** : sacs, lieu de stockage, ancien numéro, second client en colonnes ; Remarques purgées (preuve: REQ)
- [ ] **LOT-05** : identifiant unique utilisé partout, doublons signalés (preuve: REQ)
- [ ] **LOT-06** : plus aucun `#VALEUR!`, colonnes mortes retirées (preuve: REQ)
- [ ] **MVT-01** : mouvements typés, sortie de brut en exception explicite (preuve: REQ)
- [ ] **MVT-02** : ajustements d'inventaire de reprise, restants inchangés (preuve: REQ)
- [ ] **MVT-03** : mouvements rattachés à l'identifiant unique (preuve: REQ)
- [ ] **GERM-01** : historique des comptages et tests, reprise des Remarques (preuve: REQ)
- [ ] **GERM-02** : dernier comptage et dernier test visibles au Stock (preuve: REQ)
- [ ] **LIST-01** : listes en tableaux nommés, menus qui suivent (preuve: REQ)
- [ ] **LIST-02** : tableau des espèces avec colonnes d'attributs (preuve: REQ)
- [ ] **CLAS-01** : assistant retiré, Instructions v2, 5 000 lots et 10 000 mouvements préformatés (preuve: REQ)
- [ ] **APP-01** : l'app lit et écrit le v2 par en-tête, écriture chirurgicale (preuve: REQ)
- [ ] **APP-02** : réception enrichie, remplie aussi par la lecture photo (preuve: REQ)
- [ ] **APP-03** : enregistrer le tri d'un lot, passage À trier vers Disponible (preuve: REQ)
- [ ] **APP-04** : clôturer un lot (preuve: REQ)
- [ ] **APP-05** : saisir un comptage ou un test (preuve: REQ)
- [ ] **APP-06** : mouvement typé, refus hors Disponible sauf brut en exception (preuve: REQ)
- [ ] **APP-07** : stock et statut depuis les mouvements, « inconnu » seulement sans masse (preuve: REQ)
- [ ] **APP-08** : fiche du lot complète (preuve: REQ)
- [ ] **APP-09** : export, restauration, installation sur base v2 (preuve: REQ)
- [ ] **SOC-01** : gate du profil vert (preuve: chemin du journal)
- [ ] **SOC-02** : tests 100 % verts (preuve: journal de gate)
- [ ] **SOC-03** : findings critiques corrigés et re-vérifiés (preuve: state.json)
- [ ] **SOC-04** : migration rejouée sur la base du tag précédent (preuve: rapports de contrôle)
- [ ] **UX-01** : plan de design validé, `checkpoints.plan_design` daté (preuve: sha)
- [ ] **UX-02** : DESIGN_REVIEW sans écart bloquant (preuve: rapport)
- [ ] **UX-03** : tokens, vocabulaire, états non nominaux (preuve: rapport)
- [ ] **AUD-01** : council passé, triage daté (preuve: rapport)
- [ ] **AUD-02** : findings reportés au backlog, aucun bloquant ouvert (preuve: state.json)
- [ ] **AUD-03** : dev-senior sans bloquant (preuve: rapport)
- [ ] **PUB-01** : version 0.2.0 et CHANGELOG depuis les SUMMARY (preuve: sha)
- [ ] **PUB-02** : go publication daté (preuve: sha)
- [ ] **PUB-03** : tag v0.2.0 poussé, `livraisons[]`, ligne Version produit (preuve: sha)
- [ ] **PUB-04** : vérification 11a en production chez l'utilisatrice (preuve: rapport de publication)
- [ ] **PUB-05** : plan de retour arrière écrit avant le go (preuve: state.json)

## Clôture

À la CLOTURE_MILESTONE, ARTHEMIS relit ce fichier ligne par ligne et annonce les comptes au go publication. Fichier gelé ensuite.

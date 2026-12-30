# Definition of Done : PROJET SIRAS SEED, cycle 3 (milestone GSD v1.2, version cible 0.3.0)

> Instanciée à l'ouverture du cycle 3 (27/12/2026), gelée à la clôture. Seul critère de sortie de l'IMPLEMENTATION et porte
> bloquante avant tout tag. Toute modification après instanciation est une décision datée dans `.arthemis/events.jsonl`.

## Marqueurs (les seuls admis)

- `- [ ]` : à faire. Une seule case restante bloque la CLOTURE_MILESTONE.
- `- [x] … (preuve: <sha|chemin|REQ>)` : fait. Sans preuve, la case bloque autant qu'une case vide.
- `- [~] renoncé le <AAAA-MM-JJ> : <motif>` : renoncé, jamais fait.

## Socle commun [tous profils]

- [ ] Toutes les phases de `gsd.phases[]` ont un SUMMARY par PLAN, VERIFICATION `passed` ou `human_needed` soldé, aucun UAT pending (preuve : liste des `NN-SUMMARY.md` et statuts)
- [ ] Aucun `*-UAT.md` ni `*-HUMAN-UAT.md` du cycle en `testing`, `partial` ou `diagnosed` ; aucun `result: pending` (preuve : grep)
- [ ] Aucune VERIFICATION en `gaps_found` sans phase de gaps exécutée (preuve : sha du SUMMARY de gaps)
- [ ] Gate du profil vert, journal dans `.arthemis/reports/gate-3-<phase>.log` (preuve : chemin du journal)
- [ ] Tests 100 % verts ; aucun test retiré ou ignoré sans décision datée (preuve : extrait du journal de gate)
- [ ] Aucune valeur visuelle en dur hors `tokens.css`, graphiques SVG compris (preuve : `scripts/verifier-tokens.mjs` dans le lint)
- [ ] Les nouvelles chaînes visibles respectent le vocabulaire du plan de design (preuve : rapport de DESIGN_REVIEW)
- [ ] Aucun secret introduit (preuve : grep)
- [ ] Aucune valeur réelle des listes ni donnée de l'utilisatrice dans le dépôt public (preuve : `tests/anonymat-listes.test.ts` vert avec la garde locale)
- [ ] Chaque finding critique du cycle est corrigé et re-vérifié (preuve : extrait de `state.json`)
- [ ] `.planning/REQUIREMENTS.md` : chaque exigence est `[x]` ou `Dropped` avec ligne Out of Scope datée (preuve : table Traceability)

## Socle web_saas [web_saas]

- [ ] Les 8 portes du GATE sont vertes ou NON COUVERTES avec motif et item `porte_non_couverte` (preuve : rapport de gate)
- [ ] Tout nouvel écran porteur de données a ses états vide, chargement, erreur, aucun résultat s'il est filtrable (preuve : rapport de DESIGN_REVIEW)
- [ ] Aucune route ni action serveur (app sans backend) : sans objet (preuve : `.arthemis/reports/cadrage-3.md`)
- [ ] Tout nouvel appel `db` ou `assets` a un délai ou un état d'attente borné (preuve : grep)
- [ ] Aucune migration du format : une base v0.2.0 vivante s'ouvre telle quelle dans la v0.3.0 (preuve : test)
- [ ] La réécriture de cellules est impossible hors des colonnes d'attributs de `TabEspeces` (preuve : test qui le prouve)
- [ ] `publication/` régénéré sur le commit tagué : `npm run verifier-publication` vert (preuve : sortie de la commande)
- [ ] Plan de retour arrière écrit avant le go ; il couvre une écriture fausse dans l'onglet Espèces (preuve : extrait de `state.json`)
- [ ] Export après modification d'une espèce ouvert dans Excel sans réparation (preuve : rapport de recette)

## Par exigence du milestone [tous profils]

- [x] **TDB-01** : L'utilisatrice ouvre un écran « Tableau de bord » depuis le menu ; chaque visuel ouvre le Stock filtré sur les lots concernés (preuve: .planning/phases/08-calculs-tableau-de-bord-et-alertes/08-VERIFICATION.md)
- [x] **TDB-02** : Pour chaque espèce, elle voit le stock trié et brut restant, le nombre de lots et le nombre de plants possibles quand graines par gramme et taux de germination sont connus (preuve: .planning/phases/08-calculs-tableau-de-bord-et-alertes/08-VERIFICATION.md)
- [x] **TDB-03** : Elle voit les lots qui vieillissent : âge depuis la réception rapporté à la durée de conservation de l'espèce, du plus urgent au moins urgent (preuve: .planning/phases/08-calculs-tableau-de-bord-et-alertes/08-VERIFICATION.md)
- [x] **TDB-04** : Un stock inconnu et un attribut d'espèce non renseigné ont chacun leur rendu propre, jamais un zéro ni un trou (preuve: .planning/phases/09-fiche-espece-editable/09-VERIFICATION.md)
- [x] **ALR-01** : Elle voit la liste des espèces dont le stock trié restant est sous leur seuil minimal (preuve: .planning/phases/08-calculs-tableau-de-bord-et-alertes/08-VERIFICATION.md)
- [x] **ALR-02** : Elle voit la liste des lots disponibles jamais comptés ou jamais testés (preuve: .planning/phases/08-calculs-tableau-de-bord-et-alertes/08-VERIFICATION.md)
- [x] **ALR-03** : Elle voit la liste des lots dont le dernier test de germination a plus de 12 mois (preuve: .planning/phases/08-calculs-tableau-de-bord-et-alertes/08-VERIFICATION.md)
- [x] **ESP-01** : Elle ouvre la fiche d'une espèce depuis le tableau de bord, une alerte ou la fiche d'un lot : attributs, stock et lots de l'espèce (preuve: .planning/phases/09-fiche-espece-editable/09-VERIFICATION.md)
- [x] **ESP-02** : Elle renseigne un attribut vide d'une espèce (famille, port, endémisme, milieu, type de graine, durée de conservation, seuil minimal) ; l'écriture est chirurgicale dans `TabEspeces` (preuve: .planning/phases/09-fiche-espece-editable/09-VERIFICATION.md)
- [x] **ESP-03** : Elle corrige un attribut déjà renseigné : seule exception à la règle « jamais d'écriture dans une cellule remplie », bornée aux colonnes d'attributs de `TabEspeces`, avec l'ancienne valeur affichée et relecture ; aucune autre table n'est jamais réécrite (preuve: .planning/phases/09-fiche-espece-editable/09-VERIFICATION.md)
- [x] **CALC-01** : Stock par espèce, plants possibles, âge relatif et alertes sont calculés dans un module pur du domaine, testé, en parité avec un calcul de référence sur la base de recette (preuve: .planning/phases/08-calculs-tableau-de-bord-et-alertes/08-VERIFICATION.md)
- [x] **FIN-01** : La fiche du lot montre les champs enregistrés : nombre de sacs, second client, ancien numéro, motif et date de clôture, lot de fusion, remarques (preuve: .planning/phases/10-finitions-design-audits-et-publication-de-la-version-0-3-0/10-VERIFICATION.md)
- [x] **FIN-02** : Les libellés relevés en design review 2 sont unifiés (DR2-M1 à DR2-M18, dont « afficher davantage », paires de confirmation, « Saisir un test ») et le vocabulaire §15.9 du plan de design est complété (preuve: .planning/phases/10-finitions-design-audits-et-publication-de-la-version-0-3-0/10-VERIFICATION.md)
- [x] **FIN-03** : Les états non nominaux sans test en ont un (aucun résultat de la recherche du Stock, chargement et erreur de l'écran Sorties, chargement et absence de base de la photo d'un lot : DR2-M19 à DR2-M21) (preuve: .planning/phases/10-finitions-design-audits-et-publication-de-la-version-0-3-0/10-VERIFICATION.md)
- [ ] **SOC-01** : Le gate du profil (`profil.gate[]`) passe vert sur toutes les cibles, journal dans `.arthemis/reports/gate-<date>.log` (preuve: REQ)
- [ ] **SOC-02** : Les tests sont 100 % verts ; aucun test retiré ni ignoré sans décision datée dans `.arthemis/events.jsonl` (preuve: REQ)
- [ ] **SOC-03** : Chaque finding critique du cycle est corrigé et re-vérifié ; aucun item `corrige_non_certifie` dans `items_ouverts[]` (preuve: REQ)
- [x] **UX-01** : Le plan de design est validé : `checkpoints.plan_design` daté, commit cité, mode CREATION / EVOLUTION / REFONTE inscrit dans `cycle.mode_design` (preuve: 60706de)
- [x] **UX-02** : La DESIGN_REVIEW ne laisse aucun écart bloquant ; rapport et captures dans `.arthemis/reports/` et `docs/ui-baseline/` (preuve: .arthemis/reports/design-review-3-1.md)
- [x] **UX-03** : Aucune valeur visuelle en dur hors tokens ; chaînes visibles au vocabulaire du plan de design ; états non nominaux implémentés sur tout nouvel écran porteur de données (preuve: .arthemis/reports/design-review-3-1.md)
- [ ] **AUD-01** : Le council du profil a tourné (saas-team-council) ; rapport dans `profil.dir_audits` ; triage daté dans `checkpoints.triage` (preuve: REQ)
- [ ] **AUD-02** : Les findings reportés sont au backlog GSD (`/gsd:add-backlog`) ou dans `items_ouverts[]` ; aucun finding bloquant ni critique ouvert (preuve: REQ)
- [ ] **AUD-03** : dev-senior a relu le projet ; rapport dans `.arthemis/reports/dev-senior-<cycle>-<n>.md` ; zéro bloquant (preuve: REQ)
- [ ] **PUB-01** : La version est bumpée dans chaque fichier de `profil.fichiers_version[]` ; CHANGELOG généré depuis les SUMMARY du milestone, pas de mémoire (preuve: REQ)
- [ ] **PUB-02** : Le go publication est daté et commité dans `checkpoints.go_publication` ; aucun item `uat` ou `action_humaine` qui retient la publication n'est ouvert (preuve: REQ)
- [ ] **PUB-03** : Le tag à trois segments `vA.B.C` est posé sur le commit livré, poussé, inscrit dans `livraisons[]` et dans la ligne `**Version produit :**` de MILESTONES.md (preuve: REQ)
- [ ] **PUB-04** : Vérification 11a passée en production : service répond, parcours critique passe, erreurs stables, migrations constatées, retour arrière encore possible ; `exploitation.verification_11a` renseigné (preuve: REQ)
- [ ] **PUB-05** : Plan de retour arrière écrit dans `exploitation.plan_retour_arriere` avant le go : annulation du code, code d'avant compatible avec la base d'après, sort des données écrites, signal de déclenchement (preuve: REQ)

## Clôture

À la CLOTURE_MILESTONE, ARTHEMIS relit ce fichier ligne par ligne et annonce les comptes au go publication. Fichier gelé ensuite.

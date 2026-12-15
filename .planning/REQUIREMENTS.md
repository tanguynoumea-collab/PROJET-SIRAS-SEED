# Requirements: SIRAS Seed

**Defined:** 2026-12-08
**Core Value:** Une fiche papier photographiée devient un lot juste dans la base Excel, sans ressaisie et sans quitter Claude.
**Milestone:** v1.1 Amélioration du tableau. Cadrage : `docs/roadmap/AMELIORATION_TABLEAU.md` (validé par Tanguy le 08/12/2026).

## v1 Requirements

Exigences du milestone v1.1. Chacune est rattachée à une seule phase.

### Migration de la base (MIGR)

- [x] **MIGR-01**: Un script de migration transforme une base au format v1 en base au format v2, sans toucher au fichier d'origine, et se rejoue à l'identique sur un autre inventaire au format v1 (base du 15 octobre 2026, puis inventaire à jour transmis par Tanguy).
- [x] **MIGR-02**: La migration produit un rapport de contrôle avant et après : nombre de lots, masse triée totale, restant par espèce et par lot identiques, sauf écarts listés et justifiés.
- [x] **MIGR-03**: Ce que la migration ne peut pas trancher (lots sans aucune masse, identifiants en double, numéros hors format, alertes de remarque) va dans un rapport d'anomalies v2 pour l'utilisatrice, sans correction silencieuse.
- [x] **MIGR-04**: Le classeur v2 s'ouvre dans Excel sans réparation, avec ses formules recalculées, ses tableaux, ses listes déroulantes et ses couleurs intacts (recette humaine).

### Lots (LOT)

- [x] **LOT-01**: Chaque lot porte une masse brute (pesée à la réception) et une masse triée (après tri), dans deux colonnes distinctes ; la masse triée est la masse finale du lot, reprise des Remarques quand elle y figure, et la masse actuelle est gardée quand elle dépasse l'origine.
- [x] **LOT-02**: Chaque lot a un statut lisible dans Excel et dans l'app : À trier, Disponible, Épuisé, Masse inconnue (calculés) ou une clôture saisie (Éliminé avec motif de liste, Fusionné avec le lot de destination, Introuvable, Épuisé (historique)) ; une clôture erronée s'annule par une colonne « clôture annulée » en ajout seul.
- [x] **LOT-03**: Le lieu de collecte est séparé en commune et site, reliés à un référentiel des sites prêt à recevoir des attributs SIG.
- [x] **LOT-04**: Le nombre de sacs, le lieu de stockage, l'ancien numéro d'un autre organisme et le second client ou programme ont chacun leur colonne ; les informations régulières sont retirées des Remarques, qui ne gardent que le texte libre.
- [x] **LOT-05**: Chaque lot a un identifiant unique en colonne de saisie figée (plus une formule), écrit par la migration et par l'app à la réception, utilisé par toutes les références ; les doublons sont tranchés avec l'utilisatrice avant la migration finale (fichier de décisions).
- [x] **LOT-06**: Plus aucune formule n'affiche `#VALEUR!` (colonnes de graines disponibles et de pépinière/ventes, lignes vides comprises), et les colonnes mortes sont retirées.

### Mouvements (MVT)

- [x] **MVT-01**: Chaque mouvement a un type (sortie chantier, semis pépinière, vente, élimination, ajustement d'inventaire, fusion sortie, fusion entrée) et une colonne « porte sur » (trié par défaut) ; une sortie de brut n'est possible qu'en exception explicite, sur un lot À trier ; une erreur de masse triée se corrige par un ajustement.
- [x] **MVT-02**: Pour chaque lot dont la masse triée dépasse le restant connu, la migration inscrit un ajustement d'inventaire égal à la différence, de sorte que le restant affiché ne change pas.
- [x] **MVT-03**: Chaque mouvement référence l'identifiant unique du lot, plus jamais le seul numéro de lot.

### Tests de germination et comptages (GERM)

- [x] **GERM-01**: Un onglet garde l'historique des comptages et des tests de germination (lot, date, type, graines par gramme, taux) ; les tests antérieurs noyés dans les Remarques y sont repris.
- [x] **GERM-02**: Le Stock montre le dernier comptage et le dernier test de chaque lot par des colonnes calculées par Excel depuis l'onglet des tests (fonctions Excel 2010 et plus) ; l'app calcule et affiche les mêmes valeurs de son côté.

### Listes et référentiels (LIST)

- [x] **LIST-01**: Les listes sont des tableaux Excel nommés, et les menus déroulants suivent la liste quand elle grandit.
- [x] **LIST-02**: Un tableau des espèces porte le code, le nom et des colonnes d'attributs prêtes à remplir (famille, port, endémisme, milieu, type de graine, durée de conservation, seuil d'alerte).

### Classeur (CLAS)

- [x] **CLAS-01**: L'onglet « Assistant N° de lot » est retiré, l'onglet « Instructions » décrit le format v2, et la base offre au moins 5 000 lignes de lots et 10 000 lignes de mouvements préformatées.

### Application (APP)

- [x] **APP-01**: L'app lit et écrit le format v2 par nom d'en-tête, avec l'écriture chirurgicale et ses contrôles (aucune écriture dans une cellule non vide ou une colonne calculée).
- [x] **APP-02**: L'utilisatrice enregistre une réception avec masse brute, commune et site, nombre de sacs et lieu de stockage ; la lecture des fiches par photo remplit ces champs.
- [x] **APP-03**: L'utilisatrice enregistre le tri d'un lot : la masse triée s'écrit sur la ligne existante et le lot passe de À trier à Disponible.
- [x] **APP-04**: L'utilisatrice clôture un lot (éliminé avec motif, fusionné avec le lot de destination et mouvements de fusion, introuvable) et peut annuler une clôture erronée.
- [x] **APP-05**: L'utilisatrice saisit un comptage ou un test de germination pour un lot.
- [x] **APP-06**: L'utilisatrice saisit un mouvement typé ; l'app refuse une sortie sur un lot non Disponible, sauf la sortie de brut en exception explicite.
- [x] **APP-07**: Le stock restant et le statut se calculent depuis la masse triée et tous les mouvements ; « stock inconnu » ne reste que pour les lots sans aucune masse.
- [x] **APP-08**: La fiche d'un lot montre son statut, ses masses brute et triée, ses mouvements typés et l'historique de ses tests.
- [x] **APP-09**: L'export, la restauration de secours et l'installation fonctionnent avec la base v2 ; l'utilisatrice installe l'app directement avec la base v2.

### Socle

- [x] **SOC-01**: Le gate du profil (`profil.gate[]`) passe vert sur toutes les cibles, journal dans `.arthemis/reports/gate-<date>.log` [tous profils]
- [x] **SOC-02**: Les tests sont 100 % verts ; aucun test retiré ni ignoré sans décision datée dans `.arthemis/events.jsonl` [tous profils]
- [x] **SOC-03**: Chaque finding critique du cycle est corrigé et re-vérifié ; aucun item `corrige_non_certifie` dans `items_ouverts[]` [tous profils]
- [x] **SOC-04**: Chaque migration du cycle se rejoue sur une base vide et sur une base au schéma du tag précédent ; migration additive ou caractère destructif validé au cadrage [web_saas]

### Design

- [x] **UX-01**: Le plan de design est validé : `checkpoints.plan_design` daté, commit cité, mode CREATION / EVOLUTION / REFONTE inscrit dans `cycle.mode_design` [tous profils, si impact UI]
- [x] **UX-02**: La DESIGN_REVIEW ne laisse aucun écart bloquant ; rapport et captures dans `.arthemis/reports/` et `docs/ui-baseline/` [tous profils, si impact UI]
- [x] **UX-03**: Aucune valeur visuelle en dur hors tokens ; chaînes visibles au vocabulaire du plan de design ; états non nominaux implémentés sur tout nouvel écran porteur de données [tous profils, si impact UI]

### Audit

- [x] **AUD-01**: Le council du profil a tourné (dev-team-council ou saas-team-council) ; rapport dans `profil.dir_audits` ; triage daté dans `checkpoints.triage` [tous profils]
- [x] **AUD-02**: Les findings reportés sont au backlog GSD (`/gsd:add-backlog`) ou dans `items_ouverts[]` ; aucun finding bloquant ni critique ouvert [tous profils]
- [x] **AUD-03**: dev-senior a relu le projet ; rapport dans `.arthemis/reports/dev-senior-<cycle>-<n>.md` ; zéro bloquant [tous profils]

### Publication

- [ ] **PUB-01**: La version est bumpée dans chaque fichier de `profil.fichiers_version[]` ; CHANGELOG généré depuis les SUMMARY du milestone, pas de mémoire [tous profils]
- [ ] **PUB-02**: Le go publication est daté et commité dans `checkpoints.go_publication` ; aucun item `uat` ou `action_humaine` qui retient la publication n'est ouvert [tous profils]
- [ ] **PUB-03**: Le tag à trois segments `vA.B.C` est posé sur le commit livré, poussé, inscrit dans `livraisons[]` et dans la ligne `**Version produit :**` de MILESTONES.md [tous profils]
- [ ] **PUB-04**: Vérification 11a passée en production : service répond, parcours critique passe, erreurs stables, migrations constatées, retour arrière encore possible ; `exploitation.verification_11a` renseigné [web_saas]
- [x] **PUB-05**: Plan de retour arrière écrit dans `exploitation.plan_retour_arriere` avant le go : annulation du code, code d'avant compatible avec la base d'après, sort des données écrites, signal de déclenchement [web_saas]

## v2 Requirements

Reportées, suivies mais hors de cette feuille de route.

### Exploitation

- **EXPL-01**: L'utilisatrice pose des questions en français sur ses données ; Claude répond à partir du classeur via des outils en lecture seule.
- **EXPL-02**: Visualisation du stock (à re-briefer, roadmap v2 section 2).
- **EXPL-03**: Alertes (lots jamais comptés, tests anciens, espèces sous seuil).
- **EXPL-04**: Sortie par besoin de chantier (à re-briefer, roadmap v2 section 3).

### Améliorations

- **AMEL-01**: Dictionnaire d'alias appris à partir des corrections de l'utilisatrice.
- **AMEL-04**: Extension automatique des tableaux au-delà des lignes préformatées.
- **AMEL-05**: Étiquettes imprimables de lots.
- **FICH-01**: Fiche papier v2 optimisée pour la photo (à re-briefer, roadmap v2 section 1).
- **SIG-01**: Module SIG d'exploitation de données, sans géolocalisation (à re-briefer, roadmap v2 section 4).

## Out of Scope

| Feature | Reason |
|---------|--------|
| Multi-utilisateur | L'utilisatrice est seule ; à revoir avec elle |
| Import d'Excel par l'utilisatrice | Nous faisons la reprise des données pour elle |
| Base de données autre qu'Excel | Décision de Tanguy : Excel reste la base |
| Restructuration du classeur par l'app | Les changements de structure passent par notre script de migration ; l'app écrit ligne par ligne |
| Migration d'une base déjà en production | L'utilisatrice installe directement la base v2 (Tanguy, 08/12/2026) |
| Géolocalisation | Décision de Tanguy du 08/12/2026 |
| Correction automatique des anomalies historiques | L'utilisatrice tranche ; on signale |
| Serveur ou hébergement hors claude.ai | Un seul canal : tout passe par Claude |

## Traceability

Rempli par la feuille de route (2026-12-08).

| Requirement | Phase | Status |
|-------------|-------|--------|
| MIGR-01 | Phase 5 | Complete |
| MIGR-02 | Phase 5 | Complete |
| MIGR-03 | Phase 5 | Complete |
| MIGR-04 | Phase 5 | Complete |
| LOT-01 | Phase 5 | Complete |
| LOT-02 | Phase 5 | Complete |
| LOT-03 | Phase 5 | Complete |
| LOT-04 | Phase 5 | Complete |
| LOT-05 | Phase 5 | Complete |
| LOT-06 | Phase 5 | Complete |
| MVT-02 | Phase 5 | Complete |
| GERM-01 | Phase 5 | Complete |
| LIST-01 | Phase 5 | Complete |
| LIST-02 | Phase 5 | Complete |
| CLAS-01 | Phase 5 | Complete |
| APP-01 | Phase 6 | Complete |
| APP-02 | Phase 6 | Complete |
| APP-06 | Phase 6 | Complete |
| APP-07 | Phase 6 | Complete |
| APP-08 | Phase 6 | Complete |
| MVT-01 | Phase 6 | Complete |
| MVT-03 | Phase 6 | Complete |
| GERM-02 | Phase 6 | Complete |
| APP-03 | Phase 7 | Complete |
| APP-04 | Phase 7 | Complete |
| APP-05 | Phase 7 | Complete |
| APP-09 | Phase 7 | Complete |
| SOC-01 | Phase 7 | Complete |
| SOC-02 | Phase 7 | Complete |
| SOC-03 | Phase 7 | Complete |
| SOC-04 | Phase 7 | Complete |
| UX-01 | Phase 7 | Complete |
| UX-02 | Phase 7 | Complete |
| UX-03 | Phase 7 | Complete |
| AUD-01 | Phase 7 | Complete |
| AUD-02 | Phase 7 | Complete |
| AUD-03 | Phase 7 | Complete |
| PUB-01 | Phase 7 | Pending (publication, après le go) |
| PUB-02 | Phase 7 | Pending (publication, après le go) |
| PUB-03 | Phase 7 | Pending (publication, après le go) |
| PUB-04 | Phase 7 | Pending (publication, après le go) |
| PUB-05 | Phase 7 | Complete |

**Coverage:**
- v1 requirements: 42 total (27 fonctionnelles, 15 de socle)
- Mapped to phases: 42 (Phase 5 : 15, Phase 6 : 8, Phase 7 : 19)
- Unmapped: 0

---
*Requirements defined: 2026-12-08*
*Last updated: 2026-12-08 after milestone v1.1 start*

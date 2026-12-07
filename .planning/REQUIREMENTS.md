# Requirements: SIRAS Seed

**Defined:** 2026-12-03
**Core Value:** Une fiche papier photographiée devient un lot juste dans la base Excel, sans ressaisie et sans quitter Claude.

## v1 Requirements

### Plateforme (PLAT)

- [x] **PLAT-01**: La propriétaire de l'app ouvre l'app sur claude.ai et voit si chaque capacité nécessaire (lecture par Claude, stockage, base, téléchargement) est disponible ou non, avec un message en français si l'une manque.
- [x] **PLAT-02**: Le classeur est rangé dans l'app (asset texte base64, empreinte SHA-256), et le pointeur de la version courante vit dans `db` ; un enregistrement ne peut jamais laisser l'app sans classeur valide (upload → pointeur → ménage, 3 versions gardées).
- [x] **PLAT-03**: Au premier lancement, l'app s'amorce seule avec la base préparée livrée dans le build, sans aucun import par l'utilisatrice.
- [x] **PLAT-05**: En secours de sinistre, un bouton discret des réglages restaure la base depuis un Excel exporté par l'app elle-même (empreinte vérifiée), et refuse tout autre fichier.
- [x] **PLAT-04**: Hors claude.ai, l'app fonctionne en développement sur un adaptateur factice qui reproduit les refus réels de la plateforme ; en production, l'absence de claude.ai affiche « ouvrez l'app dans Claude » et n'active jamais le factice.

### Classeur Excel (XLSX)

- [x] **XLSX-01**: L'app lit le classeur par nom d'en-tête : listes (espèces et codes, sites, clients, collecteurs, destinations), lots de `TabStock`, sorties de `TabSorties`.
- [x] **XLSX-02**: L'app écrit une ligne dans la première ligne vide préformatée de `TabStock` ou de `TabSorties`, uniquement dans les cellules de saisie. Toutes les autres parties du fichier restent identiques octet pour octet, et `fullCalcOnLoad` est forcé.
- [x] **XLSX-03**: L'app refuse d'écrire dans une cellule non vide ou une colonne à formule, et prévient clairement quand les lignes préformatées sont épuisées.
- [x] **XLSX-04**: Après chaque écriture, l'app relit les lignes écrites et vérifie l'intégrité du classeur avant de l'enregistrer.
- [x] **XLSX-05**: Le classeur produit s'ouvre dans Excel sans réparation, avec ses formules recalculées, ses tableaux, ses couleurs et ses listes déroulantes intacts (recette humaine).

### Base préparée (BASE)

- [x] **BASE-01**: Nous livrons une base Excel préparée à partir du classeur du 15 octobre 2026, avec tout l'historique, dans la même structure et avec au moins 1 000 lignes préformatées libres dans `TabStock`.
- [x] **BASE-02**: Les anomalies de la base (doublons, numéros hors format, années incohérentes, espèces hors liste, masse triée à 0) sont listées dans un rapport pour l'utilisatrice, sans être corrigées silencieusement.

### Règles métier (METIER)

- [x] **METIER-01**: L'app propose le numéro de lot d'une nouvelle réception au format `AASSII`, selon une règle cohérente aux changements d'année, et au rang = rang maximal de la semaine + 1.
- [x] **METIER-02**: L'app calcule elle-même le stock restant de chaque lot (masse triée moins sorties) et le nombre de graines disponibles, sans dépendre des valeurs en cache du classeur.
- [x] **METIER-03**: Un lot dont la masse triée est inconnue ou à 0 avec une masse d'origine en remarque est affiché « stock inconnu », jamais comme un stock nul ni comme un stock disponible.

### Réception par photo (RECEP)

- [x] **RECEP-01**: L'utilisatrice ajoute une ou plusieurs photos de fiches de réception (appareil photo ou fichiers).
- [x] **RECEP-02**: Sur son clic, Claude lit chaque fiche (bandeaux recadrés, un appel par fiche, file séquentielle avec arrêt et reprise) et rend pour chaque champ : la transcription brute, la valeur interprétée et une confiance (sûr, à vérifier, illisible). Un champ illisible reste vide, jamais deviné.
- [x] **RECEP-03**: L'app contrôle chaque fiche lue :
  - code espèce → nom latin de la liste, avec des candidats proposés ;
  - format du numéro de lot et cohérence avec la date ;
  - doublon avec un lot existant ;
  - site et client rapprochés des listes ;
  - conversion kg → g faite dans le code ;
  - masse triée ≤ masse brute ;
  - dates plausibles.
- [x] **RECEP-04**: L'utilisatrice valide ou corrige chaque fiche sur un écran qui montre la photo (avec zoom) à côté des champs. Les champs douteux ou en erreur sont mis en évidence, et rien n'est enregistré sans sa validation.
- [x] **RECEP-05**: Les fiches en cours (à valider, validées, rejetées) et leur statut survivent à la fermeture de l'app.
- [x] **RECEP-06**: Une fiche validée devient une ligne de `TabStock`, et la photo d'origine compressée reste rattachée au lot.
- [x] **RECEP-07**: L'utilisatrice peut saisir une fiche à la main, sans lecture par Claude, avec les mêmes contrôles (en cas de quota épuisé ou de photo inutilisable).

### Sorties (SORT)

- [x] **SORT-01**: L'utilisatrice saisit une sortie (lot, date, poids en g, destination de la liste, remarque), avec un contrôle du stock disponible qui distingue « stock insuffisant » de « stock inconnu ».
- [x] **SORT-02**: Une sortie validée devient une ligne de `TabSorties`.

### Consultation (STOCK)

- [x] **STOCK-01**: L'utilisatrice recherche un lot par numéro, espèce (nom ou code), site, client ou année.
- [x] **STOCK-02**: L'utilisatrice ouvre la fiche d'un lot : données de réception, stock restant, historique des sorties, contrôles qualité, photo de la fiche d'origine si elle existe.

### Export (EXPORT)

- [x] **EXPORT-01**: L'utilisatrice télécharge à tout moment le classeur Excel à jour, d'un clic.

### Livraison (LIVR)

- [x] **LIVR-01**: Le dépôt GitHub public, sans aucune donnée de l'utilisatrice, contient tout ce qu'il faut pour qu'elle installe l'app telle quelle en demandant à Claude de la publier sur son compte, avec sa base transmise à part. Elle devient ainsi propriétaire.
- [x] **LIVR-02**: Une mise à jour de l'app se republie sur la même URL d'artifact, sans perdre la base ni les photos.
- [x] **LIVR-03**: Un guide en français, à étapes courtes, explique l'installation et l'usage quotidien.

## v2 Requirements

### Exploitation (phase 2 du projet)

- **EXPL-01**: L'utilisatrice pose des questions en français sur ses données ; Claude répond à partir du classeur via des outils en lecture seule, et les chiffres sont calculés dans le code.
- **EXPL-02**: Tableau de bord : stock par espèce en masse et en nombre de plants possibles (quand graines/g et germination sont renseignés).
- **EXPL-03**: Alertes : lots jamais comptés, test de germination ancien (seuils par espèce fournis par l'utilisatrice), espèces sous un seuil.
- **EXPL-04**: Aide à la préparation d'une commande : quels lots prélever pour N plants d'une espèce.

### Améliorations

- **AMEL-01**: Dictionnaire d'alias appris à partir des corrections de l'utilisatrice.
- **AMEL-02**: Historique de plusieurs comptages et tests de germination par lot (selon la question 12).
- **AMEL-03**: Colonnes masse brute, nombre de sacs et lieu de stockage (selon la question 13).
- **AMEL-04**: Extension automatique des tableaux au-delà des lignes préformatées.
- **AMEL-05**: Étiquettes imprimables de lots.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Multi-utilisateur | L'utilisatrice est seule ; à revoir avec elle |
| Import d'Excel par l'utilisatrice | Nous faisons la reprise des données pour elle |
| Base de données autre qu'Excel | Décision de Tanguy : Excel reste la base |
| Refonte de la fiche papier | Structure conservée ; suggestions posées en questions |
| Formulaire mobile pour les collecteurs | La saisie terrain reste sur papier |
| Auto-enregistrement sans validation | Les erreurs de lecture manuscrite seraient écrites dans la base |
| Correction automatique des anomalies historiques | L'utilisatrice tranche ; on signale |
| Serveur ou hébergement hors claude.ai | Un seul canal : tout passe par Claude |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| PLAT-01 | Phase 1 | Complete |
| PLAT-04 | Phase 1 | Complete |
| XLSX-01 | Phase 1 | Complete |
| XLSX-02 | Phase 1 | Complete |
| XLSX-03 | Phase 1 | Complete |
| XLSX-04 | Phase 1 | Complete |
| XLSX-05 | Phase 1 | Complete |
| BASE-01 | Phase 1 | Complete |
| BASE-02 | Phase 1 | Complete |
| METIER-01 | Phase 1 | Complete |
| METIER-02 | Phase 1 | Complete |
| METIER-03 | Phase 1 | Complete |
| PLAT-02 | Phase 2 | Complete |
| PLAT-03 | Phase 2 | Complete |
| PLAT-05 | Phase 2 | Complete |
| STOCK-01 | Phase 2 | Complete |
| STOCK-02 | Phase 2 | Complete |
| EXPORT-01 | Phase 2 | Complete |
| RECEP-01 | Phase 3 | Complete |
| RECEP-02 | Phase 3 | Complete |
| RECEP-03 | Phase 3 | Complete |
| RECEP-04 | Phase 3 | Complete |
| RECEP-05 | Phase 3 | Complete |
| RECEP-06 | Phase 3 | Complete |
| RECEP-07 | Phase 3 | Complete |
| SORT-01 | Phase 4 | Complete |
| SORT-02 | Phase 4 | Complete |
| LIVR-01 | Phase 4 | Complete |
| LIVR-02 | Phase 4 | Complete |
| LIVR-03 | Phase 4 | Complete |

**Coverage:**
- v1 requirements: 30 total
- Mapped to phases: 30
- Unmapped: 0

---
*Requirements defined: 2026-12-03*
*Last updated: 2026-12-03 after roadmap creation*

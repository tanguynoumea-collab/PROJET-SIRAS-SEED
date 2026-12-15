# Journal des versions

Toutes les évolutions notables de SIRAS Seed. Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), numérotation [SemVer](https://semver.org/lang/fr/).

## [0.2.0] - 2026-12-15

Nouvelle base au format 2 et nouveaux gestes sur les lots. Première installation chez l'utilisatrice.

### Ajouté

- **Base au format 2**, préparée à partir du classeur du 15 octobre 2026 : masse brute et masse triée séparées, commune et site séparés avec un tableau des sites, nombre de sacs, lieu de stockage, ancien numéro et second client dans leurs propres colonnes. Les Remarques ne gardent que le texte libre.
- **Statut de chaque lot**, dans Excel comme dans l'app : À trier, Disponible, Épuisé, Masse inconnue, ou une clôture (Éliminé avec son motif, Fusionné dans un autre lot, Introuvable).
- **Identifiant unique** pour chaque lot, utilisé par tous les mouvements. Les numéros en double sont signalés dans le rapport d'anomalies.
- **Mouvements typés** : sortie chantier, semis pépinière, vente, élimination, ajustement d'inventaire, fusion. Une sortie porte sur le trié ; une sortie de brut reste possible en exception explicite sur un lot À trier.
- **Enregistrer le tri** d'un lot : la masse triée s'écrit sur la ligne du lot, qui passe de À trier à Disponible.
- **Clôturer un lot** (éliminé, fusionné, introuvable) et annuler une clôture faite par erreur.
- **Saisir un comptage ou un test de germination** ; l'historique des tests est repris des Remarques, et le Stock montre le dernier comptage et le dernier test de chaque lot.
- **Réception enrichie** : masse brute, commune et site, nombre de sacs et lieu de stockage, remplis aussi par la lecture de la photo.
- **Fiche du lot complète** : statut en couleur, masses brute et triée, mouvements typés, historique des tests.
- **Classeur plus solide** : plus de `#VALEUR!`, listes en tableaux nommés dont les menus suivent la liste, onglet des espèces prêt à recevoir des attributs, 5 000 lignes de lots et 10 000 lignes de mouvements prêtes.

### Changé

- L'export, la restauration de secours et l'installation travaillent avec la base au format 2. Un classeur au format 1 est refusé avec une explication.
- Le stock restant et le statut se calculent depuis la masse triée et tous les mouvements ; « stock inconnu » ne reste que pour les lots sans aucune masse.

### Sécurité des données

- Une fiche n'est jamais annoncée « ajoutée » sans avoir été écrite, même après l'échec d'une autre fiche, et une fiche lue deux fois ne crée pas de lot en double.
- Un mouvement identique à un mouvement existant demande une confirmation explicite.
- Une panne de lecture de la photo d'un lot s'affiche comme telle, avec un bouton pour réessayer.
- Le build publié est relié au code livré par une empreinte vérifiée avant publication.

### Connu, à venir

- La fiche du lot n'affiche pas encore le nombre de sacs, le motif de clôture ni quelques autres champs pourtant enregistrés.
- Calage de la lecture sur de vraies fiches de collecteurs et relevé du quota consommé par lecture : pas encore mesurés.

## [0.1.0] - 2026-12-08

Première version de l'app de gestion du stock de graines, à installer dans Claude.

### Ajouté

- **Réception par photo** : photographiez une ou plusieurs fiches de réception, Claude les lit, l'app contrôle chaque champ (listes, masses, dates, numéro de lot) et vous montre la photo à côté des champs. Les champs douteux, et toujours les masses, le numéro de lot, les remarques et le lieu de stockage, restent à vérifier. Une fiche validée devient un lot dans le classeur, avec sa photo rattachée.
- **Saisie à la main** d'une fiche, avec les mêmes contrôles, si la lecture n'est pas possible (quota épuisé, photo inutilisable).
- **File de réception conservée** : les fiches à valider, validées ou rejetées restent quand vous fermez l'app.
- **Numéro de lot proposé** au format AASSII, juste aux changements d'année.
- **Sorties** : saisie d'une sortie (lot, date, poids en grammes, destination, remarque) avec contrôle du stock disponible, historique et annulation.
- **Stock** : recherche par numéro, espèce, site, client ou année ; fiche de chaque lot avec stock restant calculé par l'app, sorties, contrôles qualité et photo d'origine. Un lot sans masse triée connue s'affiche « stock inconnu ».
- **Export Excel** d'un clic, depuis l'ordinateur ou le téléphone (Réglages). Le classeur garde ses formules, tableaux, couleurs et listes déroulantes, et s'ouvre sans réparation.
- **Votre base dans l'app** : le classeur est rangé dans l'app, avec des versions gardées. Vous pouvez revenir à une version précédente, et restaurer la base depuis un Excel exporté par l'app.
- **Base de départ préparée** à partir du classeur du 15 octobre 2026, avec tout l'historique et plus de 1 000 lignes libres. Elle s'installe seule au premier lancement.
- **État de l'app** : les Réglages montrent si la lecture par Claude, le stockage, la base et le téléchargement sont disponibles.
- **Aide** intégrée et guide d'installation et de mise à jour en français.

### Sécurité des données

- Une fiche ne peut pas être enregistrée deux fois, même depuis deux appareils ou après une coupure pendant l'enregistrement.
- Quand la base affichée n'est peut-être pas la dernière, l'app le dit et propose de la relire avant d'enregistrer ou d'exporter.
- Après un retour à une version précédente, les fiches dont le lot a disparu repassent « à valider » avec une explication.
- Le dépôt public ne contient aucune donnée de la base.

### Connu, à venir

- Calage de la lecture sur de vraies fiches de collecteurs, photos HEIC depuis un iPhone, relevé du quota consommé par lecture : à faire à l'installation.
- Deux colonnes calculées du Stock affichées en #VALEUR! sur les lignes vides dans Excel en français : corrigé dans une prochaine préparation de la base.

[0.2.0]: https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED/releases/tag/v0.2.0
[0.1.0]: https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED/releases/tag/v0.1.0

# Recette réelle de la livraison (phase 4)

Protocole joué par Tanguy et l'orchestrateur sur le second compte Claude. Public : aucune donnée de la base de l'utilisatrice, aucune adresse d'app. Les lots viennent de la base de recette synthétique du dépôt (fixture mini-v2, format 2, signée « 2 » : 29 lots et 16 mouvements). Prendre les identifiants dans l'écran Stock : un lot Disponible avec du restant (noté `<lot A>`) et un lot sans masse (noté `<lot B>`).

## Préparation

1. Produire la base de recette synthétique v2 : `npx tsx scripts/recette/produire-base-livraison.ts`. Elle est écrite sous `donnees/prepare/recette-livraison/SIRAS_base_RECETTE.xlsx` (hors dépôt, jamais committée).
2. Créer un dossier de recette vide, noté `<dossier de recette>`, y copier `SIRAS_base_RECETTE.xlsx`. Le dossier de travail est cherché AVANT Téléchargements : une base réelle éventuellement présente dans Téléchargements n'est pas prise.
3. Ouvrir le second compte Claude (app desktop onglet Code, ou terminal avec `CLAUDE_CONFIG_DIR`, comme en S9) dans ce dossier.

## 04-D1 Installation à blanc (LIVR-01)

- **Où** : second compte, `<dossier de recette>`.
- **Gestes** : coller « Installe SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED », accepter les accès, ouvrir l'adresse rendue.
- **Relevés à coller** : durée, frictions, adresse rendue (à ne pas recopier dans le dépôt), présence de `SIRAS_ADRESSE.txt` hors du dossier du dépôt, suppression de `SIRAS_ANNEXE`.
- **Attendu** : app ouverte avec « Votre base est prête » et 29 lots, sans Node ni Git.

## 04-D2 Sortie et annulation réelles (SORT-01, SORT-02)

- **Où** : app installée, écran Sorties et fiche de `<lot A>`.
- **Gestes** :
  1. Enregistrer une sortie de 12,5 g sur `<lot A>` vers une destination de la liste.
  2. Provoquer « Stock insuffisant » (poids trop grand), « Stock inconnu » (lot sans masse) et le message D-03 sur `<lot B>`.
  3. « Annuler cette sortie » puis « Confirmer l'annulation » ; regarder l'historique du lot.
  4. Exporter l'Excel, puis : `npx tsx scripts/recette/verifier-export.ts "<export>"` : `lots` et `mouvements` égaux aux comptes attendus (29 lots ; 16 mouvements plus ceux saisis).
  5. Ouvrir l'export dans Excel.
- **Relevés à coller** : le JSON rendu (il ne contient aucune valeur de cellule), le message affiché pour chaque refus.
- **Attendu** : `ok` vrai et `mouvements` en hausse du nombre de mouvements enregistrés (une sortie, une annulation) ; historique du lot à jour ; Excel s'ouvre sans réparation.

## 04-D3 Mise à jour sur le second compte (LIVR-02)

- **Où** : second compte, même dossier qu'en 04-D1.
- **Gestes** : lire une fiche avec photo (ou en ajouter une) pour rattacher une photo ; relever le `seq` de `base/pointeur` ; coller « Mets à jour SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED » ; rouvrir l'app ; relever le `seq`.
- **Relevés à coller** : `seq` avant et après, adresse identique oui/non, annexe servie oui/non.
- **Attendu** : même adresse, pointeur prouvé puis annexe retirée (`base/SIRAS_base.json` non servi), `seq` inchangé, sortie, rectification et photo toujours là.

## 04-D4 Republication sur l'artifact de Tanguy

- **Où** : artifact privé de Tanguy, republié par l'orchestrateur au point d'arrêt `go_publication`, selon INSTALLATION.md §6.
- **Gestes** : relever `base/pointeur` et `photos/*` avant ; laisser l'orchestrateur republier ; ouvrir l'app et la fiche d'un lot d'essai de la recette 03.
- **Relevés à coller** : `seq` avant et après, annexe retirée oui/non.
- **Attendu** : `seq` identique, annexe retirée (fin de la réserve R1), photo du lot d'essai affichée, écrans Sorties et Aide présents.

## 04-D5 Deux onglets en réel

- **Où** : deux onglets de la même app (second compte ou artifact de Tanguy).
- **Gestes** : une sortie dans l'onglet 1 puis tout de suite une fiche manuelle dans l'onglet 2 ; puis l'inverse ; exporter et lancer `verifier-export`, puis comparer les comptes `lots` et `mouvements` à ceux attendus.
- **Relevés à coller** : le message affiché (« Un autre onglet enregistre » ou « Votre base a changé entre-temps »), le JSON de `verifier-export`.
- **Attendu** : le second enregistrement est refusé avec un message clair puis réussit après relecture, aucune ligne en double (comptes `lots` et `mouvements` exacts).

## 04-D6 Quota d'une lecture de fiche

- **Où** : page d'usage de Claude du compte qui lit.
- **Gestes** : relever le quota, lire UNE fiche (niveau Standard), relever le quota.
- **Relevés à coller** : les deux relevés, tels quels.
- **Attendu** : deux relevés notés, aucune estimation.

## 04-D7 Guide suivi sans aide (LIVR-03)

- **Où** : `GUIDE.md` et écran Aide de l'app installée.
- **Gestes** : lire le guide et l'Aide comme l'utilisatrice, suivre l'installation et la mise à jour avec eux seuls.
- **Relevés à coller** : toute étape ambiguë, tout mot technique.
- **Attendu** : aucune étape ambiguë, aucun mot technique, phrases à coller identiques à celles qui marchent.

## 04-D8 Contrôle visuel des écrans Sorties et Aide

- **Où** : app installée, largeurs 1280 px, environ 700 px (panneau) et 375 px, thème clair puis sombre.
- **Gestes** : ouvrir Sorties (formulaire, erreurs, avertissement, succès, historique) et Aide à chaque largeur et dans chaque thème.
- **Relevés à coller** : une ligne par largeur et thème (OK ou défaut).
- **Attendu** : aucun débordement horizontal, erreurs rouges et avertissements ocres lisibles avec leur icône, boutons lisibles dans les deux thèmes.

## 07-D2 Gestes du format 2

- **Où** : app installée sur la base de recette v2 (ou sur `donnees/recette/recette-v2.xlsx`, produit par `npx tsx scripts/recette/produire-classeur-recette-v2.ts`, qui joue déjà tous les gestes côté écriture).
- **Gestes** : dans l'app, trier un lot À trier, enregistrer un test de germination, éliminer un lot Disponible avec un motif, en fusionner un autre dans un lot de destination, annuler la clôture du lot éliminé ; puis exporter et lancer `npx tsx scripts/recette/verifier-export.ts "<export>"`.
- **Relevés à coller** : le JSON de `verifier-export` (comptes `lots` et `mouvements`), le statut affiché de chaque lot touché.
- **Attendu** : `ok` vrai ; `lots` inchangé ; `mouvements` augmenté des mouvements du restant éliminé, fusionné ; lot trié Disponible ; lot à clôture annulée revenu à son statut calculé ; Excel s'ouvre sans réparation.

## Fin

Le rapport est rédigé par l'orchestrateur, anonymisé : libellés génériques pour toute espèce, tout site ou client. Restent seulement les statuts, `seq`, durées, quota, codes, lettres de colonnes, numéros de ligne et numéros synthétiques du mini-classeur.

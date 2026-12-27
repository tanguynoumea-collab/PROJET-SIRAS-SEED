# Conseil d'approche : cycle 3 : visualisation du stock

Date : 2026-12-27. Question : comment implémenter le milestone v1.2, dans le périmètre fixé par `cadrage-3.md` ?
Méthode : cinq avis indépendants, cinq relectures à l'aveugle, puis synthèse. Les points marqués « vérifié » ont été
relus dans le code par l'orchestrateur. Le conseil n'a lancé aucun test.

## Faits mesurés sur la base livrée (comptes seulement)

- 2 801 lots, dont 699 Disponible, 22 À trier et 439 Masse inconnue.
- 591 espèces, noms distincts une fois normalisés. 97 ont du stock disponible, 60 autres n'ont que des lots à trier ou de
  masse inconnue. 25 lots portent une espèce absente de `TabEspeces`.
- `TabEspeces` : les cellules des 7 colonnes d'attributs existent toutes et sont vides. H4 du cadrage est confirmée : aucune
  migration.
- Lots disponibles : 194 comptés et testés, 123 comptés seulement, 38 testés seulement, 344 ni l'un ni l'autre.
- Dernier test de germination : 467 jamais, 213 de plus de 12 mois, 16 récents, 3 sans date.

## Pièges trouvés

1. **La signature des exports (vérifié, `signature.ts:110`).** L'empreinte sérialise `listes: c.listes` en bloc. Ajouter un
   champ à `EspeceV2`, même vide, ferait refuser comme « modifiés » tous les exports et l'annexe signés en v0.2.0.
2. **Deux versions précédentes seulement (vérifié, `depot.ts` et `types.ts`, `max(2)`).** Trois écritures, quelles qu'elles
   soient, effacent l'état d'avant. Le cadrage dit l'écriture « réversible par les versions gardées » : c'est trop optimiste.
   Garder plus de versions rendrait le pointeur illisible par la v0.2.0.
3. **Restaurer remplace tout le classeur (vérifié, `VersionsBase.tsx`, `Secours.tsx`).** Annuler ainsi une erreur d'attribut
   effacerait les lots saisis depuis. À l'inverse, restaurer un ancien export efface les attributs, et l'écran, qui ne compare
   que lots et mouvements, ne le montre pas.
4. **Deux des quatre questions seront vides à la livraison** : aucun seuil ni aucune durée n'est renseigné.
5. **ALR-02 et ALR-03 réunies visent 680 à 683 lots sur 699 pour la seule germination.** C'est un état des lieux, pas une alerte.

## Architecture retenue

### 1. Lecture et signature (à faire en premier)

- `listes.especes` reste `{code, espece}`. Une collection séparée, `ClasseurV2.attributsEspeces`, porte la ligne et les sept attributs.
- `SIRAS_EMPREINTE` ne change pas. Les attributs sont signés dans `SIRAS_EMPREINTE_ESPECES` : absente, l'export est accepté ;
  présente, elle est vérifiée. La v0.2.0 l'ignore : ses exports se restaurent en v0.3.0, et inversement.
- Un attribut mal typé devient « illisible ». Il n'empêche jamais la base de s'ouvrir.
- Les écrans Secours et « Revenir à cette version » comptent aussi les espèces renseignées et annoncent une perte.

### 2. Calcul

- Un module pur, `domaine/stock/syntheseStock.ts` : `calculerSynthese(vue, attributs, aujourdhui)`. Hors de `calculerVue`, qui
  ne dépend pas de la date et que chaque écriture rejoue. Mémoïsation à une entrée, clé (vue, jour local).
- Trié : lots Disponible seulement. Brut : lots À trier, masse brute moins le brut sorti. Jamais additionnés.
- Masse inconnue : un nombre de lots, jamais des grammes.
- Plants : arrondi une seule fois, sur la somme, toujours avec sa couverture (« estimation haute, sur 3 lots sur 7 ») et
  l'ancienneté des tests utilisés.
- Seuil : strictement inférieur ; « à vérifier » quand l'espèce a aussi des lots à trier ou de masse inconnue.
- Une espèce sous son seuil avec 0 g figure dans l'alerte. Son clic mène à la fiche espèce, pas à un Stock vide.
- Durée de conservation en mois. Test ancien : 12 mois calendaires dépassés. Test sans date : catégorie à part.
- Les 25 lots hors liste forment un groupe visible, sans fiche modifiable.

### 3. Filtre du Stock

- `filtreStatut` devient `FiltreStock { statut?, espece?, critere? }`, conditions cumulées. On stocke le critère, jamais une
  liste de lignes, qui périmerait à la relecture.
- Un seul prédicat sert au compte du visuel et à la liste : les deux nombres sont égaux par construction.
- Chaque condition est une puce visible et effaçable, car le filtre survit à la navigation. La recherche et la pagination locales
  de l'écran sont remises à zéro quand il change. Pas de filtre dans l'adresse.
- Le critère « vieillit » impose son tri, du plus urgent au moins urgent (TDB-03).

### 4. Écriture dans l'onglet Espèces

- Une opération séparée, `modifierEspece`, sans paramètre de table. `preparerCellule`, `completerCellulesV2` et les gardes des
  lots restent intactes. Seule la fin commune (réversibilité, zip, intégrité) est extraite d'`operation.ts`.
- Les colonnes permises portent un marqueur dans `colonnesV2.ts`. Code et Espèce en sont exclus.
- Préconditions : ligne, code et nom exacts, et l'ancienne valeur exacte de chaque champ modifié.
- Preuve : la feuille Espèces est la seule partie du fichier qui change, donc lots, mouvements et tests sont identiques à
  l'octet. Toute la table est relue, et seules les cellules visées ont changé.
- Un seul enregistrement par fiche, tous champs groupés, et aucun si rien ne change.
- Réutilise `executerEcriture` et `confirmerEcriture`, avec sa permission, sa clé de verrou et son comparateur après accusé perdu.
- Durée et seuil strictement positifs. Textes nettoyés et bornés en longueur.

### 5. Écran

- **Deux niveaux.** « Alertes » : sous le seuil, durée dépassée. « À compléter », en ton neutre : comptages, tests et attributs
  manquants, regroupés par espèce, dix lignes puis la suite. ALR-01 à ALR-03 restent toutes couvertes.
- **Stock par espèce** : liste avec une barre en **nombre de lots** par état et les grammes en chiffres, car des grammes ne se
  comparent pas d'une espèce à l'autre. Les 97 espèces en stock d'abord, les 60 autres repliées, le reste par la recherche.
- **Âge des lots** : histogramme par année, utile dès le premier jour, étiqueté « âge », sans couleur d'urgence. L'urgence
  s'y ajoute quand la durée existe.
- **Seuils** : barre stock sur seuil. **Suivi** : comptages et tests en barres segmentées.
- Sans attributs, l'écran invite à renseigner d'abord les espèces en stock.
- SVG simple ; textes et boutons en HTML.

### 6. Ordre et tests décisifs

Ordre : signature et lecture, synthèse, filtre du Stock, écran (phase 8) ; `modifierEspece`, fiche espèce (phase 9) ; finitions
(phase 10). Les phases 8 et 9 se publient ensemble. Le plan de design est validé avant la phase 8.

- Un export signé par la v0.2.0, figé en fixture, reste accepté ; un export v0.3.0 garde l'empreinte v0.2.0.
- Compte de chaque visuel égal à la longueur de la liste ouverte, pour chaque critère.
- Synthèse égale à un calcul de référence écrit à part, depuis les cellules brutes.
- Remplir, corriger ; ancienne valeur changée ailleurs : refus ; accusé perdu ; Code, Espèce et formules refusés.
- Ouverture dans Excel sans réparation après modification d'une espèce.

### Retour arrière (pour PUB-05)

Une valeur fausse se corrige dans la fiche espèce. La restauration est un dernier recours, parce qu'elle remplace tout. Un export
est conseillé avant la première série de saisies. Cette règle remplace la phrase du cadrage sur les versions gardées.

## Alternatives écartées

| Alternative | Pourquoi |
|---|---|
| Ajouter une option « réécriture permise » au noyau des lots | Une erreur d'appel suffirait à détruire une masse |
| Attributs dans l'empreinte existante | La v0.2.0 refuserait les exports, ce qui coupe le retour arrière |
| Garder plus de deux versions | Pointeur illisible par la v0.2.0 |
| Faire la fiche espèce avant le tableau de bord | Elle s'ouvre depuis lui et réutilise ses calculs ; rien n'est publié entre les deux |
| Barres en grammes entre espèces | Comparaison trompeuse, les graines n'ont pas la même taille |
| Moteur de filtres, bibliothèque de graphiques, saisie en masse, ajout d'espèce, cache persistant | Hors besoin |

## Notes du conseil

- **Accord des cinq** : calcul pur hors de `calculerVue`, prédicat unique, écriture séparée, alertes en deux niveaux, vidage permis.
- **Désaccord** : l'ordre des phases 8 et 9. Un avis sur cinq voulait l'inverser. L'ordre de la feuille de route est gardé.
- **Classement moyen à l'aveugle** : Red-teamer 1,6 ; Premiers principes 2,0 ; Rigoriste 2,4 ; Généraliste 4,0 ; Pragmatique 5,0.
- **Apport des relecteurs** : le piège 3 et l'espèce sous son seuil à 0 g, manqués par les cinq avis.

## À décider par Tanguy

- **Vider un attribut.** La décision 6 du cadrage autorise à corriger une valeur, sans dire si l'on peut l'effacer. Les cinq avis
  recommandent de le permettre par un bouton explicite. Sinon, un seuil saisi sur la mauvaise espèce ne pourrait plus
  redevenir « non renseigné ».

## À confirmer avec l'utilisatrice

- 12 mois rend presque tous les tests « anciens » (H3).
- Masse × graines × taux compte des germinations, pas des plants : d'où « estimation haute » (H1).

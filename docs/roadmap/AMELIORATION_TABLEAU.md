# Étape préalable : amélioration du tableau (proposition à valider)

**Statut :** validée par Tanguy le 08/12/2026, avec les précisions de la section 0. Elle sert de cadrage au cycle 2.
**Cadre fixé par Tanguy (08/12/2026) :** on peut modifier le format Excel de la base quand cela améliore vraiment la gestion du
stock (entrées, sorties, données). Excel reste la base. Les masses inconnues sont à reprendre depuis les Remarques.
**Source de l'audit :** la base préparée `Stock_graines_base_v1.xlsx` (2 801 lots, 181 sorties), lue en lecture seule.
Ce document est dans un dépôt public : il ne contient que des comptes, aucun nom d'espèce, de site, de client ni de chantier.

---

## 0. Réponses et précisions de Tanguy (08/12/2026)

- **Tous les changements proposés sont retenus** (indispensables, recommandés et optionnels), avec les précisions ci-dessous.
- **Masse brute et masse triée sont deux choses distinctes.** Les graines récoltées ne sont pas exploitables en l'état : elles
  sont triées. La masse brute est pesée à la réception, la masse triée après le tri. Un lot qui reçoit sa masse triée change de statut.
- **Une sortie se fait sur la masse triée**, sauf exception prévue et explicite (sortie de brut).
- **Remarques au minimum :** toute information qui a une forme régulière va dans une colonne normalisée ; la remarque reste pour le libre.
- **Q1, date de l'inventaire :** sans objet pour l'instant. La migration se fait sur la base du 15 octobre et **doit pouvoir
  être rejouée** sur l'inventaire à jour que Tanguy transmettra plus tard.
- **Q2, masse actuelle supérieure à l'origine (166 lots) :** on garde la masse triée actuelle comme masse finale, sans ajustement.
- **Q3, clients à deux valeurs :** inconnu. Question 24 posée à l'utilisatrice ; en attendant, deux colonnes, sans perte.
- **Q4, statuts :** proposés ci-dessous.
- **Q5 :** l'utilisatrice installera directement la nouvelle base (aucune migration de base vivante).

### Statuts proposés (Q4)

Le statut affiché est la **clôture** si elle est renseignée, sinon le **statut calculé**. Les deux sont tenus par l'app et par
une formule dans Excel, pour que le classeur reste juste sans l'app.

| Statut | Comment il est obtenu | Sorties possibles |
|---|---|---|
| **À trier** | Calculé : lot reçu, masse triée pas encore saisie | Seulement une sortie de brut, en exception explicite |
| **Disponible** | Calculé : masse triée saisie, restant supérieur à 0 | Oui, sur la masse triée |
| **Épuisé** | Calculé : restant à 0 ou moins | Non |
| **Éliminé** | Clôture saisie, avec un motif de liste (graines immatures, parasitées, éliminé à l'inventaire, autre) | Non |
| **Fusionné** | Clôture saisie, avec le lot de destination dans une colonne « Fusionné dans » | Non |
| **Introuvable** | Clôture saisie : lot absent à l'inventaire | Non |

Les lots historiques sans aucune masse ni remarque ne deviennent pas « À trier » en silence : ils vont dans le rapport
d'anomalies pour qu'elle tranche.

## 1. Ce que l'audit a trouvé

### 1.1 Le piège des masses : le 0 ne veut pas dire « inconnu »

Tu avais raison : la masse d'origine est bien dans les Remarques, sous une forme régulière et lisible par programme
(« Masse triée d'origine (fiche de réception) : X g »), sur 1 995 lots. Mais en croisant les deux colonnes, on comprend ce
que contient vraiment « Masse triée (g) » : **la quantité restante lors d'un ancien inventaire, pas la masse reçue.**

| Cas | Lots | Lecture |
|---|---:|---|
| Masse triée à 0, masse d'origine en remarque | 1 470 | Lot **épuisé** à l'inventaire : reçu X g, il restait 0. Les sorties n'ont jamais été tracées. |
| Masse triée > 0, origine plus grande | 355 | Lot **entamé** : la masse triée est le restant. |
| Masse triée > 0, origine plus petite | 166 | Écarts le plus souvent faibles (re-pesée, séchage ?). À trancher. |
| Masse triée > 0, origine égale | 4 | Cohérent. |
| Masse triée > 0, sans origine | 220 | La masse triée est la seule connue. |
| Masse triée à 0, sans origine | 561 | Dont 369 sans aucune remarque ; les autres disent « entièrement semé », « éliminé », « fusionné »… |
| Masse triée vide | 25 | Lots récents ou incomplets. |

59 lots portent en plus « Sorties notées avant juin 2026 : X », et 19 sorties du tableau ont pour destination un libellé de
correction du stock : ce sont des ajustements d'inventaire déguisés en sorties.

**Conséquence 1.** L'app affiche aujourd'hui « stock inconnu » pour ces 2 031 lots, alors que la plupart sont probablement
épuisés. Le stock réel est donc mieux connu qu'on ne le croyait.

**Conséquence 2, le piège.** Recopier bêtement la masse d'origine dans « Masse triée » ferait **réapparaître 1 470 lots pleins**
qui sont vides sur l'étagère. La bonne correction remet la masse reçue à sa place **et** inscrit, pour chaque lot, un mouvement
de reprise d'inventaire égal à la différence. Le restant affiché ne change pas, mais l'historique devient juste.

### 1.2 Des informations noyées dans les Remarques

| Information | Lots | Où elle devrait vivre |
|---|---:|---|
| Statut de fin de vie : entièrement fourni ou semé, éliminé, fusionné, introuvable à l'inventaire | 130, 141, 23, 9 | Une colonne « Statut » |
| Tests de germination ou comptages antérieurs | 39 | Un historique des tests |
| Nombre de sacs | 42 | Une colonne (champ de la fiche) |
| Lieu de stockage | 3 | Une colonne (la liste existe déjà, deux valeurs) |
| Ancien numéro de lot d'un autre organisme | 25 | Une colonne optionnelle |
| Alertes « ATTENTION : noté… » | 20 | Restent en remarque, mais remontées comme anomalies |

### 1.3 Structure et identité

- **Identité des lots.** 45 lignes partagent un numéro de lot, 26 numéros sont hors format (suffixes « bis », lettres), et
  3 identifiants complets (code espèce + numéro) sont en double. Les sorties ne référencent que le numéro : 2 sorties tombent sur
  un numéro porté par plusieurs lots, et l'app ne peut pas savoir lequel.
- **Lieu de collecte.** 69 valeurs dans une seule colonne, dont 1 190 lots écrits « Commune (site) ». Commune et site mélangés,
  aucun référentiel : c'est le principal obstacle au futur module SIG.
- **Clients combinés.** 100 lots ont deux valeurs dans la case « Client », presque toujours un client associé à un même libellé de
  programme (forme « Client/Programme »). Ce libellé ressemble à un type de collecte plutôt qu'à un client.
- **Colonnes mortes ou cassées.** « Masse brute » est remplie sur 31 lots sur 2 801. « Pépinière / Ventes » affiche `#VALUE!`
  sur 111 lots en Excel français (F2). « Nb graines disponibles » affiche `#VALEUR!` sur les lignes vides (F1). Une colonne
  « Colonne1 » vide traîne dans les Sorties.
- **Listes.** Ce sont des plages simples, et les menus déroulants s'arrêtent à une ligne fixe (F3) : une liste qui grandit
  n'est plus proposée dans Excel.
- **Onglet « Assistant N° de lot ».** Sa formule est fausse aux changements d'année, et l'app calcule maintenant elle-même le numéro.
- **Germination.** Le taux est à 0 sur 279 lots, dont 274 avec une date de mise en germination : ce sont de vrais 0 %, pas des
  trous. Une seule date et un seul taux par lot : les tests successifs sont perdus (ou noyés en remarque).

---

## 2. Principes de la refonte

1. **Excel reste la base**, lisible et utilisable par l'utilisatrice sans l'app.
2. **L'app continue d'écrire ligne par ligne, de façon chirurgicale.** Les changements de structure ne sont faits qu'une fois, par
   **notre script de migration**, sur la base préparée. L'app n'apprend pas à restructurer un classeur.
3. **Chaque migration est vérifiable et réversible :** le fichier d'origine est conservé, et un rapport compare les totaux avant
   et après (nombre de lots, masse totale reçue, masse totale restante par espèce). Aucun restant ne doit changer sans raison écrite.
4. **Rien n'est corrigé en silence :** ce que le script ne peut pas trancher va dans le rapport d'anomalies, pour elle.
5. **Chaque changement se justifie** par un usage : saisie, sortie, consultation ou l'une des étapes suivantes (fiche,
   visualisation, sortie par besoin, SIG).

---

## 3. Changements proposés

Priorité : **[I]** indispensable, **[R]** recommandé, **[O]** optionnel.

### Lots (onglet Stock)

| # | Changement | Pourquoi | Priorité |
|---|---|---|---|
| L1 | « Masse triée (g) » = masse reçue après tri, toujours (reprise depuis les Remarques quand elle y est) | Une colonne, un sens. Base de tout calcul de stock. | I |
| L2 | Colonne « Statut » : actif, épuisé (calculé), éliminé, fusionné, introuvable (saisis, avec motif) | Fin des statuts noyés en remarque ; un lot éliminé n'est plus jamais proposé en sortie. | I |
| L3 | « Lieu de collecte » coupé en « Commune » et « Site », reliés à un référentiel des sites | Saisie propre, recherche fiable, et socle du SIG (chaque site recevra plus tard ses attributs SIG). | R |
| L4 | Colonnes « Nombre de sacs » et « Lieu de stockage » | Champs de la fiche ; le lieu de stockage sert à retrouver les graines sur l'étagère. | R |
| L5 | « Client » unique, et le libellé de programme dans une colonne « Type de collecte » | Fin des 100 cases doubles ; statistiques par client justes. À confirmer (question Q3). | R |
| L6 | Colonne « Ancien numéro (autre organisme) » | 25 lots, traçabilité. | O |
| L7 | « Pépinière / Ventes » et « Nb graines disponibles » : formules corrigées (F1, F2), ou retirées si l'app les remplace | Plus de `#VALEUR!`. | I |
| L8 | « Masse brute (g) » gardée | Champ de la fiche, coût nul. | O |

### Mouvements (onglet Sorties)

| # | Changement | Pourquoi | Priorité |
|---|---|---|---|
| M1 | Colonne « Type de mouvement » : sortie chantier, semis pépinière, vente, élimination, ajustement d'inventaire | Une sortie de chantier n'est pas une rectification d'inventaire. Base de la sortie par besoin et des inventaires futurs. | I |
| M2 | Reprise historique : un mouvement « ajustement d'inventaire » par lot concerné, égal à masse reçue moins masse triée actuelle | Le restant reste identique, l'historique devient juste (environ 1 825 mouvements générés). | I |
| M3 | Les mouvements référencent l'identifiant unique du lot, plus le seul numéro ; les 3 identifiants en double sont corrigés avec elle | Fin des sorties ambiguës. | I |
| M4 | « Colonne1 » supprimée | Colonne vide. | I |
| M5 | Chantier distinct de la destination | Prépare la sortie par besoin (re-briefée plus tard). | O, à décider au brief de la section 3 |

### Tests de germination et comptages (onglet nouveau)

| # | Changement | Pourquoi | Priorité |
|---|---|---|---|
| T1 | Un onglet d'historique des tests : lot, date, type (comptage ou germination), graines par gramme, taux | Plusieurs tests par lot (question 12) ; l'âge du dernier test sert à la visualisation et à la sortie par besoin. Les 39 tests noyés en remarque y sont repris. | R |
| T2 | Les colonnes actuelles du Stock deviennent « dernier comptage » et « dernier test », tenues à jour par l'app | Le Stock reste lisible d'un coup d'œil. | R |

### Espèces et listes (onglet Listes)

| # | Changement | Pourquoi | Priorité |
|---|---|---|---|
| E1 | Les listes deviennent des tableaux Excel nommés : les menus déroulants suivent la liste quand elle grandit | Corrige F3 pour de bon. | I |
| E2 | Tableau des espèces avec des colonnes d'attributs vides : famille, port, endémisme, milieu, type de graine, durée de conservation, seuil d'alerte | Préparé maintenant, rempli au brief de la visualisation. | R |
| E3 | Référentiel des sites : commune, site, et plus tard les attributs SIG (substrat, altitude, zone) | Socle du module SIG sans géolocalisation. | R |

### Classeur

| # | Changement | Pourquoi | Priorité |
|---|---|---|---|
| C1 | Onglet « Assistant N° de lot » retiré | Formule fausse, l'app calcule le numéro. | R |
| C2 | Onglet « Instructions » réécrit pour le nouveau format | Le classeur reste utilisable seul. | I |
| C3 | Marge de lignes préformatées portée à 5 000 lots et 10 000 mouvements | Plusieurs années de marge (environ 280 lots par an). L'extension automatique reste un travail à part. | R |

---

## 4. Ce que ça change dans l'app

- Lecture et écriture par nom d'en-tête : nouvelles colonnes et nouvel onglet à déclarer, contrôles d'écriture à étendre.
- Calcul du stock : restant = masse reçue moins tous les mouvements ; « stock inconnu » ne reste que pour les vrais inconnus.
- Saisie : statut, commune et site, sacs, lieu de stockage ; type de mouvement dans le formulaire des sorties.
- Fiche d'un lot : historique des tests, statut, mouvements typés.
- Restauration de secours et export : à vérifier sur le nouveau format.
- Base livrée : le script de préparation devient un script de migration v1 vers v2, avec son rapport de contrôle.

## 5. Questions avant de lancer

- **Q1.** À quelle date l'inventaire qui a donné les masses actuelles a-t-il été fait ? Les remarques laissent penser à mai ou
  juin 2026. Cette date sera celle des mouvements de reprise.
- **Q2.** Pour les 166 lots dont la masse actuelle dépasse la masse d'origine : on garde la masse actuelle comme masse reçue
  (re-pesée après séchage), ou on garde l'origine avec un ajustement positif ?
- **Q3.** Le libellé associé aux clients dans les cases doubles est-il un type de collecte (à mettre dans sa propre colonne) ou
  un vrai client ?
- **Q4.** La liste des statuts (actif, épuisé, éliminé, fusionné, introuvable) lui convient-elle ?
- **Q5.** L'utilisatrice installe-t-elle la v0.1.0 maintenant, ou directement la version avec la nouvelle base ? Installer
  directement la nouvelle base évite de migrer une base déjà vivante (recommandé).
- **Q6.** Parmi les changements, lesquels retiens-tu ? Proposition : tout le [I] et le [R], le [O] au cas par cas.

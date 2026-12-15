# Roadmap SIRAS Seed : version suivante (brief du 8 décembre 2026, challengé)

**Statut :** orientation validée par Tanguy le 08/12/2026 ; chaque section sera re-briefée avant son lancement.
**Source :** le brief collé par Tanguy le 08/12/2026 (quatre sections), repris tel quel ci-dessous, chacune suivie de son challenge.

## Décisions de Tanguy du 08/12/2026

- **v0.1.0 validée** par Tanguy sur son compte : c'est la base de la suite (D3 tranchée).
- **Étape préalable ajoutée : « Amélioration du tableau »**, avant toutes les autres. On s'autorise à modifier le format Excel de
  la base quand cela améliore vraiment la gestion du stock. Proposition : [AMELIORATION_TABLEAU.md](AMELIORATION_TABLEAU.md).
- **Masses inconnues :** reprises depuis les Remarques dans cette étape préalable (question 9 tranchée).
- **Claude App et module SIG : la direction est la bonne.** Le SIG est de l'**exploitation de données SIG** (topographie,
  géologie, météo) ; **aucune géolocalisation** n'est voulue.
- **Chaque section (fiche, visualisation, sortie par besoin, SIG) est re-briefée avec Tanguy avant de se lancer.**

---

## Ce qui conditionne toute la suite

1. **La v0.1.0 n'est pas encore chez l'utilisatrice.** L'installation est en attente, les fiches réelles n'ont jamais été reçues
   (question 1), et le mail de questions n'est pas parti. On s'apprête à construire la v2 sur une v1 que personne n'a utilisée.
   Deux à quatre semaines d'usage réel donnent ce qu'aucune spécification ne donnera : les champs que Claude lit mal, ce qu'elle
   consulte vraiment, ce qui lui manque.
2. **Les deux tiers du stock ont une masse inconnue.** 2 031 lots sur 2 801 ont une « Masse triée » à 0, avec la masse d'origine
   dans les Remarques (question 9, en attente). Tout indicateur, toute suggestion de sortie et tout « stock par espèce » calculé
   aujourd'hui est faux pour ces lots. Trancher la question 9 et reprendre ces masses est un prérequis des sections 2 et 3.
3. **La plateforme n'a pas de réseau.** Une Claude App ne charge rien depuis internet : pas de fond de carte en ligne, pas d'API
   météo, pas de géocodage à la volée. Tout ce qui est géographique doit être préparé par nous et embarqué dans l'app (ou dans sa
   base). La liste des capacités de ce compte ne contient pas non plus de position GPS du téléphone.
4. **Excel reste la base** (décision de Tanguy). Les sections 3 et 4 créent des objets que le classeur ne connaît pas (besoins de
   chantier, zones de récolte, statuts de zone). Il faut décider où ils vivent avant de les construire (voir les décisions D1 et D2).

---

## Section 1 : fiche papier optimisée pour la photo

> Adapter la fiche à remplir à la main pour optimiser la qualité de l'analyse par photo (retirer les champs de déco inutiles,
> laisser plus de place à l'écriture, avec le moins de traits foncés sous les textes).

**Verdict : oui, en premier, mais sur preuves et en pensant aux sections suivantes.**

- **Ça annule une décision du cycle 1** (« la fiche garde sa structure », refonte hors périmètre). C'est ta décision, tu peux la
  défaire : je la consigne comme telle.
- **On optimise à l'aveugle tant qu'on n'a pas de vraies fiches remplies.** Le bon ordre : 20 à 30 fiches réelles photographiées,
  lues par l'app, et un taux d'erreur mesuré champ par champ. On redessine ce qui échoue, pas ce qui nous semble moche.
- **La fiche et l'app sont couplées.** L'app découpe la photo en bandeaux selon la mise en page CANVA1 et son prompt nomme les
  champs. Une nouvelle fiche oblige à refaire le découpage et le prompt, et les deux versions vont coexister plusieurs mois (stock
  de fiches imprimées). Il faut un **repère de version imprimé** (« Fiche v2 ») et quatre **repères d'angle** pour que l'app
  reconnaisse la version et redresse la photo.
- **Ce que la fiche doit gagner :** une case par chiffre pour les masses, les dates et le code espèce (question 19) ; des lignes
  d'écriture en gris clair, voire en couleur claire que la lecture ignore, au lieu de traits noirs ; des cases à cocher pour les
  listes courtes (client, destination) ; la suppression des blocs remplis des semaines plus tard (qualité, étiquettes pépinière :
  question 20), qui se saisissent mieux dans l'app.
- **Elle doit préparer le SIG dès maintenant.** Si la section 4 se fait, la fiche doit porter la zone de récolte (code ou nom de
  zone, éventuellement des coordonnées GPS lues sur le téléphone du collecteur). Refaire la fiche deux fois serait le pire scénario :
  la décision D2 doit être prise avant de figer la v2 de la fiche.
- **Livrable :** un PDF A4 imprimable (et la source modifiable), plus l'adaptation de la lecture dans l'app.

## Section 2 : visualisation du stock

> KPI ultra visuels du stock, par type de graine, ancienneté et spécificité. Gros travail à faire sur la visualisation.

**Verdict : oui, mais on part des décisions qu'elle prend, pas des graphiques.**

- **Recoupe les exigences v2 existantes** EXPL-02 (tableau de bord par espèce) et EXPL-03 (alertes). On les reprend ici, on ne
  les duplique pas.
- **« KPI » sans question = tableau de bord décoratif.** Je propose de partir de trois à cinq questions qu'elle se pose vraiment,
  par exemple : « qu'est-ce que j'ai pour telle espèce ? », « qu'est-ce qui vieillit et doit sortir en priorité ? », « quelles
  espèces sont sous le seuil ? », « quels lots n'ont jamais été comptés ou testés ? ». Chaque visuel répond à une question.
- **« Stock inconnu » doit être une couleur à part entière** tant que la question 9 n'est pas réglée, jamais un zéro ni un trou.
- **« Type de graine » et « spécificité » n'existent pas dans les données.** Les listes n'ont que l'espèce et son code. Il faut une
  table d'attributs par espèce : famille, port (arbre, arbuste, herbacée), endémisme, milieu (maquis minier sur terrains
  ultramafiques, forêt sèche, forêt humide), comportement de la graine (orthodoxe ou récalcitrante). C'est un travail de données que
  nous préparons, par exemple à partir de la flore de référence de Nouvelle-Calédonie (Endemia), puis qu'elle valide.
- **« Ancienneté » n'a de sens que rapportée à l'espèce.** Une graine récalcitrante de deux ans est morte, une graine orthodoxe
  bien stockée ne l'est pas. L'indicateur utile est « âge du lot rapporté à la durée de conservation de l'espèce » et « date du
  dernier test de germination ».
- **Pas de bibliothèque chargée depuis un CDN :** graphiques en SVG maison ou bibliothèque embarquée dans le build. Volume
  (2 800 lots) sans difficulté.
- **Passe de design obligatoire** (le pipeline l'impose pour une évolution visible) : c'est là que « ultra visuel » se joue.

## Section 3 : suggestion de sortie par besoin

> On ne saisit plus la sortie lot par lot. On fait une demande sous forme d'un besoin : pour ce chantier j'ai besoin de XX kg de
> XX espèce, avec … et …. L'outil génère automatiquement une suggestion d'utilisation des stocks en fonction de l'ancienneté des
> graines. Permet de mieux faire rouler le stock pour les chantiers.

**Verdict : la meilleure valeur métier du lot, à condition de ne pas trier seulement par ancienneté.**

- **Recoupe EXPL-04** (« quels lots prélever pour N plants »). On la reprend ici.
- **Le plus vieux d'abord n'est pas toujours le bon choix.** Un lot ancien qui germe à 20 % oblige à sortir quatre fois plus de
  graines qu'un lot récent à 80 %. Le besoin se formule mieux en **plants à produire** qu'en kilos : l'outil convertit avec les
  graines par gramme et le taux de germination, et ne raisonne en kilos que si ces données manquent (en le disant).
- **La provenance compte autant que l'âge.** En restauration écologique en Nouvelle-Calédonie, un chantier demande souvent des
  graines de la même zone ou du même substrat (ultramafique ou non). Le besoin doit pouvoir dire « provenance : massif X » ou
  « terrain minier uniquement ». C'est le pont naturel vers la section 4.
- **Règles à fixer avec elle :** priorité à l'ancienneté rapportée à la conservation de l'espèce ; préférer vider un lot entamé
  plutôt que d'en entamer un nouveau ; nombre maximum de lots par sortie ; ne jamais proposer un lot au stock inconnu (le signaler à part).
- **Elle valide toujours.** La suggestion est une proposition modifiable ; validée, elle écrit une ligne de `TabSorties` par lot,
  avec l'écriture qui existe déjà. Aucune sortie n'est écrite sans son clic.
- **Formulaire d'abord, phrase libre ensuite.** Un formulaire (espèce, quantité ou plants, chantier, date, contrainte de
  provenance) ne coûte rien en quota. « Pour ce chantier j'ai besoin de… » lu par Claude est un bonus qui consomme son quota Pro.
- **Quand le stock ne suffit pas**, l'outil le dit (« il manque 3 kg ») et, quand la section 4 existe, propose les zones où récolter.
- **Réserver du stock pour un chantier futur** n'existe pas dans le classeur. Si elle en a besoin, c'est un objet nouveau (D1).

## Section 4 : outil SIG des zones de récolte

> Chaque lot est placé sur une carte avec sa date de récolte. On sait où trouver quelle espèce, et à quelle fréquence y aller.
> Zones de récolte où s'insèrent les lots ; zones sans lot (« vu depuis la route, à vérifier ») ; zones « épuisées ». Utile quand
> un besoin en graines est identifié : « voici les 5 spots à aller voir, deux autres ont été exploités récemment ». Nouvelle-Calédonie.
> Agréger des infos topographiques, géologiques et météorologiques pour créer des prédictions.

**Verdict : l'idée est juste et la plus ambitieuse. À découper en trois étages, et la « prédiction » est à requalifier.**

### Ce que je challenge

- **Aucun lot n'a de coordonnées aujourd'hui.** Le classeur n'a que « Lieu de collecte » en texte (66 sites, « Commune (site) »).
  Étape zéro : placer ces 66 sites sur la carte une fois, avec elle. L'historique de dix ans (2016-2026) devient alors exploitable.
- **Pour les lots futurs, la position doit venir de quelque part.** Trois sources possibles : la zone écrite sur la fiche
  (section 1), des coordonnées GPS relevées par le collecteur (fragiles à la main), ou un choix sur la carte à la validation.
  L'app ne peut pas lire la position du téléphone (capacité absente) et la photo de la fiche est prise au bureau, pas sur le terrain.
- **Pas de réseau, donc pas de fond de carte en ligne.** On embarque un fond vectoriel de la Nouvelle-Calédonie (trait de côte,
  communes, routes, relief simplifié) préparé à partir des données ouvertes du gouvernement (Géorep), licence à vérifier. Pas
  d'imagerie satellite (trop lourde hors ligne).
- **Où vivent les zones ?** Pas dans `TabStock`. Soit un nouvel onglet `Zones` que nous ajoutons à la base préparée (reste dans
  l'Excel, exportable, mais touche la structure du classeur) ; soit le stockage interne de l'app (`db`), hors Excel. C'est la décision D2.
- **Zone = point et rayon d'abord, polygone ensuite.** Un collecteur parle d'un spot, pas d'un contour. Le polygone dessiné à la
  main sur la carte vient plus tard si le besoin est réel.
- **Statuts proposés :** « à vérifier » (vue depuis la route, aucun lot), « active », « au repos » (calculé seul : récoltée il y a
  moins de N mois pour cette espèce), « épuisée » (manuel, définitif, avec motif), « inaccessible » (accès refusé, autorisation
  expirée). « Au repos » remplace ton « je les ai retirées car exploitées récemment » sans action de sa part.
- **Qui signale une zone « vue depuis la route » ?** Si ce sont les collecteurs, il leur faut un moyen : une case sur la fiche, ou
  une fiche de repérage dédiée. À trancher.
- **Données sensibles.** La position des populations d'espèces rares et endémiques est une information confidentielle (pillage,
  concurrence). Elle reste dans sa base, jamais dans le dépôt public. Les couches publiques (fond de carte, géologie) peuvent y être.
- **Réglementaire.** La récolte d'espèces protégées demande des autorisations provinciales, et beaucoup de sites sont sur des
  concessions minières ou des terres coutumières. Une zone pourrait porter l'autorisation et sa date d'expiration. À valider avec elle.

### La « prédiction » : ce qui est réaliste

- **Le volume ne permet pas d'entraîner un modèle.** 2 801 lots pour 591 espèces, soit moins de 5 lots par espèce en moyenne :
  aucune corrélation météo fiable par espèce. Promettre une prédiction serait vendre du vent.
- **Ce qui marche dès le départ, sans météo : le calendrier de récolte.** Dix ans d'historique donnent, par espèce et par zone, les
  mois où l'on a réellement récolté. « Telle espèce se récolte d'octobre à décembre sur tel massif, dernière visite en 2024 » :
  c'est la « fréquence d'y aller » du brief, calculée sur ses propres données.
- **La géologie est la couche la plus utile.** En Nouvelle-Calédonie, terrains ultramafiques (maquis minier, flore très
  endémique) ou non : c'est statique, public, et ça qualifie chaque zone et chaque provenance pour la section 3.
- **Le relief se précalcule.** Un modèle numérique de terrain grossier embarqué donne l'altitude d'une zone à sa création, hors ligne.
- **La météo en indicateur, pas en prédiction.** Un cumul de pluie sur douze mois comparé à la normale, par zone, signalé par une
  règle simple (« année très sèche : récolte probablement faible »), à partir des données de Météo-France Nouvelle-Calédonie. Pas de
  réseau : ces données sont rafraîchies par nous à chaque mise à jour de l'app, donc jamais en temps réel. On mesure ensuite si
  l'indicateur aide, avant d'aller plus loin.

### Découpage proposé

1. **SIG socle :** carte embarquée, géolocalisation des 66 sites historiques, zones (point et rayon) et statuts, lots rattachés,
   calendrier de récolte par espèce et par zone, « où aller pour cette espèce ».
2. **SIG enrichi :** géologie (ultramafique ou non), altitude, provenance utilisable par la suggestion de sortie.
3. **Indicateurs climatiques :** pluviométrie par zone, règles d'alerte. À ne lancer qu'après une saison d'usage du socle.

---

## Ordre proposé

| Ordre | Élément | Pourquoi à cette place | Prérequis |
|---|---|---|---|
| 0 | **Amélioration du tableau** (ajoutée par Tanguy) | Fiabilise les masses, les statuts, les mouvements et prépare le SIG | Validation de la proposition |
| 1 | Fiche v2 | En amont de tout ; prépare le champ zone du SIG | Fiches réelles, décision D2 |
| 2 | Visualisation du stock | Valeur immédiate, prépare les règles d'ancienneté | Question 9 tranchée, table d'attributs des espèces |
| 3 | Suggestion de sortie par besoin | Réutilise l'écriture des sorties et les règles de la section 2 | Germination renseignée sur assez de lots |
| 4 | SIG socle | Branche le « il manque X kg » de la section 3 sur des zones | 66 sites géolocalisés, décision D2 |
| 5 | SIG enrichi (géologie, altitude) | Ajoute la provenance à la suggestion de sortie | Licences des données publiques vérifiées |
| 6 | Indicateurs climatiques | Seulement si le socle sert | Une saison d'usage du SIG |

**Découpage en cycles proposé :** cycle 2 (v0.2.0) = sections 1, 2 et 3 ; cycle 3 (v0.3.0) = SIG socle et enrichi ;
les indicateurs climatiques restent une graine (`/gsd:plant-seed`) déclenchée par une saison d'usage du SIG.

## Décisions à prendre (Tanguy)

- **D1.** Les objets nouveaux de la section 3 (besoin de chantier, réservation éventuelle) : traçés dans l'Excel (nouvel onglet)
  ou seulement dans l'app ?
- **D2.** Les zones de récolte : nouvel onglet `Zones` dans la base Excel préparée, ou stockage interne de l'app ? Recommandation :
  onglet Excel, pour rester fidèle à « Excel est la base » et pour qu'un export contienne tout.
- **D3.** Installer et faire utiliser la v0.1.0 avant d'ouvrir le cycle 2 (recommandé), ou ouvrir le cycle 2 tout de suite.
- **D4.** Le découpage en cycles ci-dessus.

## À demander à l'utilisatrice

- Ses trois à cinq questions récurrentes sur le stock (section 2).
- Ses règles de choix de lots pour un chantier, et l'importance de la provenance (section 3).
- Qui repère les zones « vues depuis la route », et si les collecteurs ont un GPS ou un téléphone sur le terrain (section 4).
- Les autorisations de récolte qu'elle gère, et leur durée (section 4).

## Retour du cycle 2 (15/12/2026)

- **Étape 0 livrée** : « Amélioration du tableau » est sortie en v0.2.0 et installée chez l'utilisatrice le 15/12/2026.
- **Prochain milestone, décidé par Tanguy le 15/12/2026 : la visualisation du stock (section 2)**, à re-briefer avec lui
  avant de lancer. Il emporte le backlog 999.5 : finitions de l'interface et affichage, sur la fiche du lot, des champs
  enregistrés mais non montrés (nombre de sacs, motif de clôture, lot de fusion…).
- **À préparer pour le brief :** les trois à cinq questions récurrentes de l'utilisatrice sur son stock ; la table
  d'attributs des espèces (onglet prêt dans le format 2, à remplir) ; la question 9 est réglée par le format 2 (masses
  reprises des Remarques).
- **Graines plantées :** mesure de la lecture sur de vraies fiches (SEED-001, à faire avant la fiche v2) ; rejeu de la
  migration sur un inventaire à jour (SEED-002).
- **Restent en backlog :** 999.1 à 999.4 (finitions du cycle 1, mineurs des audits des cycles 1 et 2).
- **Renoncements du cycle 2 :** porte E2E (tests de bout en bout) ; installation à blanc ; mesure de lecture (devenue SEED-001).

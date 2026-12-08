# Paysage des fonctionnalités

**Domaine :** gestion de stock de graines natives (collecte pour revégétalisation de sites miniers, Nouvelle-Calédonie) avec saisie de fiches papier par photo et lecture IA
**Recherché le :** 2026-12-03
**Confiance globale :** MOYENNE. Les pratiques des banques de semences et de la numérisation par IA viennent de connaissances générales (pas de vérification en ligne : Context7 indisponible, aucune recherche web lancée). Les contraintes propres à SIRAS viennent directement de PROJECT.md et sont fiables.

## Lecture rapide : ce qui compte pour SIRAS

SIRAS n'est pas une banque de conservation à long terme (type Kew ou banques nationales, qui font du stockage cryogénique et du suivi de viabilité sur des décennies). C'est une **entreprise de revégétalisation** : les graines entrent, sont triées, comptées, testées, puis **sortent vers des pépinières ou des chantiers**. Le besoin réel est donc plus proche d'un **stock de production** (entrées, sorties, reste disponible, nombre de plants possibles) que d'un registre de conservation. Les fonctions « banque de semences académique » (cryoconservation, cycles de re-test à 10 ans, accessions, collections de référence) sont presque toutes hors sujet. Les fonctions à garder : traçabilité du lot, graines par gramme, germination, FIFO, sorties contrôlées.

Le parcours critique reste : photo → lecture → contrôles → validation → ligne dans `TabStock`.

## Indispensables (table stakes)

Sans elles, l'outil est incomplet pour l'utilisatrice.

### A. Parcours de saisie par photo (valeur centrale)

| Fonctionnalité | Pourquoi attendue | Complexité | Notes |
|---|---|---|---|
| Import d'une ou plusieurs photos de fiches (lot de fiches) | Les collecteurs remettent plusieurs fiches à la fois | Moyenne | Une fiche = une photo, ou plusieurs fiches par envoi ; traiter en file, une à une, pour ménager le quota Pro |
| Extraction champ par champ avec valeur brute transcrite + niveau de confiance | Standard de tous les outils d'OCR/IDP : jamais une fiche « en bloc » | Moyenne | Voir « Gestion de la confiance » ci-dessous |
| Écran de validation photo à côté des champs | Pratique universelle de validation humaine (human-in-the-loop) ; la photo doit rester visible pendant la correction | Moyenne | Zoom sur la photo ; navigation clavier entre champs douteux |
| Mise en évidence des champs douteux et des champs en erreur de contrôle | Sans cela, l'utilisatrice relit tout et perd le gain de temps | Faible | Trois états : lu avec confiance / à vérifier / illisible ou vide |
| Correction libre de chaque champ avant enregistrement | Jamais d'écriture automatique sans validation | Faible | Décision de principe : aucune fiche n'entre en base sans validation explicite |
| Statut par fiche : à valider, validée, rejetée, enregistrée | Évite les pertes et les doubles saisies si l'utilisatrice interrompt sa session | Faible | Doit survivre à la fermeture de l'app (stockage `db`/`assets`, à confirmer en phase technique) |
| Conservation de la photo d'origine, liée au lot | Preuve et relecture ultérieure (déjà dans les besoins : « photo de la fiche d'origine ») | Moyenne | Dépend de la capacité `assets` ; limite de taille à vérifier (compresser la photo) |

### B. Contrôles automatiques (déterministes, hors IA)

Les contrôles portent la fiabilité. La confiance auto-déclarée d'un modèle est mal calibrée : il faut des règles déterministes en parallèle.

| Contrôle | Pourquoi | Complexité | Notes |
|---|---|---|---|
| Code espèce → nom latin (liste de 591 espèces) | Une erreur de code = lot attribué à la mauvaise espèce, erreur invisible ensuite | Faible | Si code illisible : proposer les 3 codes les plus proches (distance d'édition) plutôt que d'en choisir un |
| Format du numéro de lot `AASSII` + cohérence avec la date | 26 lots hors format et 30 incohérents dans l'existant | Moyenne | Corriger le bug connu (année civile vs semaine ISO) : règle explicite à fixer, avec cas de bord des changements d'année |
| Détection de doublon de numéro de lot | 21 doublons existants | Faible | Bloquant tant que l'utilisatrice n'a pas tranché |
| Rapprochement site et client avec les listes (66 sites, 15 clients) | Évite « routine », « Client exemple », fautes de frappe | Faible | Rapprochement approché + proposition ; ne jamais créer silencieusement une valeur |
| Conversion kg → g, stockage toujours en grammes | Erreur d'unité = facteur 1 000 | Faible | Alerte si masse hors plage plausible pour l'espèce ou pour la distribution historique |
| Masse triée ≤ masse brute (si brute présente) | Incohérence physique | Faible | La masse brute est vide à 98 % dans l'existant : contrôle conditionnel |
| Contrôle de plausibilité des dates (pas dans le futur, pas avant 2016, ordre collecte < réception) | Les chiffres manuscrits se confondent (1/7, 0/6, 3/8) | Faible | |
| Champs obligatoires minimaux avant enregistrement | Pas de ligne incomplète en base | Faible | Liste des obligatoires à fixer avec l'utilisatrice |

### C. Écriture dans Excel

| Fonctionnalité | Pourquoi | Complexité | Notes |
|---|---|---|---|
| Écriture chirurgicale dans la première ligne vide de `TabStock` (JSZip, XML) | Décision structurante ; préserve formules, mises en forme, validations | Élevée | Risque technique principal du projet : tester sur un vrai classeur dès le début |
| `fullCalcOnLoad` forcé | Recalcul des formules à l'ouverture | Faible | |
| Téléchargement du classeur à jour à tout moment | Excel est la base : c'est aussi la sauvegarde | Faible | Capacité `downloads` |
| Garde-fou de cohérence avant écriture (ligne cible vide, tableau non dépassé, plage préformatée jusqu'à 2994) | Éviter l'écrasement d'un lot existant | Moyenne | Prévoir le cas « plus de lignes préformatées » : étendre le tableau ou avertir |
| Reprise sans perte si l'écriture échoue en cours de route | Un classeur corrompu = tout le stock perdu | Moyenne | Garder la version précédente en mémoire ; relire après écriture pour vérifier |

### D. Sorties et consultation

| Fonctionnalité | Pourquoi | Complexité | Notes |
|---|---|---|---|
| Saisie d'une sortie (lot, date, poids, destination) | Dans le périmètre phase 1 | Moyenne | Destination issue de la liste clients/sites |
| Contrôle du stock disponible (entrée – sorties cumulées) | Pratique de base de tout stock : interdire une sortie supérieure au disponible | Moyenne | Dépend de la question 9 (masse triée = 0 pour 2 031 lots) : tant qu'elle n'est pas tranchée, le « stock disponible » de ces lots est indéterminé. Afficher « stock inconnu » plutôt que 0 |
| Recherche et fiche d'un lot : espèce, provenance, dates, masses, stock restant, historique des sorties, photo d'origine | Besoin de consultation courant | Moyenne | Recherche par numéro de lot, espèce (code ou nom latin), site, année |
| Liste du stock avec filtres (espèce, site, année, client) | Consultation de base | Faible | |
| Rappel du FIFO à la sortie : proposer d'abord le lot le plus ancien de l'espèce demandée | Pratique standard de rotation de stock ; la graine vieillit et perd en viabilité | Faible à moyenne | Suggestion, pas blocage |

### E. Traçabilité de provenance (cœur métier restauration)

| Fonctionnalité | Pourquoi | Complexité | Notes |
|---|---|---|---|
| Conserver provenance (site de collecte), date, collecteur (Interne/Externe), espèce, client sur chaque lot | En restauration écologique, la provenance locale est une exigence (adaptation locale) | Faible | Déjà dans la structure `TabStock` |
| Lien lot ↔ sorties ↔ destination | Savoir où est parti chaque lot | Faible | |

## Fonctionnalités différenciantes

Non attendues au premier jour, mais très utiles à l'utilisatrice ; plusieurs sont déjà en phase 2.

| Fonctionnalité | Valeur | Complexité | Notes |
|---|---|---|---|
| File de relecture priorisée : fiches les plus douteuses d'abord, champs douteux en tête | Réduit le temps de validation | Moyenne | Priorisation fondée sur règles + confiance ; ne pas se fier à la confiance seule |
| Apprentissage à partir des corrections (dictionnaire d'alias : « routine » → « Client exemple », écriture de tel collecteur) | La précision s'améliore sans réentraîner | Moyenne | Stocker les correspondances dans un onglet ou un fichier de l'app ; pas de modèle entraîné |
| Calibrage de la lecture sur les vraies fiches (jeu d'essai avec vérité terrain) | Mesurer le taux de champs corrects avant mise en service | Moyenne | Bloqué tant que les vraies fiches ne sont pas reçues (question 1) |
| Stock en « nombre de plants possibles » (masse × graines/g × taux de germination × taux de levée) | Le chiffre qui compte pour une pépinière de restauration (équivalent du « pure live seed » des semenciers) | Moyenne | Phase 2. Dépend de graines/g et du taux de germination renseignés (voir qualité des données) |
| Alerte « lots jamais comptés » (pas de graines/g) | Dans les besoins phase 2 ; comble une lacune réelle | Faible | |
| Alerte « test de germination ancien ou absent » | Pratique des banques (re-test périodique) ; adaptée ici au stock de production | Faible | Seuil à fixer avec l'utilisatrice, **et par espèce** : la durée de vie des graines natives varie fortement (graines récalcitrantes ou de courte viabilité) |
| Alerte de vieillissement du lot (âge depuis la réception, par espèce) | Le FIFO n'a de sens que si on voit ce qui vieillit | Faible | |
| Historique des comptages et des tests de germination d'un même lot | Question 12 | Moyenne | Dépend de la réponse de l'utilisatrice ; implique une structure Excel supplémentaire (onglet ou colonnes) |
| Questions en français sur les données (« combien de grammes de X en stock ? ») | Phase 2 | Moyenne | Pour les chiffres, calculer dans le code (modules purs) et laisser Claude formuler ; éviter qu'il calcule de tête |
| Tableau de bord (stock par espèce, par site, entrées/sorties par année) | Vue d'ensemble | Moyenne | |
| Liste de nettoyage des données historiques (doublons, hors format, année incohérente, clients combinés) avec décision lot par lot | Reprise de l'historique 2016-2026 | Moyenne | Plutôt un outil de préparation côté Tanguy qu'une fonction pour l'utilisatrice (« elle n'importe rien ») |
| Journal des modifications (qui/quand/quoi : lot créé, sortie saisie) | Trace et audit simple | Faible à moyenne | Dans un onglet dédié ; attention à ne pas casser la structure du classeur |
| Étiquettes pépinière / vente imprimables | Fiche papier prévoit ces blocs | Moyenne | À décider avec la question 20 ; probablement phase 3 |

## Anti-fonctionnalités (à ne PAS construire)

| Anti-fonctionnalité | Pourquoi l'éviter | Alternative |
|---|---|---|
| Enregistrement automatique sans validation humaine, même pour une confiance « haute » | Une erreur d'espèce ou de masse passe en base sans trace. Risque supérieur au gain de temps | Validation obligatoire ; gain de temps obtenu par la mise en évidence des seuls champs douteux, et par une validation « tout est bon » en un geste pour les fiches sans alerte |
| Seuil de confiance fixe « auto-accepté » fondé sur la confiance déclarée par le modèle | Cette confiance est mal calibrée sur de l'écriture manuscrite | Combiner confiance + contrôles déterministes ; seuil réglé après essai sur vraies fiches |
| Remplir à la place de l'utilisatrice un champ illisible par déduction | Invente des données (ex. deviner un code espèce) | Laisser vide, marqué « illisible », proposer des candidats |
| Réécriture complète du classeur par une bibliothèque Excel | Perte des formules, mises en forme, validations (décision déjà prise) | Édition chirurgicale du XML |
| Suppression ou modification silencieuse de lots existants (doublons, hors format) | Données historiques sensibles, décision à prendre par l'utilisatrice | Liste signalée, décision explicite |
| Multi-utilisateur, comptes, droits, synchronisation | Hors périmètre ; une seule utilisatrice | À revoir plus tard |
| Application de collecte mobile pour les équipes terrain | Hors périmètre (papier conservé) | Suggestions de fiche = questions à l'utilisatrice |
| Fonctions de banque de conservation à long terme (cryoconservation, accessions, emplacements en chambre froide à plusieurs niveaux, cycles de re-test décennaux, échanges entre institutions, standards Darwin Core/ABCD) | SIRAS fait de la production, pas de la conservation. Complexité sans usage | Garder seulement lieu de stockage (question 13) et alerte de test ancien |
| Reconnaissance d'espèce sur photo de la plante ou des graines | Hors sujet, fiabilité faible | Code espèce écrit sur la fiche |
| Gestion de commandes, facturation, prix, comptabilité | Hors besoin exprimé | Excel/outils existants |
| Calcul des plants possibles avec des paramètres inventés | Résultat faux présenté comme certain | N'afficher que si graines/g et germination sont renseignés ; sinon « non calculable » |
| Création automatique d'espèces, sites ou clients hors liste | Pollue les listes (19 valeurs hors liste déjà : `sp.`, `cf.`, « À VÉRIFIER ») | Statut « hors liste, à ajouter » ; ajout après décision de l'utilisatrice (question 14) |
| Import de classeur par l'utilisatrice | Décision prise : Tanguy prépare la base | Reprise côté développement |

## Gestion de la confiance et des champs douteux (spécifique)

Pratique observée dans les outils de traitement documentaire par IA (confiance 0 à 1 par champ, seuils, file de revue). Adaptation à une lecture par Claude :

- Demander, pour chaque champ : transcription littérale, valeur interprétée, niveau de confiance **en 3 classes** (sûr / à vérifier / illisible), et un motif court (« 1 ou 7 ? »). Les pourcentages précis inspirent une fausse précision.
- Les champs **à risque élevé** passent toujours en « à vérifier » quelle que soit la confiance : code espèce, numéro de lot, masses, date. Les chiffres manuscrits ambigus (0/6, 1/7, 4/9, 5/S) sont la source d'erreur numéro un.
- Un champ **échoue à un contrôle** → toujours signalé, même si Claude était « sûr ».
- Deux lectures indépendantes d'un champ critique (double passe) qui divergent → « à vérifier ». Coûteux en quota Pro : à réserver aux champs critiques, ou aux seules fiches douteuses. À arbitrer en phase de conception.
- Garder la **valeur brute lue** à côté de la valeur corrigée : permet de mesurer le taux de correction et d'améliorer les consignes de lecture.
- Case cochée, case vide : demander explicitement l'état « incertain ».
- Photo de mauvaise qualité (flou, ombre, fiche coupée) : détecter avant lecture et demander une nouvelle photo, plutôt que de lire à l'aveugle.
- Limite : Claude ne fournit pas de façon fiable les coordonnées de zones de la photo. L'écran de validation montre donc la photo entière (zoom) plutôt qu'un recadrage par champ. Confiance MOYENNE, à tester.

## Dépendances entre fonctionnalités

```
Photo importée → Lecture champ par champ → Contrôles déterministes → Écran de validation → Écriture TabStock
Listes (espèces, sites, clients) chargées → Contrôles code espèce / site / client
Base Excel préparée par Tanguy (historique nettoyé) → Contrôle de doublon → Numéro de lot suivant
Écriture chirurgicale TabStock (validée par essai) → Toute la phase 1
Écriture chirurgicale TabSorties → Saisie de sortie
Stock d'entrée fiable (question 9) → Contrôle de stock disponible → Alerte de stock → Plants possibles
Graines/g et germination renseignés → Plants possibles → Tableau de bord
Photo conservée (assets) → Fiche lot avec photo d'origine
Vraies fiches reçues (question 1) → Calibrage de la lecture → Seuils de confiance
Décision question 12 (historique des tests) → Structure d'onglet supplémentaire → Alerte test ancien
Décision question 13 (masse brute, sacs, lieu) → Colonnes à ajouter ou non → Contrôle masse brute
```

## Recommandation de MVP

Prioriser (phase 1) :
1. Chaîne photo → lecture champ par champ → écran de validation avec photo (valeur centrale).
2. Contrôles déterministes : code espèce, numéro de lot, doublon, site et client, kg → g, masse triée ≤ brute, dates.
3. Écriture chirurgicale dans `TabStock` + téléchargement du classeur, avec relecture après écriture.
4. Saisie des sorties avec contrôle du stock disponible, recherche et fiche de lot.
5. Un différenciant à faible coût : statut « stock inconnu » pour les lots à masse triée 0, plutôt qu'un faux zéro.

Différer :
- Tableau de bord, plants possibles, alertes, questions en français (phase 2, déjà prévu). Elles reposent sur des données (graines/g, germination) souvent absentes : mesurer d'abord leur taux de remplissage dans le classeur.
- Historique multiple de tests : attendre la réponse à la question 12.
- Dictionnaire d'alias appris : après quelques dizaines de fiches validées.
- Étiquettes imprimables et journal des modifications.

## Points à trancher avec l'utilisatrice (impact sur les exigences)

- Question 9 : sans réponse, le contrôle de stock et le calcul des plants possibles restent faux pour 2 031 lots sur 2 801 (73 %).
- Question 12 : conditionne la structure des tests de germination.
- Question 13 : conditionne les colonnes ajoutées dans `TabStock`.
- Seuils d'alerte de vieillissement par espèce : à demander, pas à inventer.

## Confiance par domaine

| Domaine | Confiance | Raison |
|---|---|---|
| Fonctions des banques de semences (suivi de lot, viabilité, graines/g, FIFO, re-test) | MOYENNE | Connaissances générales ; pas de source en ligne consultée cette session |
| Adaptation à une entreprise de revégétalisation (anti-fonctions de conservation) | MOYENNE à HAUTE | Déduite de PROJECT.md, cohérente avec l'usage décrit |
| Validation humaine, confiance par champ, champs douteux | MOYENNE | Pratique courante des outils de traitement documentaire ; calibrage de la confiance de Claude à vérifier par essai |
| Contrôles de qualité de données | HAUTE | Fondés sur les chiffres mesurés dans le classeur réel |
| Faisabilité de l'écriture chirurgicale et des capacités claude.ai | MOYENNE | Non vérifiée ici ; relève de la recherche technique (stack) |

## Sources

- `.planning/PROJECT.md`, `CLAUDE.md`, `QUESTIONS_UTILISATRICE.md` (données réelles : colonnes, volumes, anomalies) : HAUTE
- Connaissances générales sur les pratiques des banques de semences (accessions, viabilité, re-test, graines par gramme, FIFO, notion de pure live seed) et sur le traitement documentaire intelligent (confiance par champ, file de revue, validation humaine) : MOYENNE, non revérifiées en ligne. À valider si une exigence en dépend, notamment les seuils de re-test par espèce.

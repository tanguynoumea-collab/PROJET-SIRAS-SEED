# Note de cadrage : cycle 1 : 2026-12-03

## Idées du cycle

- **Saisie (phase 1 du projet) :** l'utilisatrice photographie une fiche de réception dans une Claude App. Claude la lit, l'app la contrôle, l'utilisatrice valide, et le lot s'ajoute dans son classeur Excel, qui reste la base. Elle peut aussi saisir les sorties, consulter un lot et télécharger l'Excel. Tout cela sans quitter Claude.
- **Livraison :** l'utilisatrice réinstalle l'app depuis un dépôt GitHub privé et en devient propriétaire.

## Périmètre

**IN :** les 30 exigences v1 de `.planning/REQUIREMENTS.md`, réparties en 4 phases GSD :
1. plateforme et noyau classeur ;
2. base vivante et consultation ;
3. réception par photo ;
4. sorties et livraison.

**OUT :**
- l'exploitation, phase 2 du projet (questions à Claude, tableau de bord, alertes, préparation de commandes) : v2 ;
- le multi-utilisateur ;
- l'import d'Excel par l'utilisatrice (seule exception : la restauration de secours, PLAT-05) ;
- une base autre qu'Excel ;
- la refonte de la fiche papier ;
- un formulaire mobile pour les collecteurs ;
- tout serveur.

## Décisions arrêtées

| # | Décision | Source | Écrite dans |
|---|---|---|---|
| 1 | La fiche CANVA1 sert de référence et garde sa structure | Tanguy, 03/12 | `STATE.md` |
| 2 | Le classeur Excel est la base. Écriture chirurgicale JSZip, jamais de réécriture complète | Tanguy, 03/12 ; mesure dans `research/STACK.md` | `STATE.md`, `CLAUDE.md` |
| 3 | Un seul canal : la Claude App | Tanguy, 03/12 | `STATE.md` |
| 4 | La base est préparée par nous, avec tout l'historique, à partir du classeur du 15/10/2026 | Tanguy, 03/12 | `STATE.md` |
| 5 | Livraison par un dépôt GitHub privé ; l'utilisatrice republie sur son compte et devient propriétaire | Tanguy, 03/12 | `STATE.md` |
| 6 | Restauration de secours : un bouton discret, qui n'accepte qu'un export de l'app | Tanguy, 03/12 | `STATE.md` |
| 7 | Classeur stocké en base64 dans un asset `text/plain`, avec un pointeur `db` | Lecture de `assets.d.ts` (le type xlsx est refusé) | `research/SUMMARY.md` |
| 8 | Un test de publication réel (spike) passe avant tout écran | Recherche, roadmap approuvée | `ROADMAP.md`, phase 1 |

## Hypothèses assumées

| # | Hypothèse | Réversible ? | Coût si fausse | Todo GSD |
|---|---|---|---|---|
| H1 | Ce sont les collecteurs qui remplissent la fiche (à confirmer par l'utilisatrice) | oui | Faible : l'écriture et la lecture restent les mêmes | oui |
| H2 | Numéro de lot des nouveaux lots : année ISO + semaine ISO + rang maximal + 1. Les lots existants ne sont jamais renumérotés | oui | Moyen : des numéros incohérents avec l'usage de l'utilisatrice | oui |
| H3 | Question 9 en attente : un lot à masse triée 0 avec une masse d'origine en remarque est affiché « stock inconnu » | oui | Faible : un statut d'affichage | oui |
| H4 | L'utilisatrice photographie les fiches avec son téléphone dans l'app Claude mobile, ou depuis son PC. L'interface fonctionne sur les deux | oui | Moyen : une interface à reprendre si un seul support compte | oui |
| H5 | Le prototype est publié sur le compte de Tanguy, avec les vraies données (artifact privé, non partagé) ; la version finale sur le compte de l'utilisatrice | oui | Faible | non |
| H6 | La lecture est calée d'abord sur CANVA1, puis sur les vraies fiches dès leur réception | oui | Moyen : un recalage du gabarit de recadrage | oui |
| H7 | Version dégradée acceptable si le temps manque : saisie manuelle et écriture Excel d'abord, lecture par photo ensuite | oui | Nul | non |

## Contexte SaaS (six faits de contexte du council)

| Fait | Valeur | Source |
|---|---|---|
| Modèle de tenancy | Mono-tenant : une seule utilisatrice, propriétaire de l'artifact | Tanguy, 03/12 |
| Modèle d'authentification | Identité claude.ai de la propriétaire ; aucun rôle, aucune authentification maison | Contrat de la plateforme (`.d.ts`) |
| Données personnelles | Quasi nulles : prénoms éventuels des collecteurs sur les fiches photographiées ; base confidentielle, dépôt privé | Fiche CANVA1 |
| Facturation | Aucune. Le quota Claude Pro de l'utilisatrice limite les lectures, donc une saisie manuelle de secours est prévue | Tanguy, 03/12 |
| Environnements | Développement local (adaptateur factice), artifact de test sur le compte de Tanguy, artifact final sur le compte de l'utilisatrice | Hypothèse H5 |
| Stade | Prototype, une utilisatrice, aucune donnée de production dans l'app pour l'instant | Tanguy, 03/12 |

## Impact données

- Migration du classeur : non, la structure est conservée.
- La préparation de la base ajoute des lignes préformatées. C'est additif.
- Réversible : oui, l'original est gardé dans `donnees/source/`.
- Utilisateurs réels en production concernés : non pour l'instant. Oui dès que l'utilisatrice utilise l'app, d'où les 3 versions conservées et l'export permanent.

## Conséquences sur le pipeline

- Route fast possible : non, c'est un nouveau projet.
- Spécialistes du council activés :
  - **IA / LLM applicatif** : lecture par `sample` ;
  - **Conformité** : léger, photos de fiches.
- Tenancy, Billing et SEO ne s'appliquent pas.

## Impact UI

**Oui.** Écrans : état des capacités, réception (file de fiches et validation photo + champs), sorties, recherche et fiche de lot, export et réglages (restauration). `mode_design` : **CREATION**.

## Critères de succès (REQ du milestone et DoD du cycle)

- Une fiche CANVA1 photographiée devient une ligne juste de `TabStock` après la validation de l'utilisatrice, sans ressaisie.
- Le classeur produit s'ouvre dans Excel sans réparation, avec ses tableaux, formules, couleurs et listes déroulantes intacts.
- L'app s'amorce seule chez l'utilisatrice, sans import, et ne perd jamais la base, même lors d'une mise à jour.
- Une sortie saisie apparaît dans `TabSorties`, et le stock restant affiché est juste, ou « stock inconnu ».
- L'utilisatrice réinstalle l'app depuis le dépôt en suivant le guide.

## Questions ouvertes non bloquantes (todo GSD, revues au RETOUR_ROADMAP)

- Les questions encore ouvertes de `QUESTIONS_UTILISATRICE.md` : 1, 3, et 9 à 20.
- Le coût d'une fiche en quota Pro, à mesurer.
- L'extension des tableaux au-delà des lignes préformatées (v2).

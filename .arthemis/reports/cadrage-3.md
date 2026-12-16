# Note de cadrage : cycle 3 : 2026-12-16

Brief joué avec Tanguy le 15 et le 16/12/2026, trois tours de questions (plafond atteint, aucune zone d'ombre restante).
Source de l'idée : `docs/roadmap/ROADMAP_V2.md`, section 2, et retour roadmap du cycle 2.

## Idées du cycle

- **Visualisation du stock** : un écran « Tableau de bord » qui répond à quatre questions de l'utilisatrice, chaque visuel
  menant au Stock filtré sur les lots concernés (EXPL-02).
- **Alertes** : listes tirées du même calcul : espèces sous leur seuil, lots jamais comptés ou testés, lots qui vieillissent,
  tests de germination anciens (EXPL-03).
- **Fiche espèce éditable** : ouvrir une espèce depuis le tableau de bord ou une alerte et renseigner, ou corriger, ses
  attributs (famille, port, endémisme, milieu, type de graine, durée de conservation, seuil minimal).
- **Backlog 999.5 promu** : finitions de la design review 2 (DR2-M1 à M21, trois tests d'états) et affichage sur la fiche du
  lot des champs enregistrés mais non montrés (sacs, second client, ancien numéro, motif et date de clôture, lot de fusion,
  remarques).

## Périmètre

**IN** : écran Tableau de bord ; les quatre questions ; alertes ; fiche espèce avec saisie et correction des attributs ;
backlog 999.5.

**OUT** :
- sortie par besoin de chantier (section 3), fiche papier v2 (section 1), SIG (section 4) : cycles suivants ;
- préparation des attributs d'espèces à partir d'une flore : c'est l'utilisatrice qui les renseigne au fil de l'eau ;
- toute réécriture des lots, mouvements et tests : la correction de valeurs existantes reste limitée à l'onglet Espèces ;
- bibliothèque de graphiques chargée depuis un CDN (réseau bloqué).

## Décisions arrêtées

| # | Décision | Source | Écrite dans |
|---|---|---|---|
| 1 | Les quatre questions sont toutes retenues : stock par espèce, ce qui vieillit, espèces sous le seuil, lots jamais comptés ou testés | Tanguy, 15/12 | milestone (REQ) |
| 2 | Les attributs d'espèces sont renseignés par l'utilisatrice au fil de l'eau ; un attribut absent s'affiche « non renseigné », jamais un faux zéro | Tanguy, 15/12 | milestone (REQ) |
| 3 | Tableau de bord ET alertes dans ce cycle | Tanguy, 15/12 | milestone (REQ) |
| 4 | Nouvel écran « Tableau de bord » ; le Stock reste la liste de travail | Tanguy, 15/12 | milestone (REQ), plan de design |
| 5 | Fiche espèce éditable dans l'app (écriture chirurgicale dans `TabEspeces`) | Tanguy, 16/12 | milestone (REQ) |
| 6 | Exception bornée à la règle « jamais d'écriture dans une cellule remplie » : réécriture autorisée seulement pour les colonnes d'attributs de `TabEspeces`, avec relecture et ancienne valeur affichée | Tanguy, 16/12 | STATE.md (décision transverse) |
| 7 | Backlog 999.5 promu dans ce milestone | Tanguy, 15/12 | ROADMAP (promotion à l'ouverture) |

## Hypothèses assumées

| # | Hypothèse | Réversible ? | Coût si fausse | Todo GSD |
|---|---|---|---|---|
| H1 | Plants possibles = masse triée restante × graines par gramme × taux du dernier test de germination ; « non calculable » si l'un manque | oui | une formule à changer | oui |
| H2 | L'âge d'un lot se compte depuis sa date de réception | oui | un champ de date à changer | oui |
| H3 | Sans durée de conservation renseignée, « vieillit » n'est pas calculé pour l'espèce (pas de défaut inventé) ; un test « ancien » a plus de 12 mois | oui | seuil à ajuster | oui |
| H4 | Aucune migration du format : les colonnes d'attributs existent déjà dans le format 2 (`colonnesV2.ts`, `TabEspeces`) | oui | une migration additive à prévoir | non |
| H5 | Graphiques en SVG maison, aucune nouvelle dépendance | oui | choix d'une bibliothèque embarquée | non |
| H6 | 2 801 lots et 591 espèces se calculent dans le navigateur sans attente perceptible | oui | calcul paresseux ou mémoïsé | non |

## Contexte SaaS (six faits de contexte du council)

| Fait | Valeur | Source |
|---|---|---|
| Modèle de tenancy | mono-tenant : une seule utilisatrice, propriétaire de l'artifact | `cadrage-2.md`, inchangé |
| Modèle d'authentification | identité claude.ai de la propriétaire, aucun rôle ni authentification maison | `cadrage-2.md`, inchangé |
| Données personnelles | quasi nulles (prénoms de collecteurs) ; aucune nouvelle donnée personnelle dans ce cycle | lecture du périmètre |
| Facturation | aucune ; le quota Claude Pro n'est pas sollicité par ce cycle (aucune lecture de photo) | lecture du périmètre |
| Environnements | local (adaptateur factice), artifact de test (compte de Tanguy), artifact final (compte de l'utilisatrice) | `state.json` |
| Stade | v0.2.0 en production chez l'utilisatrice depuis le 15/12/2026, base réelle vivante | `publication-0.2.0.md` |

## Impact données

Migration nécessaire : non. Destructive : non. Nouvelle voie d'écriture : réécriture de cellules d'attributs dans
`TabEspeces` (exception bornée, décision 6). Réversible en données par les versions gardées de la base et l'export.
Utilisateurs réels en production concernés : **oui**, première évolution d'une base vivante : le plan de retour arrière
doit couvrir une écriture fausse dans l'onglet Espèces.

## Conséquences sur le pipeline

Route fast possible : non (nouvel écran, nouvelle voie d'écriture). Route `full`.
Spécialistes du council activés : `saas-ia` non (aucun appel à Claude ajouté) ; `saas-donnees` et `saas-fiabilite` en
priorité sur l'exception d'écriture ; `saas-perfcout` utile (calculs sur toute la base).

## Impact UI

Oui : nouvel écran Tableau de bord, fiche espèce, alertes, retouches de la fiche du lot et finitions 999.5.
`mode_design` : EVOLUTION (le plan de design du cycle 2 est le contrat de départ).

## Critères de succès (REQ du milestone et DoD du cycle)

- Le Tableau de bord répond aux quatre questions, un visuel par question, et chaque visuel ouvre le Stock filtré sur les lots concernés.
- Un stock inconnu et un attribut non renseigné ont chacun leur rendu propre, jamais un zéro ni un trou.
- Les alertes listent les espèces sous leur seuil, les lots jamais comptés ou testés, les lots qui vieillissent et les tests anciens.
- La fiche espèce renseigne et corrige les attributs dans `TabEspeces`, avec relecture ; aucune autre table n'est réécrite (test qui le prouve).
- Les calculs (stock par espèce, plants possibles, âge relatif, alertes) vivent dans un module pur testé, en parité avec un calcul de référence.
- Les finitions 999.5 sont faites et la fiche du lot montre les champs enregistrés.

## Questions ouvertes non bloquantes (todos, revues au RETOUR_ROADMAP)

- H1 à H3 : à confirmer avec l'utilisatrice à l'usage (formule des plants, date de référence de l'âge, ancienneté d'un test).
- Faut-il, plus tard, un seuil par espèce en nombre de plants plutôt qu'en grammes ?

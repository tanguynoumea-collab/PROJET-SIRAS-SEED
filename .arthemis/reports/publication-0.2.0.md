# Publication 0.2.0

- Tag : `v0.2.0` (annoté), commit `7ca8bda`, poussé le 15/12/2026. `main` avancé sur ce commit : c'est la branche que télécharge l'installation.
- Go : Tanguy, 15/12/2026 (`checkpoints.go_publication`, commit b4050ac).

## Contenu

Voir `CHANGELOG.md`, section 0.2.0 : base au format 2, statut des lots, identifiant unique, mouvements typés, tri, clôture et annulation, comptages et tests de germination, réception enrichie, fiche du lot complète.

## Prévisualisation

Sans palier avec la base réelle. Le build du code (commit 2913720, identique en sortie au build du tag) tourne sur l'artifact privé « SIRAS Seed – mesure » du compte de Tanguy, sans base. L'installation à blanc (07-D3) a été sautée par décision de Tanguy du 15/12 : l'installation réelle fait foi.

## Migrations

- Une migration de données, hors app : classeur v1 du 15 octobre → base v2, par la chaîne rejouable (plan 07-11, commit f4dc4d8).
- Non destructive : le classeur v1 d'origine reste intact (sha256 inchangé). Contrôle positif : parité TS/Excel 0, écarts au plan 0, cellules en erreur 0, porte COM 0 écart, rejeu identique.
- Ordre : la base v2 est produite avant le déploiement et voyage avec l'installation (fichier `SIRAS_base_20261215.xlsx`, sha256 `a4537c22…`, 2 801 lots, 2 006 mouvements). Aucune base de production n'est migrée sur place.

## Déploiement

En attente : transmission de la base à l'utilisatrice, puis installation sur son compte Claude en suivant `INSTALLATION.md`.

## Vérification 11a

En attente (humaine, après l'installation) :

| Vérification | Résultat |
|---|---|
| L'application répond | à constater |
| Le parcours critique passe (base prête 2 801 lots, une fiche, un geste, un export) | à constater |
| Les erreurs ne montent pas | à constater |
| La base v2 est bien celle transmise (2 801 lots) | à constater |
| Le retour arrière est encore possible (historique de l'artifact, base transmise conservée) | à constater |

## Plan de retour arrière tel que validé

`extension.web_saas.exploitation.plan_retour_arriere` de `.arthemis/state.json`, version 0.2.0 du 15/12/2026 : retour par l'historique de versions de l'artifact ou par le dernier tag 0.2.x sain, jamais vers la v0.1.0 (elle ne lit pas la base v2) ; export Excel avant tout retour, restauration par le Secours ; base transmise conservée par Tanguy, classeur v1 d'origine intact.

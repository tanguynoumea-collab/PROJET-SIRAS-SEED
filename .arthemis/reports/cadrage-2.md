# Note de cadrage : cycle 2 : 2026-12-08

## Idées du cycle

- **Amélioration du tableau** : restructurer la base Excel pour que le stock soit juste et normalisé (masses brute et triée,
  statuts, mouvements typés, informations hors des Remarques, référentiels), migrer la base existante par un script rejouable,
  et adapter l'app à ce format. Proposition détaillée et validée : `docs/roadmap/AMELIORATION_TABLEAU.md`.

## Périmètre

**IN** : format v2 du classeur, script de migration v1 vers v2 et ses rapports, app sur le format v2 (réception enrichie,
mouvements typés, tri, clôture, tests de germination, fiche du lot), publication v0.2.0 et installation chez l'utilisatrice.

**OUT** : fiche papier v2, visualisation du stock, sortie par besoin, module SIG (chacun re-briefé plus tard) ; questions à
Claude sur les données ; extension automatique des tableaux ; restructuration du classeur par l'app ; géolocalisation.

## Décisions arrêtées

| # | Décision | Source | Écrite dans |
|---|---|---|---|
| 1 | Le format Excel peut évoluer quand cela améliore la gestion du stock ; Excel reste la base | Tanguy, 08/12 | `STATE.md` |
| 2 | Masse brute (réception) et masse triée (après tri) distinctes ; la masse triée est la masse finale | Tanguy, 08/12 | `AMELIORATION_TABLEAU.md` § 0 |
| 3 | Une sortie porte sur la masse triée ; sortie de brut en exception explicite | Tanguy, 08/12 | idem |
| 4 | Remarques au minimum : toute information régulière en colonne normalisée | Tanguy, 08/12 | idem |
| 5 | Migration sur la base du 15 octobre, rejouable sur l'inventaire à jour à venir | Tanguy, 08/12 (Q1) | idem, MIGR-01 |
| 6 | Masse actuelle supérieure à l'origine : la masse actuelle est gardée, sans ajustement | Tanguy, 08/12 (Q2) | idem, LOT-01 |
| 7 | Statuts À trier, Disponible, Épuisé (calculés), Éliminé, Fusionné, Introuvable (clôtures) | proposés par ARTHEMIS, délégation de Tanguy (Q4) | idem |
| 8 | L'utilisatrice installe directement la v0.2.0 avec la base v2 ; aucune base de production migrée | Tanguy, 08/12 (Q5) | `STATE.md`, `PROJECT.md` |
| 9 | Tous les changements proposés sont retenus | Tanguy, 08/12 (Q6) | `REQUIREMENTS.md` |
| 10 | Découpage en trois phases (format et migration, app, nouveaux gestes et publication) | Tanguy, 08/12 | `ROADMAP.md` |

## Hypothèses assumées

| # | Hypothèse | Réversible ? | Coût si fausse | Todo GSD |
|---|---|---|---|---|
| H1 | Une sortie de brut n'est possible que sur un lot À trier ; elle diminue la masse brute ; au tri, la masse triée saisie est ce qui reste après tri | oui | règle de contrôle à reprendre | non (tranché en discuss-phase 6) |
| H2 | Les lots historiques sans masse brute ni masse triée ont un statut calculé à part, « Masse inconnue », et figurent au rapport d'anomalies ; ils ne passent jamais « À trier » en silence | oui | un statut à renommer | non |
| H3 | Les lots dits entièrement semés, fournis ou donnés sans masse connue reçoivent une clôture « Épuisé (historique) » | oui | une valeur de liste à retirer | non |
| H4 | Les ajustements de reprise sont datés du jour de l'inventaire source (15/10/2026 pour la première base), avec le type « ajustement d'inventaire » et un libellé « reprise historique » | oui | dates à rejouer avec l'inventaire à jour | non |
| H5 | L'identifiant unique est l'« Identifiant complet » actuel (code espèce et numéro) ; les doublons reçoivent un suffixe provisoire et sont signalés | oui | renumérotation à refaire | non |
| H6 | Le second libellé des clients doubles va dans « Second client ou programme » en attendant la réponse de l'utilisatrice (question 24) | oui | colonne à renommer | non (question 24 de `QUESTIONS_UTILISATRICE.md`, suivie par l'item `action-mail-utilisatrice`) |
| H7 | La technique de construction du classeur v2 (Excel piloté comme pour la base v1, ou écriture directe du XML) est tranchée par le council d'approche | oui | aucun, c'est l'objet du council | non |

## Impact sur l'existant

- **Données :** une nouvelle base v2 est produite ; le fichier v1 est conservé. Aucune base en production (l'app n'est pas
  installée chez l'utilisatrice). Migration non destructive, réversible en structure et en données.
- **App :** lecture, écriture, contrôles, calcul du stock, réception, sorties, fiche du lot, export et restauration changent
  de format. La v0.1.0 ne lit pas la base v2 : sans objet, puisqu'elle n'est installée nulle part en production.

## Surface visible

- `cycle.impact_ui = true`, `cycle.mode_design = EVOLUTION` : nouveaux champs à la réception et à la validation, type de
  mouvement dans les sorties, fiche du lot enrichie, nouveaux gestes (enregistrer le tri, clôturer, saisir un test).

## Six faits de contexte (inchangés depuis le cycle 1, sauf le stade)

- **Tenancy :** mono-tenant, une seule utilisatrice, propriétaire de l'artifact.
- **Authentification :** identité claude.ai de la propriétaire, aucun rôle ni authentification maison.
- **Données personnelles :** quasi nulles (prénoms de collecteurs sur les photos de fiches) ; base confidentielle.
- **Facturation :** aucune ; le quota Claude Pro de l'utilisatrice limite les lectures de fiches.
- **Stade :** v0.1.0 recettée par Tanguy, jamais en production ; la v0.2.0 sera la première installation réelle.
- **Environnements :** local (adaptateur factice), artifact de test (compte de Tanguy), artifact final (compte de l'utilisatrice).

## Zones d'ombre

Aucune zone d'ombre bloquante : le cadrage repose sur la proposition validée et sur les réponses du 08/12. Les hypothèses
H1 à H7 sont soumises à Tanguy avec la note.

## Révision après le council d'approche (08/12/2026, validée par Tanguy)

- **H5 remplacée :** l'identifiant du lot devient une colonne de saisie figée (plus une formule), écrite par la migration et par
  l'app à la réception. Les doublons sont tranchés avec l'utilisatrice avant la migration finale, dans le fichier de décisions.
- **GERM-02 précisée :** dernier comptage et dernier test sont des colonnes calculées par Excel (fonctions Excel 2010 et plus).
- **Corrections :** erreur de masse triée par un mouvement d'ajustement ; clôture erronée par une colonne « clôture annulée ».
- **Fusion :** mouvements « fusion (sortie) » sur le lot d'origine et « fusion (entrée) » sur le lot de destination.
- **H1 précisée :** la sortie de brut est un mouvement « porte sur : brut », la cellule de masse brute n'est jamais réécrite.
- **H7 tranchée :** architecture du rapport `.arthemis/reports/llm-council-2.md`.

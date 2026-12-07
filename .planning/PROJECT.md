# SIRAS Seed : Claude App de gestion du stock de semences

## What This Is

Une Claude App (artifact claude.ai) clés en main pour l'utilisatrice, de SIRAS Pacifique (Nouvelle-Calédonie). Elle y gère tout son stock de graines au même endroit.

Les équipes de collecteurs remplissent une fiche papier par lot. L'utilisatrice les prend en photo dans l'app : Claude les lit, l'app contrôle les données, l'utilisatrice valide, et les lots s'enregistrent dans son classeur Excel, qui reste la base de données. L'app sert aussi à saisir les sorties, à consulter le stock et à poser des questions à Claude sur les données.

## Core Value

**Une fiche papier photographiée devient un lot juste dans la base Excel, sans ressaisie et sans quitter Claude.** Si tout le reste échoue, ce parcours doit marcher.

## Requirements

### Validated

(Aucun pour l'instant : à valider en livrant)

### Active

- [x] l'utilisatrice ouvre l'app sur claude.ai et retrouve sa base Excel préparée, rangée dans l'app.
- [x] l'utilisatrice photographie une ou plusieurs fiches de réception, et Claude en extrait chaque champ avec un niveau de confiance.
- [x] L'app contrôle chaque fiche lue :
  - code espèce → nom latin ;
  - format du numéro de lot et cohérence avec la date ;
  - doublon avec un lot existant ;
  - site et client rapprochés des listes ;
  - conversion des kg en g ;
  - masse triée inférieure ou égale à la masse brute.
- [x] l'utilisatrice valide ou corrige chaque fiche sur un écran qui montre la photo à côté des champs.
- [x] Les lots validés s'écrivent dans `TabStock` de façon chirurgicale. Formules, mises en forme conditionnelles et validations restent intactes.
- [x] l'utilisatrice saisit une sortie (lot, date, poids, destination) avec un contrôle du stock disponible.
- [x] l'utilisatrice recherche et consulte un lot (stock restant, historique des sorties, photo de la fiche d'origine).
- [x] l'utilisatrice télécharge le classeur Excel à jour à tout moment.
- [x] Nous livrons une base Excel préparée à partir du classeur du 15 octobre 2026, avec tout l'historique, dans la même structure.
- [x] l'utilisatrice installe l'app telle quelle depuis le dépôt GitHub public (sans données), avec Claude, sa base lui étant transmise à part.
- [ ] Phase 2 : L'utilisatrice pose des questions en français sur ses données, et Claude répond à partir du classeur.
- [ ] Phase 2 : tableau de bord et alertes. Stock en nombre de plants possibles, lots jamais comptés, tests de germination anciens.

### Out of Scope

- **Multi-utilisateur, travail à plusieurs** : L'utilisatrice est seule pour l'instant. À revoir avec elle.
- **Import d'un Excel par l'utilisatrice elle-même** : c'est nous qui préparons et reprenons ses données, en lien avec elle.
- **Remplacement d'Excel par une vraie base de données** : décision de Tanguy, Excel reste la base.
- **Refonte de la fiche papier** : sa structure est conservée. Les suggestions sont des questions posées à l'utilisatrice (`QUESTIONS_UTILISATRICE.md`).
- **Formulaire mobile pour les collecteurs** : la saisie reste sur papier, côté terrain.
- **Serveur, backend, hébergement hors claude.ai** : tout passe par Claude, un seul canal.

## Context

- **Source :** le mail de l'utilisatrice du 7 novembre 2026, avec le tableur `Stock_graines_15 oct 2026.xlsx` (construit avec Claude) et la fiche « Fiche identification lots - CANVA1.pdf ». Copies dans `donnees/source/`, hors git.
- **Classeur :** 5 onglets (Instructions, Listes, Assistant N° de lot, Stock, Sorties).
  - Tableau `TabStock` : `A1:R2994`, 2 801 lots de 2016 à 2026, lignes préformatées avec leurs formules jusqu'à la ligne 2994.
  - Tableau `TabSorties` : `A1:G3025`, 181 sorties.
  - Listes : 591 espèces avec leur code SIRAS, 66 sites, 15 clients.
- **Problèmes de qualité mesurés :**
  - 21 numéros de lot en doublon ;
  - 26 hors format ;
  - 30 dont l'année ne correspond pas à la date ;
  - 2 031 lots avec une masse triée à 0, la masse d'origine étant dans les Remarques ;
  - clients combinés ;
  - masse brute vide à 98 %.
- **Bug connu :** la formule du numéro de lot mélange l'année civile et la semaine ISO.
- **L'utilisatrice a déjà testé** la recopie de fiches par Claude dans un chat : « ça a pas mal marché ». La lecture de fiches manuscrites est donc faisable, il faut la fiabiliser.
- **Fiches réelles :** non disponibles pour l'instant (lien WeTransfer expiré, redemandées). La lecture est conçue à partir de la fiche CANVA1, puis calée sur les vraies fiches.
- **Questions ouvertes :** voir `QUESTIONS_UTILISATRICE.md`. La question 9 (masse triée à 0) conditionne la préparation de la base.

## Constraints

- **Plateforme :** Claude App publiée sur claude.ai. Les capacités `sample` (Claude lit les images), `assets`, `downloads` et éventuellement `db` ne sont disponibles que dans claude.ai. En local, un adaptateur factice les remplace.
- **Compte :** l'utilisatrice a un abonnement Claude Pro. La lecture des fiches consomme son quota.
- **Excel :** écriture chirurgicale dans le XML du `.xlsx` (JSZip), jamais de réécriture complète du classeur. `fullCalcOnLoad` est forcé.
- **Stack :** socle web_saas ARTHEMIS (Vite, TypeScript, React, Zustand, Vitest), sans backend.
- **Utilisatrice non développeuse :** l'installation et l'usage doivent être évidents. Interface en français.
- **Données :** la base de stock de SIRAS est confidentielle. Le dépôt GitHub est public et n'en contient aucune donnée : la base voyage à part et reste rangée dans l'app.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| La fiche papier CANVA1 garde sa structure | Les équipes la remplissent ; ne pas changer leurs habitudes | — Pending |
| Le classeur Excel reste la base de données | L'utilisatrice le maîtrise ; simple à reprendre ou à transmettre | — Pending |
| Tout passe par une Claude App : un seul canal | Limiter au maximum les outils que l'utilisatrice doit ouvrir | — Pending |
| Écriture chirurgicale dans le XML du xlsx | Les bibliothèques qui réécrivent le classeur perdent tableaux, couleurs et validations | — Pending |
| Nous préparons la base, l'utilisatrice n'importe rien | Elle reste en lien avec nous, nous faisons la reprise | — Pending |
| Livraison par un dépôt GitHub public, sans données (base transmise à part) | Elle installe en un lien, sans compte GitHub, et devient propriétaire de l'app, donc a toutes les capacités | Retenu (Tanguy, 04/12, confirmé 07/12) |
| Une seule utilisatrice | Pas de besoin de travail à plusieurs pour l'instant | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd:transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-07 after phase 4 (exigences v1 livrées et validées en phases 1 à 4)*

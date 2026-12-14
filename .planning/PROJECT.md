# SIRAS Seed : Claude App de gestion du stock de semences

## What This Is

Une Claude App (artifact claude.ai) clés en main pour l'utilisatrice, de SIRAS Pacifique (Nouvelle-Calédonie). Elle y gère tout son stock de graines au même endroit.

Les équipes de collecteurs remplissent une fiche papier par lot. L'utilisatrice les prend en photo dans l'app : Claude les lit, l'app contrôle les données, l'utilisatrice valide, et les lots s'enregistrent dans son classeur Excel, qui reste la base de données. L'app sert aussi à saisir les sorties, à consulter le stock et, à terme, à visualiser le stock, à préparer les sorties par besoin de chantier et à exploiter des données SIG.

## Core Value

**Une fiche papier photographiée devient un lot juste dans la base Excel, sans ressaisie et sans quitter Claude.** Si tout le reste échoue, ce parcours doit marcher.

## Current State

- **v1.0 livrée le 08/12/2026** (version produit 0.1.0) : saisie des fiches par photo, sorties, consultation, export, installation en un lien. Recettée par Tanguy sur son compte.
- **Cycle 2 (v1.1) en cours, 14/12/2026 :** phases 5 à 7 livrées, puis la phase 07.1 qui solde l'audit du cycle 2 (ARCH-101 et les 26 mineurs retenus). Il reste la mesure de lecture sur de vraies fiches (IA-102) et la publication de la v0.2.0.
- **Pas encore en production :** l'utilisatrice installera directement la version suivante, avec la nouvelle base (décision de Tanguy du 08/12/2026).

## Current Milestone: v1.1 Amélioration du tableau

**Goal:** une base Excel restructurée qui rend le stock fiable (masse brute et triée séparées, statuts, mouvements typés, informations normalisées hors des Remarques), et l'app qui la gère.

**Target features:**
- Script de migration v1 vers v2, rejouable sur l'inventaire à jour, avec rapports de contrôle et d'anomalies.
- Lots : masses brute et triée, statut et clôture, commune et site, sacs, lieu de stockage, identifiant unique, formules corrigées.
- Mouvements typés, sortie sur masse triée (brut en exception), reprise d'inventaire historique.
- Historique des tests de germination, listes en tableaux nommés, tableau des espèces avec attributs.
- App sur le format v2 : enregistrer le tri, clôturer un lot, saisir un test, sorties typées, stock depuis les mouvements.
- Publication v0.2.0 et installation chez l'utilisatrice avec la base v2.

**Cadrage :** `docs/roadmap/AMELIORATION_TABLEAU.md` (validé par Tanguy le 08/12/2026).

**Ensuite**, chacune re-briefée avant lancement : fiche papier v2, visualisation du stock, sortie par besoin, module SIG (`docs/roadmap/ROADMAP_V2.md`).

## Requirements

### Validated

- ✓ L'utilisatrice ouvre l'app sur claude.ai et retrouve sa base Excel préparée, rangée dans l'app — v1.0
- ✓ Elle photographie une ou plusieurs fiches de réception, et Claude en extrait chaque champ avec un niveau de confiance — v1.0
- ✓ L'app contrôle chaque fiche lue (code espèce, numéro de lot, doublon, listes, kg en g, masses) — v1.0
- ✓ Elle valide ou corrige chaque fiche sur un écran qui montre la photo à côté des champs — v1.0
- ✓ Les lots validés s'écrivent dans le classeur de façon chirurgicale — v1.0
- ✓ Elle saisit une sortie avec un contrôle du stock disponible — v1.0
- ✓ Elle recherche et consulte un lot (stock restant, sorties, photo de la fiche) — v1.0
- ✓ Elle télécharge le classeur Excel à jour à tout moment — v1.0
- ✓ Base Excel préparée à partir du classeur du 15 octobre 2026, avec tout l'historique — v1.0
- ✓ Installation telle quelle depuis le dépôt GitHub public (sans données), base transmise à part — v1.0 (recette sur le compte de Tanguy)

### Active

- [ ] Amélioration du tableau (voir Next Milestone Goals).
- [ ] Questions en français sur ses données, Claude répondant à partir du classeur (v2, EXPL-01).
- [ ] Visualisation du stock et alertes (v2, EXPL-02, EXPL-03), à re-briefer.
- [ ] Sortie par besoin de chantier (v2, EXPL-04), à re-briefer.
- [ ] Fiche papier v2 optimisée pour la photo, à re-briefer.
- [ ] Module SIG d'exploitation de données (topographie, géologie, météo), sans géolocalisation, à re-briefer.

### Out of Scope

- **Multi-utilisateur, travail à plusieurs** : L'utilisatrice est seule pour l'instant. À revoir avec elle.
- **Import d'un Excel par l'utilisatrice elle-même** : c'est nous qui préparons et reprenons ses données, en lien avec elle.
- **Remplacement d'Excel par une vraie base de données** : décision de Tanguy, Excel reste la base.
- **Géolocalisation** (position du téléphone, saisie GPS sur le terrain) : décision de Tanguy du 08/12/2026, le SIG exploite des données.
- **Formulaire mobile pour les collecteurs** : la saisie reste sur papier, côté terrain.
- **Serveur, backend, hébergement hors claude.ai** : tout passe par Claude, un seul canal.

Sortis du hors-périmètre le 08/12/2026 : la refonte de la fiche papier (roadmap v2, section 1) et la conservation stricte de la structure du classeur (le format peut évoluer quand cela améliore la gestion du stock).

## Context

- **Source :** le mail de l'utilisatrice du 7 novembre 2026, avec le tableur `Stock_graines_15 oct 2026.xlsx` (construit avec Claude) et la fiche « Fiche identification lots - CANVA1.pdf ». Copies dans `donnees/source/`, hors git.
- **Classeur v1 :** 5 onglets (Instructions, Listes, Assistant N° de lot, Stock, Sorties). `TabStock` 2 801 lots de 2016 à 2026, `TabSorties` 181 sorties. Listes : 591 espèces, 66 sites, 15 clients.
- **Constat du 08/12/2026 sur les masses :** « Masse triée » contient pour beaucoup de lots le restant d'un ancien inventaire, pas la masse reçue ; la masse d'origine est dans les Remarques pour 1 995 lots. 1 470 lots à 0 sont probablement épuisés. Détail : `docs/roadmap/AMELIORATION_TABLEAU.md`.
- **Inventaire à jour :** Tanguy transmettra plus tard le vrai inventaire à transformer ; la migration se fait d'abord sur la base du 15 octobre et doit pouvoir être rejouée.
- **Fiches réelles :** toujours pas reçues. La lecture est conçue à partir de la fiche CANVA1.
- **Questions ouvertes :** `QUESTIONS_UTILISATRICE.md`.
- **Base de code :** Vite, TypeScript, React, Zustand ; 959 tests Vitest au 08/12/2026.

## Constraints

- **Plateforme :** Claude App publiée sur claude.ai. Les capacités `sample` (Claude lit les images), `assets`, `downloads` et `db` ne sont disponibles que dans claude.ai, et la page n'a pas de réseau. En local, un adaptateur factice les remplace.
- **Compte :** l'utilisatrice a un abonnement Claude Pro. La lecture des fiches consomme son quota.
- **Excel :** l'app écrit de façon chirurgicale dans le XML du `.xlsx` (JSZip), jamais de réécriture complète, `fullCalcOnLoad` forcé. Les changements de structure de la base passent par notre script de migration, vérifiable et réversible.
- **Stack :** socle web_saas ARTHEMIS (Vite, TypeScript, React, Zustand, Vitest), sans backend.
- **Utilisatrice non développeuse :** l'installation et l'usage doivent être évidents. Interface en français.
- **Données :** la base de stock de SIRAS est confidentielle. Le dépôt GitHub est public et n'en contient aucune donnée : la base voyage à part et reste rangée dans l'app.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| La fiche papier CANVA1 garde sa structure | Les équipes la remplissent ; ne pas changer leurs habitudes | ⚠️ Revisit : refonte prévue (roadmap v2, Tanguy 08/12) |
| Le classeur Excel reste la base de données | L'utilisatrice le maîtrise ; simple à reprendre ou à transmettre | ✓ Good, confirmé le 08/12 |
| La structure du classeur source est conservée | Ne pas casser ses habitudes | ⚠️ Revisit : le format peut évoluer quand cela améliore la gestion du stock (Tanguy 08/12) |
| Tout passe par une Claude App : un seul canal | Limiter au maximum les outils que l'utilisatrice doit ouvrir | ✓ Good |
| Écriture chirurgicale dans le XML du xlsx | Les bibliothèques qui réécrivent le classeur perdent tableaux, couleurs et validations | ✓ Good (mesuré et recetté en v1.0) |
| Nous préparons la base, l'utilisatrice n'importe rien | Elle reste en lien avec nous, nous faisons la reprise | ✓ Good |
| Livraison par un dépôt GitHub public, sans données (base transmise à part) | Elle installe en un lien, sans compte GitHub, et devient propriétaire de l'app | ✓ Good (Tanguy, 04/12, confirmé 07/12) |
| Une seule utilisatrice | Pas de besoin de travail à plusieurs pour l'instant | — Pending |
| Installation directement en v0.2.0 avec la nouvelle base | Éviter de migrer une base déjà vivante | Retenu (Tanguy, 08/12) |
| Module SIG sans géolocalisation | Exploitation de données SIG uniquement | Retenu (Tanguy, 08/12) |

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
*Last updated: 2026-12-14 after phase 07.1*

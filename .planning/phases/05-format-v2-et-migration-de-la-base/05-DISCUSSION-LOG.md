# Phase 5: Format v2 et migration de la base - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-08
**Phase:** 5-Format v2 et migration de la base
**Areas discussed:** Remarques, Sorties v1, Pépinière / Ventes, Tests

---

## Remarques

| Option | Description | Selected |
|--------|-------------|----------|
| Onglet de reprise | Un onglet « Reprise v1 » garde la remarque d'origine intacte de chaque lot | ✓ |
| Rien, purge simple | Les Remarques ne gardent que le texte libre restant | |
| Colonne masquée | Une colonne masquée du Stock garde la remarque d'origine | |

**User's choice:** Onglet de reprise

---

## Sorties v1

| Option | Description | Selected |
|--------|-------------|----------|
| Par la destination | Type déduit du libellé de destination, classements au rapport, corrigeables par le fichier de décisions | ✓ |
| Toutes « sortie chantier » | Un seul type pour l'historique, sauf les corrections de stock | |
| À classer par elle | Type « à classer », l'utilisatrice classe une à une | |

**User's choice:** Par la destination

---

## Pépinière / Ventes

| Option | Description | Selected |
|--------|-------------|----------|
| La retirer | Statut et restant la remplacent | ✓ |
| La corriger | Résumé texte avec une formule compatible Excel français | |

**User's choice:** La retirer

---

## Tests

| Option | Description | Selected |
|--------|-------------|----------|
| Dernières valeurs calculées | Dernier comptage, graines/g, dernier test, taux calculés par Excel depuis l'onglet des tests | ✓ |
| Seulement le taux et sa date | Le Stock ne montre que le dernier taux et sa date | |

**User's choice:** Dernières valeurs calculées

## Claude's Discretion

Noms exacts des onglets, tableaux, colonnes et noms définis ; découpage des plans après le spike ; format des rapports.

## Deferred Ideas

Écriture de l'app dans les listes ; menu Site filtré par Commune ; extension automatique des tableaux.

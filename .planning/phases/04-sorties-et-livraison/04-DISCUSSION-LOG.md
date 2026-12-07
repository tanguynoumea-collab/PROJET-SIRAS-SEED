# Phase 4 : Sorties et livraison - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-07
**Phase:** 4-Sorties et livraison
**Areas discussed:** Correction d'une sortie, Lots en double, Guide, Dépôt

---

## Correction d'une sortie

| Option | Description | Selected |
|--------|-------------|----------|
| Ligne de rectification | « Annuler cette sortie » ajoute une sortie négative du même poids, avec une remarque | ✓ |
| Aucune correction dans l'app | L'utilisatrice corrige dans Excel | |

**User's choice:** Ligne de rectification

## Lots en double

| Option | Description | Selected |
|--------|-------------|----------|
| Bloquer avec message | La sortie ne peut pas être rattachée tant que le numéro est en double | ✓ |
| Autoriser avec avertissement | La sortie serait retirée du stock de chacun des lots qui portent le numéro | |

**User's choice:** Bloquer avec message

## Guide

| Option | Description | Selected |
|--------|-------------|----------|
| Dans l'app + fichier du dépôt | Écran Aide pour l'usage, GUIDE.md pour l'installation et la mise à jour | ✓ |
| Fichier du dépôt seul | GUIDE.md seulement | |
| PDF imprimable | Document à imprimer, en plus du fichier du dépôt | |

**User's choice:** Dans l'app + fichier du dépôt

## Dépôt

| Option | Description | Selected |
|--------|-------------|----------|
| Rester public, sans données | Base transmise à part, installation en un lien sans compte GitHub ; LIVR-01 reformulé | ✓ |
| Passer en privé | L'utilisatrice a besoin d'un compte GitHub et d'un accès au dépôt | |

**User's choice:** Rester public, sans données

## Claude's Discretion

- Mise en page des écrans Sorties et Aide, saisie de la date, historique récent, refus quand `TabSorties` n'a plus de ligne libre, recherche du lot.
- Preuve de LIVR-01 et LIVR-02 sur le second compte Claude de Tanguy (précédent S9), installation chez l'utilisatrice après le GATE.

## Deferred Ideas

- Renumérotation des lots en double (question 22).

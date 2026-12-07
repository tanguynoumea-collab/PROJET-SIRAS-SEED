# Phase 1 : Discussion Log

> Trace d'audit seulement : les décisions font foi dans `01-CONTEXT.md`.

**Date :** 2026-12-04

La plupart des zones grises étaient déjà tranchées en amont :
- note de cadrage `cadrage-1.md` ;
- conseil d'approche `llm-council-1.md` ;
- plan de design v0.2 validé.

Deux zones restaient ouvertes. Elles ont été posées à Tanguy.

## Second compte pour S9

| Option | Description | Choisie |
|---|---|---|
| Oui, j'en ai un | Réinstallation à blanc testée au spike sur ce compte | ✓ |
| Non, on teste chez l'utilisatrice | S9 reporté en phase 4 | |

## Règle d'affichage des lots à masse triée 0

| Option | Description | Choisie |
|---|---|---|
| Selon la remarque | « Masse triée d'origine » → inconnu ; « Éliminé » ou « Entièrement fourni » → épuisé ; 0 sans remarque → inconnu | ✓ |
| Toujours stock inconnu | Tout lot à 0 affiché comme inconnu | |

## Claude's Discretion

- Les décisions techniques D-06 à D-14 et D-18 à D-21 sont reprises du conseil ou relèvent de l'implémentation : COM pour étendre la base, outillage compatible avec Node 24.14.
- Organisation fine des fichiers, choix du lecteur xlsx, écran de diagnostic, format de `anomalies.csv`.

## Deferred Ideas

- Redressement des photos à 4 coins.
- Validateur Open XML SDK.
- Extension automatique des tableaux depuis l'app.

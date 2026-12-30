---
phase: 10-finitions-design-audits-et-publication-de-la-version-0-3-0
plan: 04
subsystem: ui
tags: [react, formulaire, clavier, accessibilite, gestes, vitest]

requires:
  - phase: 10-01
    provides: avertissement de test de même date affiché par le panneau
  - phase: 10-03
    provides: vocabulaire « Confirmer l'annulation » et « Revenir »
provides:
  - panneau de geste en `<form>`, envoyé par Entrée, jamais deux fois
  - prop `entreeChoisit` de `ChampLot` (lot de destination d'une fusion)
  - listes « Choisir une clôture » et « Choisir un motif »
affects: [10-06, 10-07, revue de design]

tech-stack:
  added: []
  patterns:
    - "Garde d'envoi lue dans le store (`gesteStore.getState()`), pas dans le rendu"
    - "Une `key` par bouton quand deux paires de boutons occupent la même place"

key-files:
  created: []
  modified:
    - src/ui/stock/PanneauGeste.tsx
    - src/ui/stock/PanneauGeste.test.tsx
    - src/ui/stock/GesteCloture.tsx
    - src/ui/stock/GesteCloture.test.tsx
    - src/ui/sorties/ChampLot.tsx

key-decisions:
  - "Le panneau de geste a désormais le rôle « form » (nommé par son titre), plus « region »"

requirements-completed: [FIN-02]

duration: 5min
completed: 2026-12-30
---

# Phase 10 Plan 04 : panneaux de geste en formulaire et fusion au clavier

**Les panneaux de geste sont de vrais formulaires : Entrée enregistre une seule fois, ne confirme jamais l'annulation d'une clôture, et choisit le lot de destination d'une fusion sans rien envoyer.**

## Accomplissements

- `<form noValidate>` : `preventDefault`, puis sortie si le store est en cours, bloqué, non permis ou à la confirmation. Entrée répétée ignorée.
- Quatre boutons avec une `key` distincte ; la confirmation prend le focus sur « Revenir », qui le rend à « Annuler la clôture… » au clic seulement.
- Dans « Annuler la clôture », le bouton qui ferme dit « Revenir ».
- `ChampLot` avec `entreeChoisit` : une proposition est choisie, plusieurs donnent le focus à la première. Écran Sorties inchangé (testé).

## Commits des tâches

1. **Tâche 1 : panneau en formulaire** : `1f860b5` (test, rouge : 9 échecs), `5f1680b` (feat)
2. **Tâche 2 : listes et choix du lot** : `8c9650d` (test, rouge : 4 échecs), `8ff7a34` (feat)

## Vérifications (résultats réels)

- `npx vitest run src/ui/stock/{GesteCloture,PanneauGeste,FicheLotVue}.test.tsx src/ui/sorties` : 5 fichiers, 95 tests réussis.
- `npm run typecheck` : sans erreur.
- `eslint src/ui/stock src/ui/sorties` : 0 erreur, 3 avertissements de complexité (`FormulaireSortie` 57, `FicheLotVue` 41, `PanneauGeste` 42).
- `prettier --check src/ui/stock src/ui/sorties` : conforme.
- Critères : un seul `type="submit"`, aucun `role="region"`, 4 `key="`, aucun « Choisir… » dans `src/ui/stock`, `entreeChoisit` absent de `FormulaireSortie.tsx`.
- Suite complète non lancée (règle des exécuteurs). Aucun test retiré ; un libellé attendu mis à jour (« Choisir une clôture »).

## Écarts au plan

Aucun.

Le test « deux envois » remplace `enregistrerGeste` par une promesse en attente et garde le vrai `valider` du store. Les deux envois sont faits dans un seul `act`, sans rendu entre eux.

## Known Stubs

Aucun.

## À contrôler à l'écran (non vérifié : jsdom ne met rien en page et n'envoie pas un formulaire à la frappe)

- La vraie touche Entrée dans chaque panneau, et l'envoi par le clavier d'un téléphone.
- Entrée sur une liste déroulante (« Clôture », « Motif », « Type ») : les navigateurs n'envoient généralement pas le formulaire depuis un `<select>`.
- Double clic sur « Annuler la clôture… » : « Confirmer l'annulation » apparaît à la même place. La `key` évite la réutilisation du nœud, mais le second clic pourrait l'atteindre.
- Après un refus, le focus n'est pas ramené au message (le champ ou le bouton désactivé l'a perdu) ; `PanneauEspece` le fait, pas ce panneau. Comportement antérieur, hors plan : Échap ne ferme alors qu'après un retour du focus dans le panneau.

## Self-Check: PASSED

Les cinq fichiers modifiés existent ; les commits `1f860b5`, `5f1680b`, `8c9650d`, `8ff7a34` sont dans l'historique.

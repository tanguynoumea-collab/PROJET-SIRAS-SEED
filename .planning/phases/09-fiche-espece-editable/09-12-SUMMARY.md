---
phase: 09-fiche-espece-editable
plan: 12
subsystem: ui
tags: [tableau-de-bord, fiche-espece, navigation, accessibilite, vitest]

requires:
  - phase: 09-fiche-espece-editable
    provides: lignes d'espèce et espèces sans durée (03), styles (14), ouvrirEspece (09), especeStore (10), écran et panneau (11), écriture (06)
provides:
  - liens du tableau de bord vers la fiche (nom dans « Stock par espèce », recherche, ligne sous le seuil, « Renseigner »)
  - liste dépliable des espèces sans durée dans « Ce qui vieillit » (TDB-04)
  - fiche espèce ouverte en tête de page
  - ligne_introuvable pour une espèce renommée ou déplacée pendant l'enregistrement
affects: [fiche du lot (plan 15), parcours (plan 13), contrôle à l'écran de la phase 9]

tech-stack:
  added: []
  patterns: [liste dépliable aria-expanded + ListeProgressive]

key-files:
  modified:
    - src/ui/tableau/LigneEspeceVue.tsx
    - src/ui/tableau/StockParEspeceCarte.tsx
    - src/ui/tableau/SousLeSeuilCarte.tsx
    - src/ui/tableau/CeQuiVieillitCarte.tsx
    - src/ui/tableau/BandeauAlertes.tsx
    - src/ui/tableau/EcranTableau.tsx
    - src/ui/tableau/stockParEspece.css
    - src/ui/tableau/cartesDroite.css
    - src/ui/espece/EcranEspece.tsx
    - src/base/enregistrerEspece.ts
    - src/ui/stock/stock.css

key-decisions:
  - "La fiche remet le document en haut à l'ouverture, sans focus sur le titre : aucun autre écran ne le fait, et le focus du panneau reste prioritaire"
  - "Espèce renommée ou déplacée pendant l'écriture : ligne_introuvable, sans demander de relire la base"

requirements-completed: [ESP-01, TDB-04]

completed: 2026-12-30
---

# Phase 9 Plan 12 : Chemins du tableau de bord vers la fiche espèce : Summary

**La fiche espèce s'ouvre depuis le nom, la ligne sous le seuil, l'invitation du bandeau et la nouvelle liste des espèces sans durée ; la planche ouvre toujours le Stock filtré.**

## Accomplishments

- Le nom d'espèce est un bouton de 44 px dans sa propre case de la grille ; la ligne sous le seuil est entièrement un bouton vers la fiche, y compris à 0 g et sans lot.
- « Ce qui vieillit » déplie les espèces en stock sans durée (dix lignes puis « Afficher plus »), « non renseigné » ou « illisible », y compris le premier jour.
- « Renseigner <espèce> » ouvre la fiche avec la modification ; en lecture seule, la fiche seule.

## Task Commits

1. Tâche 1 : `93d96c5` (test), `4e166c4` (feat)
2. Tâche 2 : `4dbce48` (test), `ab4e8c8` (feat)
3. Ajouts demandés : `74d9319` (espèce renommée), `a0a6ba7` (icônes et retour), `56006e6` (mise en forme)

## Vérifications

- `npx vitest run src/base/enregistrerEspece src/ui/stock src/ui/espece src/ui/tableau src/store/especeStore` : 28 fichiers, 316 tests verts. Suite complète non lancée.
- `npm run typecheck` et `node scripts/verifier-tokens.mjs` : sans erreur.
- ESLint sur les dossiers touchés : 0 erreur, 9 avertissements (complexité, entre autres `FicheLotVue`, `PanneauGeste`, `PanneauEspece`).
- Critères des deux tâches (grep) : conformes.
- Écran (375 px, deux thèmes) : non contrôlé ici, l'orchestrateur s'en charge.

## Deviations from Plan

### Ajouts demandés par l'orchestrateur

1. **[Écart demandé] Défilement à l'ouverture de la fiche** (`EcranEspece.tsx`), testé dans `tableauVersStock.test.tsx` avec le retour par Précédent.
2. **[Écart demandé] Icônes `.geste-erreur` / `.geste-avertissement`** : `flex-shrink: 0`. La règle couvre aussi les messages sous les champs de la fiche espèce, qui utilisent la même classe. Garde de texte dans `dispositionStock.test.ts`.
3. **[Écart demandé] Espèce renommée ou déplacée pendant l'enregistrement** : `ligne_introuvable` avec `MESSAGE_ESPECE_DEPLACEE`. Tests adaptés dans `enregistrerEspece.pannes.test.ts` et `EcranEspece.modification.test.tsx`.
4. **[Écart demandé] « Retour à la liste »** : `gap: var(--esp-2)` sur `.fiche > .btn`, même garde de texte.

### Hors liste des fichiers du plan

Les fichiers des quatre ajouts, et rien d'autre. STATE.md, ROADMAP.md et REQUIREMENTS.md ne sont pas modifiés (règle des exécuteurs).

**Impact :** pas d'extension au-delà des ajouts demandés.

## Known Stubs

Aucun.

## Points à surveiller

- Seule la fiche espèce remet le défilement en haut. Le Stock ouvert depuis le bas du tableau et la fiche du lot ouverte depuis le bas de la fiche espèce gardent leur comportement antérieur.
- La position restaurée par le navigateur après Précédent ne se vérifie pas sous jsdom : à voir à l'écran.
- « Renseigner » appelle `especeStore.ouvrir`, qui repart des valeurs de la base : une saisie en cours sur cette même espèce serait remplacée.
- Le domaine dit encore « relisez la base » quand l'espèce n'est déjà plus à sa ligne dans la base ouverte (`modifierEspece.ts`) ; l'écran ferme alors le panneau avant tout envoi.
- Si la ligne disparaît entièrement, l'écran garde son texte « Relisez la base » (D-13) sous le nouveau message.

## Self-Check: PASSED

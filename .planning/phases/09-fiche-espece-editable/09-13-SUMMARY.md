---
phase: 09-fiche-espece-editable
plan: 13
subsystem: testing
tags: [fiche-espece, parcours, navigation, gate, vitest]

requires:
  - phase: 09-fiche-espece-editable
    provides: "09-07 : creerBancEspece ; 09-10 : especeStore ; 09-11 : panneau ; 09-12 et 09-15 : liens vers la fiche"
provides:
  - "Parcours complet dans le Shell, du tableau de bord au classeur et retour"
  - "Gate de la phase 9 vert"
affects: [recette de la phase 9, phase 10]

tech-stack:
  added: []
  patterns: ["Parcours d'écran sur dépôt factice et vraie écriture du classeur, sans double"]

key-files:
  created:
    - src/ui/espece/parcoursEspece.test.tsx
  modified: []

key-decisions:
  - "Le cas de l'espèce renommée par un autre onglet prolonge le test de correction : les écritures restent dans deux tests (D-26)"

requirements-completed: [ESP-01, ESP-02, ESP-03, TDB-04]

completed: 2026-12-30
---

# Phase 9 Plan 13 : parcours complet et gate Summary

**Le parcours tient de bout en bout sur un classeur fictif réellement réécrit : un seuil renseigné au premier jour apparaît dans « Sous le seuil », une valeur corrigée puis vidée est relue telle quelle, et Précédent refait le chemin. Aucun défaut de l'app trouvé.**

## Tâches et commits

1. **Parcours dans le Shell** : `4a30981` (test)
2. **Gate de la phase** : aucune correction, donc aucun commit propre

## Ce que couvre le parcours

- Premier jour : « Renseigner Genre-test alpha », focus sur « Seuil minimal (g) », saisie « 100 000 », enregistrement, Précédent, carte « Sous le seuil » et bandeau, puis « Espèce suivante à renseigner » vers une autre espèce en stock sans aucun attribut.
- Correction (5 000 g vers 250,5 g) puis « Vider », chaque fois relu par `depot.charger()` ; lots, mouvements, tests et autres espèces égaux à ceux du départ.
- Espèce renommée par un autre onglet pendant la modification : `MESSAGE_ESPECE_DEPLACEE` à l'écran, panneau fermé, rien d'écrit. Le cas était couvert au dépôt (`enregistrerEspece.pannes.test.ts`) et au store (`especeStore.pannes.test.ts`), et à l'écran avec un double seulement.
- Tableau, fiche espèce, fiche du lot, « Voir l'espèce », puis trois retours ; liste des espèces sans durée dépliée et « Silva specimen » ouverte.

Le défilement et l'état replié des listes au retour ne sont pas testés (reportés en phase 10, `deferred-items.md`).

## Critères de réussite de la phase 9

| Critère | Tests |
|---|---|
| 1. Ouvrir la fiche depuis le tableau, une alerte, un lot | `parcoursEspece`, `tableauVersStock`, `FicheLotVue.espece` |
| 2. Renseigner et relire | `parcoursEspece`, `enregistrerEspece` |
| 3. Corriger, ancienne valeur affichée | `parcoursEspece`, `PanneauEspece` |
| 4. Effet sur le tableau de bord et les alertes | `parcoursEspece` (seuil), `enregistrerEspece` (seuil et durée) |
| 5. Lots, mouvements et tests intacts | `parcoursEspece`, `modifierEspece` |
| 6. Espèces sans durée, une par une | `parcoursEspece`, `CeQuiVieillitCarte` |

## Vérifications

- `npx vitest run src/ui/espece/parcoursEspece.test.tsx src/ui/tableau/tableauVersStock.test.tsx` : 2 fichiers, 37 tests réussis.
- `npm run typecheck` : code 0.
- `npm run lint` : code 0, 0 erreur, 38 avertissements (38 avant ce plan, 35 à la fin de la phase 8), tous de complexité.
- `npm run build` : code 0, `dist/` propre, 1 255 737 octets (1 225 148 à la fin de la phase 8, soit 30 589 de plus).
- `git diff --stat main -- package.json package-lock.json` : vide. `git diff --name-only 098ecf8 -- '*.xlsx' donnees` : vide.
- Suite complète non lancée (consigne).

## Deviations from Plan

- TDD : le code testé existait déjà, les tests ont réussi à la première exécution. Aucune phase rouge.
- `tests/fabriques/bancEspece.ts` n'a pas été modifié : le seul remplacement de `Blob` suffit sous jsdom.
- La fabrique de plateforme est réduite à ce que la permission lit, comme dans `EcranEspece.modification.test.tsx`.

## Known Stubs

Aucun.

## Points à surveiller

- Le build signale un morceau de plus de 500 ko (`index`, 735 ko). Avertissement non bloquant.
- Contrôles de l'orchestrateur encore à faire : suite complète, ouverture dans Excel, parité sur la base réelle, contrôle à l'écran.

## Self-Check: PASSED

`src/ui/espece/parcoursEspece.test.tsx` existe ; le commit `4a30981` est dans l'historique.

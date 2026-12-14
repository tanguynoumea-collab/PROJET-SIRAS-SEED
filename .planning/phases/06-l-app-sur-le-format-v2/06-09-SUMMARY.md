---
phase: 06-l-app-sur-le-format-v2
plan: 09
subsystem: base/reception, store
tags: [format-v2, reception, enregistrement, journal, store]
requires: [06-03 (ajouterLignes), 06-04 (controlerReception), 06-05 (depot bilingue, fixture v2)]
provides: [enregistrerFiche v2 (lot + tests en une ecriture), LotPourJournal, MESSAGE_TESTS_EPUISES, code format_ancien, journal.identifiant, receptionStore sur classeurV2]
affects: [06-10 (ecran de validation), 06-12, 06-13, 06-14]
key-files:
  modified:
    - src/base/reception.ts
    - src/base/reception.test.ts
    - src/base/enregistrerFiche.ts
    - src/base/enregistrerFiche.test.ts
    - src/base/deuxAppareils.test.ts
    - src/store/receptionStore.ts
    - src/store/receptionStore.test.ts
    - src/ui/reception/EcranValidation.test.tsx
decisions:
  - "Le journal retrouve son lot par identifiant s'il en porte un, sinon par numero, espece et date (fiches du cycle 1 en file)."
  - "La photo se range sous photos/<identifiant> pour une fiche v2 ; une fiche reprise sans identifiant garde la cle numero."
metrics:
  tasks: 3
  completed: 2026-12-14
---

# Phase 6 Plan 09 : réception sur le format v2

Une fiche validée s'enregistre dans la base v2 : une ligne de Stock (identifiant, commune, site, sacs, lieu de stockage, masses) et 0 à 2 lignes de Tests, écrites ensemble par `ajouterLignes`, avec les garanties du cycle 1 (journal d'intention, fiche jamais réécrite, accusé perdu résolu par la base relue, reprise au démarrage).

## Commits
- 77970a0 : schéma de fiche stockée compatible (horsListe étendu, `journal.identifiant` facultatif) et `enregistrerFiche` en v2
- bb26a3a : tests de l'enregistrement et du scénario deux appareils sur la fixture v2
- d89a564 : correction lint (variable inutilisée) dans ces tests
- 90afecd : store de réception sur les listes v2, refus du format 1

## Résultats
- `enregistrerFiche` : `controlerReception` sur `classeurV2`, refus `format_ancien` (MESSAGE_FORMAT_ANCIEN), refus `lignes_epuisees` avec `MESSAGE_TESTS_EPUISES` quand les Tests n'ont plus de lignes (avant tout journal et tout upload), photo rattachée par identifiant.
- `receptionStore` : `controler` rend un `ResultatReception` (null sans `classeurV2`) ; photo, saisie manuelle et enregistrement refusés avec MESSAGE_FORMAT_ANCIEN sur une base au format 1 ; `compterARevalider` et la relecture utilisent les lots v2.
- Aucun scénario retiré : `it(` passe de 46 à 53 dans enregistrerFiche.test.ts, de 56 à 58 dans receptionStore.test.ts, et reception.test.ts gagne 3 cas de relecture du schéma.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocage] Test « modifierSaisie pendant un enregistrement lent » bloqué**
- **Found during:** Task 3
- **Issue :** les minuteurs factices étaient posés alors que l'écriture JSZip de `ajouterLignes` (asynchrone, plus longue en v2) tournait encore ; la promesse ne se résolvait plus.
- **Fix :** `validerLent` attend que `depot.enregistrer` soit appelé (classeur écrit) avant de figer les minuteurs.
- **Files modified :** src/store/receptionStore.test.ts

**2. [Rule 3 - Blocage] Délai du test « boucle » d'enregistrerFiche**
- **Issue :** chaque itération relit un classeur v2 (environ 184 s au total sous charge, 120 s auparavant).
- **Fix :** délai porté à 900 s. À surveiller : même cause que l'alerte de 06-05 (lecture de `lireClasseurV2` lente).
- **Files modified :** src/base/enregistrerFiche.test.ts

## Gate
typecheck, lint, test et build verts (EXIT 0).

## Known Stubs
None.

## Self-Check: PASSED

---
status: partial
phase: 06-l-app-sur-le-format-v2
source: [06-04-PLAN.md, 06-07-PLAN.md, 06-10-PLAN.md, 06-11-PLAN.md, 06-12-PLAN.md, 06-13-PLAN.md, 06-VERIFICATION.md]
started: 2026-12-14T20:00:00Z
updated: 2026-12-14T23:00:00Z
queue: deferred
horizon: null
overrides_bloquant: []
---

## Current Test

number: 3
name: Stock filtré et fiche du lot v2 à l écran, deux thèmes, PC et téléphone
expected: repris par la DESIGN_REVIEW du cycle
awaiting: user response

## Tests

### 1. Motif d'un ajustement ou d'une élimination en tête des Remarques du mouvement
expected: Convention confirmée : Remarques = motif, puis « — remarque » si une remarque est saisie
result: pass
confirme_par: Tanguy le 14/12/2026 (« Oui, les deux »)
id: 06-D1
kind: decision-confirm
source: 06-04/T1
default: motif-en-tete-des-remarques
where: 06-04-PLAN.md tâche 1 ; colonne Remarques de TabMouvements
blocks: 7
if_fail: issue major, reprise par /gsd:plan-phase 6 --gaps

### 2. Texte de la ligne d'annulation d'une sortie : « Annule le mouvement du jj/mm/aaaa »
expected: Texte confirmé ; les deux formes restent reconnues par l'app
result: pass
confirme_par: Tanguy le 14/12/2026 (« Oui, les deux »)
id: 06-D2
kind: decision-confirm
source: 06-04/T2
default: annule-le-mouvement-du
where: 06-04-PLAN.md tâche 2 ; colonne Remarques de TabMouvements
blocks: 7
if_fail: issue major, reprise par /gsd:plan-phase 6 --gaps

### 3. Stock filtré et fiche du lot v2 à l'écran, deux thèmes, PC et téléphone
expected: Pastilles lisibles, tampon sur l'étiquette sauf Disponible, numéro jamais coupé, fiche de 440 px au-delà de 1100 px, menu réduit à « Corriger la masse (ajustement) »
result: pending
id: 06-D3
kind: verify
source: 06-07/T3
where: npm run dev (fixture v2), écran Stock ; repris par la DESIGN_REVIEW du cycle
blocks: none
if_fail: gap, /gsd:plan-phase 6 --gaps

### 4. Validation d'une fiche : groupes Collecte et Masses, tampon À TRIER
expected: Groupes dans l'ordre du wireframe, aucune mention « non enregistré », tampon À TRIER qui tombe à la saisie de la masse triée, lot enregistré et visible au Stock
result: pending
id: 06-D4
kind: verify
source: 06-10/T2
where: npm run dev, Réception, saisie manuelle d'une fiche fictive ; repris par la DESIGN_REVIEW du cycle
blocks: none
if_fail: gap, /gsd:plan-phase 6 --gaps

### 5. Nouveau mouvement : types, sortie de brut, refus parlants, ajustement depuis la fiche
expected: Champs commandés par le Type, pastille et restant sous le Lot, refus qui disent pourquoi, ajustement prérempli, annulation visible dans l'historique et le restant
result: pending
id: 06-D5
kind: verify
source: 06-11/T2
where: npm run dev (fixture v2), écrans Sorties et Stock ; repris par la DESIGN_REVIEW du cycle
blocks: none
if_fail: gap, /gsd:plan-phase 6 --gaps

### 6. Base v2 écrite par l'app ouverte dans Excel
expected: Aucune réparation demandée, aucun #VALEUR!, statut et restant recalculés, derniers comptage et test remplis, listes déroulantes intactes
result: pass
confirme_par: Claude le 14/12/2026, à la demande de Tanguy (« fait tout toi meme ») : classeur de recette v2 écrit par l app (donnees/recette/recette-v2.xlsx), ouvert par COM sur une copie, instance propre, fermé sans enregistrer ; aucune réparation, 0 cellule en erreur sur 8 onglets, statuts et restants recalculés, derniers comptage et test remplis, 12 listes déroulantes intactes sur les lignes écrites et la première ligne vide
id: 06-D6
kind: verify
source: 06-12/T3
where: donnees/recette/recette-v2.xlsx produit par npx tsx scripts/recette/produire-classeur-recette-v2.ts
blocks: publication
if_fail: gap, /gsd:plan-phase 6 --gaps

### 7. Lecture de la vraie base v2 sur le poste de Tanguy
expected: Test vert en moins de 5 s, comptes cohérents avec le rapport de migration, Stock et bandeau format 2 corrects
result: pass
confirme_par: Claude le 14/12/2026, à la demande de Tanguy : lecture de donnees/migration/Stock_graines_v2.xlsx en 0,7 à 0,8 s (3 essais), tests réels lecture-v2 et migration-v2 verts (5/5), comptes égaux au rapport de migration ; écran Stock et bandeau format 2 corrects (aperçu local sur la vraie base)
id: 06-D7
kind: verify
source: 06-12/T3
where: Poste de Tanguy, base v2 issue de la migration (donnees/migration/Stock_graines_v2.xlsx, ou variable SIRAS_V2)
blocks: publication
if_fail: gap, /gsd:plan-phase 6 --gaps

### 8. Bandeau de première ouverture en format 2 et erreur du format 1
expected: Bandeau aux bons nombres, Stock filtré à chaque lien, bandeau absent après « Compris » et rechargement ; message D-09 seul pour la base v1
result: pending
id: 06-D8
kind: verify
source: 06-13/T2
where: npm run dev sur la fixture v2, puis sur la fixture v1 ; repris par la DESIGN_REVIEW du cycle
blocks: none
if_fail: gap, /gsd:plan-phase 6 --gaps

## Summary

total: 8
passed: 4
issues: 0
pending: 4
skipped: 0
blocked: 0

## Gaps

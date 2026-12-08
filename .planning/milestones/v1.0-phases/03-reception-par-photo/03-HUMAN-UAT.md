---
status: partial
phase: 03-reception-par-photo
source: [03-02-PLAN.md, 03-04-PLAN.md, 03-07-PLAN.md, 03-08-PLAN.md]
started: 2026-12-07T12:00:00Z
updated: 2026-12-07T13:00:00Z
queue: deferred
horizon: 03-09
overrides_bloquant: []
---

## Current Test

number: 1
name: Calage de la lecture sur de vraies fiches remplies par les collecteurs (D-03)
expected: Aucun champ faux marqué « sûr » ; taux de champs justes et corrections du gabarit ou du prompt consignés
awaiting: 03-D1 à 03-D4 (vraies fiches, iPhone et HEIC)

## Tests

### 1. Calage de la lecture sur de vraies fiches remplies par les collecteurs (D-03)
expected: Aucun champ faux marqué « sûr » ; taux de champs justes et corrections du gabarit ou du prompt consignés
result: pending
id: 03-D1
kind: verify
source: 03-04/T2
where: App publiée sur claude.ai, photos de vraies fiches reçues de l'utilisatrice
do: Lire au moins 5 vraies fiches, compter par champ les valeurs justes, à vérifier et fausses ; noter les zones du gabarit mal cadrées
blocks: none
if_fail: gap, /gsd:plan-phase 3 --gaps

### 2. Lecture page entière contre bandeaux sur de vraies fiches
expected: Mode retenu consigné avec le nombre de champs justes et la durée par fiche dans chaque mode
result: pending
id: 03-D2
kind: verify
source: 03-02/T2
where: App publiée sur claude.ai (après 03-09), photos de vraies fiches
do: Lire les mêmes 3 fiches en mode bandeaux puis en mode page, comparer les champs justes et la durée
blocks: none
if_fail: gap, /gsd:plan-phase 3 --gaps

### 3. Niveau « Approfondie » sur des fiches à l'écriture difficile
expected: Gain de lecture et surcoût consignés ; décision de garder ou non le réglage par défaut notée
result: pending
id: 03-D3
kind: verify
source: 03-08/T3
where: App publiée sur claude.ai, Réglages › Lecture des fiches, vraies fiches de l'utilisatrice
do: Lire 3 fiches mal lues en Standard après être passé en Approfondie ; noter les champs corrigés, la durée et le quota
blocks: none
if_fail: gap, /gsd:plan-phase 3 --gaps

### 4. Photo HEIC depuis un iPhone et depuis un PC Windows
expected: iPhone : photo convertie et ajoutée ; PC : refus avec « Reprenez la photo depuis l'application », aucune fiche créée
result: pending
id: 03-D4
kind: verify
source: 03-07/T2
where: App publiée : Claude mobile sur iPhone, puis navigateur du PC avec un fichier .heic
do: Sur iPhone, choisir une photo de la photothèque ; sur PC, déposer un fichier .heic
blocks: none
if_fail: gap, /gsd:plan-phase 3 --gaps

### 5. Écran Réception, thèmes clair et sombre, téléphone et PC
expected: Étiquette fantôme lisible dans les deux thèmes, ordre des fiches conforme au design, message de quota sans réessai, aucune barre de défilement horizontale à 375 px
result: passed
note: constaté par l'orchestrateur sur npm run dev (thèmes, 375 px, après le correctif quick 261207-eiu), puis par Tanguy sur l'app publiée (2026-12-07)
id: 03-D5
kind: verify
source: 03-07/T1
where: Avant publication : npm run dev sur le factice (?erreur=rate_limited, ?cap=sans-sample) ; repris sur l'app publiée en 03-09
do: Ouvrir la file vide, ajouter 3 photos, lancer la lecture puis Arrêter, provoquer le quota, thème sombre, 375 px
blocks: publication
if_fail: gap, /gsd:plan-phase 3 --gaps

### 6. Écran de validation : ocre, champs sûrs repliés, zoom et cadrage, thèmes, téléphone et PC
expected: La photo se cadre sur la zone du champ touché, ocre lisible dans les deux thèmes, champs sûrs repliés, aucune barre de défilement horizontale à 375 px
result: passed
note: constaté par l'orchestrateur sur npm run dev (thèmes, 375 px, après le correctif quick 261207-eiu), puis par Tanguy sur l'app publiée (2026-12-07)
id: 03-D6
kind: verify
source: 03-08/T2
where: Avant publication : npm run dev sur le factice ; repris sur l'app publiée en 03-09
do: Ouvrir une fiche à valider, toucher chaque champ ocre, pincer la photo, choisir un candidat, garder un texte hors liste, thème sombre, 375 px
blocks: publication
if_fail: gap, /gsd:plan-phase 3 --gaps

## Summary

total: 6
passed: 2
issues: 0
pending: 4
skipped: 0
blocked: 0

## Gaps

<!-- YAML format for plan-phase --gaps consumption -->

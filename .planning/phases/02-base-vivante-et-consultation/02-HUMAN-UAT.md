---
status: partial
phase: 02-base-vivante-et-consultation
source: [02-07-PLAN.md, 02-08-PLAN.md]
started: 2026-12-04T19:00:00Z
updated: 2026-12-04T19:00:00Z
queue: deferred
horizon: 02-09
overrides_bloquant: []
---

## Current Test

number: 1
name: Écran Stock et fiche du lot, thèmes clair et sombre, PC et téléphone
expected: Étiquette kraft lisible dans les deux thèmes, stock inconnu sans rouge, aucune barre de défilement horizontale à 375 px, fiche sous la liste en dessous de 1100 px
awaiting: user response

## Tests

### 1. Écran Stock et fiche du lot, thèmes clair et sombre, PC et téléphone
expected: Étiquette kraft lisible dans les deux thèmes, stock inconnu sans rouge, aucune barre de défilement horizontale à 375 px, fiche sous la liste en dessous de 1100 px
result: pending
id: 02-D1
kind: verify
source: 02-07/T2
where: npm run dev (factice, base servie par le plugin 02-05) puis l'app publiée en 02-09
do: Chercher « agathis 2021 », ouvrir une fiche à stock connu, une à stock inconnu, une à numéro en double ; basculer le thème sombre ; réduire la fenêtre à 375 px
blocks: publication
if_fail: gap, /gsd:plan-phase 2 --gaps

### 2. Réglages et Export, lisibilité, discrétion du Secours, thèmes
expected: Le Secours reste replié par défaut et visuellement discret, les versions gardées se lisent, aucun débordement horizontal à 375 px
result: pending
id: 02-D2
kind: verify
source: 02-08/T2
where: npm run dev (factice) puis l'app publiée en 02-09, écrans Exporter l'Excel et Réglages
do: Ouvrir Exporter l'Excel puis Réglages en thème clair et sombre, à 1280 px et à 375 px ; déplier le Secours
blocks: publication
if_fail: gap, /gsd:plan-phase 2 --gaps

## Summary

total: 2
passed: 0
issues: 0
pending: 2
skipped: 0
blocked: 0

## Gaps

<!-- YAML format for plan-phase --gaps consumption -->

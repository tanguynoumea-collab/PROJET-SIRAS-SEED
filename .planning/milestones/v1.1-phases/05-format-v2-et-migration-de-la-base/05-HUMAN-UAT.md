---
status: complete
phase: 05-format-v2-et-migration-de-la-base
source: [05-05-PLAN.md, 05-08-PLAN.md, 05-VERIFICATION.md]
started: 2026-12-08T22:00:00Z
updated: 2026-12-14T10:00:00Z
queue: deferred
horizon: null
overrides_bloquant: []
---

## Current Test

number: 2
name: Identifiants en double : défaut provisoire des suffixes -B, -C dans l'ordre des lignes
expected: Chaque doublon est tranché dans decisions.json ou le suffixe est confirmé ; le rejeu ne signale plus d'identifiant en double non tranché
awaiting: user response

## Tests

### 1. Recette du classeur v2 dans Excel (MIGR-04)
expected: Aucune réparation, aucun #VALEUR!, statuts colorés, menus déroulants alimentés par les listes et le site ajouté proposé, Instructions au format 2, onglet Assistant absent
result: pass
joue_par: Claude, à la demande de Tanguy (« fais-le toi-même », 14/12/2026), par COM Excel 16 fr sur une copie, fermée sans enregistrer
constat: ouverture 1,98 s sans réparation ; 0 cellule en erreur sur les 8 onglets ; 7 statuts sur 2 801 lots, couleurs affichées conformes à la spécification ; 8 menus du Stock alimentés (0 vide) ; site ajouté proposé dans Liste_Sites (40 puis 41) ; Instructions « format 2 » ; onglet Assistant absent ; source inchangée (empreinte identique)
id: 05-D2
kind: verify
source: 05-08/T2
where: donnees/migration/Stock_graines_v2.xlsx ouvert par double-clic dans Excel sur le poste de Tanguy
do: Ouvrir le fichier ; noter toute demande de réparation ; parcourir Stock (masse brute, masse triée, commune, site, statut coloré, dernier comptage, dernier test, graines disponibles) et chercher un #VALEUR! ; ouvrir les menus Espèce, Site et Type de mouvement ; ajouter une ligne au tableau des sites (onglet Sites) puis vérifier qu'elle apparaît dans le menu Site du Stock ; lire l'onglet Instructions ; vérifier l'absence de l'onglet Assistant N° de lot ; fermer sans enregistrer
blocks: 6
if_fail: gap, /gsd:plan-phase 5 --gaps

### 2. Identifiants en double : défaut provisoire des suffixes -B, -C dans l'ordre des lignes
expected: Chaque doublon est tranché dans decisions.json ou le suffixe est confirmé ; le rejeu ne signale plus d'identifiant en double non tranché
result: pass
confirme_par: Tanguy le 14/12/2026 : suffixes -B/-C gardés, signalés au rapport d'anomalies, renommables plus tard dans Excel
id: 05-D1
kind: decision-confirm
source: 05-05/T1
default: suffixes -B -C dans l'ordre des lignes
where: donnees/migration/RAPPORT_ANOMALIES_V2.md, catégorie « Identifiant en double », et donnees/migration/decisions.json
do: Trancher avec l'utilisatrice chaque identifiant en double (garder le suffixe ou inscrire un identifiant choisi dans « identifiants » du fichier de décisions), puis rejouer la migration
blocks: 7
if_fail: issue major, reprise par /gsd:plan-phase 5 --gaps

## Summary

total: 2
passed: 2
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

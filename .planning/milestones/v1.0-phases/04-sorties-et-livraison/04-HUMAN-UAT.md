---
status: partial
phase: 04-sorties-et-livraison
source: [04-08-PLAN.md]
started: 2026-12-07T20:30:00Z
updated: 2026-12-07T22:30:00Z
queue: blocking
horizon: 04-08
overrides_bloquant: []
---

## Current Test

number: 6
name: Quota Pro consommé par une lecture de fiche
expected: Deux relevés de quota notés (avant et après), sans estimation
awaiting: relevés de Tanguy (blocks none)

## Tests

### 1. Installation à blanc en un lien sur le second compte Claude (LIVR-01)
expected: App installée en un lien sans Node ni Git, SIRAS_ADRESSE.txt écrit hors du dépôt, SIRAS_ANNEXE supprimé, « Votre base est prête » avec le nombre de lots du mini-classeur
result: passed
note: déclaré conforme par Tanguy sur le second compte (2026-12-07, « tout bon, mis à jour et fait toutes les vérifs très facilement »)
id: 04-D1
kind: verify
source: 04-03/T1
where: Second compte Claude de Tanguy, dossier de recette vide contenant SIRAS_base_RECETTE.xlsx ; protocole §04-D1
do: Coller « Installe SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED », accepter les accès, ouvrir l'adresse rendue, relever durée et frictions
blocks: publication
if_fail: gap, /gsd:plan-phase 4 --gaps

### 2. Sortie, refus et annulation réels écrits dans TabSorties (SORT-01, SORT-02)
expected: Deux lignes TabSorties (12,5 puis −12,5 « Annule la sortie du … »), numeroLotTexte et formuleFIntacte vrais, historique du lot à jour, Excel sans réparation
result: passed
note: déclaré conforme par Tanguy sur le second compte (2026-12-07, « tout bon, mis à jour et fait toutes les vérifs très facilement »)
id: 04-D2
kind: verify
source: 04-06/T2
where: App installée en 04-D1, écran Sorties et fiche du lot 252401 ; verifier-export --sorties-depuis 6
do: Enregistrer 12,5 g sur 252401, provoquer « Stock insuffisant », « Stock inconnu » et le message D-03 sur 250101, annuler en deux temps, exporter, lancer verifier-export, ouvrir dans Excel
blocks: publication
if_fail: gap, /gsd:plan-phase 4 --gaps

### 3. Mise à jour sur le second compte : même adresse, annexe retirée après preuve du pointeur (LIVR-02)
expected: Même adresse, base/SIRAS_base.json plus servi, seq inchangé, sorties, rectification et photo toujours présentes
result: passed
note: déclaré conforme par Tanguy sur le second compte (2026-12-07, « tout bon, mis à jour et fait toutes les vérifs très facilement »)
id: 04-D3
kind: verify
source: 04-03/T1
where: Second compte, même dossier qu'en 04-D1 ; protocole §04-D3
do: Rattacher une photo à un lot, relever le seq, coller « Mets à jour SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED », rouvrir, relever le seq
blocks: publication
if_fail: gap, /gsd:plan-phase 4 --gaps

### 4. Republication sur l'artifact de Tanguy (go_publication ARTHEMIS) avec retrait de l'annexe
expected: Pointeur au même seq avant et après, annexe retirée (réserve R1 close), photo du lot d'essai affichée, écrans Sorties et Aide présents
result: passed
note: version 1796651883-4af5, fichiers = publication/ (index--CJJzmis.js), base/SIRAS_base.json retire, base/pointeur seq 5 avant et apres, photos/* conserves (lots d essai retires par la remise en etat de la recette 03, photo non visible a l ecran) ; app rouverte par Tanguy, Sorties et Aide presents (2026-12-07)
id: 04-D4
kind: verify
source: 04-07/T2
where: Artifact privé de Tanguy, republié par l'orchestrateur selon INSTALLATION.md §6
do: Après le go de publication, laisser l'orchestrateur republier, puis ouvrir l'app et la fiche d'un lot d'essai de la recette 03
blocks: publication
if_fail: gap, /gsd:plan-phase 4 --gaps

### 5. Deux onglets ouverts en même temps, en réel (sortie et fiche)
expected: Le second enregistrement est refusé avec un message clair puis réussit après relecture, aucune ligne en double dans l'export
result: passed
note: déclaré conforme par Tanguy sur le second compte (2026-12-07, « tout bon, mis à jour et fait toutes les vérifs très facilement »)
id: 04-D5
kind: verify
source: 04-05/T1
where: Deux onglets de la même app ; protocole §04-D5
do: Sortie dans l'onglet 1 puis fiche manuelle dans l'onglet 2, puis l'inverse ; exporter et lancer verifier-export
blocks: none
if_fail: gap, /gsd:plan-phase 4 --gaps

### 6. Quota Pro consommé par une lecture de fiche (relevé 03-D3)
expected: Deux relevés de quota notés (avant et après), sans estimation
result: pending
id: 04-D6
kind: verify
source: 04-08/T2
where: Page d'usage de Claude du compte qui lit
do: Relever le quota, lire une seule fiche au niveau Standard, relever le quota
blocks: none
if_fail: issue minor, à consigner dans le rapport

### 7. Guide suivi sans aide (GUIDE.md et écran Aide, LIVR-03)
expected: Aucune étape ambiguë, aucun mot technique, phrases à coller identiques à celles qui marchent
result: passed
note: déclaré conforme par Tanguy sur le second compte (2026-12-07, « tout bon, mis à jour et fait toutes les vérifs très facilement »)
id: 04-D7
kind: verify
source: 04-03/T1
where: GUIDE.md du dépôt et écran Aide de l'app installée
do: Lire le guide et l'Aide comme l'utilisatrice, suivre l'installation et la mise à jour avec eux seuls
blocks: publication
if_fail: gap, /gsd:plan-phase 4 --gaps

### 8. Contrôle visuel des écrans Sorties et Aide
expected: Aucun débordement horizontal, erreurs rouges et avertissements ocres lisibles avec leur icône, boutons lisibles dans les deux thèmes
result: passed
note: déclaré conforme par Tanguy sur le second compte (2026-12-07, « tout bon, mis à jour et fait toutes les vérifs très facilement »)
id: 04-D8
kind: verify
source: 04-06/T2
where: App installée, 1280 px, ~700 px et 375 px, thème clair puis sombre ; avant publication, npm run dev
do: Ouvrir Sorties (formulaire, erreurs, avertissement, succès, historique) et Aide à chaque largeur et dans chaque thème
blocks: none
if_fail: gap, /gsd:plan-phase 4 --gaps

## Summary

total: 8
passed: 7
issues: 0
pending: 1
skipped: 0
blocked: 0

## Gaps

<!-- YAML format for plan-phase --gaps consumption -->

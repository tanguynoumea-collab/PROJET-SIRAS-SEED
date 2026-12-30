---
phase: 09-fiche-espece-editable
verified: 2026-12-30T02:40:00Z
status: passed
score: 6/6 critères de réussite vérifiés dans le code et les tests
human_verification:
  - test: "Suite Vitest complète"
    expected: "Tous les tests passent"
    why_human: "Lancée en parallèle par l'orchestrateur, non relancée ici"
  - test: "Ouvrir espece-temoin.xlsx et espece-modifiee.xlsx dans Excel (scripts/recette/produire-classeur-espece.ts)"
    expected: "Aucune réparation ; C3, I3, I2, H5 et H6 de la feuille Espèces portent les nouvelles valeurs"
    why_human: "Excel non lancé par le vérificateur (D-27)"
  - test: "Parité des calculs sur la base réelle"
    expected: "Aucun écart, rubrique « suivi » comprise"
    why_human: "donnees/ non lu"
  - test: "Essai à blanc de modifierEspece sur une copie de la base réelle (renseigner et vider les sept colonnes)"
    expected: "Aucun refus « Une case attendue manque » ; seule la feuille Espèces change"
    why_human: "Les tests n'écrivent que sur des classeurs fictifs ; la présence des cellules vides dans la vraie base n'est pas prouvée"
  - test: "Contrôle à l'écran : 375 px et 1280 px, deux thèmes"
    expected: "Fiche, panneau, liens du tableau de bord, histogramme à 13 colonnes sans défilement, focus au clavier, Échap dans un champ à propositions"
    why_human: "Rendu visuel et comportement du navigateur"
---

# Phase 9 : fiche espèce éditable, rapport de vérification

**Objectif (ROADMAP) :** l'utilisatrice ouvre la fiche d'une espèce et renseigne ou corrige ses attributs, sans qu'aucune autre table ne soit jamais réécrite.
**Vérifiée le :** 2026-12-30
**Statut :** passed. Aucun écart bloquant ; contrôles de l'orchestrateur faits le 30/12, voir la dernière section.
**Re-vérification :** non, première vérification.

Tous les chemins sont relatifs à la racine du projet.

## Atteinte de l'objectif

### Critères de réussite

| # | Critère | Statut | Code | Tests |
|---|---|---|---|---|
| 1 | Fiche ouverte depuis le tableau de bord, une alerte, la fiche d'un lot | Vérifié | `src/ui/tableau/{LigneEspeceVue,SousLeSeuilCarte,EcranTableau}.tsx`, `src/ui/stock/FicheLotVue.tsx:189`, `src/ui/espece/EcranEspece.tsx`, `src/store/uiStore.ts` | `parcoursEspece`, `tableauVersStock`, `FicheLotVue.espece`, `EcranEspece` |
| 2 | Renseigner un attribut vide et le retrouver | Vérifié | `src/domaine/xlsx/modifierEspece.ts`, `src/base/enregistrerEspece.ts`, `src/store/especeStore.ts` | `modifierEspece`, `enregistrerEspece`, `especeStore`, `parcoursEspece` |
| 3 | Corriger, ancienne valeur affichée, relecture | Vérifié | `src/ui/espece/{ChampAttribut,PanneauEspece}.tsx`, `modifierEspece.ts:184` | `PanneauEspece`, `EcranEspece.modification`, `parcoursEspece` |
| 4 | Durée ou seuil visibles au tableau de bord et dans les alertes | Vérifié | `src/store/synthese.ts`, `src/domaine/stock/syntheseStock.ts` | `parcoursEspece`, `enregistrerEspece` |
| 5 | Lots, mouvements et tests intacts | Vérifié | `modifierEspece.ts` (relecture de la table, patchs annulés), `src/domaine/xlsx/finEcriture.ts` (parties comparées) | `modifierEspece.test.ts:87`, `parcoursEspece.test.tsx:165-169` |
| 6 | Espèces en stock sans durée, une par une | Vérifié | `syntheseStock.ts` (`especesSansDuree`), `src/ui/tableau/CeQuiVieillitCarte.tsx` | `CeQuiVieillitCarte`, `parcoursEspece` |

### Points demandés

| Point | Statut | Preuve |
|---|---|---|
| L'écriture ne touche que les cases visées | Vérifié | Sept colonnes marquées `modifiable` (`colonnesV2.ts`), pas de paramètre de table. Trois contrôles avant de rendre les octets : table relue, feuille identique après annulation des patchs, seule la feuille Espèces modifiée. `remplacerCellules` est exportée mais un test interdit tout autre appelant dans `src/`. |
| Conflit avec un autre onglet | Vérifié | Ancienne valeur exacte exigée (`modifierEspece.ts:153`), `seqCharge` au dépôt. Après refus, la saisie est gardée et « Avant » montre la valeur relue ; un champ non touché n'est jamais remis à son ancienne valeur (`especeStore.pannes.test.ts:119,130`). |
| Accusé perdu | Vérifié | Succès seulement si la base a avancé et porte exactement la modification. Écrite puis recouverte, ou relecture impossible : « incertaine », nouvelle écriture bloquée jusqu'à relecture (`enregistrerEspece.ts:133`, pannes `:184,:204`). |
| Lecture seule et capacité absente | Vérifié | `calculerDisponibilites(...).enregistrement` ; base non prête, repli ou `deps` nul donnent « refusé » ; `executerEcriture` revérifie avant d'écrire (`especeStore.test.ts:54-103`). |
| Valeurs illisibles | Vérifié | Un champ illisible non touché ne produit aucun changement (`saisieEspece.ts`, `lireChamp`) ; il faut saisir ou « Vider ». Formule : refusée par l'écriture et désactivée à l'écran. |
| Attribut vidé | Vérifié | `<c r s/>`, relu « non renseigné » ; la synthèse, les compteurs et la fiche partent de la même projection (`attributs.ts`). |

**Score :** 6/6.

### Artefacts et liens

`gsd-tools verify artifacts` : tous les artefacts des 15 plans passent. `verify key-links` signale des échecs sur les plans 01 à 04, 07 à 11 ; ce sont des motifs que l'outil ne sait pas lire (expression régulière invalide ou mal échappée). Les liens ont été retrouvés dans le code, notamment `projeterAttributs` (`lectureV2.ts:201`), `finaliserEcriture` (`operation.ts:170`), `especeStore.demarrer` (`main.tsx:64`). Aucun module livré n'est orphelin. La fiche lit la base relue, sans donnée figée ni affichage optimiste.

### Tests lancés par le vérificateur

`vitest run src/base/enregistrerEspece src/domaine/especes src/store/especeStore src/domaine/xlsx/modifierEspece src/ui/espece/parcoursEspece.test.tsx --maxWorkers=2` : 13 fichiers, 202 tests réussis. Les autres tests cités ont été lus, pas relancés.

## Exigences

| Exigence | Plans | Statut | Preuve |
|---|---|---|---|
| ESP-01 | 01, 03, 09, 12, 13, 15 | Satisfaite | Critère 1 |
| ESP-02 | 01, 02, 04, 05, 07, 08, 10, 11 | Satisfaite | Critère 2 |
| ESP-03 | 01, 02, 04, 05, 07, 08, 10, 11 | Satisfaite | Critère 3 |
| TDB-04 | 03, 06, 08, 12 | Satisfaite | Critère 6, `StockEspeceVue` (« — » et non 0) |

Aucune exigence orpheline.

## Décisions de 09-CONTEXT.md

| D | Statut | Fichier | Test |
|---|---|---|---|
| 01 | Tenue | `modifierEspece.ts`, `finEcriture.ts` | `finEcriture`, `modifierEspece` |
| 02 | Tenue | `colonnesV2.ts` | `colonnesV2`, `modifierEspece.refus` |
| 03 | Tenue | `modifierEspece.ts:153` | `modifierEspece.refus` |
| 04 | Tenue | `modifierEspece.ts:45` | `modifierEspece.test.ts:127-151`, propriétés |
| 05 | Tenue | `modifierEspece.ts:184` | `modifierEspece.test.ts:87` |
| 06 | Tenue | `saisieEspece.ts`, `especeStore.ts` | `saisieEspece`, `especeStore.test.ts:143` |
| 07 | Tenue (plafond ajouté de 1 000 000 000) | `saisieEspece.ts` | `saisieEspece` |
| 08 | Tenue | `tables.ts`, `attributs.ts` | `lectureEspeces`, `modifierEspece.refus:68,131` |
| 09 | Tenue | `enregistrerEspece.ts`, `executerEcriture.ts`, `baseStore.ts:29` | `enregistrerEspece.pannes`, `especeStore.pannes` |
| 10 | Tenue | `especeStore.ts` (`rebaser`) | `EcranEspece.modification.test.tsx:167`, `especeStore.pannes:86` |
| 11 | Tenue | `disponibilites.ts`, `especeStore.ts` | `especeStore.test.ts:54-103`, `EcranEspece.modification:110` |
| 12 | Tenue | `signature.ts` (inchangé) | `signature.especeModifiee` |
| 13 | Tenue, sauf un cas (écart M1) | `uiStore.ts`, `Rail.tsx`, `EcranEspece.tsx` | `EcranEspece.test.tsx:231-262` |
| 14 | Tenue | `ficheEspece.ts`, `stockEspece.ts` | `ficheEspece.test.ts` (égalité avec la synthèse) |
| 15 | Tenue | `affichage.ts`, `ChampAttribut.tsx`, `PanneauEspece.tsx` | `affichage`, `PanneauEspece` |
| 16 | Tenue | `LotsEspeceVue.tsx` | `EcranEspece.test.tsx:149-208` |
| 17 | Tenue | `EcranEspece.tsx:65` | `EcranEspece.modification:185` |
| 18 | Tenue (écart I1) | `ficheEspece.ts:59` | `ficheEspece.test.ts:150-170`, `EcranEspece.modification:127,146` |
| 19 | Tenue | cartes du tableau, `FicheLotVue.tsx:189` | `parcoursEspece`, `tableauVersStock`, `FicheLotVue.espece` |
| 20 | Tenue | `StockParEspeceCarte.tsx` | `StockParEspeceCarte` |
| 21 | Tenue | `BandeauAlertes.tsx`, cartes | `BandeauAlertes.test.tsx:194-217` |
| 22 | Tenue | `affichage.ts` (`texteIllisible`) | `affichage`, `EcranEspece.test.tsx:69` |
| 23 | Tenue | `FrontiereErreur.tsx`, `EcranTableau.tsx` | `EcranTableau.test.tsx:199`, `FrontiereErreur.test.tsx:78` |
| 24 | Tenue | `planche.css`, `jauge.css` importés par leurs composants | `dispositionTableau` |
| 25 | Tenue | | `modifierEspece.proprietes` et suites citées |
| 26 | Tenue | nouveaux fichiers de test séparés | |
| 27 | Script livré ; contrôle Excel à faire | `scripts/recette/produire-classeur-espece.ts` | `produire-classeur-espece.test.ts` |
| 28 | Tenue | `CeQuiVieillitCarte.tsx` | `CeQuiVieillitCarte`, `parcoursEspece` |
| 29 | Tenue | `CeQuiVieillitCarte.tsx` (`age`) | `CeQuiVieillitCarte.test.tsx:143-153` |
| 30 | Tenue dans la feuille de style ; rendu à voir | `cartesDroite.css` | `dispositionTableau.test.ts:15,25` |
| 31 | Tenue | `scripts/recette/{reference,comparer}-synthese.ts` | `reference-synthese.test.ts` ; base réelle à faire |

## Écarts relevés (aucun bloquant)

| Id | Gravité | Fichier et ligne | Ce que verrait l'utilisatrice |
|---|---|---|---|
| M1 | Mineur | `src/ui/espece/EcranEspece.tsx:41`, `src/domaine/especes/ficheEspece.ts:27` | L'adresse ne porte que la ligne. Si, après relecture ou restauration d'un classeur réordonné ou amputé dans Excel, cette ligne contient une autre espèce, la fiche de cette autre espèce s'affiche sans « Relisez la base » (D-13). Aucune écriture fausse : le panneau se ferme (`:65`) et l'écriture exige code et nom. Le test « espèce disparue » (`EcranEspece.test.tsx:239`) ne couvre que la ligne disparue. |
| I1 | Info | `ficheEspece.ts:70`, `EcranEspece.tsx:156` | Si la seule espèce en stock sans fiche est celle qu'on vient de vider entièrement, l'écran dit « Toutes les espèces en stock ont une fiche ». Cas quasi théorique ; l'exclusion de la courante vient de D-18. |
| I2 | Info | `src/store/especeStore.ts:183`, `EcranTableau.tsx:61` | « Renseigner <espèce> » alors qu'une saisie est en cours sur cette espèce la remplace sans avertir (déjà noté au plan 12). |
| I3 | Info | `src/store/especeStore.ts:37` | L'état `tentative` est posé mais aucun composant ne le lit. |
| I4 | Info | `.planning/ROADMAP.md`, `REQUIREMENTS.md` | Suivi en retard : plan 09-13 non coché (« 14/15 ») alors que son résumé et son commit existent ; ESP-01 à 03 et TDB-04 en « Pending ». |

Aucun TODO, texte d'attente ou implémentation vide relevé dans les fichiers de la phase.

Points de `deferred-items.md` (défilement entre écrans, contour de focus du Stock, accusé perdu recouvert pour les lots) : reportés en connaissance de cause, hors des critères de la phase.

## Contrôles de l'orchestrateur (non faits ici, ce ne sont pas des manques)

1. Suite Vitest complète.
2. Ouverture des deux classeurs fictifs dans Excel.
3. Parité sur la base réelle.
4. Contrôle à l'écran (375 px et 1280 px, deux thèmes, clavier).

Ajout recommandé : un essai à blanc de `modifierEspece` sur une copie de la base réelle. L'écriture refuse une cellule absente sans la créer. Le constructeur du classeur pose un format sur toute la plage de chaque colonne (`scripts/migration/construire-v2.ps1`), les cellules vides devraient donc exister, mais aucun test ne le prouve sur la vraie base et la parité ne fait que lire.

---

_Vérificateur : Claude (gsd-verifier)_

## Contrôles faits par l'orchestrateur (30/12/2026)

| Contrôle | Résultat |
|---|---|
| Suite Vitest complète | 2 106 sur 2 106 ; types, lint (0 erreur) et build verts |
| Excel, deux classeurs fictifs, code final | Aucune réparation ; seules les cinq cases visées changent ; formats, tableaux et mises en forme identiques |
| Parité sur la base réelle | Égale, deux passes, rubrique « suivi » comprise |
| Essai à blanc sur la base réelle, en mémoire | 4 137 cases présentes sur 4 137 ; dix espèces remplies puis vidées rendent la feuille d'origine à l'octet près ; écriture de tous les seuils et durées acceptée ; fichiers inchangés |
| Écran, base fictive | Lecture à 1280 clair et sombre et à 375 sombre ; saisie à 1280 clair et à 375 sombre ; erreurs, « Vider », récapitulatif, enregistrement réel (2,6 s), effet immédiat sur le tableau de bord, « Renseigner » du premier jour, liens dans les deux sens |

**Restent à voir en revue de design :** Échap dans un champ à propositions, saisie en thème sombre à 1280 px et en clair à 375 px,
libellé « 36 mois dépassés depuis moins d'un mois ».

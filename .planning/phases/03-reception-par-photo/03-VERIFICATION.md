---
phase: 03-reception-par-photo
verified: 2026-12-07T11:06:52Z
status: passed
score: 5/5 critères de succès vérifiés (RECEP-01 à RECEP-07 satisfaites)
re_verification: false
deferred:
  - id: 03-D1
    test: "Calage de la lecture sur de vraies fiches remplies par les collecteurs"
    blocks: none
  - id: 03-D2
    test: "Lecture page entière contre bandeaux sur de vraies fiches"
    blocks: none
  - id: 03-D3
    test: "Niveau « Approfondie » sur des fiches à l'écriture difficile (étape 11 non jouée, quota non relevé)"
    blocks: none
  - id: 03-D4
    test: "Photo HEIC depuis un iPhone et depuis un PC Windows"
    blocks: none
reserves_non_bloquantes:
  - "Défaut 3 corrigé dans le code (quick 261207-gka, commits c13fe54 et 87d8f94) et prouvé par tests ; l'artifact publié chez claude.ai ne le contient pas encore : republier avant tout usage par l'utilisatrice."
  - "Étape 10 (deux onglets) non rejouée en réel en phase 3 : hors critères de succès, couverte par le contrôle de seq prouvé en phase 2 et par C11 PASS."
  - "Arrêt de la file, réouverture de l'app et quota épuisé non provoqués en réel : couverts par tests du store."
---

# Phase 3 : Réception par photo, rapport de vérification

**Objectif de la phase :** l'utilisatrice photographie ses fiches de réception, Claude les lit, elle valide ou corrige, et chaque fiche validée devient un lot juste dans TabStock.
**Vérifié le :** 2026-12-07T11:06:52Z
**Statut :** passed (avec réserves non bloquantes et 4 éléments différés `blocks: none`)
**Re-vérification :** non, vérification initiale

## Portail automatique (relancé par le vérificateur)

| Commande | Résultat |
|---|---|
| `npm run typecheck` | vert |
| `npm run lint` (eslint, prettier, jetons de couleur) | vert |
| `npm test` | 62 fichiers, 569 tests, tous verts |
| `npm run build` | vert ; « dist/ propre : aucun factice, aucune sourcemap, aucune ressource externe » |
| `npx vitest run tests/reel` | 7 fichiers, 16 tests, tous verts |
| `diff -rq dist/assets publication/app/assets` | identiques (`index-CEvWlAV-.js`, `index-D1VI4Zfg.css`, `xlsx-BN1j4uYL.js`) : `publication/` contient le correctif gka |

Avertissement sans effet : Vite signale des imports sans extension dans `src/domaine/xlsx/` et un chunk au-dessus de 500 Ko (connu, chargement de SheetJS séparé).

## Atteinte de l'objectif

### Vérités observables (critères de succès du ROADMAP)

| # | Vérité | Statut | Preuve |
|---|---|---|---|
| 1 | Ajout d'une ou plusieurs photos (appareil ou fichiers) ; lecture sur clic, fiche par fiche ; file arrêtable et reprenable ; chaque champ avec brut, valeur, confiance ; illisible laissé vide | ✓ VÉRIFIÉ | Code : `AjoutPhotos.tsx` (input `capture="environment"` et input `multiple`), `EcranReception.tsx:113` lance `lireFichesRestantes` sur clic, `receptionStore.lireUne` (un `AbortController` par appel, `arreter()` annule), `lireFiche.ts` (un seul `sample.json` avec tous les bandeaux, `cache: false`, `schemaLecture.safeParse`), `versSaisie.ts` (illisible = vide). Tests : « arreter() annule l'appel en cours : fiche à lire », plafond 10 par clic. Réel : 6 puis 3 fiches lues, ~7 s par fiche, illisibles vides. Arrêt pendant la lecture non relevé en réel (tests seulement) |
| 2 | Contrôles : code espèce vers nom latin avec candidats, numéro (format, cohérence date), doublon, site et client, kg vers g, triée ≤ brute, dates plausibles | ✓ VÉRIFIÉ | `controlerFiche.ts`, `rapprocher.ts`, `numeroLotFiche.ts` (appelle `proposerNumeroLot`, écart A2 de la phase 1 fermé), `masses.ts`, `datesFiche.ts`, tous purs et testés. Réel : numéro lu et proposé, unités kg et g, date et masse aberrantes marquées à vérifier. Défaut 3 corrigé par 261207-gka : `exact` seulement si égalité normalisée ou code, sinon `candidats` ; `choisir_dans_liste` est une erreur bloquante (`controlerFiche.ts:145`) |
| 3 | Écran de validation : photo avec zoom à côté des champs, champs douteux ou en erreur en évidence, rien d'enregistré sans validation | ✓ VÉRIFIÉ | `EcranValidation.tsx` (`PhotoZoom` cadré sur la zone du gabarit, bandeau ocre, bouton Valider l. 509 seul appelant de `actions.valider`), `ChampFiche.tsx` (candidats, « Garder mon texte »). `enregistrerFiche` refuse si `controle.pret` est faux. Réel : pointeur resté à seq 2 jusqu'au geste de validation ; 03-D5 et 03-D6 passés sur l'app publiée |
| 4 | Fiche validée = nouvelle ligne de `TabStock` avec photo compressée rattachée ; fiches en cours retrouvent leur statut après fermeture | ✓ VÉRIFIÉ | `enregistrerFiche.ts` : journal d'intention, `ajouterLigne(…, 'TabStock', …)`, `depot.enregistrer`, `rattacherPhoto` vers `photos/<segment>`, statut `enregistree` ; `reception.ts` : un document `reception/<id>` par fiche, relu par `lister`. Tests : « retrouve les fiches et leurs indices au redémarrage », reprise des fiches `enregistrement`. Réel : lignes 2803 et 2804, seq 3 puis 4, `colonnesFormuleIntactes` true, photo visible dans la fiche du lot, photos 695 à 768 Ko, Excel ouvert sans réparation, statuts `rejetee` et `a_valider` relus dans db. Réouverture de l'app non relevée comme geste distinct |
| 5 | Quota épuisé ou photo inutilisable : saisie à la main avec les mêmes contrôles | ✓ VÉRIFIÉ | `creerFicheManuelle`, `basculerManuelle`, `versManuel('image_illisible')` ; `controler()` applique le même `controlerFiche` à toute fiche ; `disponibilitesReception.ts` garde la saisie manuelle sans `sample` (D-12, jamais l'état permissif). Test « rate_limited : file arrêtée (quota), aucun autre appel ». Réel : fiche manuelle créée, contrôlée puis rejetée. Quota épuisé non provoqué en réel |

**Score :** 5/5 vérités vérifiées.

### Artefacts requis

| Artefact | Statut | Détail |
|---|---|---|
| `src/domaine/controles/*` (rapprocher, numeroLotFiche, masses, datesFiche, controlerFiche) | ✓ VÉRIFIÉ | 834 lignes hors tests, purs, testés en node |
| `src/domaine/fiche-papier/*` (gabarit, planDecoupe, schemaLecture, promptLecture, versSaisie) | ✓ VÉRIFIÉ | préfixe imprimé « 26 » géré (défaut 1) |
| `src/domaine/image/*` (echelle, preparer, moteurImage, fauxMoteur) | ✓ VÉRIFIÉ | repli de qualité de l'archive (défaut 2) |
| `src/plateforme/lireFiche.ts`, `lireAssetBlob.ts`, contrat C1 à C11 | ✓ VÉRIFIÉ | C8 rendu robuste à l'horloge (gka) |
| `src/base/reception.ts`, `src/base/enregistrerFiche.ts`, `src/base/depot.ts` | ✓ VÉRIFIÉ | bail relâché après succès (`TTL_RELACHE_MS`, C11 PASS en réel) |
| `src/store/receptionStore.ts`, `disponibilitesReception.ts` | ✓ VÉRIFIÉ | |
| `src/ui/reception/*`, `src/ui/reglages/ReglageLecture.tsx` | ✓ VÉRIFIÉ | branchés dans `Shell.tsx` et `PageReglages.tsx` |
| `publication/app/*` | ✓ VÉRIFIÉ | identique au build du code actuel |

`gsd-tools verify artifacts` : toutes les entrées passent sauf `depot.ts` « ttlMs: 1_000 », faux négatif (la valeur passe par la constante `TTL_RELACHE_MS`).

### Liens clés

`gsd-tools verify key-links` échoue sur plusieurs motifs à cause de barres obliques doublées dans les regex des plans (« Invalid regex pattern »). Chaque lien a été contrôlé à la main :

| De | Vers | Statut |
|---|---|---|
| `numeroLotFiche.ts` | `proposerNumeroLot` | ✓ RELIÉ (l. 34) |
| `planDecoupe.ts` | `tailleBandeau` | ✓ RELIÉ |
| `preparer.ts` | `planDecoupe` | ✓ RELIÉ (l. 56) |
| `lireFiche.ts` | `schemaLecture.safeParse` | ✓ RELIÉ (l. 97) |
| `enregistrerFiche.ts` | `ajouterLigne(…, 'TabStock', …)` et `controlerFiche` | ✓ RELIÉ |
| `reception.ts` | `photos/<segmentLot>` | ✓ RELIÉ (l. 239) |
| `receptionStore.ts` | `lireFiche` (AbortController), `enregistrerFiche`, `baseStore.getState().remplacer` | ✓ RELIÉ |
| `main.tsx` | `receptionStore.getState().demarrer` | ✓ RELIÉ (l. 46) |
| `EcranReception.tsx` | `lireFichesRestantes` sur clic | ✓ RELIÉ (l. 113) |
| `EcranValidation.tsx` | `actions.valider` | ✓ RELIÉ (l. 296) |
| `ReglageLecture.tsx` | `changerNiveau` | ✓ RELIÉ |
| `depot.ts` | `base/verrou` relâché | ✓ RELIÉ (l. 172) |

### Flux de données (niveau 4)

| Artefact | Donnée | Source | Réelle | Statut |
|---|---|---|---|---|
| `EcranValidation` | champs et indices | `sample.json` validé par zod, ou saisie manuelle | oui (réel 03-09) | ✓ FLOWING |
| contrôles | listes, numéros existants | `baseStore` (classeur chargé) | oui | ✓ FLOWING |
| ligne `TabStock` | `controle.valeurs` | `controlerFiche` | oui (lignes 2803 et 2804, `verifier-export`) | ✓ FLOWING |
| photo du lot | `photos/<numéro>` | asset compressé | oui (photo affichée) | ✓ FLOWING |

### Exigences

| Exigence | Description | Statut | Preuve |
|---|---|---|---|
| RECEP-01 | Ajout de photos (appareil ou fichiers) | ✓ SATISFAITE | vérité 1 ; HEIC et iPhone différés (03-D4) |
| RECEP-02 | Lecture par bandeaux, un appel par fiche, file séquentielle avec arrêt et reprise, brut/valeur/confiance, illisible vide | ✓ SATISFAITE | vérité 1 |
| RECEP-03 | Contrôles de la fiche lue | ✓ SATISFAITE | vérité 2, défaut 3 corrigé et testé |
| RECEP-04 | Validation avec photo zoomable, champs douteux en évidence, rien sans validation | ✓ SATISFAITE | vérité 3 |
| RECEP-05 | Fiches en cours et statut survivent à la fermeture | ✓ SATISFAITE | vérité 4 (db relue en réel, redémarrage testé) |
| RECEP-06 | Fiche validée = ligne `TabStock`, photo rattachée | ✓ SATISFAITE | vérité 4 |
| RECEP-07 | Saisie manuelle avec les mêmes contrôles | ✓ SATISFAITE | vérité 5 |

Aucune exigence orpheline : REQUIREMENTS.md n'attribue à la phase 3 que RECEP-01 à RECEP-07.

### Contrôles de comportement

| Comportement | Commande | Résultat | Statut |
|---|---|---|---|
| Défaut 3 : terminaison différente ne donne jamais `exact` | `npm test` (`rapprocher.test.ts` « terminaison différente : candidats, aucun exact ») | vert | ✓ PASS |
| Arrêt de la file | `npm test` (`receptionStore.test.ts` l. 258) | vert | ✓ PASS |
| Reprise après fermeture | `npm test` (`receptionStore.test.ts` l. 138 et 161) | vert | ✓ PASS |
| Écriture sur le vrai classeur | `npx vitest run tests/reel` | 16/16 | ✓ PASS |
| Build sans factice | `npm run build` | propre | ✓ PASS |

### Dépôt public

Le dépôt GitHub est **public** (`gh repo view` : `PUBLIC`), alors que CLAUDE.md prévoit un dépôt privé.

- `git ls-files` : aucun fichier sous `donnees/`, aucune annexe (`SIRAS_ANNEXE/`, `base/SIRAS_base.json`), aucun `.xlsx` de données. Le seul `.xlsx` suivi est `tests/fixtures/mini-classeur.xlsx` (fixture fictive). `.gitignore` exclut `donnees/source/`, `donnees/prepare/`, l'annexe et `SIRAS_base_*.xlsx`.
- Rapport de recette `recette-reception-3.md` : 1 252 valeurs des listes et colonnes Espèce, Lieu, Client et Collecteur du classeur ont été comparées aux fichiers suivis. Aucune n'apparaît dans le rapport : il est anonymisé (espèces A, B, C ; numéros de lot d'essai inventés).
- Tests : aucun site, client ni collecteur. Seuls des noms botaniques publics servent de fixtures (`Acacia spirorbis`, `Acacia simplex` dans `enregistrerFiche.test.ts`, `receptionStore.test.ts` et `EcranValidation.test.tsx`), comme depuis la phase 1. Ils ne s'accompagnent d'aucun lot, masse ni lieu réel.
- ⚠️ `.planning/quick/261207-gka-*/261207-gka-SUMMARY.md` (suivi) cite en clair le nom latin de « l'espèce B » de la recette, mal orthographié. Ce n'est pas une donnée de stock, mais cela contredit l'anonymisation du rapport. À neutraliser par une quick si l'on veut une règle stricte.

### Anti-motifs

| Fichier | Ligne | Motif | Gravité | Impact |
|---|---|---|---|---|
| fichiers de la phase 3 | - | TODO, FIXME, stub | aucun | - |
| `src/domaine/fiche-papier/versSaisie.ts` | 66 | `PREFIXE_NUMERO_IMPRIME = '26'` en dur | ⚠️ Avertissement | Dès janvier 2027, quatre chiffres écrits seront préfixés « 26 ». Le contrôle de cohérence numéro/date les signalera en erreur : pas d'erreur silencieuse, mais une correction manuelle sur chaque fiche si la fiche reste imprimée « 26 ». Si la fiche est réimprimée « 27 », un « 27 » seul sera lu comme numéro (défaut 1 de retour). À traiter avant la fin de l'année : préfixe dérivé de la date ou configurable |
| `.planning/quick/261207-gka-*/…-SUMMARY.md` | - | nom latin de la recette en clair | ⚠️ Avertissement | voir Dépôt public |
| `src/domaine/xlsx/lecture.ts`, `schema.ts` | - | imports sans extension (avertissement Vite) | ℹ️ Info | aucun |

## Jugements demandés

### Défaut 3 : les tests suffisent, pas de `human_needed`

La correction tient entièrement dans une fonction pure et déterministe (`rapprocher`). Les nouveaux tests rejouent exactement le cas de la recette : une terminaison différente avec un score au-dessus de l'ancien seuil 0,95 donne des candidats et aucun `exact`. Ils couvrent aussi les noms proches, l'égalité aux accents près, le code et le lieu. Le chemin d'écran que prend la fiche corrigée (`choisir_dans_liste` puis candidats et « Garder mon texte ») n'a pas changé. Il est déjà vu en réel (03-D6) et c'est une erreur bloquante, donc une espèce non choisie ne peut plus partir silencieusement dans `TabStock`.

Le seul point ouvert est la livraison : l'artifact publié sur claude.ai ne contient pas encore le commit 87d8f94. Il faut republier, ce qui demande un geste sur le compte, avant que l'utilisatrice ne s'en serve. Pendant cette publication, un coup d'œil sur une fiche à espèce mal orthographiée suffit, sans recette complète.

### Étape 10 (deux onglets) : aucun impact sur les critères

Aucun critère de succès et aucune exigence RECEP ne porte sur la concurrence. La sécurité contre les écritures concurrentes repose sur le contrôle de seq (`base_modifiee`) et sur le bail. Les deux ont été prouvés en réel en phase 2 (« deux onglets OK »). La phase 3 n'a fait que raccourcir le bail après succès, et C11 PASS l'a prouvé en réel. Le risque résiduel touche le confort (délai et message « Un autre onglet enregistre »), pas l'intégrité. Reste à rejouer à l'occasion, sans bloquer.

## Vérification humaine

Aucune n'est bloquante pour la phase. Les éléments différés 03-D1 à 03-D4 sont en attente avec `blocks: none` :

1. **03-D1** : calage sur 5 vraies fiches au moins, aucun champ faux marqué « sûr ».
2. **03-D2** : mode bandeaux contre mode page sur les mêmes 3 fiches.
3. **03-D3** : niveau Approfondie et coût en quota Pro. L'étape 11 n'a pas été jouée et le quota n'est relevé dans aucun mode.
4. **03-D4** : HEIC sur iPhone et sur PC Windows.

À faire à la prochaine publication : republier l'artifact avec le correctif gka et vérifier rapidement une espèce mal orthographiée. Rejouer l'étape 10 à l'occasion.

## Synthèse

L'objectif est atteint dans le code et prouvé en réel sur le parcours cœur : des fiches photographiées sont lues, contrôlées, validées par l'humain, puis écrites dans `TabStock` (lignes 2803 et 2804) avec leur photo, sans abîmer le classeur. Les trois défauts de la recette sont corrigés dans le code, les deux premiers constatés en réel, le troisième prouvé par tests. Rien ne bloque. Restent quatre points d'attention : republier l'artifact, gérer le préfixe « 26 » avant janvier 2027, mesurer le quota Pro (03-D3) et neutraliser le nom latin dans le SUMMARY de gka.

---

_Vérifié : 2026-12-07T11:06:52Z_
_Vérificateur : Claude (gsd-verifier)_

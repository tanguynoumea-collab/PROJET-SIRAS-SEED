# Rapport de recette réelle : réception par photo (plan 03-09)

Date de la séance : 2026-12-07. Recette jouée par Tanguy dans claude.ai, relevés lus par l'orchestrateur. Artifact privé (même adresse que la recette de la phase 2). Rapport anonymisé : espèce A, B et C, site, client et collecteur sont génériques ; seuls restent statuts, seq, empreintes, durées, codes, lettres de colonnes, lignes, octets et numéros de lot d'essai (264903, 264904, 264905 et 265001 sont des numéros inventés).

## Publication

- Étape 1 : mise à jour de l'artifact par la session d'installation, après go de Tanguy. Version `1796636630-1b1b`, fichiers = bundle du commit `916d953` (`index-D0Ngjfk6.js`, `index-D1VI4Zfg.css`, `xlsx-BN1j4uYL.js`), anciens fichiers retirés. Capacités `{assets, db, downloads, sample{images:true}}`. L'annexe `base/SIRAS_base.json` est toujours servie (R1). Pointeur inchangé : seq 2, origine restauration, précédentes `[seq 1]`.
- Mise à jour 2, après correctifs de la séance : version `1796639275-3f20`, `index-CI38useO.js` identique au local. Pointeur inchangé.

## Correctifs qui font partie de la recette

| Correctif | Objet | Moment |
|---|---|---|
| quick 261207-eiu | boutons lisibles et champs neutres sans lecture de Claude (saisie manuelle) | avant la séance |
| quick 261207-fs2 | numéro de lot pré-imprimé « 26 » et compression des archives de photos sous 900 Ko | pendant la séance (défauts 1 et 2) |

## Critères de succès de la phase 3

| # | Critère | Verdict | Preuve |
|---|---|---|---|
| 1 | Ajout de photos, lecture fiche par fiche sur clic, champs avec transcription, valeur et confiance, illisible laissé vide | PASS (arrêt et reprise non relevés) | Étapes 5-6 : 6 documents `reception/*` lus en mode bandeaux, niveau default ; ~7 s par fiche en série après le correctif ; champs illisibles vides (fiche A : 6 illisibles vides). Le test « Arrêter » pendant la lecture n'est pas relevé |
| 2 | Contrôles de la fiche lue (code espèce, numéro, doublon, rapprochement, kg vers g, masses, dates) | PASS avec réserve | Numéro lu `264903` sur la fiche C, numéro proposé sur A et B, unités kg et g, date « 02/12/7026 » lue mais marquée à vérifier, masse « 1;5 » à vérifier. Réserve : défaut 3 ouvert (rapprochement d'espèce « exact » silencieux) |
| 3 | Écran de validation : photo, champs douteux en évidence, rien d'enregistré sans validation | PASS | Étape 7 : validations de A et de B par Tanguy (« c'est bon »), aucune validation avant son geste (pointeur inchangé seq 2 jusqu'à la validation de A) |
| 4 | Fiche validée = ligne de `TabStock` avec photo rattachée ; statuts retrouvés après fermeture | PASS pour la ligne et la photo, persistance après fermeture non relevée explicitement | A : ligne 2803, seq 3, `photoAttachee` true, photo visible dans la fiche du lot (Tanguy ok). B : ligne 2804, seq 4. Statuts `rejetee` et `a_valider` relus dans db. La réouverture de l'app n'est pas relevée comme geste distinct |
| 5 | Saisie manuelle avec les mêmes contrôles | PASS pour la saisie manuelle, quota épuisé non provoqué | Étape 8 : fiche manuelle (source manuelle, origine saisi, numéro saisi 265001, date « 07.12.2026 ») puis rejetée. Le quota épuisé réel n'a pas été provoqué |

## Parcours, étape par étape

| Étape | Observé | Verdict |
|---|---|---|
| 1. Publication | Voir plus haut | PASS |
| 2. Ouverture | Base et écran Réception affichés (Tanguy ok) | PASS |
| 3. Sauvegarde | Export sauvegardé : 684 312 o, `exporteLe` 2026-12-07T10:01:10Z, `verifier-export` ok, 2 801 lots, 181 sorties | PASS |
| 4. Diagnostic de contrat | 10:01:50Z, mode réel : C1 à C7 PASS, C8 FAIL, C9 PASS, C10 PASS, C11 PASS | PASS avec C8 FAIL expliqué ci-dessous |
| 5-6. Ajout et lecture | 6 documents `reception/*` : 3 `rejetee` (essais 10:12-10:15Z) et 3 `a_valider` (10:18-10:19Z), toutes lues. Photos 2000x1500 de 1 059 304 à 1 196 096 o (au-dessus du Mo visé). Aucun `photos/*`. Pointeur inchangé seq 2 | PASS, défauts 1 et 2 trouvés |
| Relecture après correctif | 3 fiches neuves lues à 10:31:27, 10:31:34 et 10:31:41Z (~7 s par fiche). Fiche A : 1500x2000, 729 649 o, 11 sûrs, 1 à vérifier (date juste), 6 illisibles vides, numéro proposé (défaut 1 corrigé), unités kg/kg. Fiche B : 694 883 o, 9 sûrs, 3 à vérifier, numéro proposé, unités g/g. Fiche C : 767 726 o, numéro `264903` lu, unités nulles (aucune case cochée), date « 02/12/7026 » à vérifier, masse triée à vérifier. Photos 695 à 768 Ko, sous 900 Ko (défaut 2 corrigé) | PASS |
| 7. Validations en série | A validée 10:35:26Z, numéro retenu 264904, seq 2 vers 3, ligne 2803, 684 516 o, sha `eeb39afe…`, `photos/264904` rattachée. B validée 10:40:09Z, numéro retenu 264905 (A + 1), seq 4, ligne 2804, 684 612 o, sha `040b5344…`, `photos/264905`. Pointeur : courant seq 4, précédentes `[seq 3, seq 2]`, 3 versions gardées, seq 1 ménagé. C rejetée. Photo de A visible dans la fiche du lot | PASS (voir la remarque sur le trou 264903 et le défaut 3) |
| 8. États de la saisie manuelle | Tanguy : « tout est ok ». Fiche manuelle créée puis rejetée. Les messages des quatre contrôles n'ont pas été recopiés : le constat est global. Les contrôles sont couverts par les tests du plan 03-01 | PASS (constat humain global, messages non recopiés) |
| 9. Export | 684 610 o, `exporteLe` 10:47:42Z. Excel ouvert sans réparation (Tanguy ok) | PASS |
| 10. Deux onglets | Sautée par Tanguy. Non prouvée en réel ; C11 PASS couvre seulement le relâchement du bail | NON PROUVÉE |
| 11. Approfondie | Non jouée (item 03-D3 différé) | NON JOUÉE |
| 12. Remise en état | Réglages, versions gardées : restauration de seq 2. Pointeur seq 5, origine restauration, 684 318 o, sha `01151c41…` identique à seq 2, 2 801 lots, précédentes `[seq 4, seq 3]` | PASS |

## Contrat C1 à C11 (étape 4)

C1 à C7, C9, C10 et C11 PASS. C11 : le même détenteur raccourcit son bail à 1 000 ms et le relâchement est effectif.

C8 FAIL « Échéance trop proche : 874 ms ». Explication : C8 compare l'`expiresAt` donné par le serveur à `Date.now()` local, avec un ttl de 500 ms. Le résultat dépend donc du décalage d'horloge entre le poste et le serveur et de la latence ; il était PASS en phase 2. Ce n'est pas un défaut de la plateforme ni de l'app, mais une fragilité du contrôle C8 lui-même.

## Contrôle de l'export (`verifier-export --depuis 2803`)

Export de l'étape 9 : `ok` true, 2 803 lots, 181 sorties. Lignes ajoutées :

| Ligne | numeroLotTexte | Colonnes de saisie remplies | colonnesFormuleIntactes |
|---|---|---|---|
| 2803 | true | B D E F G H I J P | true |
| 2804 | true | B D E F G H I J P | true |

Remarque : l'export de l'étape 9 a écrasé la sauvegarde de l'étape 3 (même nom de fichier `Stock_graines_2026-12-07.xlsx`). La remise en état s'est donc faite par les versions gardées de l'app, pas par le Secours.

## Coût en quota

Quota Pro : non relevé (ni avant ni après les lectures, ni en Standard ni en Approfondie). Durée mesurée : environ 7 s par fiche en série (mode bandeaux, niveau default).

## Défauts trouvés pendant la séance

| # | Défaut | État |
|---|---|---|
| 1 | Numéro de lot brut « 26 __ __ » (26 pré-imprimé) lu comme valeur « 26 », origine `lu` au lieu de `propose` (D-01) | Corrigé (quick 261207-fs2), constaté à la relecture : numéro proposé |
| 2 | Photos d'archive au-dessus de 1 Mo (1 059 304 à 1 196 096 o) | Corrigé (quick 261207-fs2) : 695 à 768 Ko |
| 3 | Espèce B mal orthographiée (terminaison changée) rapprochée en « exact » (score 0,967 au-dessus de `SCORE_EXACT` 0,95, écart supérieur à 0,1) : correction silencieuse, aucune liste de propositions, contraire à D-02. Risque : la liste contient des espèces qui ne diffèrent que par leur terminaison | OUVERT, non corrigé ici. Correction prévue par une quick séparée : « exact » seulement si égalité normalisée ou code |

Note : le rang du numéro de A est 04 et non 01, car le numéro 264903 lu sur la fiche C, encore dans la file, est réservé (`numerosFile`), conformément au code. C a été rejetée ensuite, ce qui laisse un trou 264903 dans la suite.

## Limites de la séance

- Fiches d'essai générées sur le gabarit CANVA1 avec une police manuscrite, photographiées à l'écran : il n'y a pas eu de vrai manuscrit. La lecture de vrais manuscrits reste l'item 03-D1.
- Photographie sur iPhone (Claude mobile) non relevée ; les fiches ont été photographiées par Tanguy sans plus de précision.
- Orphelines : `photos/264904` et `photos/264905` restent dans db après la restauration, sans effet sur la base.

## Gaps

- Défaut 3 (rapprochement d'espèce « exact » silencieux) : quick séparée, ou `/gsd:plan-phase 3 --gaps`.
- Étape 10 (deux onglets en réel) : non prouvée, à rejouer.
- Étape 11 (Approfondie) : non jouée, item 03-D3.
- Quota Pro par fiche : non relevé, à mesurer.
- C8 : contrôle sensible à l'horloge et à la latence, à rendre robuste si on veut le garder comme garde.

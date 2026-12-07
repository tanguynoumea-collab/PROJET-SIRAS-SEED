# Rapport de recette réelle : base vivante (plan 02-09)

Date de la séance : 2026-12-07. Recette jouée par Tanguy dans claude.ai, relevés `base/pointeur` et `diagnostic/contrat` lus par l'orchestrateur. Artifact privé.

- App : https://claude.ai/artifact/EeucsgD4FJNneXsUhXuh7P
- Installation : artifact créé par une session neuve dans `Documents\SIRAS-TEST`, avec une phrase unique et en un tour. La base transmise a été trouvée seule dans Téléchargements, et l'annexe temporaire a été supprimée ensuite.
- Écart au plan : l'adresse n'est pas l'artifact `3u3cun8dJATjB7VAWqpYes` prévu. La recette a suivi le parcours d'installation réel (INSTALLATION.md) dans un artifact neuf, ce qui couvre aussi le premier amorçage.

## Critères de succès de la phase 2

| # | Critère | Verdict | Preuve |
|---|---|---|---|
| 1 | Amorçage seul avec la base préparée, base retrouvée à chaque ouverture | PASS | Étape 3 : « Ouverture… » puis base prête, 2 801 lots. Étape 4 : pointeur `seq 1`, `origine amorcage`. Étape 5 : F5 sans réamorçage. Étape 6 : pointeur inchangé après la mise à jour |
| 2 | Un enregistrement ne laisse jamais l'app sans classeur valide (3 versions gardées) | PASS | Étape 9 : restauration en `seq 2` qui garde la `seq 1` dans `precedentes`. Contrat C1 à C10 tout PASS en réel, dont le bail (C10). Étape 10 : deux onglets OK |
| 3 | Recherche d'un lot puis fiche | PASS | Étape 7 : recherche « agathis 2021 », état « aucun résultat » avec « Effacer les filtres », fiche à stock connu, « Stock inconnu » en gris, « Pas de photo pour ce lot » |
| 4 | Téléchargement d'un clic du classeur à jour | PASS | Étape 8 : `Stock_graines_2026-12-07.xlsx` (684 350 o), ouvert dans Excel sans réparation ; `verifier-export` ok |
| 5 | Secours : restauration depuis un export de l'app, refus de tout autre fichier | PASS | Étape 9 : restauration depuis la copie réenregistrée par Excel → `seq 2`, `origine restauration`. Un fichier non signé est refusé (voir l'incident ci-dessous) |

## Parcours, étape par étape

| Étape | Attendu | Observé | Verdict |
|---|---|---|---|
| 3. Amorçage, lecture de l'annexe par `fetch` relatif | « Ouverture de votre base… » puis « Votre base est prête : 2 801 lots », sans message de bail | Tanguy « ok » : « Ouverture… », puis base prête avec 2 801 lots. Aucun document verrou restant | PASS (le fetch relatif marche en réel, le repli `.js` du Pitfall 4 est inutile) |
| 4. Pointeur après amorçage | `courant.seq` 1, `origine amorcage` | `seq 1`, `amorcage`, 684 347 o, sha `f264ac3b…1ea6` (= fichier transmis), `precedentes []`, version db 1, 2026-12-07T06:28:40Z | PASS |
| 5. Rechargement (F5) | Base rouverte sans message de bienvenue, seq inchangé | Tanguy « tout bon » : F5 sans réamorçage | PASS |
| 6. Republication sans annexe | Base intacte, seq et assetId inchangés | « Mets à jour SIRAS Seed » dans la session d'installation : version 2 de l'artifact, fichiers identiques. Pointeur inchangé après la mise à jour (`seq 2 restauration`, `precedentes` seq 1, db version 2) | PASS (voir la remarque sur l'annexe) |
| 7. Recherche et fiches | Recherche, fiche à stock connu, fiche « Stock inconnu », « Pas de photo pour ce lot (saisi avant l'app) » | Recherche « agathis 2021 » ; état « aucun résultat » avec « Effacer les filtres » ; fiche à stock connu ; « Stock inconnu » en gris ; « Pas de photo ». Thème sombre et fenêtre étroite OK. Le nombre de lots trouvés n'a pas été relevé, et aucun numéro en double n'est cité | PASS |
| 8. Export ouvert dans Excel | Aucune réparation, formules recalculées, `SIRAS_EMPREINTE` présente, copie réenregistrée | Export téléchargé par Tanguy (enregistré sous le nom `-resauve`, puis renommé par Claude), ouvert dans Excel sans réparation (Tanguy ok). Réenregistrement par Excel fait par Claude via COM (`verifier-signature-com.ps1`) : signature lue `siras-seed` / `3e12d008…` | PASS |
| 9. Secours | Restauration de la copie réenregistrée → « Base restaurée : 2 801 lots » ; refus d'un classeur non exporté par l'app | Restauration OK. Refus de `SIRAS_test_non_signe.xlsx` OK (Tanguy). Voir l'incident | PASS |
| 10. Deux onglets | L'onglet 2 rechargé affiche la base à jour | OK (Tanguy) | PASS |
| 11. Contrat C1 à C10 | Tout PASS en réel | Toutes PASS (capture de Tanguy), résultat enregistré dans `diagnostic/contrat` | PASS |

## Empreintes et JSON relevés

Les empreintes sont abrégées comme dans les relevés. Les JSON de `base/pointeur` ci-dessous sont reconstitués à partir des champs relevés par l'orchestrateur : les champs non relevés (`assetId`, octets des précédentes) sont omis.

| Fichier | Octets | SHA-256 |
|---|---|---|
| Base transmise, amorcée (pointeur `seq 1`) | 684 347 | `f264ac3b…1ea6` |
| Export `Stock_graines_2026-12-07.xlsx` (signature `SIRAS_EMPREINTE`) | 684 350 | empreinte signée `3e12d008…6aa2` |
| Base restaurée depuis la copie Excel (pointeur `seq 2`) | 684 318 | `01151c41…e403` |
| Annexe `base/SIRAS_base.json` servie par l'artifact | 912 624 | non relevé |

### `base/pointeur` après l'étape 4 (amorçage)

```json
{ "schema": 1,
  "courant": { "seq": 1, "origine": "amorcage", "octets": 684347, "sha256": "f264ac3b…1ea6", "enregistreLe": "2026-12-07T06:28:40Z" },
  "precedentes": [] }
```
Version du document db : 1. Aucun document verrou restant.

### `base/pointeur` après l'étape 5 (F5)

Inchangé (aucun réamorçage, `seq 1`).

### `base/pointeur` après l'étape 9 (restauration)

```json
{ "schema": 1,
  "courant": { "seq": 2, "origine": "restauration", "octets": 684318, "sha256": "01151c41…e403", "enregistreLe": "2026-12-07T07:50:22Z" },
  "precedentes": [ { "seq": 1, "origine": "amorcage", "sha256": "f264ac3b…1ea6" } ] }
```
Version du document db : 2.

### `base/pointeur` après l'étape 6 (mise à jour de l'artifact, jouée après l'étape 9)

Inchangé : `seq 2`, `origine restauration`, `precedentes` = seq 1, version db 2.

### `verifier-export` (rejoué le 2026-12-07 sur les fichiers de la séance)

Export téléchargé :
```json
{ "fichier": "C:\\Users\\Tanguy\\Downloads\\Stock_graines_2026-12-07.xlsx", "ok": true, "code": null,
  "lots": 2801, "sorties": 181, "exporteLe": "2026-12-07T06:41:52.055Z", "empreinte": "3e12d008…6aa2" }
```
`fullCalcOnLoad` présent.

Copie réenregistrée par Excel :
```json
{ "fichier": "C:\\Users\\Tanguy\\Downloads\\Stock_graines_2026-12-07-resauve.xlsx", "ok": true, "code": null,
  "lots": 2801, "sorties": 181, "exporteLe": "2026-12-07T06:41:52.055Z", "empreinte": "3e12d008…6aa2" }
```
La signature survit au réenregistrement par Excel. En revanche, Excel retire `fullCalcOnLoad` (zip daté de 1980) : la restauration doit donc le reposer (D-10), ce qu'elle fait.

Fichier de refus :
```json
{ "fichier": "C:\\Users\\Tanguy\\Downloads\\SIRAS_test_non_signe.xlsx", "ok": false, "code": "non_signe",
  "message": "Ce fichier n'a pas été exporté par SIRAS Seed." }
```

## Contrat C1 à C10 (réel)

| Cas | Statut |
|---|---|
| C1 | PASS |
| C2 | PASS |
| C3 | PASS |
| C4 | PASS |
| C5 | PASS |
| C6 | PASS |
| C7 | PASS |
| C8 | PASS |
| C9 | PASS |
| C10 | PASS |

Aucun écart entre le factice et le réel.

## Incident de l'étape 9

À 08:32, une fausse manipulation de Tanguy a écrasé `donnees/source/Stock_graines_15 oct 2026.xlsx` par une copie de l'export. Le fichier étant désormais signé, l'app l'a accepté à juste titre : ce n'est pas un défaut de l'app. **Tanguy doit récupérer l'original.** Le test de refus a été refait avec `Downloads\SIRAS_test_non_signe.xlsx`, copie de `donnees/prepare/Stock_graines_base_v1.xlsx` (non signée, `verifier-export` : `non_signe`). Le refus est confirmé.

## Éléments différés vus pendant la séance

- 02-D1 (écran Stock et fiche, thèmes, fenêtre étroite) : validé par Tanguy le 2026-12-07 (thème sombre et fenêtre étroite OK).
- 02-D2 (Réglages et Export, Secours discret, thèmes) : validé par Tanguy le 2026-12-07.

## Remarques

- **Annexe toujours servie** : après l'amorçage, l'artifact sert encore `base/SIRAS_base.json` (912 624 o), parce que la mise à jour garde les fichiers. C'est sans effet sur l'app, qui ne réamorce pas, mais une copie figée de la base reste dans l'artifact privé. Piste de ménage : retirer l'annexe à la mise à jour quand `base/pointeur` existe.
- **Ressenti de l'utilisatrice** : installation en une phrase, sans aucune question. La seule friction est de comprendre `#diagnostic`, qui est un outil de recette et ne concerne pas l'utilisatrice.

## Gaps

Aucun. Aucun critère n'a échoué : pas de `/gsd:plan-phase 2 --gaps` à lancer pour cette recette. La piste de ménage de l'annexe est une amélioration, pas un échec.

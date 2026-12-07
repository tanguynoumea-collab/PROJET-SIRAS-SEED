---
phase: 02-base-vivante-et-consultation
verified: 2026-12-07T10:30:00Z
status: passed
score: 5/5 critères de succès vérifiés (6/6 exigences satisfaites)
re_verification: false
---

# Phase 2 : Base vivante et consultation, rapport de vérification

**Objectif de la phase :** l'utilisatrice ouvre l'app et y retrouve sa base, qui s'amorce seule, ne peut jamais être perdue, se consulte et se télécharge.
**Vérifié le :** 2026-12-07T10:30:00Z
**Statut :** passed
**Re-vérification :** non (vérification initiale)

Méthode : remontée depuis l'objectif et les 5 critères de succès de ROADMAP.md. Le code réel de `src/`, `scripts/`, `INSTALLATION.md` et `publication/` a été lu. Les contrôles automatiques ont été relancés, puis confrontés à la recette réelle `.arthemis/reports/recette-base-2.md` et à `02-HUMAN-UAT.md`. Les SUMMARY n'ont pas servi de preuve.

## Atteinte de l'objectif

### Vérités observables (critères de succès de ROADMAP.md)

| # | Vérité | Statut | Preuve |
| --- | --- | --- | --- |
| 1 | Au premier lancement, l'app s'amorce seule avec la base préparée livrée avec la publication (D-05), sans aucun import, et la retrouve à chaque ouverture | ✓ VÉRIFIÉ | `src/main.tsx` crée le dépôt avec `creerLecteurAnnexe(fetch, document.baseURI)` et appelle `baseStore.demarrer` après le premier rendu. `src/base/depot.ts` `demarrer()` : pointeur existant → `charger()` sans lire l'annexe ; absence lue depuis le cache → `injoignable`, jamais d'amorçage ; bail `base/verrou` puis relecture du pointeur ; annexe décodée (`src/domaine/base/annexe.ts` : zod strict, taille et SHA-256 contrôlés), `validerExportSiras`, `assurerFullCalc`, `enregistrer(origine 'amorcage')`. Livraison hors dépôt : `scripts/installation/preparer-annexe.ps1` et `INSTALLATION.md` §3 bis (recherche de `SIRAS_base_*.xlsx`, annexe écrite hors du dossier du dépôt, jamais committée ; une mise à jour ne republie pas l'annexe). Tests : `depot.demarrer.test.ts` (9 cas, dont deux démarrages concurrents pour un seul upload). Réel : étapes 3 à 6 de la recette (`seq 1 amorcage`, SHA = fichier transmis, F5 et mise à jour sans réamorçage) |
| 2 | Un enregistrement (upload, pointeur, ménage, 3 versions gardées) ne laisse jamais l'app sans classeur valide, même interrompu | ✓ VÉRIFIÉ | `depot.ts` `enregistrer()` : bail, contrôle de séquence (`base_modifiee`), upload base64 `text/plain`, relecture et comparaison du SHA (`verification`), un seul `set` du pointeur (courant + 2 précédentes), ménage au mieux après la bascule ; l'asset n'est jamais supprimé une fois `set` appelé. `charger()` se replie sur les précédentes si le courant est illisible ou de SHA faux. Tests : `depot.enregistrer.test.ts`, dont « atomicité : panne à chaque appel », « db.set sans accusé » et « 4 enregistrements : 2 précédentes, 3 assets ». Réel : contrat C1 à C10 tout PASS (bail C10), restauration `seq 2` qui garde `seq 1`, deux onglets OK |
| 3 | Recherche par numéro, espèce (nom ou code), site, client ou année, puis fiche : réception, stock restant, sorties, contrôles qualité, photo d'origine si elle existe | ✓ VÉRIFIÉ | `src/domaine/recherche/indexer.ts` : texte normalisé numéro + espèce + code + site + client + collecteur, années tirées de la date de réception et du numéro. `rechercher.ts` : année seule, préfixe de numéro (« 26 49 »), ET des jetons. `EcranStock.tsx` câblé dans `Shell.tsx`, avec un champ unique, pagination par 100 et « Effacer les filtres ». `FicheLotVue.tsx` + `construireFiche.ts` : étiquette, stock (`calculerStock` et `libelleStock`, « Stock inconnu » sans rouge), graines disponibles, sorties triées avec leur total, bloc Qualité, Contrôles (anomalies de la ligne), numéro en double signalé, `PhotoLot` (`photos/<segment>` dans db, sinon « Pas de photo pour ce lot (saisi avant l'app) »). Test réel `recherche-reelle.test.ts` : 2 801 lots, statuts 745/1 790/266, « agathis 2021 » non vide, moins de 50 ms. Réel : étape 7 PASS, 02-D1 validé |
| 4 | Téléchargement d'un clic du classeur à jour | ✓ VÉRIFIÉ | `src/ui/export/EcranExport.tsx` : fichier préparé à l'avance (`preparerExport` : signature `docProps/custom.xml` + `fullCalcOnLoad`, seules 4 parties permises changent), `downloads.save` appelé directement dans le clic, nom `Stock_graines_AAAA-MM-JJ.xlsx`, bouton désactivé avec sa raison si `downloads` manque (D-13), export périmé jamais proposé. Réel : étape 8, fichier de 684 350 o ouvert dans Excel sans réparation, `verifier-export` ok (2 801 lots, 181 sorties, `fullCalcOnLoad` présent) |
| 5 | Secours : un bouton discret des réglages restaure depuis un Excel exporté par l'app (empreinte vérifiée) et refuse tout autre fichier | ✓ VÉRIFIÉ | `PageReglages.tsx` : `<details>` replié « Secours : restaurer la base depuis un Excel exporté ». `Secours.tsx` : vérification (`validerExportSiras` : `pas_un_classeur`, `non_signe`, `format_inconnu`, `modifie`), résumé, puis confirmation en deux temps ; désactivé en lecture seule. `depot.restaurer()` refuse sans aucun upload. Empreinte calculée sur les seules valeurs saisies, ce qui la fait survivre au réenregistrement par Excel (`tests/reel/signature-excel.test.ts`). Réel : étape 9, restauration de la copie Excel en `seq 2`, refus `non_signe` de `SIRAS_test_non_signe.xlsx`, 02-D2 validé |

**Score :** 5/5 vérités vérifiées.

### Artefacts requis

| Artefact | Attendu | Statut | Détail |
| --- | --- | --- | --- |
| `src/domaine/base/{base64,empreinte,annexe,signature,segmentLot}.ts` | Domaine base : base64, SHA-256, annexe, signature, fullCalc | ✓ VÉRIFIÉ | Substantiels, testés en node, utilisés par le dépôt, l'export et le secours |
| `src/domaine/recherche/*`, `src/domaine/fiche/construireFiche.ts` | Index, recherche, fiche | ✓ VÉRIFIÉ | Utilisés par `baseStore` et les écrans Stock |
| `src/base/depot.ts`, `annexe.ts`, `photos.ts`, `erreurs.ts`, `types.ts` | Dépôt atomique, amorçage unique, restauration, photo | ✓ VÉRIFIÉ | Câblés dans `main.tsx`, `baseStore`, `Secours`, `PhotoLot` |
| `src/plateforme/lireAssetTexte.ts`, factice à pannes, contrat C8 à C10 | Lecture des assets, pannes injectées, bail | ✓ VÉRIFIÉ | C1 à C10 PASS en réel |
| `src/store/baseStore.ts` | État chargement / prête / erreur, jamais de base vide | ✓ VÉRIFIÉ | Index et anomalies calculés à partir de la base chargée |
| `src/ui/stock/*`, `src/ui/export/EcranExport.tsx`, `src/ui/reglages/{Secours,VersionsBase,PageReglages}.tsx`, `src/ui/shell/EtatBase.tsx` | Écrans | ✓ VÉRIFIÉ | Routés par `Shell.tsx` ; états d'erreur avec « Réessayer » et « Réparer » |
| `scripts/installation/preparer-annexe.ps1`, `scripts/base/preparer-transmission.ts`, `INSTALLATION.md` §3 bis | Base transmise à part (D-01 à D-06) | ✓ VÉRIFIÉ | Parcours joué en réel dans une session neuve |
| `scripts/recette/verifier-export.ts`, `verifier-signature-com.ps1` | Outils de recette | ✓ VÉRIFIÉ | Rejoués sur les fichiers de la séance |
| `publication/` | Bundle à jour | ✓ VÉRIFIÉ | `diff -r dist publication/app` vide après le build du jour |

### Vérification des liens clés

| De | Vers | Via | Statut | Détail |
| --- | --- | --- | --- | --- |
| `main.tsx` | `depot.demarrer` | `baseStore.demarrer(depot, db)` | ✓ CÂBLÉ | Hors claude.ai : aucun dépôt créé |
| `depot.demarrer` | annexe | `fetch('./base/SIRAS_base.json')` relatif à `baseURI` | ✓ CÂBLÉ | Fetch relatif confirmé en réel |
| amorçage, restauration | `fullCalcOnLoad` | `validerExportSiras` → `assurerFullCalc` | ✓ CÂBLÉ | Excel retire l'attribut au réenregistrement, et la restauration le repose |
| `indexerLots` | `calculerStock`, `libelleStock` | appel par lot | ✓ CÂBLÉ | Lève A2 pour le stock |
| `EcranExport` | `downloads.save` | clic, Blob préparé | ✓ CÂBLÉ | |
| `Secours` | `depot.restaurer` → `baseStore.remplacer` | confirmation en deux temps | ✓ CÂBLÉ | |
| `PhotoLot` | db `photos/<segment>` → `/_blob/<id>` | `lirePhotoLot` | ✓ CÂBLÉ | Aucun document photo avant la phase 3, d'où l'état « Pas de photo » |

### Trace des données (niveau 4)

| Artefact | Donnée | Source | Données réelles | Statut |
| --- | --- | --- | --- | --- |
| `EcranStock` / `ListeLots` | `etat.index.lignes` | `depot.charger()` → asset → `lireClasseur` | Oui (2 801 lots en réel) | ✓ CIRCULE |
| `FicheLotVue` | `construireFiche(...)` | classeur chargé + index + anomalies | Oui | ✓ CIRCULE |
| `EcranExport` | `etat.base.octets` | base chargée | Oui (684 350 o exportés) | ✓ CIRCULE |
| `VersionsBase` | `base.version`, `base.precedentes` | pointeur db | Oui | ✓ CIRCULE |
| `PhotoLot` | `assetId` | db `photos/*` | Aucune photo avant la phase 3 | ℹ️ voulu |

### Contrôles de comportement

| Comportement | Commande | Résultat | Statut |
| --- | --- | --- | --- |
| Typage | `npm run typecheck` | code 0 | ✓ PASS |
| Lint, Prettier, garde des tokens | `npm run lint` | code 0, « aucune couleur en dur hors tokens.css » | ✓ PASS |
| Tests | `npm test` | 42 fichiers, 273 tests passés | ✓ PASS |
| Tests sur la base réelle (non sautés) | `npx vitest run tests/reel` | 7 fichiers, 16 tests passés (recherche réelle, signature réelle, signature après Excel) | ✓ PASS |
| Build + garde du dist | `npm run build` | code 0, « dist/ propre : aucun factice, aucune sourcemap, aucune ressource externe » | ✓ PASS |
| Publication à jour | `diff -r dist publication/app` | vide | ✓ PASS |

### Couverture des exigences

| Exigence | Plans | Description | Statut | Preuve |
| --- | --- | --- | --- | --- |
| PLAT-02 | 02-03, 02-04, 02-06, 02-09 | Asset base64 + SHA-256, pointeur db, ordre upload → pointeur → ménage, 3 versions | ✓ SATISFAITE (cochée par cette vérification) | `depot.ts`, `depot.enregistrer.test.ts` (panne à chaque appel), C1 à C10 réels |
| PLAT-03 | 02-01, 02-04, 02-05, 02-06, 02-09 | Amorçage seul sans import | ✓ SATISFAITE (case cochée trop tôt en 02-01, preuve désormais acquise) | `depot.demarrer`, `INSTALLATION.md` §3 bis, recette étapes 3 à 6 |
| PLAT-05 | 02-01, 02-04, 02-08, 02-09 | Secours discret, export signé seulement | ✓ SATISFAITE (case cochée trop tôt en 02-01, preuve désormais acquise) | `Secours.tsx`, `signature.ts`, recette étape 9 |
| STOCK-01 | 02-02, 02-07, 02-09 | Recherche par numéro, espèce, code, site, client, année | ✓ SATISFAITE (cochée par cette vérification) | `rechercher.ts`, `recherche-reelle.test.ts`, recette étape 7 |
| STOCK-02 | 02-02, 02-07, 02-09 | Fiche du lot complète | ✓ SATISFAITE (cochée par cette vérification) | `construireFiche.ts`, `FicheLotVue.tsx`, 02-D1 |
| EXPORT-01 | 02-01, 02-08, 02-09 | Téléchargement d'un clic | ✓ SATISFAITE (case cochée trop tôt en 02-01, preuve désormais acquise) | `EcranExport.tsx`, recette étape 8 |

Exigences orphelines : aucune. Les 6 identifiants affectés à la phase 2 dans REQUIREMENTS.md sont portés par les plans. Aucune case n'est décochée : les trois cases cochées trop tôt (PLAT-03, PLAT-05, EXPORT-01) sont maintenant prouvées par le code, les tests et la recette réelle.

### Écarts de la phase 1

- **A1 (fullCalcOnLoad au chargement) : LEVÉ.** Tout classeur qui entre dans le dépôt passe par `validerExportSiras`, qui appelle `assurerFullCalc` : à l'amorçage, cet appel est même doublé. `assurerFullCalc` contrôle que seul `xl/workbook.xml` change. L'export le pose aussi (`signerClasseur`). La recette montre qu'Excel retire l'attribut au réenregistrement et que la restauration le repose.
- **A2 (métier non câblé) : LEVÉ pour la phase 2.** `calculerStock` et `libelleStock` alimentent la liste et la fiche via `indexerLots`, sans valeur en cache. `proposerNumeroLot` n'a pas encore d'appelant : c'est attendu, il sert la réception (phase 3, RECEP-03), qui devra le câbler.

### Dépôt public (D-01)

`git ls-files` ne suit aucun fichier de `donnees/`, aucune annexe `SIRAS_base*.json`, aucun `SIRAS_ANNEXE/` ni `SIRAS_base_*.xlsx`. Le seul `.xlsx` suivi est `tests/fixtures/mini-classeur.xlsx`, synthétique et généré par `scripts/fixtures/generer-mini-classeur.mjs`. L'historique git ne contient aucun ajout de ces chemins. `.gitignore` exclut `donnees/source/`, `donnees/prepare/`, `SIRAS_ANNEXE/`, `SIRAS_base_*.xlsx` et `**/base/SIRAS_base.json`. `publication/app` ne contient que le code (3 fichiers, aucune base embarquée).

### Anti-motifs

| Fichier | Ligne | Motif | Gravité | Impact |
| --- | --- | --- | --- | --- |
| `src/`, `scripts/` | n/a | TODO, FIXME, XXX, HACK | aucun trouvé | n/a |
| `src/ui/stock/FicheLotVue.tsx` | bas de fiche | « Enregistrer une sortie » désactivé, « Disponible dans une prochaine version » | ℹ️ Info | Voulu : hors périmètre, phase 4 (CONTEXT) |
| `src/base/depot.ts` | `enregistrer` | Le bail `base/verrou` n'est pas relâché après succès : il expire au bout de son TTL (60 s, 120 s à l'amorçage) | ℹ️ Info | Un second onglet qui enregistre dans la minute reçoit `verrou_occupe`. Sans effet en phase 2 (aucune écriture courante), à garder en tête pour les phases 3 et 4 |
| `scripts/` (build) | n/a | Avertissement Vite sur des imports sans extension dans `schema.ts` | ℹ️ Info | Le build passe |

### Vérification humaine

Aucune en attente. La recette réelle sur claude.ai (`.arthemis/reports/recette-base-2.md`, 2026-12-07) donne les 5 critères PASS, les étapes 3 à 11 PASS et le contrat C1 à C10 PASS. `02-HUMAN-UAT.md` est en `complete` : 02-D1 et 02-D2 sont passés.

### Réserves (non bloquantes)

- **R1 : annexe toujours servie.** Après l'amorçage, l'artifact privé sert encore `base/SIRAS_base.json` (912 624 o), une copie figée de la base. Ce n'est pas une fuite, puisque l'artifact est privé et le dépôt n'en contient rien, et l'app ne réamorce pas. Piste notée par la recette : retirer l'annexe à la mise à jour quand `base/pointeur` existe (phase 4, LIVR-02).
- **R2 : relevé de l'étape 7 incomplet.** Le rapport ne relève ni le nombre de lots trouvés pour « agathis 2021 », ni une fiche à numéro en double. La recherche réelle est couverte par `recherche-reelle.test.ts` (non vide, 45 lignes en double, 21 numéros), et le bandeau « numéro en double » par les tests de `FicheLotVue`.
- **R3 : incident sur la source.** Le rapport signale que `donnees/source/Stock_graines_15 oct 2026.xlsx` a été écrasé pendant la recette. Les tests réels sur la source passent aujourd'hui, mais Tanguy doit confirmer qu'il a bien récupéré l'original : cette source sert de référence aux tests de la phase 1.
- **R4 : suivi.** ROADMAP.md marque déjà la phase 2 « completed » (effet de bord de gsd-tools). Les preuves réunies ici justifient ce statut : aucune correction n'est nécessaire.

### Synthèse des écarts

Aucun écart bloquant. L'objectif est atteint dans le code et en conditions réelles. La base s'amorce seule depuis l'annexe transmise à part, sans import. Elle est rangée de façon atomique, avec repli et 3 versions gardées. Elle se recherche et se consulte par une fiche complète, s'exporte d'un clic avec signature et `fullCalcOnLoad`, et se restaure depuis un export de l'app seulement. Les six exigences de la phase sont satisfaites.

---

_Vérifié : 2026-12-07T10:30:00Z_
_Vérificateur : Claude (gsd-verifier)_

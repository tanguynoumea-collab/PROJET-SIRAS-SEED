# Phase 6 : L'app sur le format v2 - Research

**Researched:** 2026-12-14
**Domain:** TypeScript pur (lecture et écriture chirurgicale OOXML par JSZip et SheetJS en lecture), stores Zustand, React. Aucune nouvelle dépendance.
**Confidence:** HAUTE (tout est vérifié dans le code du dépôt et par des mesures sur `tests/fixtures/v2/mini-v2.xlsx`) ; MOYENNE sur les performances en navigateur (mesurées sous Node seulement).

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Excel reste la base ; l'app écrit ligne par ligne de façon chirurgicale (JSZip), jamais de réécriture complète ; aucune écriture dans une cellule non vide ni dans une colonne calculée ; `fullCalcOnLoad` forcé.
- **D-02:** Source de vérité du format : `src/domaine/modele/colonnesV2.ts` (SPEC_V2). La lecture s'appuie sur le lecteur générique `lireTables` / `lireSchemasTables` (phase 5) ; le nom défini `SIRAS_FORMAT="2"` identifie une base v2.
- **D-03:** Règles de stock partagées : `src/domaine/stock/statut.ts` et `identifiant.ts` (phase 5), avec `arrondir3` (jamais `Math.round` naïf), table de vérité `verite.json`. L'app ne croit jamais les valeurs en cache des formules.
- **D-04:** Statuts : Disponible, À trier, Masse inconnue, Épuisé (calculés) ; Épuisé (historique), Éliminé, Fusionné, Introuvable (clôtures). Libellés exacts des listes du classeur v2.
- **D-05:** Identifiant du lot = colonne de saisie figée, écrite par l'app à la réception (code espèce + numéro, sans caractère interprété par SUMIFS), utilisé par toute référence ; les mouvements référencent l'identifiant, plus jamais le seul numéro (MVT-03).
- **D-06:** Mouvements typés : sortie chantier, semis pépinière, vente, élimination, ajustement d'inventaire (fusion sortie et fusion entrée naissent de la clôture « Fusionné », phase 7). Colonne « Porte sur » : trié par défaut ; brut seulement en exception explicite, sur un lot À trier (H1 révisée : un mouvement « porte sur brut », la cellule de masse brute n'est jamais réécrite). Une masse négative ajoute au stock (ajustement en plus).
- **D-07:** Correction d'une masse triée = mouvement « Ajustement d'inventaire » (sens en plus ou en moins, motif obligatoire).
- **D-08:** Dernier comptage et dernier test : colonnes calculées par Excel ; l'app calcule les mêmes valeurs de son côté depuis TabTests (`dernierTest` de `statut.ts`). Excel écrit `AGGREGATE` sous la forme `_xlfn.AGGREGATE` dans le fichier : la lecture des formules doit l'accepter.
- **D-09:** Base au format 1 : détectée (absence de `SIRAS_FORMAT`), message « Cette base est à l'ancien format : demandez à Tanguy la base format 2 », aucune écriture possible.
- **D-10:** Aucun nouveau token, police ni élément signature. Un seul composant nouveau : la **pastille de statut** (mot + icône Lucide + couleur de token existant : `--ok`, `--a-verifier`, `--erreur`, `--texte-doux`).
- **D-11:** **Tampon de statut statique sur l'étiquette** de la fiche du lot pour À trier, Masse inconnue, Épuisé, Éliminé, Fusionné, Introuvable ; aucun tampon pour Disponible.
- **D-12:** Stock : liste à quatre colonnes quand le panneau de fiche est ouvert (Lot, Espèce avec le site en dessous, Restant, Statut), numéro de lot jamais coupé ; puce « Statut : tous ▾ » à côté de la recherche ; panneau de fiche à 440 px au-delà de 1 100 px.
- **D-13:** Fiche du lot : étiquette (+ tampon), Stock (restant trié en grand, masse brute et masse triée en secondaire, graines estimées), une action principale selon le statut, menu « Autres actions » (ses entrées des gestes de phase 7 apparaissent désactivées ou absentes tant que la phase 7 n'est pas livrée : à trancher au plan, jamais un bouton mort sans raison), bloc « Mouvements » (trois dernières lignes puis « Voir tout »), bloc « Tests » (dernier en tête), Contrôles, Fiche d'origine.
- **D-14:** Sorties : le formulaire devient « Nouveau mouvement », champ Type en premier (Sortie chantier par défaut), qui commande les autres (Destination pour chantier, semis et vente ; Sens et Motif pour ajustement ; Motif pour élimination). Sous le champ Lot : pastille de statut et restant du lot (traite DR1-M2 du backlog 999.1). Case « Sortie de brut (exception) » visible seulement pour un lot À trier. Refus parlant par statut, jamais un bouton désactivé muet. Historique : « Derniers mouvements ». Le rail garde « Sorties ».
- **D-15:** Validation d'une fiche : groupe Collecte avec Commune et Site séparés, Nombre de sacs, Lieu de stockage ; nouveau groupe Masses (Masse brute ; Masse triée facultative, aide « Laissez vide si le lot n'est pas encore trié : il sera À trier ») ; comptage et germination de la fiche deviennent le premier test du lot (ligne de TabTests) ; l'étiquette en construction montre le tampon À TRIER tant que la masse triée est vide.
- **D-16:** Première ouverture d'une base v2 : statut « Votre base est au format 2 : N lots », avec les liens « N lots à trier » et « N lots à masse inconnue » qui filtrent le Stock.
- **D-17:** Vocabulaire de la section 15.9 du plan de design, mot pour mot.

### Claude's Discretion
- Remplacement du lecteur v1 (`lecture.ts`, `lireClasseur`) par un lecteur v2 bâti sur `lireTables`, ou adaptation : au choix du planner, sans régression des garanties (relecture après écriture, intégrité, verrou d'écriture, repli).
- Migration des tests et fixtures v1 vers la fixture v2 (`tests/fixtures/v2/mini-v2.xlsx`, construite par Excel en phase 5) ; les tests v1 qui n'ont plus d'objet sont retirés avec une ligne de justification dans le SUMMARY.
- Correspondance des champs lus sur la fiche CANVA1 (commune, site, sacs, lieu de stockage, masses) vers les colonnes v2, dans le gabarit et le prompt de lecture existants.
- Découpage en plans et vagues.

### Deferred Ideas (OUT OF SCOPE)
- Graphiques (évolution du stock, tests dans le temps) : cycle de visualisation, re-briefé plus tard.
- Écriture de l'app dans les listes (ajout d'une espèce ou d'un site) : hors cycle.
- (Hors phase, phase 7) : enregistrer le tri, clôturer, annuler une clôture, saisir un test, export, restauration de secours, installation sur base v2, socle (gate, DESIGN_REVIEW, audits, publication).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| APP-01 | Lit et écrit le format v2 par nom d'en-tête, écriture chirurgicale et contrôles | §Cartographie (lecteur v2 sur `lireTables`, `ecrireLigne` généralisé par SPEC_V2), §Pattern 1 et 2, pièges 1 à 4 |
| APP-02 | Réception avec masse brute, commune et site, sacs, lieu de stockage ; la photo remplit ces champs | §Lecture photo : le gabarit et le prompt lisent déjà ces champs ; seul le pont `controlerFiche` les jette aujourd'hui. Écriture TabStock + TabTests en une opération (Pattern 2) |
| APP-06 | Mouvement typé ; refus d'une sortie sur lot non Disponible sauf sortie de brut en exception | §Règles de mouvement, Pattern 3 ; `controlerMouvement` à écrire |
| APP-07 | Stock restant et statut calculés depuis masse triée et mouvements ; « stock inconnu » seulement sans aucune masse | `statut.ts` (déjà prouvé par la parité) + vue calculée par lot (Pattern 4) |
| APP-08 | Fiche du lot : statut, masses, mouvements typés, historique des tests | Vue calculée + `construireFiche` v2 + blocs UI (§UI) |
| MVT-01 | Type de mouvement, « porte sur », sortie de brut en exception explicite, correction par ajustement | `valeursV2.ts`, règles de mouvement, colonne `Porte sur` |
| MVT-03 | Chaque mouvement référence l'identifiant du lot | Écriture de l'Identifiant (jamais le numéro seul), index par `cleIdentifiant` |
| GERM-02 | Dernier comptage et dernier test calculés par l'app comme Excel | `dernierTest` + test de parité contre le cache Excel de la fixture (modèle : `tests/migration/parite-fixture.test.ts`) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Tout en français : interface, messages, commentaires, commits `type(scope): sujet`.
- Logique métier dans des modules purs `src/domaine/`, testés sans DOM ; toute donnée entrante validée avant usage (zod).
- Écriture chirurgicale JSZip : jamais de réécriture complète, jamais de bibliothèque qui réécrit le classeur ; `fullCalcOnLoad` forcé ; ni formule, ni mise en forme conditionnelle, ni validation touchées.
- Masses toujours en grammes. Couleurs par variables CSS (garde `scripts/verifier-tokens.mjs`). Garde d'anonymat des listes (empreintes hors dépôt).
- Aucune donnée réelle dans le dépôt public ; les tests utilisent des fixtures fictives (`tests/fixtures/v2/`).
- Gate du profil : `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
- Workflow GSD : toute modification passe par `/gsd:execute-phase` ; ne rien committer ici.
- Isolation : `tests/migration/isolation.test.ts` interdit tout import `migration/` depuis `src/` hors `src/domaine/migration/` (l'app ne peut pas réutiliser `poser`/`lire`/`ligneVide` de la migration).

## Summary

Le format v2 est prêt côté données (phase 5) : trois tableaux de données (`TabStock` 28 colonnes dont 7 calculées, `TabMouvements` 8 colonnes, `TabTests` 7 colonnes), des listes en tableaux, le nom défini `SIRAS_FORMAT` (valeur `"2"`), 5 000 / 10 000 / 5 000 lignes préformatées, cellules vides stylées `<c r s/>` prouvées éditables par JSZip. Les règles de calcul (`statut.ts`) sont prouvées contre Excel (parité 0 écart). Côté app, **tout est câblé v1** : le type `Classeur` (lots, sorties, listes v1) traverse `depot`, `signature`, les stores, `base/enregistrer*`, l'indexeur, les contrôles et toute l'UI. Il n'y a donc pas de petit remplacement de lecteur : c'est un changement de modèle de données qui se propage verticalement.

Trois découvertes conditionnent le découpage. (1) **Le gabarit CANVA1 et le prompt lisent déjà commune, site, sacs, lieu de stockage, masses** : `CHAMPS_SAISIE` les contient et `saisieDepuisLecture` les remplit ; c'est `controlerFiche` qui les jette (« pas de colonne, question 13 ») et l'écran qui les marque « non enregistré dans l'Excel ». Aucun changement de gabarit ni de prompt n'est nécessaire. (2) **La signature des exports est câblée v1** (`signature.ts` appelle `lireClasseur` et sérialise lots/sorties/listes v1) et `depot.demarrer` valide l'annexe par `validerExportSiras` : sans la généraliser, l'app ne démarre pas sur une base v2 (même en dev : `annexeDev` signe la source avec `signerClasseur`, et retombe sur `donnees/prepare/Stock_graines_base_v1.xlsx` s'il existe). Elle doit bouger en phase 6 ; l'export, la restauration et l'installation (UI et scripts de recette) restent phase 7. (3) **La réception écrit deux tableaux** (TabStock plus 0 à 2 lignes de TabTests) : la bonne réponse est une seule opération (un seul zip régénéré, un seul `depot.enregistrer` atomique), pas deux écritures. Aucune des garanties du cycle 1 (relecture, intégrité, verrou, accusé perdu, journal) ne se casse si on généralise `ajouterLigne` à une liste de lignes multi-tables.

Mesure sous Node sur la fixture v2 (5 000 lignes préformatées, feuille Stock de 14,5 Mo de XML décompressé à cause des 7 formules longues par ligne) : ouverture JSZip 79 ms, scan regex des 140 028 cellules 15 ms, régénération du zip 349 ms, `lireTables` des 3 tableaux 469 ms. Les perfs ne sont pas un risque ; une mesure sur la vraie base (2 801 lots, 2 006 mouvements, 2 404 tests) reste à faire par un test local sauté sans données.

**Primary recommendation:** garder les modules v1 intacts comme outillage de migration (la migration et les scripts importent `lireClasseur`, `modele/types`, `colonnes`), construire en additif le socle v2 (modèle zod, lecteur sur `lireTables`, écriture généralisée par SPEC_V2, vue calculée par lot), puis faire une **bascule** unique et cadrée (dépôt, signature, stores, base/, UI minimale) avant les nouveaux écrans.

## Standard Stack

Aucune nouvelle dépendance. Versions de `package.json` (vérifiées dans le dépôt le 2026-12-14, non republiées sur npm pour cette recherche, aucune installation n'est requise).

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| jszip | 3.10.2 | Ouvrir et régénérer le zip OOXML, écriture chirurgicale | Décision de Tanguy ; seul module qui touche JSZip : `src/domaine/xlsx/zip.ts` |
| xlsx (SheetJS CE) | 0.20.3 (tarball CDN) | Lecture seule (`dense: true`, `cellFormula: false`) | Déjà utilisé par `lireClasseur` et `lireTables` ; jamais `XLSX.write` |
| zod | 4.6.7 | Validation de tout ce que la lecture produit | Règle projet |
| zustand | 5.1.0 | Stores | Socle ARTHEMIS |
| lucide-react | 1.87.0 | Icônes de la pastille de statut | `circle-check`, `filter`, `circle-help`, `circle-minus`, `archive` (à vérifier dans la version installée) |
| vitest / @testing-library/react / jsdom / fast-check | 5.1.2 / 16.3.3 / 26.1.0 / 4.11.0 | Tests | Déjà en place |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `lireTables` + projection par `cle` de SPEC_V2 | Réécrire un lecteur v1-like par lettres | Interdit par D-02 ; les lettres dérivent par tableau |
| Une opération multi-tables pour la réception | Deux `ajouterLigne` successifs | Deux écritures donneraient deux versions de base et un état intermédiaire (lot sans son test) en cas de coupure |

**Installation :** aucune.

## Cartographie du code câblé v1 (garde, adapte, remplace)

Légende : **G** = garde tel quel (outillage v1 ou module neutre) ; **A** = adapte (même fichier, contenu v2) ; **R** = remplace par un module v2 neuf, l'ancien est retiré dans la bascule ; **N** = nouveau.

| Module | État v1 vérifié | Décision | Pourquoi |
|--------|-----------------|----------|----------|
| `src/domaine/xlsx/lecture.ts` (`lireClasseur`) | Lit `TabStock`/`TabSorties` par en-têtes v1 (`ENTETES_STOCK`), onglet `Listes` par en-têtes v1, valide par `schemaClasseur`. Exige `ENTETES_FORMULE_STOCK` (Code espèce, Identifiant complet…). | **G** (outillage v1) + **N** `lectureV2.ts` | Importé par `scripts/migration/{migrer,commun,couverture-remarques}.ts`, `scripts/base/rapport-anomalies.ts`, `scripts/recette/*`, `tests/reel/*`, `tests/migration/bout-en-bout.test.ts`. La migration a besoin du lecteur v1 pour lire la source v1 |
| `src/domaine/modele/{types,colonnes,schemas}.ts` | Types `Lot`, `Sortie`, `Classeur`, `ValeurCellule`, listes de lettres figées | **G** (v1) ; `ValeurCellule` est réutilisé par la v2 | `src/domaine/migration/*` importe `Classeur`, `Lot`, `Listes`, `Sortie`, `SerieExcel` de `modele/types` |
| `src/domaine/xlsx/schema.ts` | `lireSchemasTables` (générique, `calculee` détecté par `calculatedColumnFormula` ou `<f>` de la ligne 2) ; `lireSchemas` (v1 : TabStock + TabSorties) | **G** | `lireSchemasTables` est la base de la v2 ; `lireSchemas` ne sert plus qu'au v1 |
| `src/domaine/xlsx/tables.ts` (`lireTables`) | Lit N tableaux ; renvoie aussi les valeurs en cache des colonnes calculées et signale `t="e"` dans `erreurs` | **A** (ajouter une option) | Ajouter `saisieSeulement?: boolean` : ignore les colonnes `calculee` (jamais crues, pas d'erreur remontée pour un `#VALEUR!` en cache, détection de ligne vide sur la seule saisie). Option additive : les tests existants et la migration ne changent pas |
| `src/domaine/xlsx/ecriture.ts` | `ecrireLigne` : listes de lettres figées v1 (`COLONNES_FORMULE_STOCK` = A C K Q R, `COLONNES_SAISIE_*`), accord par lettres, première ligne libre par scan regex des seules colonnes de saisie, contrôle « cellule vide stylée », patchs `avant/apres` | **A** (extraire les primitives) + **N** `ecritureV2.ts` | Primitives réutilisables telles quelles : `nettoyerTexte`, `echapperTexteXml`, `formaterNombre`, `localiserCellule`, `construireCellule`, `annulerPatchs`, `ErreurEcriture`. Le contrat par lettres est à remplacer par un contrat dérivé de SPEC_V2 |
| `src/domaine/xlsx/ajouterLigne.ts` | Écrit 1 ligne dans 1 feuille ; compare les parties (`comparerParties`) : seule la feuille cible peut changer ; relit par `lireClasseur` ; `verifierRelecture` par champs v1 | **R** par `ajouterLignes` (liste de lignes, multi-tables) | Voir Pattern 2 |
| `src/domaine/xlsx/integrite.ts`, `zip.ts`, `fullCalc.ts` | Génériques | **G** | Déjà indépendants du format |
| `src/base/depot.ts` | `chargerDepuis` et `lireVersionInterne` appellent `lireClasseur` ; `demarrer` valide l'annexe par `validerExportSiras` ; toute erreur de lecture = « corruption » → repli sur la version précédente | **A** | Remplacer le lecteur ; **ne pas** traiter l'ancien format comme corruption (voir pièges). Garanties inchangées (verrou, bail, relecture du pointeur, accusé perdu, ménage) |
| `src/base/types.ts` | `BaseChargee.classeur: Classeur`, `VersionLue.classeur: Classeur` | **A** | Type v2 |
| `src/base/erreurs.ts` | Codes `ErreurDepot` | **A** | Ajouter `format_ancien` (message D-09) |
| `src/domaine/base/signature.ts` | `FORMAT_SIGNATURE='1'`, `empreinteContenu` sérialise lots/sorties/listes v1, `signerClasseur`/`validerExportSiras` appellent `lireClasseur` | **A** | Indispensable au démarrage (amorçage) : voir §Signature et annexe de dev |
| `src/domaine/base/annexe.ts`, `src/base/annexe.ts` | Annexe `{format:'siras-base-v1', nom, octets, sha256, b64}` | **G** | Le « v1 » est le format de l'enveloppe JSON, pas du classeur. Ne pas renommer (garde d'installation) |
| `scripts/dev/annexeDev.ts` | Source : env `SIRAS_ANNEXE_SOURCE`, sinon `donnees/prepare/Stock_graines_base_v1.xlsx`, sinon `tests/fixtures/mini-classeur.xlsx` ; signe via `signerClasseur` si non signé | **A** | Repli → `tests/fixtures/v2/mini-v2.xlsx` ; retirer le nom `_base_v1` (sinon la base v1 préparée de la machine de Tanguy remplace silencieusement la fixture et l'app affiche « ancien format ») |
| `src/domaine/fiche/construireFiche.ts` | `FicheLot` (stock v1, sorties, qualité colonnes v1, contrôles) | **R** | Nouveau modèle : statut, masses, mouvements typés, tests |
| `src/domaine/stock/stock.ts` (v1) | `calculerStock` (remarques « Éliminé »…, masse 0) | **R** par `statut.ts` ; supprimable après la bascule si plus aucun import | Seuls l'indexeur, les anomalies v1, `controlerSortie` et `construireFiche` l'importent |
| `src/domaine/recherche/{indexer,rechercher}.ts` | `LigneLot` porte `statut: StatutStock` (v1), `occurrencesNumero`, `sortiesParNumero` | **R** (`indexer`), **A** (`rechercher`, ajouter le filtre de statut) | Index par identifiant, statut en chaîne v2 |
| `src/domaine/anomalies/*` | 11 catégories v1 (masse 0, double mention, année formule civile…) | **G** en outillage v1 + **N** contrôles v2 | `scripts/base/rapport-anomalies.ts` l'utilise. L'app ne doit plus l'appeler. Voir §Contrôles de la fiche |
| `src/domaine/sorties/*` | `controlerSortie` (numéro de lot, poids, destination, `StatutStock` v1), `valeursLigneSortie` (ENTETES_SORTIES), `rectification` (poids négatif + remarque « Annule la sortie du … ») | **R** par `src/domaine/mouvements/*` | Voir Pattern 3. `analyserPoids`/`arrondirCentieme` (saisieSortie.ts) sont à garder ou déplacer |
| `src/domaine/controles/controlerFiche.ts` | Sort des valeurs par en-têtes v1 ; commune+site fusionnés en `Lieu de collecte` (`rapprocherLieu`) ; remarque seule gardée, sacs et lieu de stockage jetés ; comptage et germination en colonnes du Stock | **A** (sortie : une valeur par tableau) | Voir §Lecture photo |
| `src/domaine/controles/{masses,datesFiche,rapprocher,numeroLotFiche}.ts` | Purs, génériques | **G** (une règle de `masses.ts` change : masse triée 0) | `controlerMasses` avertit « triée à 0 = stock inconnu » (sémantique v1) ; en v2 une triée à 0 donne **Épuisé** |
| `src/domaine/controles/types.ts` | `ChampListe = 'espece'|'lieu'|'client'|'collecteur'` ; `ContexteControle.listes: Listes` (v1) ; `ResultatControle.valeurs` | **A** | Ajouter `commune`, `site`, `lieuStockage` (garder `lieu` en lecture pour les fiches stockées) |
| `src/domaine/fiche-papier/{gabarit,promptLecture,schemaLecture}.ts` | Lisent déjà commune, site, nombre_sacs, lieu_stockage, masses | **G** | Voir §Lecture photo |
| `src/domaine/fiche-papier/versSaisie.ts` | Remplit déjà `commune`, `site`, `nombreSacs`, `lieuStockage` | **G** | `lieuStockage` est déjà dans `CHAMPS_TOUJOURS_A_VERIFIER` |
| `src/base/enregistrerFiche.ts` | `ajouterLigne(base.octets,'TabStock', controle.valeurs)` ; journal `{numeroRetenu, especeEcrite, dateReceptionSerie, seqAvant, debuteLe}` ; `lotDuJournal` par numéro+espèce+date ; `ENTETES_STOCK` | **A** | Écriture multi-tables ; journal enrichi de l'identifiant (champ optionnel) ; retrouver le lot par identifiant |
| `src/base/reception.ts` | Schéma zod strict de `FicheReception` ; `rattacherPhoto(numeroLot…)` clé `photos/<segmentLot(numero)>` | **A** | Journal : `identifiant` optionnel ; `horsListe` : accepter `commune`, `site`, `lieuStockage` en plus de `lieu` ; photo par identifiant |
| `src/base/enregistrerSortie.ts` | Sortie + annulation (rectification), accusé perdu par `ligneConforme`, `base_modifiee` relu | **R** par `enregistrerMouvement.ts` (même squelette) | Mêmes garanties, TabMouvements |
| `src/store/baseStore.ts` | `calculer(base)` : `indexerLots` + `detecterAnomalies` ; bienvenue via `app/preferences.bienvenueVue` | **A** | Index v2, contrôles v2 ; bandeau format 2 (D-16) ; état d'erreur `format_ancien` |
| `src/store/receptionStore.ts` | `controler()` passe `classeur.listes` et `lots.map(numeroLot)` | **A** | Listes v2 ; `numerosBase` reste les numéros de lot (la proposition AASSII ignore le code espèce) |
| `src/store/sortiesStore.ts` | Formulaire `{numeroLot, dateIso, poidsTexte, destination, …}`, `preremplirLot(ligne)` | **A** | Ajouter type, sens, motif, brut ; identifiant du lot choisi |
| `src/ui/stock/*` | `ListeLots` (libelleStock), `EtiquetteLot`, `FicheLotVue` (Sorties, Qualité) | **A** + **N** `PastilleStatut`, filtre | Voir §UI |
| `src/ui/sorties/*` | `FormulaireSortie`, `ChampLot`, `HistoriqueSorties`, `BoutonAnnulerSortie` | **A** | Voir §UI |
| `src/ui/reception/EcranValidation.tsx` | `GROUPES` ; `NON_ENREGISTRE` pour sacs et lieu de stockage ; `LISTE_DU_CHAMP` (`site: 'lieu'`) | **A** | Groupes D-15 ; retirer les notes « non enregistré dans l'Excel » |
| `src/ui/reglages/{Secours,VersionsBase}.tsx`, `ui/shell/EtatBase.tsx` | Comptent `classeur.lots`/`classeur.sorties` ; `EtatBase` affiche « Votre base est prête : N lots » | **A minimal** (compilation) ; contenu phase 7 | Remplacer `sorties.length` par mouvements ; bandeau « format 2 » dans `EtatBase` |
| `src/ui/stock/baseDeTest.ts` | Fabrique `Classeur` v1 factice | **R** | Fabrique de base v2 pour les tests UI |

## Architecture Patterns

### Structure recommandée (fichiers nouveaux, noms indicatifs)
```
src/domaine/
├── modele/typesV2.ts, schemasV2.ts      # LotV2, MouvementV2, TestV2, ListesV2, ClasseurV2 + zod
├── xlsx/lectureV2.ts                    # detecterFormat, lireClasseurV2 (sur lireTables)
├── xlsx/cellules.ts                     # primitives extraites de ecriture.ts
├── xlsx/ecritureV2.ts, ajouterLignes.ts # contrat dérivé de SPEC_V2, multi-lignes, multi-tables
├── stock/vueLots.ts                     # LotCalcule : restant, statut, derniers tests, graines
├── mouvements/                          # controlerMouvement, valeurs, rectification, regles par statut
├── controles/controlerFiche.ts          # (adapté) valeurs par tableau
├── fiche/construireFiche.ts             # (remplacé)
└── recherche/indexer.ts                 # (remplacé) + filtre de statut
src/base/enregistrerMouvement.ts         # (remplace enregistrerSortie)
src/ui/stock/PastilleStatut.tsx          # seul composant nouveau (D-10)
```

### Pattern 1 : lecteur v2 bâti sur `lireTables`
**What :** `detecterFormat(zip)` lit `xl/workbook.xml` ; `lireClasseurV2(bytes)` appelle `lireTables(bytes, { tables: [...], saisieSeulement: true })` **une seule fois** (un seul `XLSX.read`), valide les en-têtes par SPEC_V2, projette chaque ligne par `cle` (jamais par en-tête recopié) et valide par zod.
**Faits vérifiés :**
- Le nom défini apparaît dans `workbook.xml` sous la forme `<definedName name="SIRAS_FORMAT">"2"</definedName>` (sans `=`, guillemets littéraux). Tolérer aussi `&quot;2&quot;` et un éventuel `=`. Pas de signature de classeur v1 de ce nom (le v1 n'a aucun `SIRAS_FORMAT` défini ; la propriété `SIRAS_FORMAT` de `docProps/custom.xml` est une autre chose, voir pièges).
- Décision de format : nom présent et `"2"` → v2 ; présent et autre valeur → format inconnu (« app plus ancienne ») ; absent avec `TabSorties` présent → v1 (D-09) ; sinon « pas un classeur SIRAS ».
- Les noms de colonnes de SPEC_V2 sont les en-têtes réels (aucun saut de ligne, contrairement au v1). `lireSchemasTables` marque `calculee` par `calculatedColumnFormula` ; vérifié sur la fixture : TabStock calculées = Restant trié, Statut, Dernier comptage, Graines par gramme, Dernier test de germination, Taux de germination, Graines disponibles.
- `_xlfn.AGGREGATE` : la lecture ne parse pas les formules (`cellFormula: false`), donc rien à accepter côté lecture ; la fixture contient bien `_xlfn.AGGREGATE` dans `calculatedColumnFormula`. Ne pas comparer le texte des formules en dur ; si on veut une garde d'intégrité, comparer **les noms et rôles de colonnes** à SPEC_V2 (comme `contrat-v2.test.ts`).
- Contrôle d'accord (remplace `verifierAccordColonnes` par lettres) : pour chaque tableau cible, la suite des en-têtes et des rôles `calculee` du fichier doit égaler celle de SPEC_V2 ; sinon `ErreurEcriture('desaccord_colonnes')` en écriture et `ErreurLecture('entete_manquante')` en lecture.
- Les valeurs en cache des colonnes calculées ne sont jamais lues (option `saisieSeulement`). Résultat attendu : l'app recalcule via `statut.ts`.
- Détection de la première ligne libre : max des `ligne` portant une saisie + 1 (comme v1), `null` si > `derniereLigne`.
**Piège de validation :** une ligne de Stock à identifiant vide mais autres cellules remplies (saisie manuelle dans Excel) doit être refusée avec la ligne (`donnee_invalide`), comme le v1 le fait pour `numeroLot`. À l'inverse, **`Identifiant` vide est légal dans `TabMouvements`** (sorties orphelines ou ambiguës de la migration : 2 dans la base réelle).

### Pattern 2 : écriture multi-tables en une opération
**What :** `ajouterLignes(bytes, lignes: { table; valeurs }[])` ouvre le zip une fois, calcule **tous** les remplacements (contrôle complet de toutes les feuilles avant toute modification), régénère une fois, vérifie l'intégrité (`modifiees ⊆ chemins des feuilles cibles`, aucune partie ajoutée ni manquante), relit et vérifie chaque ligne écrite. Un seul `depot.enregistrer` derrière : atomique par construction (rien n'est écrit si TabTests est plein).
**Détails à fixer :**
- Plusieurs lignes dans une même feuille (jusqu'à 2 tests : comptage et germination) : cible = première ligne libre `n`, puis `n+1`.
- Contrat de table dérivé de SPEC_V2 (`tableV2(nom)`, `colonnesSaisie`) : une clé = un en-tête de saisie ; refus `colonne_formule` / `colonne_inconnue` ; **type imposé par le format de la colonne** (`texte` → `texte`, `entier`/`decimal`/`pourcentage` → `nombre`, `date` → `date`). Cela généralise la garde v1 « le numéro de lot toujours en texte » à `Identifiant`, `Numéro de lot`, etc. (un identifiant numérique en cellule numérique casserait SUMIFS).
- Première ligne libre : scan des seules colonnes de saisie (toutes, pas une lettre) ; pour TabMouvements, une ligne d'orpheline (Identifiant vide mais Date/Type/Masse remplis) compte comme occupée.
- Le zip régénéré ne doit différer que sur les feuilles cibles : le prototype de phase 5 le prouve pour 1 feuille ; pour 2 feuilles la propriété est la même (`comparerParties`).
- Relecture : `verifierRelecture` v2 compare chaque champ écrit (texte normalisé en fin de ligne, nombre à 1e-9, date exacte) à la ligne relue par `lireClasseurV2`.
- `fullCalcOnLoad` : déjà posé à l'amorçage (`assurerFullCalc`) ; les cellules calculées de la ligne écrite gardent leur cache vide jusqu'à l'ouverture dans Excel (comportement prouvé par `ecriture-fixture.test.ts`).
**Réception :** valeurs TabStock (Identifiant, Numéro de lot, Espèce, Date de réception, Commune, Site, Client, Collecteur, Masse brute, Masse triée si renseignée, Nombre de sacs, Lieu de stockage, Remarques) + 0 à 2 lignes TabTests : `comptage` (Date si lue, Graines par gramme, Source) et `germination` (Date si lue, Taux en fraction, Source). Source : texte constant `fiche de réception` (la migration écrit `colonnes v1` et `remarque v1`).

### Pattern 3 : mouvement typé
- Colonnes écrites (SPEC_V2) : Identifiant (texte), Date, Type de mouvement (valeur exacte de `TYPES_MOUVEMENT`), Porte sur (`trié` par défaut, `brut` en exception), Masse (g) (positive = sort, négative = entre), Destination / Chantier, Remarques. `Numéro de lot v1` n'est jamais écrit par l'app.
- Le formulaire n'offre pas `fusion sortie` ni `fusion entrée` (D-06, §15.6).
- Règles par statut (statut calculé par `calculerStatutV2` sur les données relues, jamais par l'écran) :
  - Disponible : tout type de mouvement trié permis ; masse positive ≤ restant, bloquant avec le restant affiché (§15.7).
  - À trier : refus « Ce lot n'est pas encore trié : enregistrez le tri, ou cochez Sortie de brut » ; avec la case, mouvement `Porte sur = brut`.
  - Masse inconnue, Épuisé, clôturé : refus parlant (« Ce lot est clôturé (Éliminé) : aucune sortie possible »).
  - Identifiant en double dans le Stock : refus (le restant est indéterminé).
- Ajustement d'inventaire : Sens « en moins » → masse positive, « en plus » → masse négative ; motif obligatoire.
- Destination : obligatoire pour sortie chantier, semis pépinière, vente (rapprochement `rapprocher` sur `Liste_Destinations`, confirmation hors liste comme au cycle 1).
- Motif (ajustement, élimination) : TabMouvements n'a **pas** de colonne motif ; la migration écrit `reprise historique` dans `Remarques`. Convention recommandée : le motif est le début de `Remarques` (`Motif`, puis ` — remarque` éventuelle). Pour une élimination, proposer `Liste_Motifs` (Graines immatures, Graines parasitées, Éliminé à l'inventaire, Autre).
- Garanties de `enregistrerSortie` à reprendre telles quelles : refus en repli (`base_en_repli`) ; `assurerBaseAJour` avant écriture ; `base_modifiee` avec base relue jointe ; `verrou_occupe` ; accusé perdu (`issue_inconnue`) résolu par la **relecture** : `relu.seq > base.seq` et ligne relue conforme (`ligneConforme` v2), sinon issue incertaine qui bloque la saisie jusqu'à relecture (04.5 D-10, abonnement `relectures`). Pas de journal db pour les mouvements.

### Pattern 4 : vue calculée par lot (cœur de APP-07, APP-08, GERM-02)
Une fonction pure `calculerVue(classeur: ClasseurV2)` : indexe mouvements et tests par `cleIdentifiant` (`indexerParIdentifiant`), puis pour chaque lot : `restantG = calculerRestantV2(masseTriee, mouvementsDuLot)`, `statut = calculerStatutV2({...})`, `dernierComptage = dernierTest(testsDuLot,'comptage')`, `dernierTest = dernierTest(...,'germination')`, `graines = grainesDisponibles(restantG, gpg)`, et les listes triées de mouvements et de tests pour la fiche. Produit aussi les compteurs par statut (D-16 : « N lots à trier », « N lots à masse inconnue ») et les doublons d'identifiant. **Test de parité obligatoire** : comparer cette vue au cache Excel de la fixture sur les 29 lots (modèle exact : `tests/migration/parite-fixture.test.ts`) pour restant, statut, derniers tests, graines.
Précision utile : `calculerRestantV2` ne somme que `porteSur === 'trié'` (insensible à la casse) ; les mouvements `brut` ne diminuent pas le restant trié. La fiche d'un lot À trier peut afficher « sorti du brut : X g » calculé côté app (la masse brute n'est jamais réécrite).

### Anti-Patterns à éviter
- Lire les valeurs en cache des colonnes calculées (D-03) : même pour « juste afficher le statut ».
- Écrire par lettres (`B`, `D`…) : les lettres v2 ne sont plus celles du v1.
- Deux `depot.enregistrer` pour une réception.
- Traiter un classeur v1 comme « corrompu » dans `depot.chargerDepuis` (déclenche un repli absurde vers des versions toutes v1, puis `base_introuvable` avec le mauvais message).
- Importer quoi que ce soit de `src/domaine/migration/` dans l'app (test d'isolation).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Calcul du restant, statut, derniers tests, graines | Une seconde implémentation | `src/domaine/stock/statut.ts` (`calculerRestantV2`, `calculerStatutV2`, `dernierTest`, `grainesDisponibles`, `arrondir3`) | Parité prouvée contre Excel (26 cas de `verite.json`) ; arrondi loin de zéro |
| Construction et contrôle d'un identifiant | `code + '-' + numero` à la main | `construireIdentifiant`, `verifierIdentifiant`, `cleIdentifiant`, `indexerParIdentifiant` (`identifiant.ts`) | `* ? ~ < > =` sont interprétés par SUMIFS ; longueur max 64 ; comparaison sans casse sans rognage |
| Lecture d'un tableau | Un parseur XML ou une lecture par lettres | `lireSchemasTables` + `lireTables` | Déjà prouvés (14,5 Mo de feuille lus en 0,5 s) |
| Noms de colonnes, rôles, formats | Constantes dupliquées | `SPEC_V2` (`tableV2`, `colonnesSaisie`) | Source unique (D-02) ; le constructeur Excel et le contrat de test la lisent aussi |
| Valeurs fixes (types, porte sur, clôtures, motifs, types de test) | Chaînes en dur | `valeursV2.ts` | Libellés exacts des listes du classeur (D-04, D-17) |
| Écriture XML d'une cellule | Une sérialisation DOM | `construireCellule`, `echapperTexteXml`, `formaterNombre` (à extraire de `ecriture.ts`) | Échappement `_xHHHH_`, caractères XML interdits, jamais d'exponentielle |
| Rapprochement avec une liste | Une comparaison de chaînes | `preparerListe` + `rapprocher` | Déjà éprouvé ; `rapprocherLieu` devient inutile (commune et site séparés) |
| Verrou, accusé perdu, repli, versions | Un nouveau protocole | `depot.ts` et `baseStore` existants | Aucune de ces garanties ne dépend du format du classeur |

**Key insight :** la phase 5 a livré tout le « quoi » (spécification, règles, fixture, parité) ; la phase 6 est du câblage. Chaque fois qu'une règle semble manquer, elle est dans `statut.ts`, `identifiant.ts`, `valeursV2.ts` ou SPEC_V2.

## Lecture photo : correspondance des champs

Le gabarit (`NOMS_CHAMPS_PAPIER`), le prompt (`promptLecture.ts`) et `saisieDepuisLecture` couvrent déjà les 18 champs. **Aucun changement de gabarit, de prompt ni de schéma de lecture n'est requis** (vérifié ; ne pas toucher : le calage sur les vraies fiches est un item différé 03-D1).

| Champ papier (`NomChampPapier`) | Champ de saisie | Colonne v2 | Remarque |
|---|---|---|---|
| `espece` | `espece` | TabStock `Espèce` (liste `TabEspeces[Espèce]`) | Le code de `TabEspeces[Code]` sert à l'identifiant |
| `numero_lot` | `numeroLot` | TabStock `Numéro de lot` | Proposition AASSII inchangée |
| (calculé) | : | TabStock `Identifiant` | `construireIdentifiant(code, numero)` ; code absent → `INCONNU` (comme la migration) ; doublon d'identifiant refusé |
| `date_reception` | `dateReception` | `Date de réception` | |
| `client` | `client` | `Client` | |
| `commune` | `commune` | `Commune` (liste `TabCommunes`) | Plus de `rapprocherLieu` ni de « Commune (site) » |
| `site` | `site` | `Site` (liste `TabSites[Site]`) | Rapprocher indépendamment de la commune (les validations Excel du Stock sont indépendantes) |
| `collecteur` | `collecteur` | `Collecteur` | |
| `masse_brute` (+ `_unite`) | `masseBrute` | `Masse brute (g)` | grammes |
| `masse_triee` (+ `_unite`) | `masseTriee` | `Masse triée (g)` | facultative ; vide → statut À trier |
| `nombre_sacs` | `nombreSacs` | `Nombre de sacs` (entier) | Nouveau : entier positif, sinon erreur bloquante |
| `lieu_stockage` | `lieuStockage` | `Lieu de stockage` (liste `TabLieuxStockage`) | Déjà « toujours à vérifier » |
| `remarques` | `remarques` | `Remarques` | |
| `date_comptage` + `resultat_comptage` | `dateComptage`, `grainesParGramme` | TabTests ligne `comptage` (Date, Graines par gramme) | Une ligne seulement si une mesure existe |
| `date_germination` + `resultat_germination` | `dateGermination`, `tauxGermination` | TabTests ligne `germination` (Date, Taux en fraction) | `analyserTaux` existant (fraction 0 à 1) |

Colonnes jamais renseignées par la fiche : Second client ou programme, Date de tri, Ancien numéro, colonnes de clôture. **Date de tri** : ne pas l'inventer quand une masse triée est saisie à la réception (la laisser vide) ; à confirmer (Open Question 3).
Changement de règle de masse à décider : `analyserMasse` accepte une masse triée à 0 avec un avertissement « stock inconnu » (sémantique v1). En v2 une masse triée à 0 rend le lot **Épuisé**. Recommandation : traiter 0 comme erreur bloquante pour la masse triée (« Laissez vide si le lot n'est pas encore trié ») ; la masse brute à 0 reste refusée.
`FicheReception` stockées en db : `schemaSaisie.horsListe` est un enum strict (`espece|lieu|client|collecteur`) et `schemaFicheReception` est `strictObject` : étendre l'enum (`commune`, `site`, `lieuStockage`, garder `lieu`) et ajouter `identifiant` au journal comme champ **optionnel**, pour ne pas invalider des fiches déjà en file.

## Signature des exports et annexe de dev

État vérifié : `validerExportSiras` (appelé par `depot.demarrer` sur l'annexe et par `depot.restaurer`) ouvre le zip, appelle `lireClasseur`, exige `docProps/custom.xml` avec `SIRAS_APP=siras-seed`, `SIRAS_FORMAT === '1'`, et compare `SIRAS_EMPREINTE` à `empreinteContenu(classeur)` (sérialisation JSON des lots, sorties et listes v1). La fixture `mini-v2.xlsx` n'est **pas signée** (pas de `custom.xml`, vérifié).

À faire en phase 6 (minimum pour démarrer sur du v2) :
1. `signature.ts` : `lireClasseur` → `lireClasseurV2` ; `empreinteContenu` sur le modèle v2 (lots, mouvements, tests, listes éditables : valeurs de saisie, arrondi `toPrecision(12)` comme aujourd'hui) ; `FORMAT_SIGNATURE = '2'` (un export signé « 1 » est alors refusé par `format_inconnu`, ce qui est voulu : un v1 ne doit pas servir de secours) ; `ResumeExport` : `lots`, `mouvements` au lieu de `sorties`. `signerClasseur` reste générique (docProps, `[Content_Types]`, rels, `fullCalcOnLoad`) ; son contrôle « seules 4 parties changent » doit rester.
2. `annexeDev.ts` : repli `tests/fixtures/v2/mini-v2.xlsx` ; source préférée `SIRAS_ANNEXE_SOURCE` puis un nom v2 sous `donnees/prepare/` (le nom v1 est retiré). Le test `annexeDev.test.ts` passe sur la fixture v2.
3. Collision de nom à connaître : la propriété personnalisée `SIRAS_FORMAT` (version du **format de signature**) et le **nom défini** `SIRAS_FORMAT` (version du **format du classeur**, valeur `"2"`) coexistent dans le même fichier sans se gêner (parties différentes : `docProps/custom.xml` vs `xl/workbook.xml`). Les regex de `lireSignature` visent `custom.xml` seulement. Ne pas les confondre dans les tests ; un commentaire suffit.
4. Pour `PLAT-03` (amorçage) : l'annexe de livraison doit être un classeur v2 **signé**. La signature d'une base issue de la migration (non signée, construite par Excel) passe par `preparerExport`/`signerClasseur` : cette étape et les scripts `scripts/recette/produire-base-livraison.ts`, `produire-export-signe.ts`, `verifier-export.ts`, `produire-classeur-recette.ts` relèvent de la phase 7 (APP-09), mais ils importent `signature.ts` et `lireClasseur` : leurs tests (`scripts/recette/*.test.ts`, `tests/installation/preparer-annexe.test.ts`) doivent être **vérifiés** en fin de phase 6 (ceux qui dépendent du v1 sont retirés avec justification ou marqués phase 7).
5. Hors phase 6 : texte et UI d'export, de restauration et d'installation ; vérification COM de la signature sur un fichier v2 réel (`tests/reel/signature-excel.test.ts`, recette humaine).

`depot.ts` : le « repli sur corruption » s'appuie sur `try { lireClasseur } catch { continue }`. Avec le lecteur v2 il faut distinguer : `ErreurLecture` de code `format_ancien` (ou `format_inconnu`) → **ne pas continuer** ; lever `ErreurDepot('format_ancien')` (message D-09) immédiatement, car toutes les versions précédentes seraient v1 aussi. Les autres erreurs de lecture gardent la sémantique « corruption → version précédente ».

## Common Pitfalls

### Pitfall 1 : `ecrireLigne` accepte l'écriture dans une colonne calculée v2
**What goes wrong :** `verifierAccordColonnes` compare les lettres de formule à `A C K Q R` ; en v2 les formules sont en V à AB. Un contrat par lettres refuserait tout, un contrat laxiste laisserait écrire dans `Statut`.
**How to avoid :** contrat dérivé de SPEC_V2 (noms, rôles) ; test : toute clé calculée de SPEC_V2 est refusée (`colonne_formule`).
**Warning signs :** une écriture « réussie » qui change une cellule contenant `<f>`.

### Pitfall 2 : base v1 prise pour une base corrompue
**What goes wrong :** repli sur les versions précédentes, puis `base_introuvable` (« Votre base est introuvable. ») au lieu du message D-09.
**How to avoid :** `detecterFormat` avant toute lecture de tableaux ; code d'erreur dédié non rejoué comme corruption ; test dédié avec `mini-classeur.xlsx` (v1) : message exact, aucune écriture.

### Pitfall 3 : signature v1 sur classeur v2 (ou inverse)
**What goes wrong :** `depot.demarrer` valide l'annexe par `validerExportSiras` : lecture v1 d'un v2 → `pas_un_classeur` → `annexe_illisible` (« fichier abîmé »). L'app ne démarre pas, y compris en dev.
**How to avoid :** voir §Signature. Test : `construireAnnexeDev(mini-v2)` décodable et `validerExportSiras` ok ; un export signé « 1 » refusé.

### Pitfall 4 : identifiant sans casse, sans rognage
**What goes wrong :** deux identifiants qui ne diffèrent que par la casse sont **le même lot pour Excel** (`=` et SUMIFS sans casse) ; un espace de bord ne s'y rogne pas.
**How to avoid :** toute comparaison par `cleIdentifiant` ; refuser à la réception un identifiant déjà présent (sans casse) ; `verifierIdentifiant` avant écriture ; détecter les doublons dans la base lue et refuser tout mouvement dessus. Le Stock réel contient des lots à suffixe `-B`, `-C` (9 doublons d'identifiant traités par la migration) : le numéro de lot, lui, peut rester en double ; **ne plus s'en servir comme clé** (`occurrencesNumero` v1 disparaît de la logique de mouvement).

### Pitfall 5 : masse triée à 0 et masse brute vide
**What goes wrong :** « stock inconnu » v1 (masse triée 0) devient **Épuisé** en v2. Une réception avec triée à 0 créerait un lot épuisé.
**How to avoid :** règle de saisie (voir §Lecture photo) ; tests de la cascade de statut sur les 4 cas (rien, brute seule, triée, triée à 0).

### Pitfall 6 : valeurs en cache
**What goes wrong :** `lireTables` renvoie le cache des calculées : vide pour les lignes que l'app vient d'écrire, ancien après un mouvement, `#VALEUR!` possibles.
**How to avoid :** option `saisieSeulement` ; la vue calculée est la seule source du statut et du restant ; test : après écriture d'un mouvement, le restant relu par l'app diffère du cache (qui reste vide) et vaut la valeur attendue.

### Pitfall 7 : sortie de brut mal comptée
**What goes wrong :** un mouvement `brut` n'entre pas dans `calculerRestantV2` (correct), mais l'écran peut laisser sortir plus que la masse brute.
**How to avoid :** plafond de la sortie de brut = masse brute − somme des mouvements `brut` du lot (calcul côté app) ; à confirmer (Open Question 4).

### Pitfall 8 : orphelines et mouvements sans lot
**What goes wrong :** les 2 sorties ambiguës de la base réelle ont un Identifiant vide ; l'historique « Derniers mouvements » doit les montrer sans lot cliquable ; elles **ne comptent pas** dans le restant (SUMIFS). Un mouvement dont l'identifiant ne correspond à aucun lot est une anomalie à signaler (contrôle), pas un plantage.
**How to avoid :** `LigneMouvement.lot` nullable dans la vue ; libellé « Mouvement historique non rattaché » avec ⚠ (§15.7) ; rattachement visuel à la fiche d'un lot possible par `Numéro de lot v1`, sans l'ajouter au restant.

### Pitfall 9 : photo de la fiche d'origine clé par numéro
**What goes wrong :** `photos/<segmentLot(numero)>` : avec des numéros en double, deux lots se partagent la photo.
**How to avoid :** clé par **identifiant** pour les nouvelles réceptions (`PhotoLot` reçoit l'identifiant). Les lots migrés n'ont pas de photo (déjà « Pas de photo pour ce lot (saisi avant l'app) »). Pas de migration de clés à prévoir pour l'utilisatrice (installation directe en v2) ; le compte de test de Tanguy (v0.1.0) reste sur l'ancien format jusqu'à la phase 7.

### Pitfall 10 : build rouge pendant la bascule
**What goes wrong :** `BaseChargee.classeur` traverse base, stores, UI et ~30 fichiers de tests : changer le type casse partout en même temps.
**How to avoid :** voir §Découpage : socle v2 **additif** d'abord (suite verte), puis une bascule en un plan cadré dont les tests sont réécrits dans le même plan.

### Pitfall 11 : regex et heredoc
**What goes wrong :** CLAUDE.md : un `\d` perdu dans un heredoc. **How to avoid :** `[0-9]` partout (convention du dépôt) ; écrire les fichiers avec l'outil Write.

## Code Examples

### Détection du format (D-02, D-09)
```typescript
// Source : fixture tests/fixtures/v2/mini-v2.xlsx (xl/workbook.xml), vérifié le 2026-12-14
// <definedName name="SIRAS_FORMAT">"2"</definedName>
export type FormatClasseur = 'v2' | 'v1' | 'inconnu';

export function detecterFormat(zip: ZipClasseur): FormatClasseur {
  const wb = lireTexte(zip, 'xl/workbook.xml');
  const m = /<definedName\b[^>]*\bname="SIRAS_FORMAT"[^>]*>([^<]*)<\/definedName>/.exec(wb);
  if (m !== null) {
    const valeur = (m[1] ?? '').replace(/&quot;/g, '"').replace(/^=/, '').replace(/"/g, '').trim();
    return valeur === '2' ? 'v2' : 'inconnu';
  }
  return lireSchemasTables(zip).some((t) => t.nom === 'TabSorties') ? 'v1' : 'inconnu';
}
```

### Projection d'une ligne par `cle` de SPEC_V2
```typescript
const colonnes = tableV2('TabStock').colonnes;       // cle -> entete
const val = (l: LigneLue, cle: string) => l.valeurs[colonnes.find(c => c.cle === cle)!.entete] ?? null;
// masseTrieeG: nombre | null ; identifiant: texte ; clotureAnnulee: serie | null
```

### Règles de stock (existantes, à réutiliser telles quelles)
```typescript
// Source : src/domaine/stock/statut.ts (phase 5, parité Excel prouvée)
const restantG = calculerRestantV2(lot.masseTrieeG, mouvementsDuLot);
const statut = calculerStatutV2({ masseBruteG, masseTrieeG, cloture, clotureAnnulee, restantG });
const comptage = dernierTest(testsDuLot, 'comptage');        // { date, valeur } | null
const graines = grainesDisponibles(restantG, comptage?.valeur ?? null);
```

### Écriture multi-tables (forme cible)
```typescript
// ajouterLignes : un seul zip, une seule régénération, intégrité = feuilles cibles seulement
const r = await ajouterLignes(base.octets, [
  { table: 'TabStock', valeurs: valeursStock },                 // Identifiant, Numéro de lot, Espèce, ...
  ...lignesTests.map((valeurs) => ({ table: 'TabTests' as const, valeurs })),
]);
// r.bytes, r.lignes: { TabStock: 2803, TabTests: [2405, 2406] }
await depot.enregistrer(r.bytes, { seqCharge: base.seq, origine: 'ecriture' });
```

## UI : points qui conditionnent les plans

- **Pastille de statut** (`PastilleStatut.tsx`) : mot + icône Lucide (`circle-check`, `filter`, `circle-help`, `circle-minus`, `archive`) + tokens `--ok`, `--a-verifier`, `--erreur`, `--texte-doux` ; `verifier-tokens.mjs` doit rester vert. Vérifier que ces cinq icônes existent dans `lucide-react@1.87.0` avant d'écrire les tests (non vérifié ici).
- **Tampon statique** sur `EtiquetteLot` : réutiliser la mécanique du tampon « AJOUTÉ » (section 9 du plan de design, composant à repérer dans `src/ui/reception/*` ou CSS) ; `EtiquetteLot` gagne une prop `statut` ; variante `fantome` de la validation : tampon `À TRIER` tant que la masse triée est vide.
- **Filtre de statut** : état partagé entre `EtatBase` (liens D-16) et `EcranStock` (puce « Statut : tous ▾ ») : ajouter `filtreStatut` à `uiStore` (pas dans l'URL, ou `#stock?statut=...` si le planner veut le lien profond) ; `rechercher` accepte un filtre. Vide : « Aucun lot À trier » + « Effacer le filtre » (§15.7).
- **Fiche du lot** : `FicheLotVue` est un seul composant de 200 lignes ; le découper en blocs (Stock, Mouvements, Tests, Contrôles, Fiche d'origine). **Menu « Autres actions » (D-13)** : en phase 6 aucun geste de phase 7 n'existe ; recommandation : afficher uniquement ce qui fonctionne (« Enregistrer une sortie » pour Disponible, « Sortie de brut… » pour À trier qui ouvre Sorties avec la case cochée, « Corriger la masse » qui ouvre Sorties en type Ajustement) et **omettre** Enregistrer le tri, Saisir un test, Clôturer, Annuler la clôture (absents, pas désactivés) ; à trancher au plan (Open Question 5). Un lot À trier ou Masse inconnue n'a donc pas d'action principale en phase 6 : texte explicatif sans bouton mort.
- **Mouvements** : trois dernières lignes puis « Voir tout (n) » ; signe : masse positive affichée `− 250 g`, négative `+ 92 g`, mention « brut » si `Porte sur = brut`.
- **Annulation d'une sortie (cycle 1)** : `BoutonAnnulerSortie` et la logique de rectification (ligne de poids négatif + remarque « Annule la sortie du jj/mm/aaaa ») n'apparaissent pas dans le plan de design §15. Voir Open Question 2.
- **Hash et navigation** : `#stock/l<ligne>` et `#sorties/l<ligne>` adressent par **ligne Excel**, stable (les lignes ne font que s'ajouter) : à conserver.
- **Compteur de lots** (`CompteurLots`) lit `index.lignes.length` : conserver ce nom côté index v2.
- **Bandeau D-16** : étendre le mécanisme `bienvenue` (clé `app/preferences.bienvenueVue`) ; une base v2 jamais vue → « Votre base est au format 2 : N lots » + deux liens ; une clé distincte (`formatV2Vu`) évite de supprimer le bandeau cycle 1 pour un compte existant.

## Contrôles de la fiche (remplace `detecterAnomalies` côté app)

`detecterAnomalies` v1 est dominé par des catégories sans objet en v2 (`masse_triee_zero`, `masse_triee_vide` = désormais des statuts ; `double_mention` ; `annee_formule_civile`). Recommandation : module neuf `controlesLot` (pur) qui garde ce qui reste vrai et utile : identifiant en double, numéro hors format AASSII, espèce vide ou hors liste, commune ou site hors liste, client combiné ou casse différente, restant négatif (« À vérifier : mouvements supérieurs à la masse triée »), mouvement dont l'identifiant ne désigne aucun lot, masse brute inférieure à la masse triée. Le v1 reste en outillage (`scripts/base/rapport-anomalies.ts`). Le rapport d'anomalies v2 de la migration (852 anomalies sur la base réelle) est un livrable de la phase 5, pas de l'app.

## State of the Art

| Old Approach (v1) | Current Approach (v2) | Impact |
|--------------|------------------|--------|
| Lieu de collecte en une colonne, `rapprocherLieu` | Commune et Site séparés, deux listes | `controlerFiche` plus simple, deux rapprochements |
| Numéro de lot = clé (colonne B, formule A C pour « Identifiant complet ») | `Identifiant` en saisie figée, clé de tout | MVT-03 ; doublons de numéro admis, doublons d'identifiant refusés |
| Stock = masse triée − Σ sorties, « stock inconnu » si masse 0 | Restant = triée − Σ mouvements `trié` ; statut calculé en 4 valeurs + 4 clôtures | Plus de lecture de Remarques pour le stock |
| Qualité en colonnes du Stock | Historique `TabTests`, dernier test calculé | Réception écrit aussi TabTests |
| Annulation par rectification (poids négatif) | À décider (Open Question 2) | |

**Deprecated/outdated :** `ENTETES_STOCK`/`ENTETES_SORTIES`, `COLONNES_*` par lettres, `calculerStock` v1, `rapprocherLieu`, `occurrencesNumero` comme garde : utilisés seulement par l'outillage v1 après la bascule.

## Tests : caducité et stratégie (suite verte pendant la transition)

nyquist_validation est `false` dans `.planning/config.json` : pas de section « Validation Architecture » ; voici néanmoins la stratégie que le planner doit inscrire.

**Fixtures v2 disponibles :** `tests/fixtures/v2/mini-v2.xlsx` (29 lots couvrant tous les statuts de `verite.json`, 16 mouvements, 13 tests, 5 000 / 10 000 / 5 000 lignes préformatées, 1,1 Mo, construite par Excel, **non signée**), `plan-mini-v2.json`, `decisions-mini.json`, `scripts/migration/plan-synthetique.ts` (régénération par `construire-v2.ps1`, nécessite Excel : hors boucle de tests). Pour les tests d'écriture dont l'état initial doit varier, **modifier la fixture en mémoire** (comme `ecriture-fixture.test.ts` : remplacement de `<c r s/>`) plutôt que d'en régénérer ; un utilitaire de test `fabriquerBaseV2(lots, mouvements, tests)` écrivant par le même mécanisme évite de multiplier les fichiers binaires.
**v1 conservé (migration) :** `tests/fixtures/mini-classeur.xlsx`, `lecture.test.ts`, `schema.test.ts`, `tables.test.ts`, `zip.test.ts`, `tests/migration/*`, `tests/reel/*` (sautés sans données).

| Famille | Fichiers | Sort | Justification (une ligne pour le SUMMARY) |
|---|---|---|---|
| Écriture v1 | `ecriture.test.ts`, `ecriture.proprietes.test.ts`, `ajouterLigne.test.ts` | Réécrits sur v2 (mêmes propriétés : octets identiques hors patch, refus cellule non vide / colonne calculée / lignes épuisées / occurrences multiples ; fast-check conservé) | Le contrat par lettres v1 disparaît |
| Dépôt | `depot.{demarrer,enregistrer,concurrence,cache}.test.ts`, `deuxAppareils.test.ts`, `VersionsBase.depot.test.ts` | Adaptés : même scénarios, base v2 signée par le test (`signerClasseur(mini-v2)`) | Les scénarios (verrou, repli, cache) sont indépendants du format ; seule la source change |
| Signature / annexe | `signature.test.ts`, `annexeDev.test.ts`, `tests/installation/preparer-annexe.test.ts` | Adaptés v2 ; ajouter : export « 1 » refusé | Voir §Signature |
| Réception | `enregistrerFiche.test.ts`, `receptionStore.test.ts`, `controlerFiche.test.ts`, `versSaisie.test.ts`, `ChampFiche`/`EcranValidation`/`EcranReception` tests | Adaptés ; nouveaux cas : sacs, lieu de stockage, commune/site, masses, 2 lignes TabTests, atomicité (TabTests plein → rien écrit), accusé perdu | |
| Sorties | `controlerSortie.test.ts`, `rectification.test.ts`, `saisieSortie.test.ts`, `enregistrerSortie.test.ts`, `sortiesStore.test.ts`, `EcranSorties`/`HistoriqueSorties` tests | Remplacés par `mouvements/*` ; `saisieSortie.test.ts` gardé si `analyserPoids` reste | Objet changé |
| Stock v1 | `stock.test.ts`, `recherche.test.ts`, `construireFiche.test.ts`, `detecterAnomalies.test.ts`, `formats.test.ts` | `stock.test.ts` retiré avec `stock.ts` (aucun import restant) ; `recherche`/`construireFiche` réécrits ; `detecterAnomalies` et `formats` gardés (outillage v1) | |
| UI Stock | `EcranStock.test.tsx`, `FicheLotVue.test.tsx`, `baseDeTest.ts` | Réécrits sur fabrique v2 | |
| Réglages | `Secours.test.tsx`, `VersionsBase.test.tsx`, `EcranExport.test.tsx` | Adaptés au strict nécessaire (comptes de lots/mouvements) ; contenu phase 7 | |
| Nouveaux | parité vue/Excel, `detecterFormat`, lecture v2 (fixture, erreurs, v1 refusé), garde d'isolation v1 (aucun import de `xlsx/lecture` ni `modele/types` v1 depuis `src/ui`, `src/store`, `src/base`) | À créer | |
| `tests/reel` | `lecture-v2-reelle` (comptes 2 801 / 2 006 / 2 404, durée de lecture) | Nouveau, **sauté sans données** | Ne lit rien sous `donnees/` ici ; à lancer par Tanguy |

**Commande rapide :** `npx vitest run <fichier>` (par plan) ; **complète :** `npm test` ; gate de fin de plan structurant : `npm run typecheck && npm run lint`.
**Sauts et retraits :** SOC-02 exige qu'aucun test ne soit retiré ou ignoré sans décision datée dans `.arthemis/events.jsonl` (phase 7) : consigner chaque retrait dans le SUMMARY dès la phase 6, avec la justification d'une ligne.

## Découpage recommandé en plans et vagues

Principe : domaine pur avant stores avant écrans ; tout ce qui précède la bascule est **additif** (nouveaux fichiers, suite verte à chaque plan) ; la bascule est l'unique zone où le build peut vaciller.

| Vague | Plan | Contenu | Exigences |
|---|---|---|---|
| 1 | 06-01 Socle de lecture v2 | `typesV2`/`schemasV2` zod ; option `saisieSeulement` de `lireTables` ; `detecterFormat` ; `lireClasseurV2` (erreurs : `format_ancien`, `entete_manquante`, `donnee_invalide`) ; extraction de `cellules.ts` (primitives, sans changement de comportement) ; tests sur mini-v2 et mini-classeur (v1 refusé) | APP-01 (lecture), D-09 |
| 2 | 06-02 Vue calculée et recherche | `calculerVue`, index par identifiant, compteurs par statut, `rechercher` + filtre, contrôles de lot v2, test de parité contre le cache Excel de la fixture | APP-07, GERM-02, APP-08 (données) |
| 2 | 06-03 Écriture v2 | `ecritureV2` (contrat SPEC_V2, types par format), `ajouterLignes` multi-lignes multi-tables, intégrité, relecture ; propriétés fast-check ; atomicité | APP-01 (écriture) |
| 3 | 06-04 Règles de mouvement et réception (domaine) | `mouvements/*` (types, porte sur, sens, motif, refus par statut, plafond, brut), `controlerFiche` v2 (valeurs par tableau, identifiant, masses, tests), `masses.ts` (règle triée 0) | MVT-01, MVT-03, APP-06, APP-02 (domaine) |
| 4 | 06-05 **Bascule** couche base et stores | `BaseChargee`/`depot` (lecteur v2, `format_ancien` non rejoué comme corruption), `signature` v2, `annexeDev`, `enregistrerFiche` (multi-tables, journal optionnel `identifiant`, photo par identifiant), `enregistrerMouvement`, `baseStore`, `receptionStore`, `sortiesStore`, compilation minimale des écrans (Secours, VersionsBase, EtatBase), réécriture des tests de ces couches, retrait des tests caducs | APP-01, APP-02, APP-06, D-09 |
| 5 | 06-06 Stock et fiche du lot | `PastilleStatut`, tampon, `ListeLots` 4 colonnes, filtre, `FicheLotVue` découpée (Stock, Mouvements, Tests, Contrôles), bandeau D-16 | APP-07, APP-08, GERM-02 |
| 5 | 06-07 Nouveau mouvement | `FormulaireSortie` (Type, Sens, Motif, brut), `ChampLot` avec pastille et restant, `HistoriqueSorties` « Derniers mouvements », refus parlants | APP-06, MVT-01, MVT-03 |
| 5 | 06-08 Validation enrichie | `EcranValidation` (groupes D-15, listes commune/site/lieu), étiquette fantôme avec tampon, retrait des notes « non enregistré dans l'Excel » | APP-02 |
| 6 (optionnel, ou en fin de 06-08) | Passage de recette | Test réel local (`tests/reel/lecture-v2-reelle`), contrôle des performances, recette humaine sur `npm run dev` avec une annexe v2 | tous |

Les plans 06-06, 06-07, 06-08 touchent des fichiers disjoints (`ui/stock`, `ui/sorties`, `ui/reception`) et peuvent s'exécuter en parallèle ; 06-02 et 06-03 aussi. **Risque principal : 06-05** (large, mécanique). Mitigations : le rendre « mécanique » (aucune nouveauté fonctionnelle), figer les contrats des plans 01 à 04 avant, et y réécrire les tests des couches touchées dans le même plan. Si le planner veut éviter toute fenêtre rouge, la variante coûteuse est un dépôt générique (`creerDepot` paramétré par son lecteur) ; non recommandée (génériques jetables).

## Open Questions

1. **Bloquer la lecture d'une base v2 à identifiant vide dans TabStock ?**
   - What we know : v1 refusait toute la base sur une ligne invalide (`donnee_invalide` avec la ligne). Dans la base réelle migrée, tous les lots ont un identifiant.
   - What's unclear : si l'utilisatrice saisit une ligne à la main dans Excel sans identifiant, l'app doit-elle refuser d'ouvrir la base ?
   - Recommendation : garder le comportement v1 (refus avec la ligne), c'est la voie qui ne cache rien.
2. **Annulation d'une sortie (cycle 1) : la garder ?**
   - What we know : `BoutonAnnulerSortie` et la rectification (poids négatif, remarque « Annule la sortie du … ») existent et sont testés ; la masse négative ajoute au stock en v2, donc le mécanisme marche tel quel sur TabMouvements. Le plan de design §15 n'en parle pas ; les mouvements migrés contiennent déjà des rectifications du cycle 1.
   - What's unclear : Tanguy veut-il la conserver en phase 6 ?
   - Recommendation : la porter (même type, même destination, masse opposée, même `Porte sur`, remarque « Annule le mouvement du … ») dans « Derniers mouvements » seulement, hors des types ajustement ; ne pas l'afficher dans le bloc Mouvements de la fiche (cohérent avec le design). Sinon la retirer avec une décision datée.
3. **Date de tri quand la masse triée est saisie à la réception.** Recommandation : laisser vide (rien d'inventé) ; Excel n'en calcule rien.
4. **Plafond d'une sortie de brut.** Recommandation : masse brute − mouvements `brut` déjà inscrits, bloquant avec le reste affiché.
5. **Menu « Autres actions » en phase 6 (D-13).** Recommandation : n'afficher que les gestes qui fonctionnent ; omettre (pas désactiver) les gestes de phase 7 ; aucune entrée morte. À confirmer par Tanguy puisque la maquette les montre.
6. **Ajustement sur un lot Épuisé.** Le tableau §15.5 ne propose « Corriger la masse » que pour Disponible ; un lot Épuisé à restant négatif ou nul ne pourrait alors jamais être corrigé. Recommandation : autoriser l'ajustement (en plus ou en moins) sur Disponible et Épuisé calculés ; refuser sur À trier, Masse inconnue et lots clôturés.
7. **Confirmation de la masse triée 0 en réception** (erreur bloquante, voir plus haut) et **masse brute facultative** (avertissement) : choix de produit à valider en revue de plan.
8. **Performances en navigateur.** Mesures Node seulement (ouverture 79 ms, régénération 349 ms, lecture 469 ms sur la fixture). Prévoir un test réel local sauté sans données et un seuil large (par exemple lecture 3 tableaux sous 5 s, comme le plafond du spike).

## Environment Availability

Phase de code et de tests (aucun appel externe obligatoire). Excel et COM ne sont **pas** requis (la fixture est déjà construite ; ne pas régénérer).

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | tests, build | ✓ | 24.14.1 (poste) | CLAUDE.md note un seuil 24.15 pour jsdom 31 ; le dépôt est sur jsdom 26.1.0, la suite passe (1 170 tests au dernier gate) |
| JSZip, SheetJS, zod, zustand, vitest | tout | ✓ (déjà installés) | voir Standard Stack | : |
| Excel (COM) | régénération de fixture, recette MIGR-04 | non utilisé en phase 6 | : | Modifier la fixture en mémoire |
| Données réelles (`donnees/`) | tests `reel/*` | non consultées ici | : | Tests sautés sans données ; Tanguy les lance |

## Sources

### Primary (HIGH confidence)
- Code du dépôt lu en entier : `src/domaine/xlsx/{lecture,ecriture,ajouterLigne,integrite,schema,tables,zip,fullCalc}.ts`, `src/domaine/modele/{colonnesV2,types,colonnes,schemas}.ts`, `src/domaine/stock/{statut,identifiant,valeursV2,stock}.ts`, `src/domaine/base/{signature,annexe,segmentLot}.ts`, `src/base/{depot,types,erreurs,annexe,enregistrerFiche,enregistrerSortie,reception,photos}.ts`, `src/store/{baseStore,sortiesStore,uiStore}.ts`, `src/domaine/{controles,fiche-papier,fiche,sorties,recherche,anomalies}/*`, `src/ui/{stock,sorties,shell}/*`, `src/ui/reception/EcranValidation.tsx`, `scripts/dev/annexeDev.ts`, `scripts/migration/plan-synthetique.ts`, `tests/migration/{ecriture-fixture,parite-fixture,isolation}.test.ts`.
- Mesures sur `tests/fixtures/v2/mini-v2.xlsx` (scripts jetables hors dépôt, 2026-12-14) : parties du zip, tableaux et colonnes calculées, `definedName SIRAS_FORMAT`, absence de `docProps/custom.xml`, durées.
- `.planning/phases/05-*/05-01 à 05-08-SUMMARY.md`, `06-CONTEXT.md`, `REQUIREMENTS.md`, `STATE.md`, `docs/design/DESIGN_PLAN.md` §15.

### Secondary / Tertiary
- Aucune source externe ni Context7 : aucune bibliothèque nouvelle, aucune API tierce. Le comportement d'Excel (`SUMIFS` sans casse, `AGGREGATE`) est tiré des SUMMARY de la phase 5 (mesuré par oracle COM), non revérifié ici.

## Metadata

**Confidence breakdown :**
- Standard stack : HAUTE (aucun changement de dépendance)
- Architecture et cartographie : HAUTE (vérifiée fichier par fichier)
- Pitfalls : HAUTE pour 1 à 6, 8, 9 ; MOYENNE pour 7 (règle de produit non verrouillée)
- Performances en navigateur : MOYENNE (Node seulement)
- Icônes Lucide et composant du tampon : BASSE (non vérifiés)

**Research date :** 2026-12-14
**Valid until :** 2026-12-28 (le dépôt évolue vite ; revérifier si les plans 05 ou le socle changent)

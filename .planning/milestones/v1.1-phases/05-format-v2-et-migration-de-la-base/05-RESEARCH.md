# Phase 5 : Format v2 et migration de la base - Research

**Researched:** 2026-12-08
**Domain:** COM Excel (PowerShell 5.1) pour construire un classeur par code, formules et références structurées compatibles Excel 2010+, relecture OOXML par le code existant, migration TypeScript pure et déterministe.
**Confidence:** HAUTE sur les comportements COM et OOXML (mesurés sur ce poste, Excel 16.0 en français), MOYENNE sur les règles d'arrondi et sur la perf de `ConvertFrom-Json`, à fermer au spike.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** Excel reste la base ; le format peut évoluer quand cela améliore la gestion du stock. La restructuration est faite une fois par notre script de migration, jamais par l'app.
- **D-02:** Architecture du council (`.arthemis/reports/llm-council-2.md`) : transformation en **TypeScript pur** qui produit un **plan de migration JSON** hors dépôt ; **construction du classeur v2 par COM Excel** (script PowerShell, Excel seul auteur du fichier livré, bâti par code et de zéro, aucun gabarit dessiné à la main) ; injection des données par `Range.Value2` en tableaux 2D, `CalculateFull`, enregistrement ; **contrôle en TypeScript** par relecture avec `lireClasseur`.
- **D-03:** **Spike d'abord** (premier plan de la phase, sur ce PC où Excel est installé) : mini-classeur v2 par COM (tableau de mouvements, SUMIFS en références structurées, liste en tableau, nom défini, validation, cellules de saisie stylées, 5 000 et 10 000 lignes), injection de données synthétiques. Critères : aucune réparation ni `#VALEUR!` dans un Excel français ; cellules vides `<c r s/>` présentes ; `ajouterLigne` passe sur le fichier ; parité TS/Excel sur une table de vérité ; temps d'ouverture avec `fullCalcOnLoad` ; poids du fichier et temps de `lireClasseur`. Si l'injection COM échoue, repli sur un gabarit COM rempli par une écriture en masse TS (option (c) du council).
- **D-04:** Une source de vérité des colonnes : `src/domaine/modele/colonnesV2.ts` émet la spécification (en-têtes, types, colonnes de saisie, colonnes calculées et leurs formules) lue par le script PowerShell ; un **test de contrat de structure** vérifie le fichier produit.
- **D-05:** Chaque cellule de saisie des lignes préformatées porte un **style explicite**, pour qu'Excel écrive `<c r s/>`.
- **D-06:** Logique de transformation en fonctions pures dans `src/domaine/migration/` (exclue du bundle, vérifié par `verifier-dist`) ; règles de statut et de restant partagées dans `src/domaine/stock/` (module existant, à étendre). Motifs de Remarques écrits en `[0-9]`, jamais `\d`.
- **D-07:** **Fichier de décisions** hors dépôt (sous `donnees/`), appliqué à chaque rejeu : doublons tranchés, réponse à la question 24, lots sans masse, classements de sorties corrigés, date d'inventaire. Le script refuse de tourner sans lui.
- **D-08:** **Parité par oracle Excel :** le contrôle compare le restant et le statut calculés en TS aux valeurs recalculées par Excel dans le fichier livré, sur une table de vérité JSON et sur tous les lots réels ; zéro écart exigé. Arrondi explicite des deux côtés (`ROUND(…;3)`). Formules sûres en Excel français : SUMIFS, IF, ISBLANK, INDEX/EQUIV, AGREGAT ; jamais `TEXT` ni `VALUE` ; fonctions disponibles dès Excel 2010.
- **D-09:** Déterminisme : le plan JSON est identique à l'octet d'une exécution à l'autre ; le classeur se compare sur son contenu (valeurs et formules de chaque cellule sérialisées dans un ordre fixe), pas sur ses octets.
- **D-10:** Masse brute (réception) et masse triée (après tri, masse finale) dans deux colonnes. Masse triée reprise de la remarque « Masse triée d'origine (fiche de réception) : X g » ; quand la masse actuelle dépasse l'origine (166 lots), la masse actuelle est gardée sans ajustement.
- **D-11:** **Identifiant du lot en colonne de saisie figée** (plus une formule), valeur initiale = code espèce + numéro ; aucun caractère interprété par SUMIFS (`* ? ~ < > =`) ; doublons résolus par le fichier de décisions (suffixe déterministe dans l'ordre des lignes tant qu'ils ne sont pas tranchés, et signalés).
- **D-12:** Statut calculé (À trier, Disponible, Épuisé, Masse inconnue) ou clôture saisie (Éliminé avec motif de liste, Fusionné avec « Fusionné dans », Introuvable, Épuisé (historique)) ; colonne « Clôture annulée » en ajout seul. « Masse inconnue » = ni masse brute ni masse triée ; jamais « À trier » en silence pour l'historique.
- **D-13:** Mouvements typés : sortie chantier, semis pépinière, vente, élimination, ajustement d'inventaire, fusion sortie, fusion entrée ; colonne « Porte sur » (trié par défaut, brut en exception) ; référence par l'identifiant du lot.
- **D-14:** Reprise historique : un ajustement d'inventaire par lot dont la masse triée dépasse le restant v1, égal à la différence, daté de la date d'inventaire du fichier de décisions (15/10/2026 pour la première base), libellé « reprise historique ».
- **D-15:** Lieu de collecte coupé en Commune et Site, référentiel des sites prêt pour des attributs SIG ; colonnes Nombre de sacs, Lieu de stockage, Ancien numéro (autre organisme), Second client ou programme.
- **D-16:** Listes en tableaux (espèces, sites, clients, collecteurs, motifs, types de mouvement…), un nom défini par colonne qui coupe les lignes vides (`=Listes!$A$2:INDEX(Listes!$A:$A; NBVAL(…)+1)`), validations `=NomListe`. L'app n'écrit pas dans les listes ce cycle. Tableau des espèces avec colonnes d'attributs vides (famille, port, endémisme, milieu, type de graine, durée de conservation, seuil d'alerte). Attention : `Validation.Add` interprète la formule dans la langue de l'interface.
- **D-17:** Onglet « Assistant N° de lot » retiré ; « Instructions » réécrit ; au moins 5 000 lignes de lots et 10 000 de mouvements préformatées.
- **D-18:** **Onglet « Reprise v1 »** : pour chaque lot, la remarque d'origine intacte (et son identifiant). Les Remarques du Stock ne gardent que le texte libre restant après extraction.
- **D-19:** **Type des 181 sorties v1 déduit du libellé de destination** (vente, semis, correction de stock → ajustement d'inventaire, sinon sortie chantier). Chaque classement figure au rapport ; le fichier de décisions permet d'en corriger un.
- **D-20:** **Colonne « Pépinière / Ventes » retirée** (remplacée par statut et restant).
- **D-21:** **Comptages et tests :** les colonnes v1 (date de comptage, graines/g, date de mise en germination, taux) deviennent des lignes de l'onglet des tests ; le Stock garde « dernier comptage », « graines/g », « dernier test », « taux », **calculées par Excel** depuis l'onglet des tests. Les tests antérieurs noyés dans les Remarques y sont repris.

### Claude's Discretion

- Noms exacts des onglets, tableaux, colonnes et noms définis (en français, cohérents avec le v1), ordre des colonnes.
- Découpage des plans et ordre interne, après le spike.
- Format des rapports (Markdown et CSV sous `donnees/`, comme `RAPPORT_ANOMALIES.md`).

### Deferred Ideas (OUT OF SCOPE)

- Écriture de l'app dans les listes (ajout d'une espèce ou d'un site depuis l'app) : hors cycle.
- Menu Site filtré par Commune : écarté (trop fragile).
- Extension automatique des tableaux au-delà des lignes préformatées (AMEL-04) : backlog.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| MIGR-01 | Script de migration v1 vers v2, source intouchée, rejouable | CLI `scripts/migration/migrer.ts` (tsx) : lit la v1 en lecture seule, plan JSON déterministe, fichier de décisions obligatoire (§ Architecture, § Déterminisme) |
| MIGR-02 | Rapport de contrôle avant/après (lots, masse triée totale, restant par espèce et par lot) | `controler-v2.ts` + lecteur générique de tables sur le fichier Excel enregistré ; comparaison au restant v1 recalculé par `calculerStock` (§ Parité, § Pattern 4) |
| MIGR-03 | Rapport d'anomalies v2 (sans masse, doublons, hors format, alertes de remarque) | Réutiliser `detecterAnomalies` + `formats.ts` ; rapports Markdown/CSV sous `donnees/migration/` (à ajouter au `.gitignore`, § Pièges 9) |
| MIGR-04 | Le v2 s'ouvre dans Excel sans réparation (recette humaine) | Item différable `<manual-items>` kind `verify` ; Excel en COM répare en silence, seul l'humain juge (§ Découpage en vagues) |
| LOT-01 | Masse brute et masse triée distinctes, reprise depuis les Remarques | `extraireMasseOrigine` existant (stock.ts), règles D-10 ; vide et 0 distincts à l'injection (§ Pièges 8) |
| LOT-02 | Statut calculé ou clôture saisie, clôture annulée | Formule de statut en cascade IF (§ Code Examples) + `calculerStatut` TS partagé |
| LOT-03 | Commune et site, référentiel des sites | Table `TabSites` (commune, site, attributs SIG vides) + validations par noms définis |
| LOT-04 | Sacs, lieu de stockage, ancien numéro, second client ; Remarques allégées | Table de motifs nommés `[0-9]` dans `src/domaine/migration/remarques.ts`, couverture locale par forme (lettres→a, chiffres→9) |
| LOT-05 | Identifiant unique en colonne de saisie figée | Colonne texte `@`, lettres obligatoires, jamais `* ? ~ < > =`, insensibilité à la casse (§ Pièges 5) |
| LOT-06 | Plus de `#VALEUR!`, colonnes mortes retirées | Formules gardées par `IF([@Id]="","",…)`, pas de `TEXT`/`VALUE` ; contrôle : aucune cellule d'erreur dans le cache |
| MVT-02 | Ajustement d'inventaire de reprise, restant inchangé | Règle pure `ajustementReprise` ; propriété : restant v2 = restant v1 lot par lot |
| GERM-01 | Onglet des comptages et tests, reprise des tests des Remarques | Table `TabTests` (Id, Date, Type, Graines/g, Taux, Source) |
| LIST-01 | Listes en tableaux nommés, menus qui suivent | Noms définis sur colonnes de tableau, `Validation.Add(3,1,1,"=NomListe")` (§ Pattern 3) |
| LIST-02 | Tableau des espèces avec attributs vides | `TabEspeces` : code, nom + 7 colonnes d'attributs vides |
| CLAS-01 | Assistant retiré, Instructions réécrit, 5 000 lots et 10 000 mouvements préformatés | Construction de zéro : l'onglet n'existe simplement pas ; mesures d'échelle ci-dessous (§ Mesures) |
</phase_requirements>

## Summary

L'architecture du council (TS pur, plan JSON, construction COM, contrôle TS) tient. Je l'ai éprouvée sur ce poste (Excel 16.0, interface française, séparateur de liste `;`, décimale `,`) avec un classeur d'échelle réelle : 3 tableaux de 5 000 à 10 000 lignes, 6 colonnes calculées (SUMIFS, cascade IF, AGGREGATE, INDEX/MATCH) sur 5 000 lignes, validation et nom défini. Résultats : injection `Value2` en 2D de 2 801 × 4 en 117 ms, `CalculateFull` en 0,9 s, ouverture en 1,3 s, enregistrement en 0,4 s, fichier de 598 Ko (feuille la plus lourde 8,4 Mo décompressés), lecture SheetJS dense en 360 ms. Aucune réparation à signaler côté COM. Le risque de performance annoncé par le council (risque 3) est écarté sur ce poste.

**Le vrai risque est la langue de l'interface, bien plus large que la seule `Validation.Add` signalée par D-16.** Mesuré : `Names.Add` (RefersTo), `FormatConditions.Add` (formule d'expression) et `Range.NumberFormat` interprètent leurs chaînes dans la langue de l'interface (séparateur `;`, noms de fonctions localisés, codes de format `jj/mm/aaaa` et `0,000`) ; une chaîne anglaise est rejetée (`0.000`, `dd/mm/yyyy`, `AND(…,…)`) ou, pire, silencieusement enregistrée comme fonction inconnue (`_xludf.COUNTA` dans un nom). En revanche `Range.Formula` (anglais, virgules, `[@Col]`) est stable quelle que soit la langue. Le constructeur COM doit donc n'envoyer, dans ces trois API, que des chaînes sans séparateur ni fonction (`=ListeSites`, `="Épuisé"`, `=$F2="Épuisé"`), ou les passer par la conversion `Formula` puis `FormulaLocal` (vérifiée).

**Deux incompatibilités entre D-02/D-03 et le code du dépôt :** `lireClasseur` et `ajouterLigne`/`ecrireLigne` sont câblés sur la v1 (noms `TabStock`/`TabSorties`, lettres de colonnes figées `A C K Q R`, en-têtes et onglet `Listes` du v1, refus de lire une colonne à formule). Ils ne peuvent ni relire un v2 ni servir tels quels au critère « `ajouterLigne` passe » du spike. La phase 5 doit livrer un **lecteur générique de tables** ; le test d'écriture du spike s'appuie sur un prototype local ; l'adaptation de l'écriture reste la phase 6.

**Primary recommendation :** Garder (d). Spike court en tête, avec les critères de D-03 plus quatre vérifications ajoutées ici (langue de l'interface, encodage du `.ps1`, lecture de 5 Mo de JSON en PowerShell 5.1, états des cellules stylées). Générer toutes les chaînes COM sensibles à la langue depuis `colonnesV2.ts` via un module PowerShell de localisation (`$xl.International`, ou `Formula`→`FormulaLocal`).

## Project Constraints (from CLAUDE.md)

- Tout en français (interface, messages, commentaires, commits `type(scope): sujet`).
- Écriture chirurgicale (JSZip, `fullCalcOnLoad`) pour l'app ; aucune bibliothèque qui réécrit le classeur. La construction du v2 par COM est une exception de la phase 5, décidée (D-02) : le fichier livré reste écrit par Excel, jamais par SheetJS ni ExcelJS.
- Logique métier en modules purs `src/domaine/`, testés sans DOM ; données entrantes validées (zod).
- Masses toujours en grammes ; couleurs par variables CSS (hors périmètre ici).
- Motifs de Remarques en `[0-9]`, jamais `\d` ; un script > 3 lignes s'écrit avec Write puis s'exécute (pas de heredoc ni de `python -c` à guillemets imbriqués).
- Garde d'anonymat : aucune valeur réelle dans le dépôt public. Données réelles sous `donnees/` uniquement ; tests et fixtures 100 % synthétiques. **Ne rien lire sous `donnees/` pour la recherche** (respecté : seuls `ls` et des chemins ont été consultés).
- Utilisatrice non développeuse, Excel de version inconnue : fonctions disponibles dès Excel 2010.
- Skill de projet `gsd-file-manuelle` : toute intervention humaine est classée bloquante (B1, B2, B3) ou différable (`<manual-items>`) au moment du plan.
- Shell Windows : chemins entre guillemets, JSON écrit sans BOM (`UTF8Encoding $false`).
- Tout travail passe par GSD (pas d'édition hors workflow).

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Excel COM (`Excel.Application`, Office 16) | 16.0 (poste de Tanguy, UI fr-FR) | Construire le classeur v2, injecter, recalculer, enregistrer | D-02 ; mesuré : tables, calculées, noms, validations, CF, styles |
| Windows PowerShell | 5.1 | Script `construire-v2.ps1` (modèle `preparer-base.ps1`) | Seul shell présent ; COM natif ; pas de PowerShell 7 supposé |
| TypeScript + tsx | 6.0.3 / tsx 4.23.15 (déjà au `package.json`) | `src/domaine/migration/`, `scripts/migration/*.ts` | Pile du projet ; CLI déjà utilisés (`scripts/base/*.ts`) |
| zod | 4.6.7 (installé) | Fichier de décisions, plan JSON, spécification des colonnes | Règle projet : toute donnée entrante validée |
| jszip | 3.10.2 (installé) | Test de contrat de structure sur le XML du fichier produit | Déjà utilisé par `zip.ts` |
| xlsx (SheetJS CE) | 0.20.3 (tarball, installé) | Relecture seule des valeurs en cache du v2 (oracle) | Mesuré : 360 ms pour 3 feuilles à 5 000 à 10 000 lignes, mode `dense` |
| vitest + fast-check | 5.1.2 / 4.11.0 (installés) | Tests purs, propriétés (restant v1 = v2) | Déjà en place |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `src/domaine/anomalies/*` | existant | `detecterAnomalies`, `versCsv`, `versMarkdown` | Rapport d'anomalies v2 (étendre les catégories) |
| `src/domaine/stock/stock.ts` | existant | `extraireMasseOrigine`, `mentionsRemarque`, `calculerStock` | Base des règles partagées, à étendre (pas de duplication) |
| `scripts/fixtures/generer-mini-classeur.mjs` | existant (714 lignes) | Classeur v1 synthétique | À étendre pour les cas de l'audit (peut aussi se contourner : voir Pattern 5) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Nom défini `Listes!$A$2:INDEX(…NBVAL…)` (D-16) | Nom défini sur la colonne du tableau (`=TabSites[Site]`) | **Recommandé, à faire valider par le planner** : indépendant de la langue (aucun séparateur ni fonction), s'étend avec le tableau, vérifié (`Validation.Add` accepte `=ListeSites`). Le trimming par NBVAL n'est utile que si le tableau de liste contient des lignes vides préformatées, ce qui n'est pas nécessaire (les tableaux de listes ne sont pas préformatés). L'option NBVAL reste possible via `Formula`→`FormulaLocal` (vérifié). |
| `ConvertFrom-Json` pour le plan | `JavaScriptSerializer` (`System.Web.Extensions`) avec `MaxJsonLength` | À mesurer au spike sur ~5 Mo (LOW : non mesuré ici) |
| Excel COM | Option (c) du council | Repli seulement si le spike échoue ; le spike d'échelle réalisé ici ne montre aucun échec |

**Installation :** aucune dépendance nouvelle. Vérifié dans `package.json` : jszip 3.10.2, xlsx (tarball 0.20.3), zod 4.6.7, tsx 4.23.15, vitest 5.1.2, fast-check 4.11.0.

**Version verification :** versions lues dans `package.json` du dépôt (pas de nouvel `npm view` : aucune dépendance ajoutée).

## Architecture Patterns

### Recommended Project Structure
```
src/domaine/
├── modele/colonnesV2.ts        # spécification des tables : en-têtes, genre, saisie|calculée, formule, format, liste de validation
├── stock/                      # règles partagées app + migration
│   ├── statut.ts               # calculerStatut (table de décision), arrondir3, calculerRestantV2
│   └── verite.json             # table de vérité (cas d'entrée, restant et statut attendus) lue par Vitest ET par le contrôle Excel
├── xlsx/
│   └── tables.ts               # NOUVEAU : lecteur générique N tables (Pattern 4) ; réutilise parcourirTables de schema.ts (à exporter)
└── migration/                  # PUR, importé seulement par scripts/ ; exclu du bundle
    ├── remarques.ts            # motifs nommés en [0-9], extraction avec provenance, conservation (fragments + reste = origine)
    ├── lots.ts mouvements.ts tests.ts listes.ts
    ├── decisions.ts            # schéma zod du fichier de décisions
    ├── plan.ts                 # assemblage + sérialisation canonique + condensat
    └── marqueur.ts             # export const MARQUEUR_MIGRATION_V2 (sentinelle pour verifier-dist)
scripts/migration/
├── migrer.ts                   # CLI : v1 -> décisions -> plan.json -> construire-v2.ps1 -> controler-v2
├── construire-v2.ps1           # COM ; UTF-8 AVEC BOM ; lit spec + plan en JSON
├── localisation.ps1            # fonctions de localisation (formats, Formula->FormulaLocal)
├── controler-v2.ts             # relecture des valeurs en cache, parité, rapports
├── couverture-remarques.ts     # formes (lettres->a, chiffres->9), local seulement
└── verifier-v2-com.ps1         # portes COM : structure, validations, recalcul indépendant (comme verifier-excel-com.ps1)
tests/fixtures/v2/mini-v2.xlsx  # fixture synthétique produite par construire-v2.ps1, versionnée (binaire, déterministe sur contenu)
donnees/migration/              # plan.json, decisions.json, v2.xlsx, rapports : DOIT être ajouté au .gitignore
```

### Pattern 1 : Spécification unique émise par TypeScript, lue par PowerShell (D-04)
**What :** `colonnesV2.ts` exporte une structure `{ feuille, table, colonnes: [{ nom, genre: 'texte'|'nombre'|'date', saisie|calculee, formule?, format, liste? }] }` ; `migrer.ts` la sérialise dans `plan.json` (clé `spec`) ; PowerShell ne contient aucun nom de colonne en dur.
**Les formules de la spécification sont écrites en anglais, virgules, références `[@[Nom]]`** (forme acceptée par `Range.Formula`, stable en toute langue). Le helper `ref(nom)` produit toujours la forme à double crochet `[@[Nom]]` ; le test de contrat interdit `[ ] # '` dans un nom de colonne, ainsi que les sauts de ligne (le v1 avait « Masse triée restante\n (g) » : à ne pas reproduire).
**Quand :** toujours ; c'est aussi ce que lira la phase 6.

### Pattern 2 : Construction COM déterministe, ordre fixe
Ordre qui évite la lenteur mesurée (11,4 s pour 5 `ListColumns.Add` sur 5 000 lignes) :
1. `Application` : `Visible=false`, `DisplayAlerts=false`, `ScreenUpdating=false`, `AutomationSecurity=3`.
2. `Workbooks.Add()` **puis** `Calculation = -4135` (manuel). Poser `Calculation` avant qu'un classeur existe lève `0x800A03EC` (mesuré).
3. Par feuille : écrire la ligne d'en-têtes avec **toutes** les colonnes (saisie et calculées), poser les `NumberFormat` des colonnes de saisie (avant l'injection), injecter `Value2` (tableau 2D), puis `ListObjects.Add(1, plage, $null, 1)` sur la plage entière préformatée, puis `DataBodyRange.Formula` pour chaque colonne calculée (une affectation par colonne).
4. Noms, validations (une `Validation.Add` par colonne sur la plage entière : un seul `<dataValidation sqref="D2:D5001">` est écrit), mises en forme conditionnelles (une règle par colonne, plage entière).
5. **Remettre `Calculation = -4105` (automatique) avant `SaveAs`** : sinon `calcMode="manual"` est enregistré dans `workbook.xml`.
6. `CalculateFull()`, `SaveAs(chemin, 51)`, fermeture, `Quit`, `ReleaseComObject`, `GC` (modèle `preparer-base.ps1`).

### Pattern 3 : Chaînes COM sensibles à la langue (mesuré, fr-FR)
| API | Interprétation | Constat | Règle |
|-----|----------------|---------|-------|
| `Range.Formula` / `DataBodyRange.Formula` | Anglais, virgule | `[@Id]`, `IFERROR`, `AGGREGATE` acceptés ; relus par `FormulaLocal` en `SOMME.SI.ENS`, `AGREGAT`, `;` | Toutes les formules de cellules passent par `.Formula` |
| `Validation.Add(3,1,1,"=NomListe")` | Langue de l'interface | `=ListeSites` accepté, `Formula1` relu `=ListeSites`, XML `<formula1>ListeSites</formula1>` | N'envoyer **que** `=NomDeListe` (aucun séparateur, aucune fonction) |
| `Names.Add(nom, RefersTo)` | **Langue de l'interface** (le `RefersTo` anglais à virgules échoue ; avec `;` et `COUNTA` anglais, accepté mais stocké comme `_xludf.COUNTA`, c'est-à-dire une fonction inconnue : piège silencieux) | Avec `RefersToLocal` (8e argument positionnel, `RefersTo` à `[Type]::Missing`) et `NBVAL(…;…)` : stocké correctement `COUNTA(…,…)` | Préférer `=TabX[Col]` (sans séparateur) ; sinon écrire la formule en anglais dans une cellule jetable via `.Formula`, lire `.FormulaLocal`, la passer en `RefersToLocal`, vider la cellule (mesuré : donne `=Listes!$A$2:INDEX(Listes!$A:$A;NBVAL(Listes!$A:$A))`) |
| `FormatConditions.Add(2, , formule)` | Langue de l'interface | `=$B2="Épuisé"` accepté ; `=ET($B2="x";$A2="y")` accepté ; `=AND($B2="x",$A2="y")` **rejeté** | Formules de CF **sans fonction ni séparateur** (`=$F2="Épuisé"`), ou `FormatConditions.Add(1,3,'="Épuisé"')` (type valeur de cellule) |
| `Range.NumberFormat` | **Langue de l'interface** | Rejetés : `0.000`, `0.0`, `#,##0.000`, `dd/mm/yyyy`. Acceptés : `0,000`, `jj/mm/aaaa`, `@`, `0` | Construire les formats avec `$xl.International(3)` (décimale), et pour les dates `International(21)` jour, `(20)` mois, `(19)` année (**non vérifié** : à valider au spike). Sinon limiter aux formats neutres `@` et `0`, et à une date posée par copie de format. |
| Noms de nom | `N1`, `N2` sont des références de cellule : « La syntaxe de ce nom est incorrecte » | Préfixer tous les noms (`Liste_Sites`) |

Séparateur de liste de la machine : `$xl.International(5)` vaut `;` ici.

### Pattern 4 : Lecteur générique de tables (nouveau, nécessaire à D-02 point 3)
**Constat vérifié dans le code :** `lireClasseur` appelle `lireSchemas` (qui exige `TabStock` et `TabSorties`), lit les feuilles `Listes`, `Stock`, `Sorties` par leurs en-têtes v1, valide par `schemaLot`, et `lireTable` **lève une erreur si une colonne demandée est calculée** : c'est la règle D-09 de la lecture, voulue pour l'app. Un oracle de parité a besoin du contraire : les valeurs **en cache** des colonnes calculées.
**À faire :** exporter `parcourirTables` de `schema.ts` (ou un `lireSchemasTables(zip)` qui retourne tous les tableaux : nom, feuille, `ref`, colonnes avec texte de `calculatedColumnFormula`) et créer `src/domaine/xlsx/tables.ts` : `lireTables(bytes, { avecCalculees: true }) → Map<nomTable, { colonnes, lignes: Record<entete, string|number|null>[] }>` sur SheetJS `dense`. Le chemin de lecture v1 reste intact (la phase 6 fera converger). Ne pas toucher `lireClasseur`.
**Comportement SheetJS mesuré sur un fichier écrit par Excel :** cellule calculée résultat texte vide → `{t:'s', v:''}` (traiter `''` comme vide, comme le fait déjà `texteDe`) ; cellule stylée vide non lue (undefined) ; nombre → `{t:'n'}`.

### Pattern 5 : Tests de la transformation sans Excel et sans données réelles
- Transformation pure : tester sur des objets `Classeur` v1 construits en mémoire (même forme que la sortie de `lireClasseur`, types dans `src/domaine/modele/types.ts`) : plus rapide et plus lisible que d'étendre le générateur XML. Étendre `generer-mini-classeur.mjs` seulement pour le passage de bout en bout par la CLI et pour une fixture v1 couvrant l'audit (1 470, 355, 166, 4, 220, 561, 25).
- Propriétés fast-check : restant v2 = restant v1 par lot ; somme des ajustements = somme(masse triée − restant v1) sur les lots concernés ; conservation des Remarques (fragments extraits + reste = origine) ; deux exécutions → même condensat.
- **Parité sans Excel dans Vitest :** la fixture `tests/fixtures/v2/mini-v2.xlsx` est écrite par Excel (valeurs en cache à jour après `CalculateFull`). Un test Vitest relit son cache avec le lecteur générique et le compare au calcul TS sur la table de vérité. Excel n'est requis que pour **régénérer** la fixture (porte locale), pas pour la parité courante. Le contrôle sur les 2 801 lots réels reste local.
- Test de contrat de structure (Vitest, JSZip, sans Excel) sur la fixture : tableaux et `ref`, `calculatedColumnFormula`, noms définis, `dataValidation`, présence de `<c r s/>` sur les colonnes de saisie des lignes préformatées, absence de `t="e"`, absence de `t="shared"` (mesuré : Excel écrit une `<f>` complète par cellule d'un tableau, aucune formule partagée).

### Anti-Patterns to Avoid
- **Chaîne anglaise dans `Names.Add`, `Validation.Add`, `FormatConditions.Add`, `NumberFormat`** : rejet ou fonction inconnue silencieuse (`_xludf.`). Aucune assertion « ça marche » sans relire `RefersTo` et le XML.
- **`ListColumns.Add` en boucle** : 11,4 s pour 5 colonnes sur 5 000 lignes. Déclarer toutes les colonnes dans l'en-tête avant `ListObjects.Add`.
- **Format de nombre `General` sur une colonne de saisie** : cellule vide non écrite dans le XML (mesuré : les colonnes B et C sans format absentes de la ligne 4000, les colonnes `@` présentes `<c r="A4000" s="1"/>`). Toute colonne de saisie reçoit un format explicite non défaut (`@`, `0`, date, décimale).
- **Écrire un fichier `.ps1` sans BOM** si le script contient des accents : PowerShell 5.1 lit en ANSI et corrompt (`triÃ©e` mesuré, y compris dans le nom d'une colonne de tableau et dans une formule). Écrire `construire-v2.ps1` en **UTF-8 avec BOM**, ou ne mettre aucun libellé accentué dans le script (tout vient du JSON lu avec `-Encoding UTF8`). Vérifié : avec BOM, `Épuisé` fait 6 caractères et passe en CF.
- **`Calculation` manuel enregistré** (Pattern 2, étape 5).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Écrire des tableaux, validations, CF, styles en XML | Générateur OOXML | COM Excel | Surface du « fichier à réparer » ; option (b) écartée par le council |
| Localisation des formules COM | Table de traduction FR/EN des fonctions | `Range.Formula` (anglais) pour les cellules ; `Formula`→`FormulaLocal` pour les noms ; chaînes sans fonction pour validations et CF | Excel fait la conversion lui-même |
| Lecture de l'oracle Excel | Parseur XML maison des valeurs | SheetJS `dense` (déjà là) via le lecteur générique | 360 ms mesurés ; types t/v corrects |
| Rapport d'anomalies | Nouveau détecteur | `detecterAnomalies` + `formats.ts` étendus | Déjà testés ; formats de numéro de lot, doublons |
| Extraction de la masse d'origine | Nouvelle regex | `extraireMasseOrigine` et `mentionsRemarque` (stock.ts) | Existant, `[0-9]`, normalisation `normaliserTexte` |
| Sérialisation déterministe du plan | `JSON.stringify` simple | Sérialisation canonique (clés triées, pas d'horodatage, tableaux dans l'ordre des lignes) + sha256 `node:crypto` | D-09 : identique à l'octet |
| Arrondi à 3 décimales | `Math.round(x*1000)/1000` | Fonction `arrondir3` unique, testée sur la table de vérité | Voir Pièges 3 |

**Key insight :** tout ce qui dépend de la langue ou du format OOXML se délègue à Excel ; tout ce qui est une règle se définit une seule fois en TS et se vérifie contre Excel, jamais l'inverse.

## Runtime State Inventory

Phase de migration de données, pas de renommage. Inventaire des états d'exécution :

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | Base v1 `donnees/prepare/Stock_graines_base_v1.xlsx` (source, jamais modifiée) ; base v2 produite sous un nouveau chemin | Écrire la sortie sous `donnees/migration/` ; hash SHA-256 de la source avant/après dans le journal (modèle `preparer-base.ps1`) |
| Live service config | Aucun : pas de service externe | Aucune |
| OS-registered state | Aucun | Aucune |
| Secrets/env vars | Aucun ; `SIRAS_CLASSEUR` (variable lue par `tests/fixtures/chemins.ts`) inchangée | Aucune |
| Build artifacts | `tests/fixtures/mini-classeur.xlsx` (v1) reste ; nouvelle `tests/fixtures/v2/mini-v2.xlsx` ; **`.gitignore` ne couvre pas `donnees/migration/`** (seuls `donnees/source/`, `donnees/prepare/`, `donnees/garde/` le sont) | Ajouter `donnees/migration/` au `.gitignore` dès le premier plan, avant toute écriture |

## Common Pitfalls

### Pitfall 1 : Chaînes localisées envoyées à COM (voir Pattern 3)
**What goes wrong :** rejet explicite, ou pire acceptation silencieuse (`_xludf.COUNTA`) qui donne `#NAME?` à l'ouverture.
**How to avoid :** tableau du Pattern 3 appliqué dans `localisation.ps1` ; le test de contrat lit `workbook.xml` et refuse `_xludf` ; le spike relit `RefersTo` et évalue chaque nom (`Evaluate("ROWS(Liste_X)")`).
**Warning signs :** `Names.Add` qui « marche » avec une fonction anglaise sur Excel français.

### Pitfall 2 : Cellules vides absentes du XML
**What goes wrong :** `localiserCellule` lève `cellule_introuvable` en phase 6.
**How to avoid :** format explicite non défaut sur **chaque** colonne de saisie des lignes préformatées (texte `@`, nombres `0`/décimale localisée, dates localisées). Le test de contrat compte, pour chaque colonne de saisie, les `<c r="X{n}" s="…"/>` entre la première ligne libre et la dernière ligne du tableau.
**Warning signs :** lignes dont le `spans` est plus court que le nombre de colonnes.

### Pitfall 3 : Arrondi et comparaison TS/Excel
**What goes wrong :** `10 − 3,3 − 6,7 ≠ 0` en JS ; `Math.round` arrondit −0,5 vers +∞ alors qu'Excel `ROUND` arrondit « loin de zéro » ; une demi-décimale binaire peut tomber de part et d'autre.
**How to avoid :** une seule `arrondir3(x)` : `signe * Math.round(Number((Math.abs(x) * 1000).toPrecision(15))) / 1000`, appliquée aux restants des deux côtés ; la table de vérité contient des cas limites (0,0005, 0,0015, 2,5 négatif, sommes de 0,1). **MOYENNE** : à valider contre Excel dans le spike sur ces cas ; l'exigence « zéro écart » porte sur les valeurs arrondies, comparées par égalité stricte de doubles après arrondi, avec en cas d'écart un diagnostic de la différence brute.
**Warning signs :** écarts de l'ordre de 1e-12 sur des lots à nombreuses sorties.

### Pitfall 4 : Comparaison et critères SUMIFS ne sont pas ceux de `===`
**What goes wrong :** SUMIFS et `=` d'Excel sont **insensibles à la casse** ; un critère qui ressemble à un nombre est comparé numériquement (mesuré : critère `"260203"` a sommé 50 lignes dont les cellules texte `'260203'`) ; critère commençant par `=`, `<`, `>` interprété comme opérateur ; `* ? ~` jokers ; limite de 255 caractères.
**How to avoid :** identifiant = code espèce (lettres) + `-` + numéro : jamais numérique pur. Le TS compare les identifiants **sans casse** (`toLowerCase` ou `localeCompare`) dans `detecterDoublons`, `restant`, `indexerParIdentifiant` ; la détection de doublons de la migration est insensible à la casse ; le test de contrat et la validation de décisions refusent `* ? ~ < > =` et les espaces de bord.

### Pitfall 5 : Injection `Value2` : types et textes
**Mesuré :** dans une colonne formatée `@` **avant** l'injection, tous les textes sont conservés tels quels (`=1+1`, `-5 sacs`, `1/2`, `12:30`, `1E3`, `TRUE`, `0123`, `260203`, `+3`, `@x`, retours à la ligne, espaces de bord) ; un `double` injecté dans une cellule `@` reste `Double` ; une date injectée comme numéro de série dans une cellule au format date s'affiche juste (46000 → 09/12/2025). Règles : formater en `@` **avant** `Value2` toute colonne texte (identifiants, remarques, motifs) ; ne jamais formater `@` une colonne numérique ; les dates sont des `double` ; `$null` dans le tableau 2D laisse la cellule vide ; la cellule vide stylée garde son `s`.
**À savoir :** un tableau 2D `object[,]` PowerShell se crée par `New-Object 'object[,]' n,m` (indices base 0) ; une affectation `Range.Value2 = $a` est ~100 ms pour 11 000 cellules.

### Pitfall 6 : `ConvertFrom-Json` en PowerShell 5.1 (LOW, non mesuré)
Risques connus : lenteur sur des tableaux de milliers d'objets, tableau d'un seul élément déroulé, tableau vide devenu `$null`. **À faire au spike :** mesurer le temps de lecture d'un plan de ~5 Mo ; si trop lent, remplacer par `Add-Type -AssemblyName System.Web.Extensions` et `JavaScriptSerializer` (`MaxJsonLength = [int]::MaxValue`) qui renvoie `Dictionary`/`ArrayList` rapides, en vérifiant que les nombres décimaux arrivent bien en `Double` ou `Decimal` acceptés par `Value2`. Représenter les données par colonnes (tableaux de valeurs typées) plutôt que par objets de ligne pour limiter le coût.

### Pitfall 7 : Statut et vide/zéro
La formule de statut doit distinguer vide et 0 : `[@[Masse triée]]=""` est vrai pour une cellule vide, faux pour 0 (mesuré par construction : la formule a rendu `Disponible` sur masse 41). Côté TS, `masseTriee: number | null` ; la migration écrit une cellule **vide** pour « inconnue », jamais 0. Les 561 lots à 0 sans origine et les 25 vides sont des cas de décision (rapport + fichier de décisions), pas de règle silencieuse. Restant négatif (sorties > masse) : statut Épuisé et anomalie au rapport ; même règle côté TS. Préférer `=""` à `ISBLANK` (D-08 cite ISBLANK) : `ISBLANK` est faux sur une cellule contenant `""` ; si le planner garde `ISBLANK`, le TS et la fixture doivent le couvrir par un cas.

### Pitfall 8 : Égalités sur ex æquo de tests
« Dernier test » = date maximale (AGGREGATE 14) ; « taux » et « graines/g » du dernier = **première** ligne de l'onglet des tests qui porte cette date pour le lot et le type (INDEX/MATCH renvoie la première). TS doit choisir la première dans l'ordre des lignes ; la table de vérité contient deux tests à la même date avec des valeurs différentes.

### Pitfall 9 : Sorties de la migration dans le dépôt public
`donnees/migration/` n'est pas ignoré (voir Runtime State). `*.log` l'est. Les rapports (anomalies avec noms d'espèces et de sites) et le plan JSON contiennent des données réelles. Ajouter l'entrée au `.gitignore` dans le plan 1, et un test (ou la garde existante) qui vérifie que `git check-ignore donnees/migration/x` réussit.

### Pitfall 10 : Intégrité du préformatage à 5 000 et 10 000 lignes
Formats posés sur la plage entière en une affectation (mesuré rapide) ; le tableau couvre toutes les lignes préformatées, ce qui fait évaluer les colonnes calculées sur des lignes vides (garde `IF([@Id]="","",…)` obligatoire, sinon `#VALEUR!` revient : c'est la cause de LOT-06 en v1). Les lignes vides calculées sont écrites `t="str"` avec `<v/>` (vérifié), ce que `texteDe` lit comme vide.

## Code Examples

Vérifiés sur ce poste (Excel 16.0, fr-FR) dans les scripts d'essai ; les noms de tables sont ceux d'un exemple, à remplacer par `colonnesV2.ts`.

### Formules (anglais, `Range.Formula`)
```text
// Restant (colonne calculée du Stock) : source de vérité TS = calculerRestantV2
=IF([@Id]="","",IF([@[Masse triée]]="","",ROUND([@[Masse triée]]-SUMIFS(TabMouvements[Masse],TabMouvements[Id],[@Id],TabMouvements[Porte sur],"trié"),3)))

// Statut : clôture non annulée > cascade
=IF([@Id]="","",IF(AND([@Clôture]<>"",[@[Clôture annulée]]=""),[@Clôture],IF(AND([@[Masse triée]]="",[@[Masse brute]]=""),"Masse inconnue",IF([@[Masse triée]]="","À trier",IF([@Restant]<=0,"Épuisé","Disponible")))))

// Dernier comptage (AGGREGATE 14 en forme tableau : pas de CSE, Excel 2010+) ; enregistré _xlfn.AGGREGATE
=IF([@Id]="","",IFERROR(AGGREGATE(14,6,TabTests[Date]/((TabTests[Id]=[@Id])*(TabTests[Type]="comptage")),1),""))

// Graines/g du dernier comptage (INDEX(…,0) évite la formule matricielle) : première ligne ex æquo
=IF([@[Dernier comptage]]="","",INDEX(TabTests[Graines par gramme],MATCH(1,INDEX((TabTests[Id]=[@Id])*(TabTests[Date]=[@[Dernier comptage]])*(TabTests[Type]="comptage"),0),0)))
```
Stockage constaté dans le XML : `<calculatedColumnFormula>` avec `TabStock[[#This Row],[Id]]` (forme longue) et, **dans chaque cellule, une `<f>` complète** (0 formule partagée sur 30 000 cellules calculées) ; une cellule calculée à résultat texte vide est `t="str"` avec `<v/>`. `schema.ts` détecte la colonne calculée par `calculatedColumnFormula` ou par `<f` en première ligne de données : les deux sont présents, donc le détecteur actuel fonctionne sur ce que produit Excel, y compris pour `t="shared"` (`/<f[ >/]/`).

### Nom défini et validation indépendants de la langue
```powershell
# Liste en tableau + nom sur la colonne + validation sur la plage entière
$lo = $wsL.ListObjects.Add(1, $wsL.Range('A1:A4'), $null, 1); $lo.Name = 'TabSites'
[void]$wb.Names.Add('Liste_Sites', '=TabSites[Site]')          # aucun séparateur : sûr en toute langue
$v = $wsS.Range("D2:D$($fin)").Validation; $v.Delete()
$v.Add(3, 1, 1, '=Liste_Sites'); $v.IgnoreBlank = $true         # XML : <formula1>Liste_Sites</formula1>
```

### Nom avec fonctions, conversion locale (si NBVAL est conservé)
```powershell
$tmp = $wsL.Range('Z1')
$tmp.Formula = '=Listes!$A$2:INDEX(Listes!$A:$A,COUNTA(Listes!$A:$A))'
$loc = $tmp.FormulaLocal            # fr : =Listes!$A$2:INDEX(Listes!$A:$A;NBVAL(Listes!$A:$A))
$tmp.ClearContents() | Out-Null
$m = [Type]::Missing
[void]$wb.Names.Add('Liste_X', $m, $true, $m, $m, $m, $m, $loc)   # 8e argument = RefersToLocal
```

### Formats de saisie localisés (à valider au spike)
```powershell
$dec = $xl.International(3)                       # ',' ici
$fmtMasse = '0' + $dec + '000'
$fmtDate  = ($xl.International(21) * 2) + '/' + ($xl.International(20) * 2) + '/' + ($xl.International(19) * 4)  # jj/mm/aaaa ici
$plage.NumberFormat = $fmtMasse                    # écrit un style explicite, donc <c r s/> dans le XML
```

### Mise en forme conditionnelle sans fonction
```powershell
$fc = $rg.FormatConditions.Add(1, 3, '="Épuisé"')  # xlCellValue, xlEqual ; accents OK si .ps1 en UTF-8 avec BOM
$fc.Interior.Color = 13421772
```

### Lecture de l'oracle (TypeScript, SheetJS dense)
```typescript
// Source : essai local, SheetJS 0.20.3 ; valeurs en cache écrites par Excel après CalculateFull + Save
const wb = XLSX.read(bytes, { type: 'array', cellDates: false, cellFormula: false, dense: true });
const cel = wb.Sheets['Stock']['!data']?.[ligne - 1]?.[colonne]; // {t:'n', v:39.5} | {t:'s', v:''}
```

## Mesures réalisées (poste de Tanguy, Excel 16.0, UI fr-FR, fichier synthétique)

| Opération | Résultat |
|-----------|----------|
| Injection `Value2` 2 801×4 / 2 000×4 / 3 000×5 | 117 ms / 22 ms / 31 ms |
| `ListObjects.Add` sur 10 000 / 5 000 / 5 000 lignes | 58 / 15 / 16 ms |
| Colonne calculée restant (5 000 lignes, SUMIFS sur 10 000) | 114 ms |
| Ajout de 5 colonnes par `ListColumns.Add` + formules | **11 435 ms** (à éviter) |
| `CalculateFull` (SUMIFS, 4 AGGREGATE/INDEX-MATCH sur 5 000 lignes × 5 000 tests) | 912 ms |
| `SaveAs` | 416 ms |
| `Workbooks.Open` puis `CalculateFull` | 1 284 ms puis 950 ms |
| Taille du fichier | 598 Ko (feuille Stock 8,4 Mo décompressés, calcChain 670 Ko) |
| Lecture SheetJS dense (3 feuilles) | 360 ms (Node) ; navigateur non mesuré |
| Formules calculées dans le fichier | 30 000, toutes en `<f>` pleines, 0 `t="shared"`, 0 `t="e"` |
| Cellules vides stylées | présentes pour chaque colonne au format non défaut (`@`), absentes pour les colonnes laissées en Général |

Limites de ces mesures : données synthétiques sans les 631 blocs de mise en forme du v1 (le v2 les évite par construction) ; navigateur et Excel d'un autre poste non mesurés ; `fullCalcOnLoad` non posé dans l'essai (l'app le pose à l'export). L'ouverture **humaine** (réparation) n'est pas testable en COM.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Gabarit v1 étendu par `Resize` + `Cells.Replace` (`preparer-base.ps1`) | Classeur v2 bâti par code de zéro | Cycle 2 (D-02) | Pas de reprise des 631 blocs de CF ni des plages `$2994` |
| `Identifiant complet` = formule | Identifiant = saisie figée | Council H5, D-11 | Les mouvements ne se détachent plus d'un renommage de code |
| « Pépinière / Ventes » (TEXT) | Statut + restant | D-20 | Fin de `#VALEUR!` en fr (cause : `TEXT` avec format anglais) |
| `lireClasseur` mono-schéma v1 | Lecteur générique de tables | Phase 5 (tables.ts), phase 6 (convergence) | Voir Pattern 4 |

**Deprecated/outdated :** `xlsx@0.18.5` du registre npm (déjà écarté) ; ExcelJS / SheetJS en écriture (perte de validations x14, tables) : inchangé.

## Open Questions

1. **Nom défini : `TabX[Col]` ou INDEX/NBVAL (D-16) ?**
   - Known : les deux fonctionnent ; `TabX[Col]` est indépendant de la langue et s'étend avec le tableau ; INDEX/NBVAL exige la conversion `FormulaLocal` et ne change rien tant que les tableaux de listes ne sont pas préformatés.
   - Unclear : D-16 verrouille INDEX/NBVAL « qui coupe les lignes vides ».
   - Recommendation : le planner tranche (c'est un détail d'implémentation du même objectif LIST-01) ; défaut proposé : `=TabX[Col]`, noté comme écart mineur à D-16 dans le plan, avec repli NBVAL documenté. Si le planner veut garder la lettre de D-16, utiliser la conversion Formula→FormulaLocal.

2. **Formats de date localisés par `International(19/20/21)`.** Non vérifié. À fermer au spike ; repli : ne poser en `NumberFormat` que `@` et `0` et laisser la date à un format copié depuis une cellule formatée par `NumberFormatLocal`.

3. **Perf de lecture du plan JSON en PowerShell 5.1** (Pitfall 6). À mesurer au spike.

4. **Remarques réelles : nombre de formes** non vues (interdit d'ouvrir `donnees/`). Le script `couverture-remarques.ts` (formes lettres→a, chiffres→9) donne le décompte local ; l'extraction est itérative et mesurée par ce rapport, ce qui conditionne le nombre de passes du plan 3.

5. **Arrondi `arrondir3` identique à `ROUND` d'Excel** (Pitfall 3) : à valider sur la table de vérité au spike.

6. **Excel de l'utilisatrice** : version inconnue ; toutes les fonctions retenues (SUMIFS, IFERROR 2007 ; AGGREGATE 2010 écrit `_xlfn.AGGREGATE`) sont disponibles dès Excel 2010. Pas de `TEXTJOIN`, `XLOOKUP`, `FILTER`, `LET`, tableaux dynamiques.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Microsoft Excel (COM) | Construction, oracle, portes COM | ✓ (ProgID `Excel.Application.16`, instancié) | 16.0, UI 1036 fr-FR, décimale `,`, liste `;` | Option (c) du council (non nécessaire d'après les mesures) |
| Windows PowerShell | `construire-v2.ps1` | ✓ | 5.1 | — |
| Node + tsx + vitest | Transformation, tests | ✓ (`package.json`, `engines >=22.12`) | tsx 4.23.15, vitest 5.1.2 | — |
| Git (`check-ignore`) | Vérification de l'ignorance de `donnees/migration/` | ✓ | — | — |
| PowerShell 7 | — | non supposé | — | Rester compatible 5.1 |

**Missing dependencies with no fallback :** aucune.
**Note :** la culture Windows est fr-CH (`Get-Culture`) tandis que l'UI Excel est le français (LanguageID 1036) ; les tests de localisation doivent tourner sur ce poste tel quel. Un processus Excel peut subsister si une session COM d'essai est interrompue : surveiller `EXCEL.EXE` avant de relancer (non tué ici).

## Découpage en vagues recommandé

Granularité grossière. Les plans bloquants vont en dernière vague (règle gsd-file-manuelle) ; aucune intervention humaine n'est B1/B2 dans cette phase : les décisions de reprise ont un défaut réversible (suffixes déterministes), et MIGR-04 est un constat sur un exécutable que l'agent n'a pas le droit de juger (Excel COM répare en silence).

| Vague | Plan | Contenu | Dépend |
|-------|------|---------|--------|
| 1 | **05-01 Spike COM** (premier plan, D-03) | `.gitignore` (`donnees/migration/`) ; `scripts/migration/spike/*.ps1` ; mini-classeur v2 synthétique (échelle 5 000/10 000) ; critères D-03 plus : (a) relecture de `RefersTo` et `Evaluate` des noms, (b) formats localisés `International(19/20/21)`, (c) temps de lecture JSON 5 Mo en PS 5.1, (d) `<c r s/>` par colonne de saisie, (e) CF/validations par plage entière, (f) arrondi `arrondir3` vs `ROUND` sur cas limites ; prototype local d'écriture d'une cellule vide stylée (le critère « `ajouterLigne` passe » ne peut pas utiliser `ajouterLigne`, voir Pattern 4 et Incompatibilités) ; rapport de spike (comptes seulement) tranchant (d) vs (c) | — |
| 1 | **05-02 Règles pures** (parallèle, fichiers disjoints) | `src/domaine/stock/statut.ts`, `arrondir3`, `calculerRestantV2`, `verite.json` (cas : clôture annulée, brut seul, 0 vs vide, restant négatif, ex æquo, casse des identifiants, jokers) ; tests ; extension de `stock.ts` sans casser l'existant (v1 encore utilisé par l'app) | — |
| 2 | **05-03 Transformation pure + décisions** | `src/domaine/migration/*`, schéma zod des décisions, plan canonique + condensat, rapports (MIGR-02/03), tests propriétés ; `couverture-remarques.ts` | 05-02 |
| 2 | **05-04 Spécification des colonnes + lecteur générique** | `colonnesV2.ts` (formules du Pattern 1, aucune lettre figée), export de `parcourirTables`, `xlsx/tables.ts`, tests sur `mini-classeur.xlsx` v1 (régression) | 05-01 |
| 3 | **05-05 Constructeur COM + fixture + contrat** | `construire-v2.ps1`, `localisation.ps1`, fixture `tests/fixtures/v2/mini-v2.xlsx` produite depuis un plan synthétique, test de contrat Vitest, parité sur fixture (cache Excel vs TS) | 05-03, 05-04 |
| 4 | **05-06 CLI, contrôle et rapports** | `migrer.ts` (refus sans décisions, SHA-256 source avant/après), `controler-v2.ts`, `verifier-v2-com.ps1`, `verifier-dist` (sentinelle `MARQUEUR_MIGRATION_V2`), run synthétique de bout en bout | 05-05 |
| 5 | **05-07 Passage sur la vraie base (poste de Tanguy) et recette** | Run sur `donnees/prepare/…v1.xlsx`, parité sur les 2 801 lots, rapports sous `donnees/migration/`, onglet « Instructions » ; `<manual-items>` : item `verify` MIGR-04 (ouvrir le v2 dans Excel français, aucune réparation, listes déroulantes, couleurs, formules recalculées ; `blocks: 6`) ; item `decision-confirm` éventuel sur les suffixes de doublons (défaut déterministe, `blocks: 6`) | 05-06 |

Les deux items humains sont **différables** (`autonomous: true`) ; si le planner juge que la phase 6 ne doit pas démarrer sur un v2 non ouvert par un humain, requalifier MIGR-04 en B1 (la phase 6 consomme la structure du fichier validé) et créer un plan bloquant minimal en dernière vague. Tanguy peut requalifier depuis `/argos`.

## Incompatibilités entre décisions verrouillées et réalité technique

1. **D-02 point 3 / D-08 (« relecture avec `lireClasseur` ») :** impossible tel quel. `lireClasseur` est câblé v1 et refuse de lire une colonne calculée ; l'oracle impose de lire des colonnes calculées. Solution prévue : lecteur générique `tables.ts` (plan 05-04). Pas de contradiction avec l'esprit de D-02.
2. **D-03 (« `ajouterLigne` passe sur le fichier ») :** `ajouterLigne`/`ecrireLigne` exigent `TabStock`/`TabSorties`, les lettres `A C K Q R` et `F`, et les en-têtes v1 (`listesFigees`, `verifierAccordColonnes`, `enteteNumeroLot`). Un fichier v2 est refusé (`desaccord_colonnes`). Le spike valide le **mécanisme** (cellule `<c r s/>` stylée trouvée par `localiserCellule`, remplacement par `inlineStr`, régénération JSZip, relecture par SheetJS) avec un prototype local ; l'adaptation de `ecrireLigne` à une spécification v2 est la phase 6 (APP-01).
3. **D-16 (« `Validation.Add` interprète la formule dans la langue de l'interface ») :** vrai mais **incomplet**. `Names.Add`, `FormatConditions.Add` et `NumberFormat` ont le même comportement, et `Names.Add` peut enregistrer silencieusement une fonction anglaise comme fonction inconnue (`_xludf.`). Les formules de nom avec `NBVAL` doivent passer par `FormulaLocal`, ou être remplacées par `=TabX[Col]`.
4. **D-07 / D-02 (« hors dépôt, sous `donnees/` ») :** `.gitignore` n'ignore que `donnees/source/`, `donnees/prepare/`, `donnees/garde/`. Un dossier `donnees/migration/` serait suivi par git. À corriger avant toute écriture.
5. **D-08 (« ISBLANK ») :** `ISBLANK` est faux sur une cellule dont la formule rend `""` ; les colonnes calculées qui en lisent d'autres (statut lisant « Restant ») doivent utiliser `=""`. Pas un blocage : choix d'écriture à noter dans la spécification.

## Sources

### Primary (HIGH confidence)
- Lecture du code du dépôt : `src/domaine/xlsx/{schema,lecture,ecriture,ajouterLigne,zip,fullCalc}.ts`, `src/domaine/modele/colonnes.ts`, `src/domaine/stock/stock.ts`, `scripts/base/preparer-base.ps1`, `scripts/recette/verifier-excel-com.ps1`, `scripts/fixtures/*`, `scripts/verifier-dist.mjs`, `package.json`, `.gitignore`, `tests/fixtures/chemins.ts`.
- Mesures COM sur ce poste (Excel 16.0, interface fr-FR) : scripts d'essai dans le dossier de session, fichiers `mini.xlsx`, `echelle.xlsx`, `cf.xlsx`, `txt.xlsx`, avec relecture du XML (`workbook.xml`, `tableN.xml`, `sheetN.xml`).
- `.planning/phases/05-…/05-CONTEXT.md`, `.arthemis/reports/llm-council-2.md`, `docs/roadmap/AMELIORATION_TABLEAU.md`, `.planning/REQUIREMENTS.md`, `.claude/skills/gsd-file-manuelle/SKILL.md`.

### Secondary (MEDIUM confidence)
- Connaissance des énumérations COM (`xlApplicationInternational` : 19 année, 20 mois, 21 jour ; `Calculation` -4135 manuel, -4105 automatique ; `xlSrcRange` 1, `xlYes` 1, `xlValidateList` 3, `xlCellValue` 1, `xlExpression` 2) : constantes utilisées dans les essais réussis, sauf `International(19/20/21)` non exercé.

### Tertiary (LOW confidence)
- Comportement de `ConvertFrom-Json` 5.1 sur 5 Mo ; équivalence exacte `ROUND` Excel / `arrondir3` : marqués « à fermer au spike ».
- Aucun appel Context7 ni web : le sujet est le comportement d'un Excel précis, mieux établi par mesure directe que par documentation générale.

## Metadata

**Confidence breakdown:**
- Standard stack : HAUTE, rien de nouveau, tout est installé et mesuré.
- Architecture : HAUTE sur la faisabilité COM et la structure XML produite ; MOYENNE sur la forme finale de `colonnesV2.ts` et du découpage des plans.
- Pitfalls : HAUTE pour les 8 premiers (mesurés), MOYENNE pour l'arrondi, BASSE pour `ConvertFrom-Json`.

**Research date :** 2026-12-08
**Valid until :** 2026-12-22 pour le COM (dépend de la version d'Excel installée) ; revalider si Office est mis à jour ou si l'exécution a lieu sur un autre poste.

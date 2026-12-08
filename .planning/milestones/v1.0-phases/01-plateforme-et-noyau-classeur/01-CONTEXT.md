# Phase 1 : Plateforme et noyau classeur : Context

**Gathered:** 2026-12-04
**Status:** Ready for planning

<domain>
## Phase Boundary

La phase 1 prouve les fondations dans les conditions réelles :
- un spike de publication sur claude.ai, en premier ;
- le shell de l'app avec l'écran d'état des capacités ;
- le noyau xlsx (lecture et écriture chirurgicale) testé sur le vrai classeur ;
- la base préparée (plus de 1 000 lignes libres) et son rapport d'anomalies ;
- les règles métier : numéro de lot, stock, « stock inconnu ».

Hors de cette phase :
- la persistance dans l'app : asset, pointeur, amorçage, restauration (phase 2) ;
- la réception par photo (phase 3) ;
- les sorties et la livraison (phase 4).

Exigences : PLAT-01, PLAT-04, XLSX-01 à 05, BASE-01, BASE-02, METIER-01 à 03.
</domain>

<decisions>
## Implementation Decisions

### Spike de publication (en premier, page jetable)

- **D-01 :** la page du spike est distincte de l'app, buildée par le vrai pipeline Vite en multi-fichiers. Elle est publiée sur le compte de Tanguy avec le manifeste `{sample:{images:true}, assets:{}, db:{}, downloads:{}}`.
- **D-02 :** la publication est un geste sur un compte. L'exécution s'arrête pour l'accord de Tanguy (bloquant B3), puis Claude Code publie avec l'outil Artifact (`file_path` vers `dist/index.html`, plus `files`).
- **D-03 :** les tests du spike, tels que fixés par le conseil :

  | Test | Ce qu'il vérifie |
  |---|---|
  | S1 | Capacités et `sample.limits()` |
  | S2 | Chunk `?raw` du seed |
  | S3 | xlsx refusé, puis `text/plain` d'environ 1 Mo relu avec le même SHA, et `maxBytes` |
  | S4 | Pointeur après rechargement, bail refusé à un second détenteur |
  | S5 | Republication sur la même URL : la base survit |
  | S6 | `downloads.save` puis ouverture dans Excel |
  | S7 | `sample` sur une CANVA1 remplie à la main et photographiée : page entière contre bandeaux |
  | S8 | App Claude mobile |
  | S9 | Réinstallation à blanc sur le **second compte Claude de Tanguy** (il en a un) |

  Les résultats sont écrits dans `db` `spike/resultats` et relus par Claude Code (ArtifactData).
- **D-04 :** les tests qui demandent des mains humaines sont bloquants B3 :
  - S6 : ouvrir le fichier dans Excel ;
  - S7 : remplir et photographier une fiche ;
  - S8 : téléphone ;
  - S9 : second compte.
- **D-05 :** critère d'abandon : S3 (avec son repli) ou S5 en échec. On arrête le cycle et on escalade à Tanguy.

  Replis :

  | Échec | Repli |
  |---|---|
  | S2 | `vite-plugin-singlefile` |
  | S3 | Enveloppe JSON, puis documents `db` de 200 Kio |
  | S7 ou S8 | H7 : saisie manuelle d'abord |

### Noyau xlsx (fonctions pures, `src/domaine/xlsx/`)

- **D-06 :** à l'exécution, seule la feuille (`sheet4.xml` Stock, `sheet5.xml` Sorties) change.
  - `fullCalcOnLoad="1"` est posé une fois dans la base préparée.
  - Écriture en `inlineStr`, sans toucher `sharedStrings`, `calcChain`, `ref` ni `dimension`.
- **D-07 :** `ecrireLigne(xmlFeuille, schemaTable, valeurs) → {xml, patchs[]}` travaille sur des chaînes. JSZip n'intervient qu'aux bords.
  - **Ligne cible** = celle qui suit la dernière ligne contenant une saisie. On ne bouche jamais un trou.
  - **Garde-fous** :
    - occurrence unique ;
    - cellule vide (formes `<c …/>` et `<c …></c>` tolérées, toute autre forme refusée) ;
    - colonne de saisie contrôlée par la table **et** par la liste figée A, C, K, Q, R pour Stock (F pour Sorties). En cas de désaccord, refus.
- **D-08 :** **numéro de lot toujours en texte** (`inlineStr`). Les existants sont en `t="s"`, et `Sorties!F` comme la somme de K font une correspondance exacte.
  - Dates : numéro de série UTC, système 1900.
  - Nombres : sans notation exponentielle.
  - Texte : échappé, caractères interdits par XML 1.0 retirés.
- **D-09 :** lecture par **nom d'en-tête**, jamais par lettre de colonne (un en-tête contient `_x000a_`).
  - Lecture seule : SheetJS CE 0.20.3, ou parseur maison. Choix au planificateur, la recherche STACK recommande SheetJS en lecture seule.
  - Les valeurs en cache des formules ne sont jamais utilisées.
- **D-10 :** tests :
  - toutes les parties décompressées sont identiques sauf la feuille ;
  - patch inverse, puis identique à l'original ;
  - relecture par SheetJS ;
  - fast-check sur les chaînes ;
  - 50 écritures successives ;
  - épuisement des lignes ;
  - **vrai classeur en fixture locale** (`donnees/source/`, hors git) plus un **mini-classeur synthétique commité** pour la CI.
- **D-11 :** recette XLSX-05 en deux portes : un script PowerShell COM qui compare les comptes à l'original, puis une **ouverture humaine dans Excel** (bloquant B3), consignée dans `.arthemis/reports/recette-excel-1.md`.

### Base préparée (BASE-01/02)

- **D-12 :** extension à au moins 1 000 lignes libres par **automatisation COM d'Excel sur le PC de Tanguy** (`ListObject.Resize`). Excel prolonge lui-même les colonnes calculées, les mises en forme conditionnelles et les validations.
  - Les plages fixes (`Stock!$B$2:$B$2994`, `Sorties!$C$2:$C$3025`, `Listes!$A$2:$A$622`, ainsi que les plages des formules F de Sorties et K de Stock) sont réécrites sur la nouvelle borne.
  - Ensuite, un post-traitement XML unique pose `fullCalcOnLoad="1"`.
  - La base produite repasse toute la suite du noyau, car Excel peut avoir modifié la sérialisation.
- **D-13 :** l'historique reste intact. Aucune correction : les anomalies sont listées dans `donnees/prepare/anomalies.csv` (ouvrable dans Excel) plus `donnees/prepare/RAPPORT_ANOMALIES.md` :
  - doublons ;
  - numéros hors format ;
  - années incohérentes ;
  - espèces hors liste ;
  - masses triées à 0 ;
  - clients combinés.

  Le classeur original est conservé.
- **D-14 :** `donnees/prepare/` reste hors git tant que le dépôt privé n'est pas confirmé. Le seed base64 n'est produit qu'en phase 2.

### Règles métier (`src/domaine/lot`, `src/domaine/stock`)

- **D-15 :** numéro de lot `AASSII` = année ISO + semaine ISO + rang, avec rang = rang maximal existant pour cette semaine + 1. Tests sur les dates charnières : 2020-12-31, 2024-12-30, 2026-12-28 à 2027-01-04. Aucun lot existant n'est renuméroté. Hypothèse H2, à valider par l'utilisatrice.
- **D-16 :** stock restant = masse triée − somme des sorties du lot, rectifications négatives comprises. Graines disponibles = restant × graines/g, comme la colonne Q.
- **D-17 : règle « masse triée 0 », choisie par Tanguy** :

  | Cas | Affichage |
  |---|---|
  | Remarque contenant « Masse triée d'origine » | **Stock inconnu** (la masse d'origine est affichée à titre d'information) |
  | Remarque contenant « Éliminé » ou « Entièrement fourni » | **Épuisé** |
  | 0 sans remarque, ou masse vide | **Stock inconnu** |

  Jamais un « 0 g disponible ».

### Shell et état des capacités (PLAT-01, PLAT-04)

- **D-18 :** la phase 1 livre le shell PC d'abord du plan de design v0.2 (rail vert SIRAS, tokens) et l'écran **Réglages › État de l'app**. Les écrans métier sont des emplacements vides annoncés.
- **D-19 :** `resoudrePlateforme()` est appelé une seule fois : réel si `window.claude` existe, factice en développement par `import()` sous `DEV`, sinon « Ouvrez l'app dans Claude ».
  - Statuts : `disponible | absente | refusee | indisponible`.
  - Absence du factice dans `dist/` vérifiée par grep.
  - Une suite de tests de contrat unique tourne contre le factice et contre le réel (écran de diagnostic caché).

### Outillage

- **D-20 :** Node 24.14.1 est installé. On ne met pas Node à jour (geste système) : on retient des versions compatibles, par exemple jsdom ^26 ou happy-dom pour les rares tests d'interface. Les tests du domaine tournent en environnement `node`.
- **D-21 :** gate = `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Le linter et le formateur sont posés dès le départ (manque connu du socle).

### Claude's Discretion

- L'organisation fine des fichiers sous `src/`.
- Le choix entre SheetJS et un parseur maison pour la lecture.
- La forme de l'écran de diagnostic caché.
- Le format exact des colonnes de `anomalies.csv`.
</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Cadrage et architecture
- `.arthemis/reports/cadrage-1.md` : périmètre, hypothèses H1 à H7, six faits.
- `.arthemis/reports/llm-council-1.md` : architecture retenue (écriture, persistance, lecture, ports, spike), alternatives écartées.
- `CLAUDE.md` : décisions structurantes, conventions, pièges des données.
- `C:\Users\Tanguy\.claude\skills\arthemis-orchestrator\references\socle-technique.md` §2 et §3 : les 7 invariants et les pièges de persistance.

### Recherche
- `.planning/research/SUMMARY.md`, `STACK.md` (versions, prototype JSZip mesuré), `PITFALLS.md` (19 pièges), `ARCHITECTURE.md`.

### Design
- `docs/design/DESIGN_PLAN.md` (v0.2 validée) et `docs/design/maquette.html` : tokens, rail, écran d'état.

### Plateforme
- `C:\Users\Tanguy\AppData\Local\Temp\claude\bundled-skills\2.1.331\fe5af367db5c7c7fdfae722390ae18af\artifact-capabilities\0.2.100\*.d.ts` : `claude`, `sample`, `assets`, `db`, `downloads`, `artifact`. À copier dans `src/types/claude/`.

### Données
- `donnees/source/Stock_graines_15 oct 2026.xlsx` : le vrai classeur (Stock = `sheet4`, Sorties = `sheet5`, `TabStock` `A1:R2994`, `TabSorties` `A1:G3025`).
- `donnees/source/Fiche identification lots - CANVA1.pdf` : fiche de référence (pour S7).
- `QUESTIONS_UTILISATRICE.md` : questions ouvertes (9 : masse triée à 0).
</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- Aucun code applicatif : projet neuf.
- Prototype JSZip d'écriture de la ligne 2803 décrit dans `research/STACK.md`, à réécrire proprement.

### Established Patterns
- Socle web_saas : Vite, TypeScript 6.0.x, React 19, Zustand 5, Vitest 5, zod 4.

### Integration Points
- Outil Artifact de Claude Code pour publier (`file_path` plus `files`, 255 fichiers au plus) ; ArtifactData pour relire `db`.
</code_context>

<specifics>
## Specific Ideas

- Le spike écrit ses résultats dans `db` pour que Claude Code les relise sans capture : la preuve est vérifiable par l'outil.
- Fiche CANVA1 pour S7 : Tanguy la remplit à la main, en écriture volontairement imparfaite, et la photographie au téléphone.
</specifics>

<deferred>
## Deferred Ideas

- Persistance dans l'app, amorçage, restauration : phase 2.
- Redressement des photos à 4 coins : revu après S7 et les vraies fiches.
- Validateur Open XML SDK dans le gate : option si la recette Excel révèle des défauts.
- Extension automatique des tableaux depuis l'app (AMEL-04) : v2.
</deferred>

---

*Phase: 01-plateforme-et-noyau-classeur*
*Context gathered: 2026-12-04*

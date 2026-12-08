# Phase 2 : Base vivante et consultation - Research

**Researched:** 2026-12-04
**Domain :** persistance d'un classeur xlsx dans les capacités claude.ai (`assets` + `db` + `downloads`), amorçage depuis un fichier annexe, recherche en mémoire sur 2 801 lots, signature d'export pour la restauration
**Confidence :** HAUTE sur le contrat des capacités et sur le protocole atomique (contrats `.d.ts` lus, spike S1 à S9 réel) ; MOYENNE sur la lecture d'un fichier annexe par `fetch` relatif (jamais jouée en réel) et sur la préservation de `docProps/custom.xml` par Excel (à prouver par script COM)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01 :** le dépôt GitHub est PUBLIC (décision de Tanguy). La base préparée de l'utilisatrice n'entre JAMAIS dans le dépôt, ni dans `publication/`, ni dans un commit. `donnees/` reste exclu par `.gitignore`.
- **D-02 :** la base est **transmise à part** : Tanguy envoie le classeur préparé à l'utilisatrice (mail ou clé). Elle le laisse dans Téléchargements ou le pose dans le dossier de travail de l'installation.
- **D-03 :** c'est le Claude installateur (INSTALLATION.md) qui l'embarque : il cherche le classeur préparé (nom attendu à fixer par le planner, par ex. `SIRAS_base_*.xlsx`, dans le dossier de travail puis dans Téléchargements), le convertit en fichier texte base64 (un `.xlsx` brut est refusé par la publication et par `assets`), et le publie comme fichier annexe de l'artifact `app`, sans jamais le committer ni le copier dans le dossier du dépôt téléchargé. Sans fichier trouvé, il demande à l'utilisatrice où elle l'a mis ; il ne publie jamais une app sans base lors d'une première installation.
- **D-04 :** au premier lancement, l'app s'amorce une seule fois depuis ce fichier annexe : contrôle de l'empreinte SHA-256 (attendue fournie avec le fichier, par ex. dans un petit manifeste écrit par l'installateur ou par le script de préparation de la base), validation par le noyau xlsx, puis rangement en asset texte base64 et pointeur dans `db` (PLAT-02). Une fois amorcée, la base rangée fait foi : une republication (mise à jour de l'app) ne réamorce jamais et n'écrase jamais la base vivante, même si le fichier annexe est encore présent.
- **D-05 :** le critère 1 de la phase (« base préparée livrée dans le build ») se lit désormais « base préparée livrée avec la publication, transmise à part ». L'utilisatrice n'importe toujours rien elle-même dans l'app.
- **D-06 :** côté développeur, un script prépare le fichier à transmettre (classeur préparé + empreinte), à partir de `donnees/prepare/`, hors git.
- **D-07 :** écrans, navigation et états non nominaux : ceux du plan de design validé (`docs/design/DESIGN_PLAN.md` §5 « Stock, fiche d'un lot », §6 carte de navigation, §7 états). Recherche par une seule zone de saisie (numéro, espèce nom ou code, site, client, année ; ex. « agathis 2019 »), bouton « Effacer les filtres » si aucun résultat ; fiche du lot avec étiquette kraft, stock restant (ou « Stock inconnu »), graines disponibles, sorties, qualité, photo d'origine ou « Pas de photo pour ce lot (saisi avant l'app) ».
- **D-08 :** règles métier de la phase 1 : stock restant et graines disponibles recalculés par `src/domaine/stock` (jamais le cache des formules) ; règle D-17 masse triée 0 (« Stock inconnu ») ; numéro de lot D-15. Ce câblage lève l'écart A2 de la vérification de la phase 1.
- **D-09 :** enregistrement : asset texte base64 + empreinte SHA-256, pointeur de version courante dans `db`, ordre upload → pointeur → ménage, 3 versions gardées ; une interruption ne laisse jamais l'app sans classeur valide (PLAT-02, prouvé par S3/S3c/S4a/S4b du spike).
- **D-10 :** au chargement d'un classeur (amorçage et restauration), vérifier ou poser `fullCalcOnLoad` (écart A1 de la vérification de la phase 1).
- **D-11 :** export : `downloads.save` depuis un clic, nom `Stock_graines_AAAA-MM-JJ.xlsx`, `fullCalcOnLoad` forcé (EXPORT-01).
- **D-12 :** restauration de secours (PLAT-05) : bouton discret dans Plus › Secours, confirmation en deux temps, n'accepte qu'un Excel exporté par l'app (empreinte vérifiée), refuse tout autre fichier.
- **D-13 :** absence d'une capacité : la fonction est désactivée avec sa raison, jamais l'état le plus permissif.

### Claude's Discretion

- Format exact du fichier annexe et de son manifeste d'empreinte, nom attendu du classeur, emplacement de recherche.
- Ordre et contenu des résultats de recherche, tri, pagination ou virtualisation de la liste (2 801 lots).
- Contenu précis du bloc « Qualité » de la fiche (date de comptage, graines/g, mise en germination, taux de germination).
- Moyen de signer un export pour que la restauration le reconnaisse (empreinte enregistrée dans `db`, propriété personnalisée du classeur, etc.).

### Deferred Ideas (OUT OF SCOPE)

- Confirmer le support de prise de photo : phase 3.
- Confirmer qui remplit la fiche de réception : phase 3.
- Intégrer les réponses de l'utilisatrice aux questions 10 à 20 : en attente.
- Trancher le cas des 2 031 lots à masse triée 0 : règle provisoire D-17 déjà appliquée, réponse de l'utilisatrice attendue.
- Valider la règle du numéro de lot AASSII : règle D-15 provisoire (sert en phase 3).
- Caler la lecture sur les vraies fiches : phase 3.

Hors périmètre : réception par photo (phase 3), saisie des sorties (phase 4 ; le bouton « Enregistrer une sortie » de la fiche du lot reste un emplacement annoncé).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PLAT-02 | Classeur rangé en asset texte base64 + empreinte, pointeur dans `db`, jamais sans classeur valide (upload → pointeur → ménage, 3 versions) | §Protocole atomique, §Modèle `db`, §Tests d'atomicité par panne injectée, §Verrou |
| PLAT-03 | Amorçage seul au premier lancement avec la base préparée, sans import par l'utilisatrice | §Fichier annexe, §Amorçage, §Installateur, §Piège réinstallation sur un nouvel artifact |
| PLAT-05 | Restauration de secours depuis un Excel exporté par l'app (empreinte vérifiée), refus de tout autre fichier | §Signature des exports (custom.xml + empreinte de contenu), §Restauration |
| STOCK-01 | Recherche par numéro, espèce (nom ou code), site, client ou année | §Recherche en mémoire |
| STOCK-02 | Fiche du lot : réception, stock restant, sorties, qualité, photo d'origine | §Fiche du lot, §Photo d'origine, §Doublons de numéros de lot |
| EXPORT-01 | Téléchargement d'un clic du classeur à jour | §Export |
</phase_requirements>

## Summary

La phase tient en trois chantiers indépendants qui se rejoignent dans un store : (1) un **dépôt de la base** (`src/base/`) qui charge, amorce, enregistre et restaure le classeur via `assets` + `db`, avec un protocole upload → pointeur → ménage dont l'atomicité se prouve en **injectant une panne à chaque appel plateforme** dans le factice ; (2) un **domaine de signature et d'intégrité** (`fullCalcOnLoad`, empreinte de contenu, propriété personnalisée `docProps/custom.xml`) réutilisé à l'amorçage, à l'export et à la restauration ; (3) une **consultation en mémoire** (index de recherche normalisé, fiche du lot par jointure, photo lue dans `db`) sur 2 801 lots, sans bibliothèque de recherche.

Tout ce qui est nécessaire existe déjà dans la plateforme réelle et a été mesuré au spike : upload `text/plain` de 1 Mio (≈ 0,7 s), relecture par `/_blob/<id>` (S4a), bail exclusif `acquire` (S4b), survie à la republication (S5), `downloads.save` d'un `.xlsx` (S6). La base préparée pèse 683 852 octets, soit **911 804 caractères base64** (< 1 Mio), loin des limites (asset 20 Mio, document `db` 256 Kio : le pointeur ne fait que quelques centaines d'octets). Lecture complète du classeur : 476 ms ; SHA-256 : 2 ms ; base64 par morceaux de `btoa` : 43 ms.

Deux inconnues réelles restent à lever par une recette sur le vrai claude.ai : la lecture d'un fichier annexe publié avec la page par `fetch('./base/…')` (seul le chargement d'un chunk JS en `import()` est prouvé : S2/S9), et la survie de `docProps/custom.xml` à un enregistrement par Excel (à prouver par COM sur le poste de Tanguy). Deux faits de données changent la conception de l'UI : **1 790 lots sur 2 801 sont en « Stock inconnu »** (l'état majoritaire ne doit pas être alarmant) et **24 numéros de lot sont en double** (2 lots en double ont des sorties : la jointure par numéro est ambiguë).

**Primary recommendation :** amorcer et enregistrer par le même module `depot` (verrou `acquire` sur un document séparé, pointeur unique `base/pointeur` portant `courant` + 2 `precedentes`, lecture par `/_blob/<id>` avec vérification SHA-256 et repli sur la version précédente), signer chaque export par une propriété `docProps/custom.xml` contenant une empreinte du contenu (lots, sorties, listes) ; livrer la base **signée par le script de préparation** dans un seul `.xlsx` que l'installateur convertit en `base/SIRAS_base.json` (`{format, nom, octets, sha256, b64}`) publié en fichier annexe.

## Project Constraints (from CLAUDE.md)

- Français partout : interface, messages, commentaires, commits `type(scope): sujet`.
- Logique métier en modules purs `src/domaine/`, testés sans DOM (environnement node) ; toute donnée entrante validée (zod).
- Écriture chirurgicale du xlsx par JSZip, jamais de réécriture complète ; `fullCalcOnLoad` forcé ; aucune bibliothèque qui réécrit le classeur.
- Couleurs uniquement par variables CSS (garde `verifier-tokens`), deux thèmes.
- Le factice n'est jamais dans le build de production (garde `verifier-dist`) ; l'absence d'une capacité ne donne jamais l'état le plus permissif.
- Pas de réseau côté page (zéro CDN) ; masses en grammes.
- Dépôt PUBLIC (D-01) : aucune donnée de l'utilisatrice dans le dépôt, `publication/` ni dans un commit.
- Workflow : toute édition passe par une commande GSD ; commandes à taper par l'utilisatrice en un bloc PowerShell qui commence par `Set-Location`.
- Node local 24.14.1, jsdom épinglé en 26.1.0 (D-20) ; ne pas relever sans décision.
- Shell Windows : script de plus de 3 lignes écrit avec Write puis exécuté ; JSON sans BOM.

## Standard Stack

Aucune nouvelle dépendance n'est nécessaire. Tout se fait avec l'existant.

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| jszip | 3.10.2 (déjà installé) | Ouvrir le xlsx, ajouter `docProps/custom.xml`, régénérer | Décision de Tanguy ; `ouvrirClasseur` / `regenererClasseur` existent |
| xlsx (SheetJS CE) | 0.20.3 (déjà installé) | Lecture seule via `lireClasseur` | Existant, 476 ms pour la base complète |
| zod | 4.6.7 | Valider l'annexe, le pointeur `db`, la signature, tout ce qui entre | Règle projet |
| zustand | 5.1.0 | `baseStore` (octets, classeur, séquence, index) | Socle ARTHEMIS |
| Web Crypto `crypto.subtle.digest('SHA-256')` | natif | Empreintes | Déjà utilisé au spike dans la page ; présent aussi sous Node et jsdom 26 (vérifié) |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| lucide-react | 1.87.0 | Icônes (Search, Download, ShieldAlert…) | Importer une par une |
| fast-check | 4.11.0 | Propriétés : aller-retour base64, recherche, signature | Déjà installé |
| @testing-library/react | 16.3.3 | Tests UI | jsdom seulement pour `src/ui/` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Index maison (chaînes normalisées) | fuse.js, minisearch, lunr | 2 801 lignes : un balayage linéaire prend < 5 ms ; une bibliothèque ajoute du poids et du flou (fautes de frappe) non demandé |
| Pagination « Afficher plus » | react-window / virtualisation | Plus de code et de pièges jsdom/accessibilité pour 2 801 lignes filtrées ; la pagination par 100 est testable et accessible |
| `Uint8Array.toBase64` | `btoa` par morceaux de 32 Kio | `toBase64` est **absent** de Node 24.14.1 (vérifié) ; `btoa` par morceaux : 43 ms pour 684 Ko |
| Signature par empreinte seulement dans `db` | Propriété `docProps/custom.xml` | `db` perdue = exactement le sinistre visé par PLAT-05, donc inutilisable ; voir §Signature |

**Installation :** aucune (`package.json` inchangé).

**Version verification :** inchangée depuis la phase 1 (`package.json` : jszip 3.10.2, zod 4.6.7, zustand 5.1.0, vitest 5.1.2, jsdom 26.1.0). Aucune bibliothèque nouvelle à vérifier au registre.

## Contrat réel des capacités (lu dans `src/types/claude/*.d.ts`, contrat 0.2.100 ; mesures spike 0.2.101)

| Sujet | Fait établi | Source | Confiance |
|-------|-------------|--------|-----------|
| `assets.upload(blob, {type})` | Types texte acceptés : `text/csv`, `text/markdown`, `application/json`, `text/plain`, `text/css`, `text/javascript` ; type **exact** (pas de `;charset`) ; UTF-8 obligatoire ; 1 octet à 20 Mio (2 Mio SVG, 16 Mio CSS/JS) ; un `.xlsx` → `unsupported_type` (C1 PASS en réel) | assets.d.ts l.112-136, spike C1 | HAUTE |
| Id d'asset | Durable ; l'affichage se reconstruit en `"/_blob/" + id` (seul chemin racine servi) ; relecture par `fetch('/_blob/'+id)` prouvée (S4a PASS, aussi sur compte neuf S9) | assets.d.ts, spike S4a | HAUTE |
| `assets.delete(ref)` | Idempotent (`{deleted:false}` si absent, C3 PASS) ; irréversible et valable pour tous | assets.d.ts, C3 | HAUTE |
| `assets.list()` | Sans noms ni sens : à n'utiliser que pour le ménage ; `usage` mesuré : 1 073 741 824 octets, 5 000 fichiers | assets.d.ts, S1 | HAUTE |
| Upload non transactionnel avec `db` | « Écrire l'id dans le document juste après ; un pointeur dont l'asset répond 404 se traite comme manquant » | assets.d.ts l.311-314 | HAUTE |
| Taille max d'un asset mesurée | **Non mesurée** (20 Mio du contrat). Nos 0,9 Mio sont 22 fois en dessous : sans risque | spike-1.md | HAUTE (marge) |
| `db.doc(chemin)` | Chemin à **nombre pair** de segments, sinon `TypeError` synchrone (C4 PASS) ; segments `[A-Za-z0-9_\-.~:@+]`, 200 octets max ; `set` = remplacement complet ; `update` exige l'existence ; dernier écrivain gagne, pas de transaction ; une écriture à la fois par document | db.d.ts | HAUTE |
| Document `db` | 256 Kio sérialisé, 32 niveaux ; 25 000 documents par base. **Non mesuré** en réel (provisoire) : le pointeur (< 1 Kio) est loin de la limite | db.d.ts, spike-1.md | HAUTE (marge) |
| Écriture `db` | « Seul le propriétaire écrit » (plus les éditeurs invités). L'utilisatrice est propriétaire ; un autre lecteur aurait une lecture seule → `invalid_argument` à l'écriture | db.d.ts | HAUTE |
| `get()` | Absence ≠ erreur : `exists:false` couvre aussi « document non visible » ; `metadata.fromCache` = non confirmé par le store | db.d.ts | HAUTE |
| `acquire({holder, ttlMs})` | Bail coopératif ; **ttl borné à [1 000 ; 600 000] ms** (défaut 30 000) ; pas de `release` : le bail expire seul ; même `holder` = renouvellement ; occupé = `{acquired:false}` (jamais une erreur) ; S4b : A acquis, B refusé (PASS réel) | db.d.ts, S4b | HAUTE |
| `downloads.save({filename, data})` | Extension `xlsx` autorisée ; Blob accepté (préféré pour les gros fichiers) ; le type MIME vient de l'extension ; confirmation montrée sauf petit fichier sur clic (« appeler depuis le gestionnaire de clic ») ; codes : `declined` (jamais de réessai automatique), `rate_limited`, `host_unavailable`, `unavailable`, `too_large`, `rejected_extension`, `bad_request`… ; S6 réel : `saved`, ouvert dans Excel sans réparation | downloads.d.ts, S6 | HAUTE |
| Fichier annexe publié | `publish`/`publish_files` : texte UTF-8 ou Blob par chemin relatif ; type inféré pour `json`, `txt`, `js`, `md`…, pas pour `xlsx` (« any other name needs an explicit contentType » : refus d'un xlsx brut) ; limite de taille totale (`too_large`) **non chiffrée** ; un fichier JS de 1 Mio publié et chargé en `import()` : S2/S9 PASS | artifact.d.ts, spike S2/S9 | HAUTE pour ≤ 1 Mio |
| Lecture d'un annexe par `fetch` relatif | « Relative URLs in this view still serve the version it loaded » ; **jamais joué** pour un `.json`/`.txt` (seul `import()` d'un chunk l'a été) | artifact.d.ts, spike | MOYENNE : prouver en recette (§Recette réelle) |

Conséquence de conception : une capacité (`assets`, `db`) refusée ou absente au démarrage empêche **toute** lecture/écriture de la base ; l'écran affiche la raison (D-13), jamais une base vide.

## Fichier annexe et amorçage (PLAT-03, D-02 à D-06)

### Recommandation : un seul fichier transmis, signé ; l'installateur le convertit en annexe JSON

1. **Ce que Tanguy envoie à l'utilisatrice :** un seul fichier, `SIRAS_base_AAAAMMJJ.xlsx`, produit par un script de préparation (D-06, nouveau `scripts/base/preparer-transmission.ts`) à partir de `donnees/prepare/Stock_graines_base_v1.xlsx`. Le script **signe** la base avec le même signataire que l'export (propriété `docProps/custom.xml`, voir §Signature) et vérifie `fullCalcOnLoad`. L'empreinte attendue (D-04) est ainsi **dans** le fichier (contrôle d'authenticité et d'intégrité du contenu), et le script affiche aussi le SHA-256 du fichier pour que Tanguy puisse le dicter en cas de doute. Pas de second fichier « manifeste » à transmettre (moins de cas d'erreur pour l'utilisatrice ; D-04 dit « par ex. », l'emplacement de l'empreinte est de la discrétion).
2. **Ce que l'installateur publie :** `base/SIRAS_base.json`, UTF-8 sans BOM, contenu :
   ```json
   { "format": "siras-base-v1", "nom": "SIRAS_base_20261204.xlsx", "octets": 683852, "sha256": "<hex minuscule du .xlsx>", "b64": "<base64>" }
   ```
   `sha256` est calculé par l'installateur sur les octets du `.xlsx` d'origine (`Get-FileHash -Algorithm SHA256`) : il garde contre une corruption à la conversion/publication ; la signature interne garde contre un mauvais fichier. L'app valide l'annexe par zod, recalcule le SHA-256 des octets décodés, puis passe la signature et `lireClasseur`.
3. **Publication :** chemin publié `base/SIRAS_base.json` (relatif au dossier de `index.html`), source = fichier généré dans le **dossier de travail de la session**, à côté de DOSSIER (par ex. `<dossier de travail>/SIRAS_ANNEXE/base/SIRAS_base.json`), jamais dans DOSSIER, jamais committé. L'outil Artifact n'accepte que des fichiers sous le dossier de travail : le classeur laissé dans Téléchargements doit donc être **converti** vers ce dossier, pas référencé là où il est. Suppression du fichier généré après publication réussie (le classeur d'origine, lui, reste chez l'utilisatrice).
4. **Conversion sans Node** (INSTALLATION.md §0 interdit npm/node) : PowerShell 5.1 (version du poste : 5.1.26100) suffit : `[Convert]::ToBase64String([IO.File]::ReadAllBytes($f))`, `(Get-FileHash $f -Algorithm SHA256).Hash.ToLower()`, écriture par `[IO.File]::WriteAllText($p, $json, (New-Object Text.UTF8Encoding $false))` (pas de `Set-Content -Encoding UTF8`, qui écrit un BOM en 5.1). Le JSON se construit par `ConvertTo-Json -Compress` ; un base64 de 0,9 Mo tient sans problème. Fournir le bloc PowerShell complet dans INSTALLATION.md.
5. **Recherche du classeur par l'installateur :** `SIRAS_base_*.xlsx` dans le dossier de travail, puis `$env:USERPROFILE\Downloads`. Plusieurs candidats : prendre le plus récent par date de dernière écriture et **le dire** à l'utilisatrice (un « (1) » de navigateur est fréquent) ; aucun : demander où il est, ne **jamais** publier sans base lors d'une première installation (D-03). Lors d'une mise à jour (adresse déjà dans `SIRAS_ADRESSE.txt`), l'annexe n'est pas nécessaire : le pointeur `db` fait foi.
6. **Garde de dépôt :** ajouter `SIRAS_ANNEXE/`, `SIRAS_base_*.xlsx`, `*.siras-base.json` à `.gitignore`, et un test (`tests/publication.test.ts`) qui échoue si `publication/` ou `dist/` contient `base/`, un `.xlsx`, ou une chaîne base64 de plus de 100 Ko ; `verifier-dist.mjs` y gagne la même garde.

### Côté page : source d'amorçage injectable

```ts
// src/base/annexe.ts (le seul endroit qui connaît l'URL)
export async function lireAnnexe(fetchImpl: typeof fetch): Promise<AnnexeBase | 'absente'> {
  const r = await fetchImpl(new URL('./base/SIRAS_base.json', document.baseURI).href, { cache: 'no-store' });
  if (!r.ok) return 'absente';                       // 404
  const type = r.headers.get('content-type') ?? '';
  if (!/json|text/i.test(type)) return 'absente';    // repli SPA : index.html renvoyé en 200
  return schemaAnnexe.parse(await r.json());         // zod : sinon erreur « annexe illisible », pas « absente »
}
```

- `./base/…` est résolu contre `document.baseURI` (Vite `base: './'`) ; ne jamais coder `/base/…`, seul `/_blob/` est servi à la racine.
- Distinguer **absente** (404 ou HTML) de **illisible** (JSON/zod/empreinte faux) : messages différents (« Base préparée introuvable : demandez à Tanguy de vous la renvoyer » / « Le fichier de base reçu est abîmé : redemandez-le »). Jamais de création d'une base vide.
- **Dev :** un petit plugin Vite `configureServer` (dev seulement, absent du build) sert `/base/SIRAS_base.json` généré à la volée depuis `donnees/prepare/*.xlsx` ou la fixture `tests/fixtures/mini-classeur.xlsx` : l'amorçage de dev passe par le même `fetch` que la production.

### Algorithme d'amorçage (une seule fois, à l'abri des courses)

1. `pointeur = db.doc('base/pointeur').get()`. Erreur ou `fromCache:true && !exists` → **ne pas amorcer** : écran « Impossible de joindre votre base » + « Réessayer » (une absence incertaine n'est pas une absence).
2. `exists` → mode normal (lecture) ; **l'annexe n'est même pas demandée** (D-04 : une republication ne réamorce jamais).
3. Sinon : `acquire('base/verrou', holder=idOnglet, ttl 120 s)`. Refusé → attendre ≤ 30 s en relisant le pointeur (un autre onglet amorce), puis message.
4. Verrou obtenu : **relire** le pointeur (`get()`, `fromCache:false`). S'il existe maintenant → mode normal.
5. Lire l'annexe ; décoder ; SHA-256 = `annexe.sha256` ; `verifierSignature` ; `lireClasseur` ; vérifier/poser `fullCalcOnLoad` (D-10) → octets finaux.
6. Même protocole d'enregistrement que n'importe quelle version (voir ci-dessous) avec `origine:'amorcage'`, `seq:1`, `precedentes:[]`.
7. Si un échec survient après l'upload et avant le pointeur : supprimer l'asset téléversé (au mieux). Le prochain lancement réamorce proprement (pointeur toujours absent).

## Protocole d'enregistrement atomique (PLAT-02, D-09)

### Modèle `db` (documents séparés pour ne jamais mélanger bail et données)

| Document | Rôle | Contenu |
|----------|------|---------|
| `base/pointeur` | **Seule** source de vérité de la base courante | `{ schema:1, courant:{assetId, sha256, octets, seq, enregistreLe, origine}, precedentes:[{…},{…}] }` (≤ 2 précédentes) ; `origine` ∈ `amorcage | ecriture | restauration` ; `sha256` = empreinte des **octets du xlsx** décodés |
| `base/verrou` | Bail `acquire` (aucune donnée) | — |
| `photos/<segmentLot>` | Photo d'origine (écrit en phase 3, **lu** en phase 2) | `{ assetId, numeroLot, ajouteLe }` |
| `app/exports` (optionnel) | Date du dernier export pour le rappel | `{ dernierExport }` |

`seq` est un entier croissant de 1 ; il sert à la détection d'onglet périmé, pas à compter. Ne pas utiliser `update` pour les compteurs (lecture-modification-écriture non sûre, db.d.ts).

### Séquence d'une écriture (`enregistrer(octets, {seqCharge, origine})`)

1. `acquire('base/verrou', {holder, ttlMs: 60_000})` ; `acquired:false` → erreur typée `verrou_occupe` (« Un autre onglet enregistre : réessayez dans un instant »). Le bail n'a pas de release : le même onglet se ré-acquiert tout de suite (même `holder`), un autre onglet est refusé jusqu'à expiration (≤ 60 s) : acceptable pour une utilisatrice.
2. `get('base/pointeur')` ; si `courant.seq !== seqCharge` (cas amorçage mis à part) → erreur `base_modifiee` : l'onglet est périmé (**perte de mise à jour** évitée), recharger depuis le pointeur ; la restauration de secours peut passer outre (`seqCharge` ignoré) car l'ancienne version reste en `precedentes`.
3. `assets.upload(new Blob([b64], {type:'text/plain'}), {type:'text/plain'})` → `{id}`.
4. **Vérification** : `fetch('/_blob/'+id)`, `.text()`, décoder, SHA-256 = attendu. Échec → `assets.delete(id)` au mieux, erreur ; **pointeur inchangé**.
5. `set('base/pointeur', { courant:{nouveau}, precedentes:[ancienCourant, ...anciennesPrecedentes].slice(0,2) })` : **un seul `set`** (remplacement complet d'un seul document = point de bascule atomique).
6. Ménage : `assets.delete` de chaque id sorti de la liste des 3 (au plus un). Les échecs de ménage sont **silencieux** et sans conséquence (un orphelin de 0,9 Mo sur 1 Gio) ; `delete` est idempotent donc rejouable au prochain enregistrement.

**Règle d'or :** aucune suppression avant la bascule du pointeur ; le pointeur ne désigne jamais un asset non vérifié.

Ménage d'orphelins (optionnel, à faire à l'amorçage de session) : supprimer les assets `text/plain` absents du pointeur. La phase 2 est propriétaire de **tous** les `text/plain` (les photos sont des JPEG, phase 3) ; ne jamais balayer par « tout ce que le pointeur ne cite pas » sans ce filtre de type, sous peine d'effacer des photos.

### Lecture à chaque ouverture (`charger()`)

1. `get('base/pointeur')` → `courant`, puis `precedentes`, dans l'ordre.
2. Pour chaque candidat : `fetch('/_blob/'+assetId)` (vérifier `ok` **et** que le type n'est pas HTML), décoder, SHA-256 = pointeur, `lireClasseur`. Premier succès retenu.
3. Si le succès n'est pas `courant` : bandeau « Reprise de la version précédente » (DESIGN_PLAN §7) ; ne pas réécrire le pointeur tout seul ; le prochain enregistrement fera sortir la version défaillante par le ménage.
4. Aucun candidat valide → état `erreur` « Votre base est introuvable » avec le bouton « Réparer » (= Plus › Secours). **Jamais** d'amorçage depuis l'annexe quand un pointeur existe.
5. L'objet en mémoire est `{ octets, classeur, seq }` ; temps d'ouverture attendu ≈ 0,5 à 1,5 s (lecture 476 ms + réseau) : squelette « Ouverture de votre base… ».

### Tests d'atomicité par panne injectée (preuve du critère 2)

Étendre le factice avec des **pannes** programmables (voir §Factice) et dérouler, pour `n = 1 … N` (N = nombre total d'appels plateforme d'un `enregistrer` complet, compté sur une exécution de référence) : « panne au n-ième appel », puis, sur le **même état de factice**, un `charger()` neuf. Assertions : le classeur chargé existe, est valide, et vaut soit l'ancienne soit la nouvelle version (jamais autre chose) ; si le pointeur a basculé, l'ancienne version est dans `precedentes` ; au plus 3 assets `text/plain` après un second enregistrement réussi. Couvrir aussi : panne puis reprise (le réessai réussit) ; deux `enregistrer` concurrents (un seul gagne, l'autre `verrou_occupe` ou `base_modifiee`) ; pointeur dont `courant` a été supprimé (repli sur `precedentes[0]`) ; sha faux (repli).

## Signature des exports et restauration (PLAT-05, D-12)

### Constat qui tranche la discrétion

Enregistrer l'empreinte de chaque export **dans `db`** ne sert pas : PLAT-05 est un secours **de sinistre** (artifact recréé, `db` perdue) ; c'est précisément là que le registre est absent. Le fichier doit donc porter lui-même sa preuve. De plus Excel ré-enregistre en changeant les octets : une empreinte du fichier entier ne survit pas à une réouverture-enregistrement de l'utilisatrice.

### Recommandation : propriété personnalisée `docProps/custom.xml` + empreinte du contenu

- **Signature** = propriétés `SIRAS_APP = "siras-seed"`, `SIRAS_FORMAT = "1"`, `SIRAS_EXPORTE_LE` (ISO), `SIRAS_EMPREINTE` = SHA-256 de la sérialisation canonique `JSON.stringify({lots, sorties, listes})` du résultat de `lireClasseur` (champs de **saisie** seulement ; jamais les valeurs en cache des formules, qui changent au recalcul). Les numéros JSON sont déterministes ; une réouverture-enregistrement par Excel qui ne modifie pas les valeurs saisies conserve l'empreinte.
- **Où signer :** à l'**export** et par le script de préparation de la base (pas à chaque écriture : le chemin d'écriture de la phase 1 garde son invariant « seule la feuille cible change »).
- **Chirurgie** (trois parties, tout le reste identique) : ajouter `docProps/custom.xml` ; ajouter dans `[Content_Types].xml` `<Override PartName="/docProps/custom.xml" ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml"/>` ; ajouter dans `_rels/.rels` une relation de type `http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties` vers `docProps/custom.xml` (id libre : `rId4`, vérifier qu'il n'existe pas). Le classeur préparé actuel n'a **pas** de `custom.xml` (vérifié : 23 parties, `docProps/core.xml` et `app.xml` seulement), donc ajout simple. Contenu type :
  ```xml
  <Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="SIRAS_EMPREINTE"><vt:lpwstr>…</vt:lpwstr></property>…</Properties>
  ```
  (`pid` à partir de 2, uniques.) À la lecture, parser `custom.xml` par regex bornées comme pour le reste du domaine.
- **Contrôle d'intégrité de l'export** : étendre le contrôle `comparerParties` pour que la différence attendue soit exactement `modifiees ⊆ {[Content_Types].xml, _rels/.rels, xl/workbook.xml (si fullCalc posé)}`, `ajoutees = [docProps/custom.xml]`, `manquantes = []`.
- **Repli si la recette Excel échoue** (Excel « répare » ou supprime la propriété) : porter la signature dans `docProps/core.xml` (`<cp:keywords>`, une seule partie existante, aucun changement de types de contenu), au prix d'un champ visible dans les propriétés. Décider après la recette COM.
- **Modèle de menace :** le dépôt est public, donc aucune signature ne peut être secrète ; l'objectif est d'écarter l'accident (mauvais fichier, fichier modifié à la main, classeur de collègue), pas un attaquant. Le dire dans le code et le texte d'aide.

### Contrôles de la restauration (`validerExportSiras(octets)`, pur, testé en node)

1. Zip valide ; `lireClasseur` réussit (onglets, tables `TabStock`/`TabSorties`, schémas).
2. `SIRAS_APP` présent et `SIRAS_FORMAT` pris en charge, sinon : « Ce fichier n'a pas été exporté par SIRAS Seed. »
3. Empreinte recalculée = `SIRAS_EMPREINTE`, sinon : « Ce fichier a été modifié depuis son export : il ne peut pas servir de secours. »
4. Retourne un résumé (nombre de lots, de sorties, date d'export, nom de fichier) pour la confirmation.
5. Poser `fullCalcOnLoad` si absent (D-10).

Parcours UI : Plus › Secours (discret) → choix du fichier (`<input type="file" accept=".xlsx">`, `file.arrayBuffer()`) → résumé comparé à la base actuelle (« exporté le …, N lots, M sorties ; votre base actuelle : …») → confirmation en deux temps (case ou second bouton « Oui, restaurer ») → `enregistrer(…, origine:'restauration')`, l'ancienne version restant dans `precedentes` (« votre version actuelle reste récupérable parmi les 3 gardées » : une restauration ratée n'est pas une perte). Tout autre fichier : refus avec la raison, rien n'est écrit.

**Limite connue à documenter :** un export retouché à la main dans Excel (valeurs de saisie modifiées) sera refusé ; l'utilisatrice ne retouche pas l'Excel pour son travail courant, et le message l'explique. À faire valider par Tanguy (voir Questions ouvertes).

## `fullCalcOnLoad` (écart A1, D-10, D-11)

- Promouvoir `poserFullCalc(xml)` de `scripts/base/poser-fullcalc.ts` vers `src/domaine/xlsx/fullCalc.ts` (le script l'importe) et ajouter `aFullCalcOnLoad(xml): boolean` (balise `<calcPr … fullCalcOnLoad="1"`). La fonction existante est idempotente, gère l'absence de `calcPr`, et le contrôle « seule `xl/workbook.xml` a changé » existe déjà dans le script.
- Appliquer en trois points : amorçage (avant rangement), restauration (avant rangement), **export** (forcer à nouveau, c'est la garantie de la promesse). La base courante rangée en porte déjà la marque ; la poser quand elle manque est ce qui lève A1.
- État vérifié : la base préparée a `<calcPr fullCalcOnLoad="1" calcId="191029"/>`.
- Rappel mesuré en phase 1 : Excel propose d'enregistrer à la fermeture à cause du recalcul : comportement attendu, à mentionner dans le texte d'export.

## Export (EXPORT-01, D-11)

```ts
// Appelé DIRECTEMENT depuis le onClick (geste utilisateur) : pas d'await avant save() hors préparation déjà faite.
const octets = await preparerExport(baseStore.getState());          // fullCalc forcé + signature
const nom = `Stock_graines_${aaaaMmJj(new Date())}.xlsx`;           // date locale, pas UTC
try {
  const r = await downloads.save({ filename: nom, data: new Blob([octets]) });   // Blob, pas ArrayBuffer (transféré)
  // r.status === 'saved'
} catch (e) { /* par code : declined (silence ou « annulé »), rate_limited, host_unavailable, unavailable, too_large */ }
```

- Préparer l'export **avant** le clic suffit : calculer à l'ouverture de l'écran Export (ou au survol) pour que le gestionnaire de clic appelle `save` sans longue attente (la confirmation peut être sautée « pendant le clic »). L'export dure quelques centaines de ms (régénération du zip) : afficher « Préparation du fichier… » (DESIGN_PLAN §7).
- `declined` = pas une erreur (aucun message rouge, aucun réessai automatique, contrat) ; `host_unavailable` (certaines apps Android) : « Ouvrez l'app dans un navigateur ou sur un ordinateur pour télécharger. »
- La date du jour sert aussi pour `SIRAS_EXPORTE_LE`.
- Bouton désactivé avec raison si `downloads` n'est pas disponible ou si la base n'est pas chargée (D-13).

## Recherche en mémoire (STOCK-01) et fiche du lot (STOCK-02)

### Faits mesurés sur la base préparée (lue par `lireClasseur`)

- 2 801 lots, 181 sorties (concernant 110 numéros de lot), 591 espèces (toutes avec code), 12 lots sans date de réception, années 2013 à 2026 (pics 2021-2024).
- Numéros de lot distincts : **2 777 pour 2 801 lots** : 24 numéros sont en double ; **2 lots en double ont des sorties** (la jointure par numéro leur attribue les sorties de leurs deux homonymes).
- Statuts calculés par `calculerStock` : **745 connus, 1 790 inconnus (64 %), 266 épuisés** ; 0 stock négatif ; 0 sortie orpheline.
- Certaines espèces sont hors liste (« Espèce exemple ») : le code n'est donc pas toujours dérivable de la liste ; chercher aussi dans le texte brut de `espece`.
- `detecterAnomalies` : 2 430 signalements en 30 ms ; groupables par `ligneExcel` pour le bloc « contrôles » d'une fiche.

### Index de recherche

- Construire **une fois par version de base** (au chargement) un tableau de `LigneLot` : `{ ligne, numeroLot, numeroGroupe, espece, code, site, client, collecteur, annees:Set<number>, haystack, statut, libelleStock, doublon:boolean }`.
- `haystack` = concaténation normalisée de `numeroLot`, `espece`, `code`, `lieuCollecte`, `client`, `collecteur` (pas `remarques` : bruit et coût). Normalisation commune : NFD, suppression des diacritiques `[̀-ͯ]`, minuscules, apostrophes unifiées, espaces simples. **Réutiliser** `normaliserRemarque` de `src/domaine/stock/stock.ts` en l'extrayant vers `src/domaine/recherche/normaliser.ts` (et en la ré-exportant dans `stock.ts`) : ne pas dupliquer.
- Requête : séparer par espaces ; **ET** entre jetons. Règles :
  - jeton de **4 chiffres entre 1990 et 2100** = année : correspond si `annees` contient l'année (année de `dateReception` via `serieVersDateUtc`, **et** `2000 + AA` du numéro de lot) ; il ne s'applique **pas** en sous-chaîne du numéro (sinon « 2021 » trouve les lots `2021xx` de l'année 2020 : bruit mesuré en théorie par la structure AASSII) ;
  - requête entière faite de 3 à 6 chiffres (espaces ignorés : « 26 49 03 » → `264903`) : préfixe du numéro de lot ;
  - tout autre jeton : sous-chaîne du `haystack` (donc « agathis », « asi », « Site exemple », « Client exemple » ).
- Aucune bibliothèque, aucun debounce nécessaire (balayage linéaire de 2 801 chaînes courtes : de l'ordre de la milliseconde) ; utiliser `useDeferredValue` pour garder la saisie fluide. **Mesurer** en test sur la base réelle (budget de test : < 50 ms par requête, large marge).
- Tri par défaut : date de réception décroissante (sans date en dernier), puis numéro de lot décroissant. Affichage « N lots » + région `aria-live="polite"`.
- Pagination : 100 lignes puis « Afficher 100 de plus » (état dans le composant, remis à 100 quand la requête change). « Aucun lot pour "agathis 2019" » + « Effacer les filtres » (DESIGN_PLAN §7).
- Listes sur téléphone : lignes à deux niveaux (DESIGN_PLAN §4) ; colonnes supplémentaires au-delà de 900 px.

### Fiche du lot

- Identifier le lot affiché par sa **ligne Excel** (`#stock/l2802`), pas par son numéro (doublons).
- Stock : `calculerStock(lot, sortiesDuLot)` + `libelleStock` (D-08), jamais les caches `K`, `Q` du fichier. Affichage « ≈ N graines » seulement si `connu` et `grainesParGramme != null`.
- **Stock inconnu (64 % des lots) :** présenter comme une information, pas une alerte (ⓘ + motif : « masse triée d'origine 235,88 g notée en remarque, stock non suivi » via `masseOrigineG`), sans rouge. `epuise` : « Épuisé » + motif (éliminé, entièrement fourni, semé). Défendre `restantG < 0` (aucun cas aujourd'hui, mais possible après la phase 4) : « À vérifier : sorties supérieures à la masse », jamais « -5 g » nu.
- **Numéro en double (jointure ambiguë) :** si `numeroLot` est porté par plusieurs lots, bandeau « Ce numéro est porté par N lots : les sorties listées sont communes aux N, le stock restant est à vérifier » et ne pas présenter le restant comme sûr (D-13 : pas d'état permissif). Choix produit à valider (Questions ouvertes) ; le calcul reste `calculerStock` sur toutes les sorties du numéro, plus un drapeau `numeroEnDouble`. Ne pas inventer d'attribution.
- Sorties du lot : date (série → `jj/mm/aaaa` via `serieVersDateUtc`), poids (g), destination, remarque ; total sorti. Lignes d'exemple présentes dans la base (« Destination exemple (à remplacer) ») : les afficher telles quelles, c'est la donnée (BASE-02 interdit la correction silencieuse).
- Bloc Qualité : date de comptage, graines/g, date de mise en germination, taux de germination (`tauxGermination` est une **fraction 0..1** : afficher `× 100` en %) ; valeurs nulles = « Non renseigné » (jamais 0) ; mention « Jamais compté » si `dateComptage` est nulle ; plus les anomalies du lot issues de `detecterAnomalies` regroupées par ligne (libellés `LIBELLES_CATEGORIES`).
- Étiquette kraft (`--kraft`, 2 px, encoche) : `code · numéro groupé AA SS II`, nom latin en italique, site · date de réception, masse triée.
- Bouton « Enregistrer une sortie » : présent mais **désactivé** avec « Disponible dans une prochaine version » (phase 4).

### Photo d'origine (asset id dans `db`, absent pour l'historique)

- Contrat posé dès la phase 2 (la phase 3 l'écrira) : document `photos/<segmentLot>` = `{ assetId, numeroLot, ajouteLe }` ; `segmentLot(numero)` = le numéro tel quel s'il respecte `[A-Za-z0-9_\-.~:@+]{1,200}` (sauf `.` et `..`), sinon `x` + hexadécimal UTF-8 (les 26 numéros « hors format » de la base ne doivent pas faire lever le `TypeError` de chemin invalide, C4).
- À l'ouverture d'une fiche : un seul `get()` ; absent → « Pas de photo pour ce lot (saisi avant l'app) » ; présent → `<img src={'/_blob/' + assetId}>` avec `onError` → même message (« un pointeur dont l'asset répond 404 se traite comme manquant »). `db` ou `assets` indisponible → la fiche s'affiche sans photo avec la raison, sans bloquer.
- Pas de scan de collection (les requêtes balaient la collection) : un document par lot, lecture ciblée.

## Architecture Patterns

### Structure recommandée

```
src/
├── domaine/
│   ├── base/            # PUR : base64 par morceaux, sha256, annexe (zod), signature, fullCalc, empreinte de contenu
│   ├── recherche/       # PUR : normaliser, indexer, rechercher, trier
│   └── lot/ fiche/      # PUR : fiche d'un lot (jointure, stock, qualité, doublons, anomalies par ligne)
├── base/                # Orchestration (dépend de Plateforme, pas du DOM) : depot.ts (charger, amorcer, enregistrer, restaurer), verrou.ts, photos.ts, annexe.ts (fetch)
├── store/baseStore.ts   # Zustand : état 'chargement'|'pret'|'erreur', octets, classeur, seq, index, bandeau
├── plateforme/          # Plateforme.lireAssetTexte, factice étendu
└── ui/{stock,export,secours}/   # Écrans, branchés sur le Shell (Ecran 'stock', 'export', 'reglages')
```

### Pattern 1 : Dépôt injectable
`creerDepot({ plateforme, lireAsset, horloge, idOnglet })` : tout ce qui touche le monde (capacités, fetch, horloge, id d'onglet) est injecté, donc testable sans DOM, avec le factice et des pannes. Le domaine ne connaît pas `window.claude`.

### Pattern 2 : Démarrage
`main.tsx` : `await resoudrePlateforme()` (existant) → `creerDepot(…).demarrer()` (amorce si besoin, charge) → rendre. Le Shell affiche l'état de la base (chargement, prêt, repli, erreur) ; en-tête : nombre de lots + état (DESIGN_PLAN §6).

### Pattern 3 : Lecture des assets via la plateforme
Ajouter à `Plateforme` un champ `lireAssetTexte(id): Promise<string>` : en réel `fetch('/_blob/'+id)` (vérifie `ok` et le type), en factice `claude.lireTexte`. Évite d'installer un `fetch` truqué dans le navigateur de dev et garde la production sans code factice.

### Anti-patterns à éviter
- **Amorcer sur une absence non confirmée** (erreur réseau, `fromCache`) : écrasement possible de la base vivante.
- **Supprimer l'ancienne version avant la bascule du pointeur.**
- **Balayer `assets.list()` pour « nettoyer »** sans filtrer sur `text/plain` : efface des photos (phase 3).
- **Mélanger bail et données dans le même document** : `set` est un remplacement complet.
- **Lire les valeurs en cache des formules** (colonnes A, C, K, Q, R) pour le stock : toujours `calculerStock`.
- **`await` long entre le clic et `downloads.save`** : perd l'exception de confirmation sur clic.
- **Souscrire (`onSnapshot`) dans un corps de composant** : boucle de rendu (contrat) ; la phase n'en a pas besoin.

## Don't Hand-Roll

| Problème | Ne pas construire | Utiliser | Pourquoi |
|----------|-------------------|----------|----------|
| Reconstruire le zip / ajouter des parties | Zip maison | `ouvrirClasseur` + `regenererClasseur` (déjà là) | Ordre des entrées, dates fixes, compression déjà réglés et testés |
| Poser `fullCalcOnLoad` | Nouvelle regex | `poserFullCalc` promu de `scripts/base/poser-fullcalc.ts` | Idempotent, cas `calcPr` absente déjà gérés |
| Normalisation des textes | Seconde fonction | `normaliserRemarque` de `stock.ts` extraite | Une seule règle d'accents/apostrophes |
| Règle du stock restant | Calcul dans l'UI | `calculerStock` / `libelleStock` / `indexerSortiesParLot` | D-08, règle D-17 déjà testée (13 tests) |
| Dates Excel | Conversion ad hoc | `serieVersDateUtc` | Système 1900 correct |
| Anomalies d'un lot | Détection dans l'UI | `detecterAnomalies` (puis regroupement par `ligneExcel`) | 11 catégories, déjà utilisées pour BASE-02 |
| SHA-256 | Implémentation JS | `crypto.subtle.digest` | Natif, 2 ms, déjà prouvé dans la page |
| Écrire le classeur | SheetJS/ExcelJS | Chirurgie JSZip | Pertes mesurées en phase 1 |
| Recherche floue | fuse.js | Balayage de sous-chaînes | Pas de besoin de flou, 2 801 lignes |
| Verrou multi-onglets | `localStorage`/`BroadcastChannel` | `db.doc().acquire` | Seul le bail `db` coordonne aussi les appareils (S4b) |

**Seul code « maison » justifié :** base64 par morceaux de `btoa` (`Uint8Array.toBase64` absent de Node 24.14.1 ; 10 lignes, test d'aller-retour sur toute la base).

## Common Pitfalls

### Pitfall 1 : Amorçage destructeur
**Ce qui casse :** une lecture du pointeur qui échoue (réseau, `fromCache`) est prise pour « pas de base » ; l'app réamorce depuis l'annexe et remplace la base vivante par la base préparée.
**Pourquoi :** `get()` ne distingue pas « absent » de « invisible », et un snapshot peut venir du cache.
**Prévention :** erreur ou `fromCache` ⇒ jamais d'amorçage ; amorçage seulement sous bail `acquire` après relecture ; test factice « `get` en panne au démarrage ⇒ aucune écriture ».
**Signe :** `seq` retombé à 1 alors que la base avait déjà servi.

### Pitfall 2 : Réinstallation sur un NOUVEL artifact
**Ce qui casse :** `db` et `assets` sont liés à l'adresse (INSTALLATION.md §6). Si l'utilisatrice (ou l'installateur) crée un nouvel artifact, la base repart du fichier annexe : ses saisies depuis l'amorçage sont perdues.
**Prévention :** l'installateur ne crée jamais un nouvel artifact quand `SIRAS_ADRESSE.txt` existe (déjà écrit) ; le texte de l'écran Export rappelle de télécharger régulièrement ; le Secours (PLAT-05) est la voie de retour. Ajouter une phrase explicite dans INSTALLATION.md : « base transmise = première installation seulement ».

### Pitfall 3 : Annexe perdue ou servie en HTML
**Ce qui casse :** un hébergement qui répond 200 avec `index.html` pour un chemin inconnu ; `r.json()` lève, l'app croit à une base corrompue (ou, pire, traite 200 comme succès).
**Prévention :** tester `content-type`, valider par zod, distinguer « absente » de « illisible » ; message précis ; jamais de base vide.

### Pitfall 4 : Fichier annexe non lisible par `fetch` relatif (inconnue réelle)
**Ce qui casse :** seul `import()` d'un chunk JS publié est prouvé (S2/S9). Un `fetch` relatif d'un `.json` pourrait être bloqué ou servi autrement.
**Prévention :** recette réelle dès le premier plan qui publie (§Recette réelle). **Repli prêt :** publier l'annexe comme module JS `base/SIRAS_base.js` (`export default {…}`) chargé par `import(/* @vite-ignore */ url)` (mécanisme prouvé) ; le code de lecture isole l'URL et le mode de chargement derrière `lireAnnexe`, donc le repli ne touche que ce fichier et l'installateur.

### Pitfall 5 : Onglet périmé écrase une version plus récente
**Ce qui casse :** deux onglets chargés à `seq` 5 ; A enregistre (6) ; B enregistre depuis son état 5 et perd les ajouts de A (dernier écrivain gagne).
**Prévention :** vérification `courant.seq === seqCharge` sous bail avant tout upload ; test factice à deux dépôts.

### Pitfall 6 : Bail non libérable
**Ce qui casse :** pas de `release` ; un onglet qui vient d'enregistrer garde le bail jusqu'à expiration, un second onglet est refusé pendant ce temps.
**Prévention :** `ttlMs` court (60 s) ; refus traité comme un cas normal (message, pas d'erreur rouge) ; même `holder` = renouvellement ; le factice borne `ttlMs` à [1 000 ; 600 000] **comme le réel** (il ne le fait pas aujourd'hui).

### Pitfall 7 : Doublons de numéros de lot et jointure Stock ↔ Sorties
**Ce qui casse :** `indexerSortiesParLot` clé = numéro : un numéro porté par 2 lots attribue les sorties aux deux (2 cas dans la base réelle).
**Prévention :** drapeau `numeroEnDouble` + bandeau ; identifier par ligne ; ne pas « deviner » l'attribution ; consigner la question pour l'utilisatrice dans `QUESTIONS_UTILISATRICE.md`.

### Pitfall 8 : « Stock inconnu » traité comme une erreur
**Ce qui casse :** 64 % des lots portent cet état ; un rouge/alerte partout rend l'app anxiogène et masque les vraies erreurs.
**Prévention :** ⓘ neutre + motif, couleur `--texte-doux`/`--a-verifier` mesuré ; jamais « 0 g ».

### Pitfall 9 : `Blob.text()`/`arrayBuffer()` absents sous jsdom 26
**Ce qui casse :** vérifié : `Blob.prototype.text` est **undefined** sous jsdom 26.1.0 ; tout code UI de lecture de fichier testé en jsdom échoue.
**Prévention :** garder la logique de lecture dans `src/base/` et `src/domaine/` (environnement node) ; en UI, passer par une petite fonction `lireOctets(file)` injectable (`FileReader` ou `new Response(file).arrayBuffer()`) mockée en test ; `crypto.subtle` et `btoa` sont disponibles sous jsdom (vérifié).

### Pitfall 10 : PowerShell 5.1 et l'annexe
**Ce qui casse :** `Set-Content -Encoding UTF8` écrit un BOM ; `ConvertTo-Json` échappe `+`/`=`/`/` selon la version (le base64 reste valide, mais la taille augmente) ; lecture mémoire d'un fichier de 0,9 Mo sans problème.
**Prévention :** `WriteAllText` avec `UTF8Encoding($false)`, test de décodage côté page (zod accepte un BOM seulement si on le retire : lire `r.text()` puis retirer `U+FEFF` avant `JSON.parse`).

### Pitfall 11 : Écriture refusée pour un non-propriétaire
**Ce qui casse :** un lecteur invité ouvre l'app : `assets` est `null` (propriétaire/éditeur seulement) et les écritures `db` rejettent `invalid_argument` ; `resoudrePlateforme` ne sonde que des lectures.
**Prévention :** si une écriture de pointeur ou d'asset est refusée, basculer l'app en **lecture seule** pour la visite (désactiver Export de secours/Restauration, garder la consultation) avec la raison ; ne jamais retenter en boucle.

### Pitfall 12 : Signature fragile
**Ce qui casse :** empreinte calculée sur des valeurs qui bougent au recalcul (colonnes à formule) ou sur la mise en forme JSON ; Excel normalise un nombre ; `custom.xml` mal formé → réparation Excel.
**Prévention :** empreinte sur la seule saisie via `lireClasseur` ; recette COM (ouvrir, lire `CustomDocumentProperties`, `SaveAs`, relire) ; test de propriété : « exporter → modifier une cellule de saisie → vérifier refuse », « exporter → régénérer sans changement → vérifier accepte ».

## Code Examples

### Base64 par morceaux (aucune API récente requise) — vérifié : 911 804 caractères en 43 ms pour la base réelle
```ts
export function versBase64(octets: Uint8Array): string {
  let s = '';
  for (let i = 0; i < octets.length; i += 0x8000) {
    s += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  }
  return btoa(s);
}
export function depuisBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const sortie = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) sortie[i] = bin.charCodeAt(i);
  return sortie;
}
export async function sha256Hex(octets: Uint8Array): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', octets));
  return Array.from(h, (o) => o.toString(16).padStart(2, '0')).join('');
}
```

### Écriture atomique (esquisse)
```ts
// Source : contrats assets.d.ts / db.d.ts (0.2.100), spike S3/S4a/S4b
async function enregistrer(octets: Uint8Array, seqCharge: number | null, origine: Origine) {
  const bail = await db.doc('base/verrou').acquire({ holder: idOnglet, ttlMs: 60_000 });
  if (!bail.acquired) throw new ErreurDepot('verrou_occupe');
  const snap = await db.doc('base/pointeur').get();
  const p = snap.exists ? schemaPointeur.parse(snap.data()) : null;
  if (origine !== 'restauration' && (p?.courant.seq ?? null) !== seqCharge) throw new ErreurDepot('base_modifiee');
  const sha = await sha256Hex(octets);
  const b64 = versBase64(octets);
  const { id } = await assets.upload(new Blob([b64], { type: 'text/plain' }), { type: 'text/plain' });
  try {
    if ((await sha256Hex(depuisBase64(await lireAssetTexte(id)))) !== sha) throw new ErreurDepot('verification');
    const nouveau = { assetId: id, sha256: sha, octets: octets.length, seq: (p?.courant.seq ?? 0) + 1, enregistreLe: maintenant(), origine };
    const anciens = p ? [p.courant, ...p.precedentes] : [];
    await db.doc('base/pointeur').set({ schema: 1, courant: nouveau, precedentes: anciens.slice(0, 2) });   // bascule atomique
    for (const a of anciens.slice(2)) await assets.delete(a.assetId).catch(() => undefined);              // ménage, jamais bloquant
    return nouveau;
  } catch (e) {
    await assets.delete(id).catch(() => undefined);   // seulement si le pointeur n'a PAS basculé (à distinguer dans le vrai code)
    throw e;
  }
}
```
Attention dans le vrai code : ne supprimer l'asset du `catch` que si l'échec précède le `set` du pointeur (variable `bascule = true` après `set`), sinon on effacerait la version courante.

### Panne injectée dans le factice (preuve d'atomicité)
```ts
const ref = creerClaudeFactice({ journaliser: true });
// 1. exécution de référence : compter N appels plateforme d'un enregistrer complet
// 2. pour n de 1 à N : état neuf + base v1 amorcée ; creerClaudeFactice({ pannes: { auAppel: n } })
//    enregistrer(v2) rejette ; puis charger() sur les MÊMES assets/docs ⇒ v1 ou v2, jamais rien
```

## Factice à étendre (dev seulement, absent du build)

À ajouter à `creerClaudeFactice` (`src/plateforme/factice/`) :
- **Pannes injectables** : `pannes?: { auAppel?: number; sur?: (op: 'assets.upload'|'assets.delete'|'db.get'|'db.set'|'db.acquire'|'downloads.save', n: number, chemin?: string) => { code: string } | null }` ; chaque appel plateforme passe par un compteur global et une journalisation (`journal(): string[]`) pour compter N et asserter l'ordre upload → set → delete.
- **Inspection** : `inspecter()` renvoie `{ assets, docs }` (copies) pour les assertions (nombre d'assets `text/plain`, contenu du pointeur).
- **Fidélité** : `acquire` borne `ttlMs` à [1 000 ; 600 000] (défaut 30 000) comme le réel ; `get` renvoie `metadata.fromCache` configurable ; `downloads.save` journalise `{filename, taille}` et accepte des refus programmés (`declined`, `host_unavailable`) ; `assets.upload` refuse `blob.size < 1` (déjà fait) ; sur `db.set` d'un document au-delà de 256 Kio rejeter `invalid_argument` (déjà fait).
- **Suite de contrat** (`suiteContrat.ts`, C1 à C7) : ajouter C8 « ttl borné », C9 « `delete` d'un asset dont le pointeur existe n'invalide pas un autre asset », rejouer contre le réel comme en 01-09 (script de spike existant).
- **Plugin Vite de dev** servant `/base/SIRAS_base.json` (voir §Fichier annexe).
- Dev : `import.meta.env.DEV` seulement ; `verifier-dist` doit continuer à ne trouver aucune trace (le garde cherche déjà `SIRAS_FACTICE_7f3a`, `creerClaudeFactice`, `installerFactice`) ; ajouter les mots des nouveautés (`pannes`, plugin) à la liste.

## Découpage suggéré en plans et vagues

| Vague | Plan | Contenu | Dépend de | Preuve |
|-------|------|---------|-----------|--------|
| 1 | 02-01 | Domaine base : `versBase64`/`depuisBase64`/`sha256Hex`, `fullCalc` promu, `signature` (custom.xml, empreinte de contenu, `validerExportSiras`), schéma annexe zod | — | node ; `tests/reel` sur la base préparée (signature, aller-retour octet pour octet, 2 801 lots) ; test de propriété |
| 1 | 02-02 | Domaine recherche + fiche : `normaliser`, index, `rechercher`, `construireFiche` (jointure, stock, qualité, doublon, anomalies par ligne) | — | node ; perf sur la base réelle ; cas « agathis 2019 », accents, numéros avec espaces |
| 1 | 02-03 | Plateforme : `Plateforme.lireAssetTexte`, factice étendu (pannes, journal, inspection, ttl), suite de contrat C8/C9, plugin Vite dev | — | tests du factice ; contrat rejoué |
| 2 | 02-04 | `src/base/` dépôt (charger, amorcer, enregistrer, restaurer, ménage, verrou, photos) + `baseStore` + câblage `main.tsx` | 02-01, 02-03 | **Atomicité par panne à chaque appel**, courses, repli, amorçage seul, `get` en panne ⇒ pas d'amorçage |
| 3 | 02-05 | UI Stock : recherche, liste paginée, fiche du lot, états (chargement, aucun résultat, photo absente, stock inconnu), en-tête (nombre de lots, état de la base) | 02-02, 02-04 | jsdom (`@testing-library/react`), parcours « agathis 2019 » |
| 3 | 02-06 | UI Export et Secours (+ « État de l'app » : version de la base, 3 versions gardées) | 02-01, 02-04 | jsdom avec factice : refus `declined`, `host_unavailable`, mauvais fichier, deux temps |
| 4 | 02-07 | Livraison : `scripts/base/preparer-transmission.ts` (signe + SHA), mise à jour d'`INSTALLATION.md` (étape annexe, bloc PowerShell), `.gitignore`, gardes (`verifier-dist`, `publication.test.ts`), `QUESTIONS_UTILISATRICE.md` | 02-01 | tests de garde ; relecture du texte d'installation |
| 5 | 02-08 | **Recette réelle** (checkpoint humain) : publier avec annexe, amorçage, rechargement, republication sans réamorçage, export ouvert dans Excel puis ré-enregistré (propriété conservée), restauration, test des deux onglets | tout | Rapport `.arthemis/reports/recette-base-2.md` |

Les trois plans de la vague 1 sont parallélisables (fichiers disjoints). 02-05 et 02-06 touchent tous deux `Shell.tsx`/`uiStore.ts` : leur faire modifier ces fichiers dans des tâches ordonnées, ou confier le câblage du Shell à 02-05 et laisser 02-06 ajouter ses écrans dans leurs propres dossiers.

## Recette réelle à jouer (plan 02-08) et vérifications scriptables

Humaines (poste de Tanguy, Claude desktop, le même type de séance que 01-09/01-10) :
1. Publier l'app avec `base/SIRAS_base.json` (fichier généré depuis la base préparée **signée** de Tanguy, hors dépôt). Ouvrir : « Votre base est prête : 2 801 lots » ; fermer/rouvrir : base retrouvée, pas de réamorçage (`seq` inchangé).
2. Republier (même adresse) avec ou sans annexe : la base vivante n'est pas touchée (S5 rejoué sur la vraie base).
3. **Prouver `fetch` relatif de l'annexe** ; sinon basculer sur le repli `.js` (Pitfall 4).
4. Télécharger l'export : ouverture Excel sans réparation, formules recalculées, propriété `SIRAS_EMPREINTE` visible (Fichier › Informations › Propriétés avancées › Personnalisées).
5. Restaurer depuis cet export (deux temps) puis depuis un autre `.xlsx` (refus), puis depuis le classeur source d'origine (refus : non signé).
6. Deux onglets : écriture de restauration depuis un onglet, la lecture de l'autre se met à jour au rechargement ; vérifier le refus `base_modifiee` après.

Scriptables sur le poste (Excel 365 présent, version Office16 ; PowerShell 5.1) : étendre `scripts/recette/verifier-excel-com.ps1` pour : ouvrir l'export, lire `CustomDocumentProperties("SIRAS_EMPREINTE")`, `SaveAs` en copie, rouvrir la copie avec `lireClasseur` + `validerExportSiras` (test dans `tests/reel`, `describe.skipIf` si la copie n'existe pas, comme les tests réels existants).

## State of the Art

| Ancienne approche | Approche retenue | Quand | Impact |
|-------------------|------------------|-------|--------|
| Classeur embarqué dans le build (critère initial) | Fichier annexe transmis à part, publié par l'installateur (D-05) | 2026-12-04 | Le dépôt public ne contient aucune donnée de l'utilisatrice ; la base n'est pas dans `dist/` |
| `Uint8Array.toBase64` | `btoa` par morceaux | — | Non disponible sous Node 24.14.1 |
| Pointeur + bail dans un seul document (spike S3/S4b) | Documents séparés `base/pointeur` / `base/verrou` | cette phase | `set` remplace tout le document ; le spike mélangeait volontairement pour un test jetable |
| Signature par registre `db` | Propriété personnalisée du classeur | cette phase | Fonctionne quand `db` est perdue |

**Obsolète pour ce projet :** vérifier une base par comparaison de tailles ; le « repli db-200k » et « enveloppe-json » (non émis par `evaluer.mjs`, D-05 tranché CONTINUER).

## Runtime State Inventory

Phase de fonctionnalité, pas de renommage ni de migration de chaînes existantes : section **non applicable**.
Pour mémoire, l'état d'exécution **créé** par cette phase : documents `db` `base/pointeur`, `base/verrou`, `photos/*`, `app/*` ; assets `text/plain` (≤ 3 versions) ; fichier annexe `base/SIRAS_base.json` dans l'artifact ; aucun état hors artifact.

## Environment Availability

| Dépendance | Requis par | Disponible | Version | Repli |
|------------|------------|-----------|---------|-------|
| Node | build, tests, scripts de préparation | oui | 24.14.1 (jsdom 26.1.0 épinglé en conséquence, D-20) | — (relever en 24.15+ est une décision séparée) |
| PowerShell | conversion de l'annexe par l'installateur ; scripts de recette | oui | 5.1.26100 | — (écrire sans BOM, voir Pitfall 10) |
| Microsoft Excel (COM) | recette `custom.xml` et export | oui sur le poste de Tanguy | Office 16 (365, locale française) | recette visuelle par captures comme en 01-10 |
| claude.ai (Claude desktop, contrat 0.2.101) | recette réelle, `fetch` de l'annexe | oui (artifact privé existant `3u3cun8dJATjB7VAWqpYes`) | — | — |
| `donnees/prepare/Stock_graines_base_v1.xlsx` | tests réels, script de transmission | oui (hors git, 683 852 octets) | — | fixture `tests/fixtures/mini-classeur.xlsx` pour les tests unitaires |
| Réseau côté page | — | bloqué (par conception) | — | tout est embarqué |

Aucune dépendance manquante bloquante.

## Validation Architecture

Section omise : `workflow.nyquist_validation` vaut `false` dans `.planning/config.json`. (Les commandes de test par plan figurent dans le tableau de découpage ; la porte D-21 existante reste : `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.)

## Open Questions

1. **Numéros de lot en double dans la fiche (24 numéros, 2 lots avec sorties).**
   - Ce que l'on sait : la jointure par numéro attribue les sorties aux deux homonymes ; BASE-02 interdit la correction silencieuse.
   - Ce qui manque : le comportement attendu par l'utilisatrice (afficher le restant avec avertissement, ou « Stock inconnu » pour ces lots).
   - Recommandation : avertissement + restant calculé marqué « à vérifier » ; poser la question dans `QUESTIONS_UTILISATRICE.md` (pas à Tanguy).
2. **Un export modifié à la main dans Excel est refusé par la restauration.**
   - Ce que l'on sait : l'empreinte porte sur les valeurs saisies ; toute retouche la casse.
   - Recommandation : accepter ce compromis (le secours restaure un état exporté connu) et l'écrire dans l'aide ; à confirmer par Tanguy à la revue du plan (décision qui défait éventuellement « un Excel exporté »).
3. **`fetch` relatif d'un annexe `.json` : non prouvé en réel.** Recommandation : recette 02-08 ; repli `.js` prêt (Pitfall 4).
4. **`docProps/custom.xml` survit-il à un enregistrement par Excel ?** Très probable (propriétés personnalisées standard) mais non vérifié ici ; script COM à écrire ; repli `cp:keywords` de `core.xml`.
5. **Taille maximale d'un document `db` et d'un asset : non mesurées en réel.** Sans impact (marge ×20 et ×250) ; les mesurer n'est pas une tâche de la phase.
6. **Message de bienvenue « Votre base est prête : 2 801 lots (une fois) ».** Où mémoriser « déjà vu » : `localStorage` (par appareil) ou `app/preferences` dans `db`. Recommandation : `db` (sinon réapparition sur un autre appareil), lecture seule tolérée.
7. **Limite de taille totale d'une publication de fichiers (`too_large`) non chiffrée.** 1 Mio de JS est passé (S2/S9) ; l'annexe fait 0,9 Mio. Si une base préparée dépassait ~10 Mio, découper l'annexe (non nécessaire à 2 801 lots).

## Sources

### Primary (HIGH confidence)
- `src/types/claude/assets.d.ts`, `db.d.ts`, `downloads.d.ts`, `artifact.d.ts`, `claude.d.ts` (contrat runtime 0.2.100) : types de contenu texte, limites, `acquire` (ttl [1 000 ; 600 000]), `get`/`fromCache`, `set` = remplacement, codes d'erreur, fichiers publiés
- `.arthemis/reports/spike-1.md` (S1 à S9, C1 à C7 en réel, 2026-12-04) et `spike/src/tests.ts` (S3, S3c, S4a, S4b) : upload `text/plain` 1 Mio, relecture `/_blob/`, bail exclusif, survie à la republication, `downloads.save` d'un xlsx
- Mesures sur le poste (cette recherche) : taille et base64 de la base préparée, temps de lecture/SHA/base64, disponibilité de `crypto.subtle` et `btoa` sous jsdom 26, absence de `Blob.text` sous jsdom 26 et de `Uint8Array.toBase64` sous Node 24.14.1, composition de la base (doublons, statuts, années)
- Code existant : `src/domaine/xlsx/{zip,lecture,integrite}.ts`, `src/domaine/stock/stock.ts`, `src/domaine/anomalies/detecterAnomalies.ts`, `src/plateforme/*`, `scripts/base/poser-fullcalc.ts`, `INSTALLATION.md`, `scripts/publication.mjs`, `tests/publication.test.ts`
- `docs/design/DESIGN_PLAN.md` §3, §5, §6, §7 ; `.planning/phases/01-…/01-VERIFICATION.md` (écarts A1, A2)

### Secondary (MEDIUM confidence)
- Structure OPC de `docProps/custom.xml` (type de contenu `application/vnd.openxmlformats-officedocument.custom-properties+xml`, relation `…/relationships/custom-properties`, `fmtid` `{D5CDD505-2E9C-101B-9397-08002B2CF9AE}`) : connaissance de la norme ECMA-376 / Open XML, **non re-vérifiée en ligne** dans cette séance ; sera validée par le script COM et l'ouverture dans Excel (XLSX-05)

### Tertiary (LOW confidence)
- Comportement d'Excel à l'enregistrement vis-à-vis de `custom.xml` : attendu conservé, non testé ici.

## Metadata

**Confidence breakdown :**
- Standard stack : HAUTE : aucune nouvelle dépendance, versions déjà vérifiées en phase 1.
- Architecture (protocole atomique, modèle `db`) : HAUTE : contrat lu, mesures S3/S4a/S4b/S5 réelles ; le test par panne injectée en fait une preuve et non une hypothèse.
- Fichier annexe : MOYENNE : taille et publication de 1 Mio prouvées, lecture par `fetch` relatif à jouer en recette, repli `.js` prêt.
- Signature d'export : MOYENNE : conception solide, comportement d'Excel à vérifier par COM.
- Recherche et fiche : HAUTE : faits mesurés sur la base réelle.
- Pitfalls : HAUTE pour ceux tirés du contrat et des mesures (1, 3, 5, 6, 7, 8, 9) ; MOYENNE pour 4, 10, 12.

**Research date :** 2026-12-04
**Valid until :** 2026-12-18 (contrat claude.ai à re-vérifier si `0.2.1xx` change : fast-moving ; le reste est stable)

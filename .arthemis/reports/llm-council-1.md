# Conseil d'approche : cycle 1 : 2026-12-03

**Question :** comment implémenter le cycle 1, dans le cadre de la note de cadrage validée et des 7 invariants du socle ?

**Méthode :**
- 5 membres indépendants, chacun avec une lentille : Pragmatique, Red-teamer, Rigoriste du domaine, Premiers principes, Généraliste.
- Relecture à l'aveugle par 5 relecteurs.
- Synthèse du président.
- Les relecteurs ont jugé des condensés fidèles des réponses (condensés écrits par le président).

**Classement agrégé** (position moyenne) :

| Rang | Membre | Moyenne | Classé 1er |
|---|---|---|---|
| 1 | Rigoriste du domaine | 1,0 | 5 fois sur 5 |
| 2 | Red-teamer | 2,4 | |
| 3 | Premiers principes | 3,0 | |
| 4 | Généraliste | 4,2 | |
| 5 | Pragmatique | 4,4 | |

## Architecture retenue

### 1. Écriture chirurgicale du classeur

**Parties modifiées :**
- **À l'exécution, une seule partie change : la feuille** (`sheet4.xml` pour Stock, `sheet5.xml` pour Sorties).
- `fullCalcOnLoad="1"` est posé **une fois** dans la base préparée, pas à chaque écriture.
- Écriture en `inlineStr`, donc ni `sharedStrings`, ni `calcChain`, ni `ref`, ni `dimension` ne bougent. Vérifié sur le classeur : `ref="A1:R2994"` couvre déjà les lignes préformatées.

**Fonction pure** `ecrireLigne(xmlFeuille, schemaTable, valeurs) → { xml, patchs[] }`, qui travaille sur des chaînes. JSZip n'intervient qu'aux bords.

**Ligne cible :** celle qui suit la dernière ligne contenant une saisie. On ne bouche jamais un trou.

**Une cellule** : remplacement d'une occurrence unique de la balise vide `<c r="B2803" s="34"/>`. La forme `<c …></c>` est tolérée, toute autre forme est refusée.
- Le texte est échappé, et les caractères interdits par XML 1.0 sont retirés.
- Les nombres sont écrits sans notation exponentielle.
- Les dates sont des numéros de série UTC, système 1900.

**Numéro de lot TOUJOURS en texte.** Les numéros existants sont en `t="s"`, et `Sorties!F` comme la somme de K font une correspondance exacte. Un nombre casserait ces contrôles sans erreur visible. Vérifié sur le classeur.

**Garde-fous :**
- occurrence unique ;
- cellule vide ;
- colonne de saisie, contrôlée par la table **et** par la liste figée A, C, K, Q, R. Si les deux ne concordent pas, l'écriture est refusée ;
- refus propre quand les lignes sont épuisées.

**Tests (Vitest) :**
- toutes les parties décompressées sont identiques sauf la feuille. On ne compare jamais les octets du zip, que JSZip recompresse ;
- patch inverse : la feuille redevient identique à l'original ;
- relecture par SheetJS, un lecteur indépendant ;
- tests par propriétés (fast-check) sur les chaînes ;
- cas de refus ;
- 50 écritures successives ;
- vrai classeur en fixture (local, hors git tant que le dépôt privé n'est pas confirmé), plus un mini-classeur synthétique pour une CI sans données.

**Recette en deux portes :**
- un script PowerShell COM compare les comptes à ceux de l'original (`ListObjects`, validations, mises en forme conditionnelles, recalcul de K, Q, R, `Sorties!F` à « OK ») ;
- **ouverture humaine dans le vrai Excel**, seul juge de l'absence de boîte « réparer ». Le COM avec `DisplayAlerts=false` répare en silence.

### 2. Persistance du classeur

**Conteneur :** `SIRAS-XLSX-B64 v1\n<seq>\n<sha256>\n<base64>`, dans un asset `text/plain`. La séquence inscrite dans l'en-tête rend le pointeur reconstructible.

**Pointeur `db`** `classeur/courant` : `{seq, assetId, sha256, precedents:[2 au plus]}`.

**Sauvegarde, dans cet ordre :**
1. `acquire` du bail `classeur/verrou`, TTL 120 s renouvelé. Il n'y a pas de verbe de libération : le bail expire seul.
2. Relecture du pointeur. Si `seq` a bougé, on recharge et on rejoue l'opération en attente.
3. Écriture, relecture et contrôle d'intégrité.
4. Upload.
5. `set` du pointeur avec `seq+1`.
6. Suppression du **seul** asset sorti de `precedents`.
7. Rechargement depuis la source. Aucune mise à jour optimiste (invariant 2.1).

**Ne jamais supprimer par différence avec `assets.list()`.** Les photos de fiches sont aussi des assets : ce calcul les effacerait.

**Concurrence téléphone + PC, sans journal séparé :**
- La fiche validée reste dans sa file `db` (`fiches/<id>`, statut `validee`) jusqu'à son écriture confirmée.
- La file sert de journal. Le rejeu est idempotent : le numéro de lot est vérifié avant l'écriture.

**Chargement :** l'empreinte SHA est vérifiée par `crypto.subtle`. Si elle ne correspond pas, on bascule sur la version précédente, avec signalement.

**Amorçage :**
- Le seed (la base préparée) est un chunk du build chargé par `import(...?raw)` dynamique, avec son empreinte figée dans le JS.
- On amorce **seulement si** `get()` répond sans erreur avec `exists:false` **et** que `assets.list()` ne contient aucun conteneur SIRAS. Toujours sous bail.
- Une erreur ou un délai dépassé veut dire « indisponible », jamais « absent » (invariant 2.7).
- Si des conteneurs existent sans pointeur, on propose de « réparer le pointeur » (plus haute séquence valide).
- Une mise à jour de l'app ne ré-amorce jamais.

**Restauration de secours (PLAT-05) :**
- L'empreinte voyage **dans le fichier exporté** : une propriété personnalisée posée à l'export seulement, qui contient le SHA-256 des parties métier.
- Elle survit à la perte de `db`, ce qu'un registre `db` ne ferait pas.
- Exception explicite et testée : à l'export, `docProps/custom.xml`, `[Content_Types].xml` et `_rels/.rels` changent.
- Un export réenregistré par Excel est refusé, avec un message clair.

### 3. Lecture des fiches par `sample`

**Le modèle transcrit, le code interprète :**
- toutes les valeurs reviennent en chaînes ;
- la conversion kg → g, les dates, les codes et le numéro de lot sont traités dans le code.

**Schéma zod par champ :** `{brut, valeur, unite?, confiance: "sur"|"a_verifier"|"illisible", motif?}`, avec `illisible ⇔ valeur === null`.

**Un seul `sample.json` par fiche,** sur clic. Les images : 3 bandeaux selon un gabarit relatif CANVA1 (10 % de recouvrement), plus une vue d'ensemble basse définition, dans la limite de `limits().images.maxCount`.
- Pas de redressement en v1, mais **un cadre guide à la prise de vue**.
- Le spike tranche « page entière contre bandeaux ». Si les bandeaux sont décalés sur les photos de téléphone, on passe au pavage sans gabarit (vue d'ensemble plus 4 tuiles chevauchantes).

**Confiance affichée :** le minimum entre la confiance de Claude et les contrôles déterministes. Les contrôles peuvent la baisser, jamais la monter.
- Le numéro de lot et les masses sont plafonnés à « à vérifier » jusqu'au calibrage sur au moins 30 vraies fiches. Le plafond est levé ensuite, pour éviter la fatigue d'alerte.

**Pas de double lecture :** elle double le quota pour des erreurs corrélées. À la place, un bouton « relire ce champ » sur une coupe en pleine résolution.

**Pas de liste d'espèces dans le prompt** (risque d'un recalage forcé). Le rapprochement se fait dans le code. Réglage à mesurer sur les vraies fiches.

**Quota :**
- lot plafonné, 10 fiches par clic ;
- statut `en_lecture` posé dans `db` avant l'appel ;
- `AbortSignal` ;
- arrêt au premier `rate_limited` ou `not_granted`, **sans relance automatique**, puis bascule en saisie manuelle ;
- coût mesuré sur le compteur d'usage.

### 4. Ports, adaptateur factice, Zustand

**Ports étroits, par usage :** `PortLecture.lireFiche`, `PortStockage {televerser, lireTexte, lister, supprimer}`, `PortBase {lire, ecrire, bail, ecouter}`, `PortTelechargement.enregistrer`.
- Résolus une seule fois par `resoudrePlateforme()` : réel si `window.claude` existe, sinon factice en développement, sinon « ouvrez l'app dans Claude ».
- Statut de chaque capacité : `disponible | absente | refusee | indisponible`, jamais un booléen.

**Factice :**
- chargé en `import()` sous `DEV`, absent de `dist/` (vérifié par grep) ;
- reproduit `unsupported_type`, `too_large`, l'immuabilité, le dernier écrivain gagnant, le bail avec TTL, `invalid_json`, `rate_limited`, `images_unavailable` ;
- **injection de pannes à chaque étape de la sauvegarde.** Test clé : une panne à n'importe quelle étape laisse toujours un classeur valide.

**Une seule suite de tests de contrat,** jouée contre le factice (Vitest) et contre le réel (écran de diagnostic caché de l'app publiée). C'est elle qui prouve que le factice ment comme la plateforme.

**Stores Zustand :**
- `capacites` : figé après le démarrage ;
- `classeur` : `seq`, `sha`, état, compteur `revision`. Les octets et l'index des lots restent hors du store, dans un module non réactif ;
- `reception` : alimenté par l'écoute de `db` ;
- `ui`.

Les sélecteurs renvoient des primitives (invariant 2.4). Pas de mise à jour optimiste.

### 5. Spike de publication (phase 1, une journée au plus, page jetable)

Page publiée en multi-fichiers sur le compte de Tanguy, avec le manifeste `{sample:{images:true}, assets:{}, db:{}, downloads:{}}`. Les résultats PASS ou FAIL et les mesures sont écrits dans `db` (`spike/resultats`) et relus par Claude Code.

| Test | Ce qu'il vérifie |
|---|---|
| S1 | `use()` des 4 capacités, `sample.limits()` |
| S2 | Chunk dynamique `?raw` du seed (environ 1 Mo) |
| S3 | Upload xlsx (`unsupported_type` attendu) ; `text/plain` d'environ 1 Mo relu par son `url`, SHA identique ; `maxBytes` et `maxFiles` |
| S4 | Pointeur après rechargement ; bail refusé à un second détenteur (deux onglets) |
| S5 | **Republication sur la même URL : pointeur et assets intacts** |
| S6 | `downloads.save`, puis ouverture dans Excel |
| S7 | `sample` sur une CANVA1 remplie à la main et photographiée au téléphone : page entière contre bandeaux, justesse, latence, coût |
| S8 | Tout refait depuis l'app Claude mobile (caméra comprise) |
| S9 | Réinstallation à blanc sur un second compte, en suivant le brouillon de `PUBLICATION.md` |

**Replis :**

| Échec | Repli |
|---|---|
| S2 | `vite-plugin-singlefile` |
| S3 `text/plain` | Enveloppe JSON, puis documents `db` de 200 Kio avec manifeste |
| `db` absent | Pointeur reconstruit par la séquence |
| `maxBytes` trop bas | Photos à 1 200 px, environ 150 Ko |
| S7 ou S8 | H7 : saisie manuelle d'abord, photo archivée |

**Critère d'abandon :** S3 (et son repli) ou S5 en échec. On arrête le cycle et on escalade à Tanguy avant tout écran : la seule issue serait un serveur, qui est hors périmètre.

## Alternatives écartées

| Alternative | Pourquoi écartée |
|---|---|
| Poser `fullCalcOnLoad` à chaque écriture | Modifie inutilement une deuxième partie. Une fois dans la base suffit |
| Journal d'opérations séparé dans `db` | Une seconde source de vérité et plus de complexité. La file des fiches suffit comme journal |
| Registre des empreintes d'export dans `db` | Perdu avec le sinistre qu'il doit couvrir |
| Ménage des orphelins par différence avec `list()` | Supprimerait les photos de fiches |
| Redressement par homographie à 4 coins en v1 | Une tâche de plus pour l'utilisatrice, et du code. Revu si le spike ou les vraies fiches le justifient |
| Double lecture systématique | Double le quota, et ses erreurs sont corrélées |
| Une relance automatique sur échec de schéma | Coûte du quota. Bascule immédiate en saisie manuelle |
| Ports calqués à l'identique sur les `.d.ts` | Les ports par usage sont plus simples à simuler. La suite de contrat garantit la fidélité |
| Validateur Open XML SDK dans le gate | Utile mais coûteux à outiller. Gardé en option si la recette révèle des défauts |

## Points remontés à Tanguy (le Red-teamer)

1. **Le seed met la base confidentielle dans git et dans les fichiers publiés.** Acceptable seulement en dépôt privé : décision déjà prise, à garder en tête.
2. **Réinstallation par l'utilisatrice** (Claude Code, Node, git) : c'est le risque d'usage le plus fort. Le test S9 le fait répéter dès le spike.
3. **Concurrence téléphone + PC (H4)** : couverte par la séquence plus la file rejouable. Si l'utilisatrice n'utilise qu'un appareil, le sujet tombe.

## Notes du conseil

- **Accord unanime :**
  - comparer les parties décompressées, pas le zip ;
  - `inlineStr` ;
  - pas de double lecture ;
  - le modèle transcrit, le code interprète ;
  - spike d'une journée, avec arrêt si la republication perd la base.
- **Vrai désaccord : le recadrage des photos.** Gabarit fixe, pavage sans gabarit, ou homographie. Tranché par la mesure S7, avec le gabarit plus un cadre guide par défaut.
- **Où le président a outrepassé le membre classé premier (le Rigoriste) :**
  - restauration : l'empreinte dans le fichier (majorité) plutôt que le registre `db` ;
  - `fullCalcOnLoad` posé une seule fois (Premiers principes) ;
  - homographie reportée.

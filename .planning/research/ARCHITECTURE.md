# Architecture Research

**Domain :** Claude App (artifact claude.ai) de gestion de stock, base de données = classeur .xlsx rangé dans l'app, lecture de fiches photographiées par Claude
**Researched :** 2026-12-03
**Confidence :** MEDIUM (contrats des capacités = HIGH, lus dans les .d.ts 0.2.100 ; publication multi-fichiers depuis Claude Code = LOW, non documentée)

## Constats qui changent la conception (à lire en premier)

| # | Constat | Source | Conséquence |
|---|---------|--------|-------------|
| C1 | **`assets` n'accepte pas `.xlsx`.** Types acceptés : png, jpeg, gif, webp, svg, mp4, webm, pdf, polices, `text/csv`, `text/markdown`, `application/json`, `text/plain`, `text/css`, `text/javascript`. « The set is closed; wrap other data in a supported container ». | assets.d.ts, `unsupported_type` | Le classeur est rangé **encodé en base64 dans un `text/plain`** (UTF-8 valide), avec une ligne d'en-tête magique. Le décodage est un module pur. Limite 20 Mio : un classeur de 2 801 lots pèse quelques centaines de Kio, large marge. |
| C2 | **Un asset est immuable** : `upload` crée un nouvel id, il n'y a pas de remplacement. `delete` est irréversible et valable pour tous. | assets.d.ts | « Écrire le classeur » = téléverser une nouvelle version + déplacer un pointeur + supprimer les anciennes. Le versionnage est donc naturel. |
| C3 | **`assets.list()` ne porte ni nom ni sens** : `{id, url, contentType, sizeBytes, createdAt}`. Doc : « le doc `db` reste l'index de l'asset », `list()` sert au ménage, pas de source de galerie. | assets.d.ts | Le pointeur vers la dernière version vit dans `db`. `list()` ne sert qu'au secours (voir « Retrouver la dernière version »). |
| C4 | **`db` : pas de transaction, dernier écrivain gagne, 256 Kio par document.** `acquire()` offre un bail coopératif (30 s par défaut). | db.d.ts | Le classeur ne peut pas vivre dans `db` (trop gros). `db` ne porte que de petits documents : pointeur, journal, liens photo. Les écritures du classeur passent sous bail. |
| C5 | **`sample` : 256 Kio de texte par appel, images downsizées à ~1,2 mégapixel, `images: true` à déclarer au manifeste, cache 5 min, consentement à la première utilisation, jamais en boucle.** `sample.json()` pour la lecture structurée. `tools` = fonctions de la page appelables par Claude (résultat ≤ 32 Kio, quelques tours seulement). | sample.d.ts | (a) Lire une fiche = une photo par appel, `cache:false`, sur clic. (b) 2 801 lots ≈ 400 Kio de texte : **ne tient pas dans un prompt**, donc « Demander à Claude » passe par des `tools` qui interrogent le domaine, jamais par un envoi du classeur. (c) 1,2 MP sur une fiche manuscrite A4 peut dégrader la lecture : prévoir recadrage par zones côté page (canvas.toBlob). |
| C6 | **`downloads.save` exige le geste de l'utilisatrice** (appelé dans le gestionnaire de clic), `xlsx` est dans la liste autorisée, confirmation de nom + taille. Aucun téléchargement direct (`<a download>`, `blob:`) n'est possible. | downloads.d.ts, doc artifacts | Export = un bouton, pas d'export automatique. `null`/`unavailable` = cacher l'export, jamais de repli permissif. |
| C7 | **Une capacité s'obtient par `await claude.use("x")` et peut valoir `null`** ; `assets` n'est donné qu'aux éditeurs/propriétaires. L'utilisatrice publie sur son compte : elle est propriétaire, donc `assets`, `db` (écriture) et `artifact` lui sont acquis. | claude.d.ts, assets.d.ts, db.d.ts | Un seul point d'entrée `ports.ts` résout les capacités une fois ; chaque `null` devient un état explicite « indisponible » (invariant §2.7). |
| C8 | **Assets et `db` appartiennent à l'artifact, pas au dépôt.** Ils survivent aux republications du **même** artifact, mais une réinstallation qui crée un **nouvel** artifact repart à vide. | assets.d.ts, db.d.ts, doc Claude Code « Update an artifact » | La mise à jour de l'app se fait en republiant **vers l'URL existante**. Une réinstallation à neuf doit pouvoir **réamorcer** la base (voir « Amorçage et reprise »). |
| C9 | **Publication : la doc Claude Code décrit un artifact comme une page unique** (`.html`, `.htm`, `.md`, UTF-8, ≤ 16 Mio rendus, CSP : scripts externes seulement cdnjs/unpkg/jsdelivr/tailwind/jquery, `fetch` limité à l'origine de la page). Le runtime connaît une publication « par fichiers » (`artifact.publish({chemin: contenu})`), mais **rien ne dit que Claude Code sait publier un `dist/` multi-fichiers**. | doc code.claude.com/docs/en/artifacts, artifact.d.ts | **Chemin garanti = un seul `index.html` autonome** (JS et CSS inlinés, vite-plugin-singlefile). Le multi-fichiers est une option à vérifier par un test de publication en phase 0, pas une hypothèse. |

## Architecture recommandée

### Vue d'ensemble

```
┌─────────────────────────────────────────────────────────────────────┐
│ ÉCRANS (src/ui)  Réception | Sorties | Stock | Demander à Claude | Export │
│   composants React sans logique métier, couleurs = variables CSS      │
└──────────────┬──────────────────────────────────────────────────────┘
               │ sélecteurs primitifs / actions
┌──────────────▼──────────────────────────────────────────────────────┐
│ STORES ZUSTAND (src/store)                                           │
│  classeurStore  receptionStore  sortiesStore  claudeStore  envStore  │
│  (orchestrent : appellent ports + domaine, ne calculent rien)        │
└───────┬─────────────────────────────┬───────────────────────────────┘
        │                             │
┌───────▼────────────┐       ┌────────▼────────────────────────────────┐
│ SERVICES (src/services)│   │ DOMAINE PUR (src/domaine) — zéro DOM,   │
│  persistenceClasseur   │   │ zéro window.claude, testé par Vitest    │
│  lectureFiche (sample) │   │  modele/  xlsx/  controles/  lot/  stock/│
│  export                │   │  fiche/ (schéma + validation de la      │
│  amorcage              │   │  réponse de Claude)                     │
└───────┬────────────┘       └─────────────────────────────────────────┘
        │
┌───────▼──────────────────────────────────────────────────────────────┐
│ PORTS / ADAPTATEURS (src/ports)                                       │
│  interface Ports { sample, assets, downloads, db, artifact }          │
│  ├─ claudeReel.ts   : window.claude.use(...) -> Ports | null par capacité│
│  └─ claudeFactice.ts: mémoire + fichiers locaux, injecte erreurs      │
│  choix fait UNE fois dans main.tsx                                    │
└──────────────────────────────────────────────────────────────────────┘
```

### Frontières de composants

| Composant | Responsabilité | Parle à |
|-----------|----------------|---------|
| `domaine/modele` | Types `Lot`, `Sortie`, `Listes`, `Classeur`, `LigneBrute`. Masses en grammes. Fonctions `valider*` (frontière §2.6). | rien (feuille) |
| `domaine/xlsx/lecture` | Zip → `Classeur` en mémoire : lit tableaux (`xl/tables/*.xml` pour les plages), `sharedStrings`, feuilles. Lit les **cellules de saisie**, jamais les valeurs en cache des formules. | `modele` |
| `domaine/xlsx/ecriture` | Écriture chirurgicale : insère dans la première ligne libre de `TabStock`/`TabSorties` les cellules de saisie seulement, force `fullCalcOnLoad`, renvoie un nouveau zip. Étend la `ref` du tableau seulement si les lignes préformatées sont épuisées. | `modele`, JSZip |
| `domaine/xlsx/integrite` | Compare deux zips : liste les parties modifiées. Doit n'en trouver que `sheetN.xml` visés, `workbook.xml` (calcPr) et au plus `sharedStrings`/`table`. Sert de test et de garde à l'exécution. | JSZip |
| `domaine/xlsx/conteneur` | `encoderConteneur(bytes)` / `decoderConteneur(texte)` : en-tête `SIRAS-XLSX-B64 v1`, base64, empreinte SHA-256. | rien |
| `domaine/controles` | Espèce → nom latin, format `AASSII`, cohérence date/année, doublon, rapprochement site/client, kg→g, trié ≤ brut. Renvoie une liste de constats `{champ, gravité, message}`. | `modele` |
| `domaine/lot` | Génération du numéro `AASSII` (année et semaine ISO **corrects**, rang suivant). Remplace la formule du classeur, fausse aux changements d'année. | `modele` |
| `domaine/stock` | Stock restant par lot (entrées − sorties), historique, recherche, agrégats pour le tableau de bord (phase 2). | `modele` |
| `domaine/fiche` | Schéma de la réponse de Claude (champs + confiance), validation, rapprochement, construction du prompt. | `modele`, `controles` |
| `ports/*` | Une interface par capacité, deux implémentations. Traduisent les codes d'erreur de `.d.ts` en un type d'erreur unique du projet. | `window.claude` ou mémoire |
| `services/persistenceClasseur` | Séquence de sauvegarde et de chargement (voir flux). Seul endroit qui combine `assets` + `db`. | ports, `domaine/xlsx` |
| `services/lectureFiche` | Appel `sample.json` avec image, recadrage, validation de la réponse. | ports, `domaine/fiche` |
| `store/*` | État d'écran et files d'attente. Aucun calcul. | services, domaine |
| `ui/*` | Rendu et gestes. | stores |

### Arborescence cible

```
src/
  domaine/{modele,xlsx,controles,lot,stock,fiche}/   # *.test.ts à côté
  ports/{types.ts, claudeReel.ts, claudeFactice.ts, index.ts}
  services/{persistenceClasseur,lectureFiche,export,amorcage}.ts
  store/{classeurStore,receptionStore,sortiesStore,claudeStore,envStore}.ts
  ui/{Reception,Sorties,Stock,DemanderAClaude,Export,commun}/
  theme/{theme.ts, styles.css}    # variables CSS, deux thèmes
seed/classeur-v0.xlsx.b64.txt     # base préparée, conteneur C1
capabilities.json                 # manifeste déclaré à la publication
PUBLICATION.md                    # texte à donner à Claude pour (ré)installer
```

## Flux de données

### Chargement (source de vérité → affichage)

```
ouverture
  └─ envStore : resoudre ports (use("db"), use("assets"), use("sample"), use("downloads"))
       ├─ db ou assets null  -> écran « Base indisponible », AUCUNE saisie (§2.7)
       └─ ok
  └─ db.doc("meta/classeur").get()
       ├─ existe  -> {assetId, version, sha256}
       ├─ absent  -> amorcage (voir plus bas)
       └─ fetch("/_blob/"+assetId) -> texte -> decoderConteneur -> bytes
  └─ vérifier sha256 == pointeur.sha256  (sinon : état « base illisible », pas de repli silencieux)
  └─ domaine/xlsx/lecture -> valider -> Classeur en mémoire (classeurStore)
```

### Écriture (jamais optimiste, §2.1)

```
validation par l'utilisatrice (lots ou sortie)
  1. bail : db.doc("meta/classeur").acquire({owner: sessionId, ttlMs: 30000})
       └─ acquired:false -> « Une autre fenêtre enregistre », on s'arrête
  2. relire le pointeur (il a pu changer) ; si version ≠ celle en mémoire -> recharger, rejouer le lot validé
  3. bytes' = ecriture(bytesCourants, lignesAjoutees)       # domaine pur
  4. integrite(bytesCourants, bytes') -> sinon ABANDON, rien n'est téléversé
  5. relecture de bytes' par lecture() : les lignes ajoutées doivent y être, à l'identique
  6. photos : assets.upload(image) -> idPhoto   (déjà fait à la validation de la fiche)
  7. assets.upload(Blob(encoderConteneur(bytes')), {type:"text/plain"}) -> {id, sha}
  8. db.set("meta/classeur", {assetId:id, version:n+1, sha256, precedent: ancienId, majLe})
  9. db.doc("lots/"+numero).set({photoAssetId, ...})     # lien photo, hors Excel
 10. ménage : conserver les 3 dernières versions, assets.delete des plus anciennes
 11. classeurStore recharge DEPUIS l'asset (pas depuis la mémoire) -> l'écran affiche ce que la source confirme
```

Ordre voulu : l'asset est téléversé **avant** le pointeur. Un échec entre 7 et 8 laisse un orphelin inoffensif (retrouvable, ménage), jamais un pointeur vers du vide. Un échec avant 7 ne change rien.

### Retrouver la dernière version : décision

**Choix : document `db` `meta/classeur` comme pointeur, `assets.list()` seulement en secours.**

| Critère | Pointeur `db` | `assets.list()` seul |
|---------|---------------|----------------------|
| Conforme à la doc | Oui (« le doc db reste l'index ») | Non : « not a gallery source » |
| Distinguer le classeur des photos | Direct | Il faut filtrer `text/plain` puis **télécharger chaque candidat** pour lire l'en-tête |
| Atomicité | Un seul `set` | Aucune : « plus récent » = `createdAt`, ambigu en cas d'orphelin |
| Historique/rollback | `precedent` chaîné | À reconstruire |

Secours (pointeur absent ou asset 404) : `assets.list()` → garder `contentType === "text/plain"` → trier par `createdAt` décroissant → télécharger les 3 plus récents → garder le premier dont l'en-tête `SIRAS-XLSX-B64 v1` et l'empreinte sont valides → proposer à l'utilisatrice de **réparer le pointeur** (action explicite, pas automatique). C'est ce qui rend l'app robuste à la perte du document `db`.

### Amorçage et reprise (réinstallation)

- **Premier lancement d'un nouvel artifact** : `meta/classeur` absent et `assets.list()` vide → `amorcage` lit `seed/classeur-v0.xlsx.b64.txt` (livré dans le build, `fetch` same-origin ou module inliné), le téléverse, écrit le pointeur. L'utilisatrice n'importe rien (invariant du projet respecté).
- **Réinstallation = nouvel artifact = base repartie du seed**, donc **en retard sur la vraie base**. Deux parades, à trancher avec Tanguy : (1) procédure `PUBLICATION.md` « mettre à jour l'artifact existant par son URL » (c'est le cas normal, la base survit, C8) ; (2) écran de **reprise** minimal « Restaurer depuis un classeur téléchargé » (sélecteur de fichier, validé par `lecture`, réservé au cas de sinistre). La parade 2 contredit « l'utilisatrice n'importe rien » : à écrire comme décision explicite, pas à glisser.

### Lecture de fiche

```
photo(s) (input file / drop) -> recadrage par zones (canvas.toBlob) si 1,2 MP insuffisant
  -> sample.json(prompt, {images, cache:false, signal, modelTier}) sur clic "Lire"
  -> domaine/fiche.valider(réponse)  # chaque champ {valeur, confiance}; hors schéma = rejet
  -> domaine/controles.* + rapprochement listes
  -> écran de validation : photo à côté des champs, champs à confiance basse mis en avant
  -> l'utilisatrice valide -> chemin d'écriture ci-dessus
```

Une fiche = un appel (ne pas empiler plusieurs fiches dans une même image). File d'attente séquentielle (2 appels simultanés max côté plateforme), bouton Stop (AbortController neuf par appel), `rate_limited` = laisser l'utilisatrice relancer, jamais de boucle. `images_unavailable` → cacher la photo, garder la saisie manuelle.

### Demander à Claude (phase 2)

`sample` avec `tools` : `rechercherLot(texte)`, `stockDuLot(numero)`, `agregat({par, filtre})`, `sortiesDuLot(numero)`. Chaque `execute` appelle `domaine/stock` et renvoie < 32 Kio. Pas de `cache` (interdit avec `tools`), déclenché sur clic, `modelTier: "quick"` pour les questions simples. Les `tools` sont **en lecture seule** : aucune écriture d'Excel déclenchée par Claude (le texte des données peut influencer ses appels).

## Patterns à suivre

### Pattern 1 : Port par capacité, résolu une fois, `null` explicite
**What :** `Ports = { sample: Sample|null, assets: Assets|null, ... }` construit dans `main.tsx` ; l'UI reçoit des drapeaux (`peutLire`, `peutEnregistrer`, `peutExporter`).
**When :** toujours. **Pourquoi :** C7 et invariant §2.7 : `null` ne veut jamais dire « tout permis ».
```typescript
export type Ports = {
  sample: Claude.sample.Fn | null   // null => lecture photo masquée, saisie manuelle
  assets: Claude.Assets | null      // null => AUCUNE écriture (la base est illisible/inécrivable)
  db: DbNamespace | null            // null => AUCUNE écriture
  downloads: typeof Claude.downloads | null
}
export async function resoudrePorts(): Promise<Ports> {
  const c = (globalThis as any).claude
  if (!c?.use) return portsFactices()          // dev/tests seulement, jamais en prod
  const [sample, assets, db, downloads] = await Promise.all(
    (["sample","assets","db","downloads"] as const).map(n => c.use(n).catch(() => null)))
  return { sample, assets, db, downloads }
}
```
Garde de prod : en build de production, l'absence de `window.claude` donne l'état « ouvrez l'app dans claude.ai », **pas** le factice (sinon une copie hors Claude afficherait une fausse base).

### Pattern 2 : Écriture chirurgicale en trois gardes
Écrire → comparer les parties du zip (`integrite`) → relire et comparer les lignes. Si l'une échoue, rien n'est téléversé. Test sur le **vrai** classeur livré (§4.3 du socle) : toutes les parties autres que celles visées sont **identiques octet à octet** après décompression.

### Pattern 3 : Le numéro de lot est calculé par le domaine, vérifié contre une vérité extérieure
Semaine ISO testée sur des dates connues (31 déc., 1er janv., semaine 53) et sur les 2 801 lots réels (rapport des 30 années incohérentes). Ne jamais réutiliser la formule du classeur.

### Pattern 4 : Conteneur de classeur versionné et validé
`SIRAS-XLSX-B64 v1\n<sha256 hex>\n<base64>`. Toute lecture passe par `decoderConteneur` (en-tête, empreinte, taille) puis `lecture`. Le jour où le conteneur change, c'est un `v2` avec migration : le piège 3.1 du socle (la couche de persistance qui jette l'ancien état) se teste ici en chargeant un **vrai conteneur v1** à travers `persistenceClasseur`, pas seulement `decoderConteneur`.

### Pattern 5 : Journal de session dans `db`, sobre
`db` ne reçoit que de petits documents écrits sur action (`meta/classeur`, `lots/<n>` photo, `journal/<date>`), un `set` à la fois par document, jamais depuis un rendu ni un `onSnapshot`.

## Anti-patterns à éviter

| Anti-pattern | Pourquoi mauvais | À la place |
|--------------|------------------|-----------|
| Réécrire le classeur avec SheetJS/ExcelJS | Perd tableaux, mises en forme conditionnelles, validations (décision structurante) | JSZip + XML ciblé ; lecture seule par analyseur XML (fast-xml-parser) |
| Lire les valeurs en cache des formules | Périmées dès l'ajout d'une ligne, `fullCalcOnLoad` ne s'exécute qu'à l'ouverture dans Excel | Calculer le stock dans `domaine/stock` à partir des cellules de saisie |
| Stocker l'`url` d'un asset | Elle dépend de la vue | Stocker l'`id`, afficher `"/_blob/" + id` |
| Mise à jour optimiste du stock affiché | Viole §2.1, divergence avec le classeur | Recharger depuis l'asset après écriture |
| Envoyer tout le classeur à `sample` | 256 Kio max, coût sur le quota Pro | `tools` en lecture seule sur le domaine |
| Appeler `sample` au chargement ou en boucle | Consomme le quota de l'utilisatrice, `rate_limited` | Clic explicite, un appel par fiche |
| Copier un lot validé dans `db` « au cas où » | Deux sources de vérité (§2.3) | Le classeur est l'unique source ; `db` ne tient que pointeur et liens photo |
| Supprimer l'ancien asset avant d'avoir écrit le pointeur | `delete` est irréversible et global | Pointeur d'abord, ménage ensuite, 3 versions gardées |
| Sélecteur Zustand qui construit un objet | Re-rendu en boucle (§2.4) | Sélecteurs primitifs, `useShallow` si besoin |
| Persister l'état du classeur avec `persist` (localStorage) | Deuxième copie, piège 3.1 | `persist` seulement pour des préférences d'interface (thème), version déclarée avec `migrate` |

## Publication et réinstallation

**Build.** `vite build` avec `vite-plugin-singlefile` produit un `dist/index.html` unique (JS/CSS inlinés ; pas de CDN, la CSP les restreint). Seed et polices : inlinés ou `data:`. Cible : bien sous 16 Mio rendus. Si le test de phase 0 montre que Claude Code accepte un dossier, on pourra repasser en multi-fichiers ; sinon rien à changer.

**Capacités à déclarer** (`capabilities.json`, versionné dans le dépôt, repris par Claude à la publication) :
`{ "sample": {"images": true}, "assets": {}, "downloads": {}, "db": {} }`. Ne pas déclarer `assets.upload: "interact"` (aucun besoin, élargit la surface), ne pas déclarer `artifact.publish` autre que par défaut (l'app ne se republie pas elle-même ; envisager `{artifact: {publish: false}}`). Une publication qui déclare des capacités déclenche une demande d'approbation dans Claude Code : à anticiper dans le mode d'emploi.

**Réinstallation par l'utilisatrice** (`PUBLICATION.md`, rédigé pour être collé tel quel dans Claude Code) :
1. Cloner le dépôt privé, `npm ci`, `npm run build`.
2. Demander à Claude : « Publie `dist/index.html` comme artifact avec les capacités de `capabilities.json` » (première fois : nouvel artifact, privé à elle).
3. **Mises à jour** : « Mets à jour https://claude.ai/code/artifact/<id> avec le nouveau `dist/index.html` » : même artifact, donc base et photos conservées (C8). Noter l'URL dans `PUBLICATION.md` dès la première publication.
4. Ne jamais partager l'artifact publiquement (données confidentielles) : l'écrire dans le mode d'emploi.

Pro : les artifacts sont disponibles, privés par défaut. **Hypothèse non vérifiée** : que l'abonnement Pro de l'utilisatrice donne bien `sample` avec images, `assets` et `db` sur ses artifacts de Claude Code (la doc dit « disponible Pro »; les capacités par compte sont « enabled per account »). Test de phase 0 sur son compte.

## Ordre de construction (dépendances)

```
0. Spike de publication (blocant)   : artifact minimal -> use("assets"/"db"/"sample"/"downloads"),
                                      publier un index.html unique ; tester un dist/ multi-fichiers ;
                                      upload d'un text/plain base64 ; sur le compte de l'utilisatrice si possible
1. Domaine xlsx (lecture + conteneur): sur le vrai classeur, fixtures anonymisées
2. Domaine écriture + intégrité      : test « parties non touchées identiques », ouverture réelle dans Excel
3. Domaine lot/contrôles/stock       : numéro AASSII, 6 contrôles, stock restant, vérités extérieures
4. Ports + factice + persistance     : séquence de sauvegarde, pointeur, bail, secours list()
5. Réception (cœur de valeur)        : fiche -> lecture -> validation -> écriture, de bout en bout (factice d'abord)
6. Sorties, Stock/consultation, Export
7. Amorçage + reprise + PUBLICATION.md : test de réinstallation à vide
8. Phase 2 : Demander à Claude (tools), tableau de bord, alertes
```

Les étapes 1 à 3 ne dépendent d'aucune plateforme et se font hors claude.ai. L'étape 0 vient en premier parce qu'elle peut invalider C1/C9 : si `assets` refuse même le `text/plain` base64, ou si `db`/`assets` manquent chez l'utilisatrice, le stockage du classeur est à repenser avant d'écrire une ligne de plus.

## Considérations d'échelle

| Sujet | Aujourd'hui (2 801 lots, 1 utilisatrice) | ~10 000 lots | Au-delà |
|-------|------------------------------------------|--------------|---------|
| Taille du conteneur | quelques centaines de Kio | ~1-2 Mio, chaque sauvegarde re-téléverse tout | limite 20 Mio ; ménage des versions plus strict |
| Lignes préformatées | jusqu'à 2994 (193 libres pour `TabStock`), 3025 pour `TabSorties` | `ecriture` doit étendre la `ref` du tableau | à traiter **avant** la phase de recette : alerte à 90 % de remplissage |
| Mémoire du modèle | trivial | trivial | trivial |
| Quota `assets` (nb et octets, `usage`) | 3 versions + photos | surveiller `assets.list().usage` | compresser les photos (JPEG recadré) |
| Multi-utilisateur | hors périmètre ; le bail `acquire` évite seulement deux onglets | — | exigerait un autre schéma |

Point d'alerte immédiat : **193 lignes libres seulement** dans `TabStock` (2994 − 2801). L'extension du tableau au-delà de 2994 est un cas à implémenter et tester dès la phase écriture, pas plus tard.

## Pièges documentés pour ARCHITECTURE du projet (à graver dès le premier cycle)

- Utiliser `inlineStr` pour les textes ajoutés évite de toucher `sharedStrings.xml` (moins de parties modifiées) ; Excel les convertit à la prochaine sauvegarde. À valider en ouvrant le fichier dans Excel et dans LibreOffice.
- `calcChain.xml` : inutile de le modifier tant qu'aucune formule n'est ajoutée ; si on étend la `ref`, vérifier que les formules des lignes préformatées gardent leurs références.
- JSZip : régénérer le zip avec `compression: "DEFLATE"` et conserver l'ordre d'origine de `[Content_Types].xml` en tête.
- `assets` exige le type exact `text/plain` (sans `;charset`) : passer `{type:"text/plain"}` à `upload`.
- `downloads.save` hors geste direct = confirmation systématique et `rate_limited` possible : un seul bouton, un seul appel.
- Un `AbortController` par appel `sample` ; un contrôleur réutilisé fait rejeter `cancelled` en silence.

## Sources

- `C:\Users\Tanguy\AppData\Local\Temp\claude\bundled-skills\2.1.331\...\artifact-capabilities\0.2.100\` : `assets.d.ts`, `sample.d.ts`, `downloads.d.ts`, `db.d.ts`, `artifact.d.ts`, `claude.d.ts`, `user.d.ts` (HIGH, lus en entier sauf la fin de `db.d.ts` : requêtes et abonnements, non nécessaires ici)
- https://code.claude.com/docs/en/artifacts.md (HIGH pour les contraintes de page, la CSP, la mise à jour par URL, la disponibilité Pro ; la mention « page unique » est la base du constat C9)
- `C:\Users\Tanguy\.claude\skills\arthemis-orchestrator\references\socle-technique.md` §2 et §3 (invariants respectés : 2.1 flux non optimiste, 2.2 domaine pur, 2.3 une source de vérité, 2.4 sélecteurs primitifs, 2.5 variables CSS, 2.6 validation des entrées, 2.7 indisponibilité ≠ permissif ; piège 3.1 testé via la vraie couche de persistance)
- Versions npm vérifiées le 2026-12-03 : jszip 3.10.2, fast-xml-parser 5.12.1, vite 8.4.1, vite-plugin-singlefile 2.3.4, zustand 5.1.0, vitest 5.1.2, react 19.3.1 (MEDIUM : compatibilité de vite-plugin-singlefile avec Vite 8 non vérifiée)

# Stack technique : SIRAS Seed

**Domaine :** Claude App (artifact claude.ai) de gestion de stock, base = classeur `.xlsx`
**Recherché le :** 2026-12-03
**Confiance globale :** MOYENNE-HAUTE (versions npm vérifiées le jour même ; contrat runtime lu dans les `.d.ts` 0.2.100 ; écriture xlsx prouvée par prototype sur le vrai classeur ; mécanisme de publication multi-fichiers non documenté dans les `.d.ts`)

Context7 n'a pas répondu (timeout). Les versions viennent donc de `npm view`, le contrat claude.ai des `.d.ts`, et les comparaisons xlsx d'une mesure directe sur `donnees/source/Stock_graines_15 oct 2026.xlsx`.

---

## 0. Trois découvertes qui changent la roadmap

1. **`assets` n'accepte pas le `.xlsx`.** Types admis : png, jpeg, gif, webp, svg, mp4, webm, pdf, polices, `text/csv`, `text/markdown`, `application/json`, `text/plain`, css, js. Le classeur ne peut donc pas être rangé tel quel. Et `artifact.publish(files)` n'infère pas `xlsx` (liste de types web seulement, "other name needs an explicit contentType", "only servable web media types"). **Décision à prendre en phase 1 :** ranger le classeur en **base64 dans un asset `text/plain`** (≈ 733 Ko → ≈ 1 Mo, très sous les 20 Mio), l'id de l'asset courant étant gardé dans `db`. Ne pas déclarer l'xlsx en `application/pdf` pour tromper le filtre (non documenté, fragile). Confiance : HAUTE sur la limite (lu dans `assets.d.ts`), MOYENNE sur le contournement base64 (cohérent avec la doc "wrap other data in a supported container", non testé en vrai).
2. **Les assets sont immuables et sans écrasement** (`upload` donne un nouvel id, `delete` est définitif). Chaque enregistrement = nouvel upload du classeur, puis mise à jour du pointeur `db`, puis suppression de l'ancien. Prévoir un ordre d'opérations sûr (upload, pointeur, delete) et garder N sauvegardes. Il faut donc `db` (le pointeur ne peut pas vivre ailleurs). `db` n'est plus "éventuel" : il est requis.
3. **`sample` réduit chaque image à environ 1,2 mégapixel** côté plateforme (limite non contournable). Une fiche A4 entière photographiée donne une écriture manuscrite illisible à cette résolution. **Envoyer des recadrages (bandeaux de la fiche) plutôt que la page entière** : voir section 4.

---

## Stack recommandée

### Socle (versions vérifiées `npm view`, 2026-12-03)

| Technologie | Version | Rôle | Pourquoi | Confiance |
|---|---|---|---|---|
| Node.js | 22.22+ ou 24.15+ (poste : 24.14.1 : **à mettre à jour**) | Build, tests | `vitest@5.1.2` exige `^22.12 \|\| ^24 \|\| >=26` ; `jsdom@31` exige `^22.22.2 \|\| ^24.15.0`. Node 24.14.1 est sous le seuil de jsdom. | HAUTE |
| Vite | 8.4.1 | Bundler | Exigé par `@vitejs/plugin-react@6` (`vite ^8`). Node `^20.19 \|\| >=22.12`. | HAUTE |
| @vitejs/plugin-react | 6.3.1 | JSX / refresh | Version alignée Vite 8. | HAUTE |
| React / react-dom | 19.3.1 | UI | Courant. `@types/react` 19.3.3, `@types/react-dom` 19.3.0. | HAUTE |
| TypeScript | **6.0.3** (pas 7.0.2) | Typage | `typescript-eslint@8.74.0` déclare `typescript <6.1.0` : TS 7.0.2 (latest) casse le lint. Rester en 6.0.x tant que typescript-eslint ne suit pas. Vite/Vitest ne typent pas, aucun blocage pour eux. | MOYENNE (compatibilité future à re-vérifier) |
| Zustand | 5.1.0 | État | Décision du socle ARTHEMIS. Store simple, hors React, testable sans DOM. | HAUTE |
| Vitest | 5.1.2 | Tests | Décision du socle. Domaine pur testé en environnement `node` (xlsx, contrôles, numéro de lot). | HAUTE |
| jsdom | 31.0.1 | Tests des composants | Seulement pour `src/ui/`. `DOMParser` y existe aussi, mais le domaine xlsx n'en a pas besoin (voir §3). | HAUTE |
| @testing-library/react | 16.3.3 | Tests composants | Pair React 19 OK, exige `@testing-library/dom ^10` (à installer explicitement). | HAUTE |

### Xlsx

| Bibliothèque | Version | Rôle | Pourquoi |
|---|---|---|---|
| **jszip** | 3.10.2 | Ouvrir/réécrire le zip OOXML, **écriture chirurgicale** | Décision de Tanguy. Dernière version publiée stable (licence `MIT OR GPL-3.0`, choisir MIT). Mesuré : un aller-retour JSZip sans modification conserve 100 % du contenu (tables, 632 mises en forme conditionnelles, 6 validations dont 4 x14, calcChain, printerSettings, commentaires, formules des colonnes calculées). |
| **SheetJS CE** `xlsx` | **0.20.3 depuis `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`** (npm `latest` = 0.18.5, périmé et avec CVE connues) | **Lecture seule** des listes et lignes | Lit tout (formules, dates, tableaux). Usage strictement lecture : `XLSX.read` puis `sheet_to_json`. Jamais `XLSX.write`. À défaut de télécharger depuis le CDN SheetJS, voir alternative ci-dessous. |
| fast-xml-parser | 5.12.1 | Parser XML pour la **lecture** (alternative à SheetJS) | Si on veut éviter la dépendance SheetJS : lire `sheet4.xml` (4 Mo) + `sharedStrings.xml` (260 Ko) soi-même. Plus de code à tester, mais un seul chemin de vérité entre lecture et écriture. |

**Recommandation lecture :** SheetJS CE 0.20.3 en lecture seule pour la v1 (gain de temps, formats de dates et types gérés), avec **un test d'aller-retour** : écrire une ligne avec JSZip, relire avec SheetJS, comparer. Un seul chemin d'écriture (JSZip).

### Autres dépendances

| Bibliothèque | Version | Rôle | Quand |
|---|---|---|---|
| zod | 4.6.7 | Valider tout ce qui entre (JSON de `sample.json`, classeur lu) | Règle CLAUDE.md : "toute donnée entrante est validée avant usage". Obligatoire pour le retour de Claude (`sample.json` ne valide rien à l'exécution). |
| eslint 10.16.0 + typescript-eslint 8.74.0 + prettier 3.10.2 | | Qualité | Optionnel selon le socle ARTHEMIS. |
| @types/node | 26.6.11 (≥ 24 requis par Vitest) | Types des scripts de build/test | Dev uniquement. |

**À ne pas installer :** `exceljs`, `xlsx@0.18.5` (npm), `xlsx-populate`, `browser-image-compression` (inutile, canvas natif suffit), `vite-plugin-singlefile` (voir §1), `react-router` (une seule vue, un état Zustand suffit), toute librairie de composants CSS qui charge des polices/CDN (réseau bloqué, voir §1).

---

## 1. Build Vite publié comme artifact multi-fichiers

Faits tirés des `.d.ts` (HAUTE) :
- La page n'a **aucun accès réseau** (`sample.d.ts` : "its network is blocked"). Donc : zéro CDN, zéro Google Fonts, polices et SheetJS **embarqués dans le build**.
- Une URL relative `/_blob/<id>` est la seule URL racine servie par la plateforme (affichage des assets).
- Le manifeste déclare les capacités : `capabilities: { sample: { images: true }, assets: {}, db: {}, downloads: {} }`. Sans `images: true`, `sample.limits()` ne signale aucune image et tout appel avec images est rejeté (`images_unavailable`). `downloads` n'a pas besoin de déclaration particulière dans les `.d.ts` lus : à confirmer à la publication.
- Les capacités sont `null` si absentes : `await claude.use("sample")` etc. L'absence ne doit **jamais** produire l'état le plus permissif (règle CLAUDE.md).
- `window.claude` peut ne **pas exister du tout** hors viewer (fichier sauvegardé) : toujours `window.claude?.use(...)`.
- Un viewer sans droit d'édition obtient `null` pour `assets` : l'utilisatrice est propriétaire, donc OK ; les futurs lecteurs n'écriront pas.

Configuration Vite recommandée :
- `base: './'` (chemins relatifs, `index.html` + `assets/*.js|css` hachés).
- `build.target: 'es2022'`, `build.sourcemap: false` (confidentialité), pas de `manualChunks` compliqué (un chunk app + un chunk SheetJS en `import()` dynamique, chargé seulement à l'ouverture du classeur).
- Pas de `vite-plugin-singlefile` : le besoin déclaré est multi-fichiers, et un `index.html` unique de plusieurs centaines de Ko complique le diff Git. À reconsidérer seulement si la publication multi-fichiers pose problème (voir lacune ci-dessous).
- Polices : système (`system-ui`) ou `woff2` locale importée par CSS. Variables CSS pour les deux thèmes (règle projet).

**Lacune (LOW) :** les `.d.ts` décrivent le contrat runtime, pas la procédure pour publier un dossier `dist/` comme artifact multi-fichiers (outil de publication, manifeste, limite de nombre de fichiers : `PublishError.limit.max`, non chiffrée). À traiter par une recherche dédiée en phase de publication ; prévoir un script `npm run build` + une consigne de publication pour l'utilisatrice.

**Limites chiffrées utiles (HAUTE, `.d.ts`) :** prompt `sample` ≤ 256 Kio ; document `db` ≤ 256 Kio et 25 000 documents ; asset ≤ 20 Mio (SVG 2 Mio) ; `downloads.save` accepte `xlsx` (liste blanche : `... docx pptx epub csv ttf html svg pdf xlsx zip fig`), sans limite de taille pour un enregistrement ordinaire.

---

## 2. Lire le `.xlsx` dans le navigateur

Structure réelle mesurée du classeur du 15 octobre 2026 : 733 Ko compressé ; `sheet4.xml` (Stock) = 4,0 Mo, `sheet5.xml` (Sorties) = 1,2 Mo, `sharedStrings.xml` = 260 Ko (6 132 chaînes uniques), 18 660 formules, 632 blocs de mise en forme conditionnelle.

Recommandation :
- Charger le zip avec **JSZip** (déjà nécessaire à l'écriture), puis SheetJS CE 0.20.3 `XLSX.read(uint8array, {type:'array', cellDates:false})` en `import()` dynamique. Garder les dates en **numéros de série** (`cellDates:false`) pour que lecture et écriture parlent la même langue, et convertir à l'affichage seulement.
- **Ne jamais faire confiance aux valeurs en cache des cellules à formule** pour les lignes que l'app vient d'écrire : le fichier garde l'ancien `<v>` (vide ou `#VALUE!` pour une ligne vide, p. ex. colonne Q ligne 2803) jusqu'à ce qu'Excel recalcule. L'app doit **recalculer elle-même** (stock restant = masse triée − somme des sorties, nombre de graines/g × restant) dans `src/domaine/` et traiter les colonnes A, C, K, Q, R du Stock comme dérivées. C'est aussi pourquoi le téléchargement force `fullCalcOnLoad`.
- Les colonnes du tableau : `Code espèce` (A, formule), `Numéro de lot` (B), `Identifiant complet` (C, formule), `Espèce` (D), `Date de réception` (E), `Lieu de collecte` (F), `Client` (G), `Collecteur` (H), `Masse brute (g)` (I), `Masse triée (g)` (J), restante (K, formule), `Date de comptage` (L), `Nb de graines/g` (M), `Date de mise en germination` (N), `Taux de germination (%)` (O), `Remarques` (P), `Nb graines disponibles` (Q, formule calculée de colonne), `Pépinière / Ventes` (R). Lire par **nom d'en-tête** (ligne 1 / `tableColumn name`), pas par lettre : certaines noms contiennent un saut de ligne (`Masse triée restante\n (g)`).
- Listes (espèces, sites, clients) : mêmes règles. Les menus déroulants du Stock sont des **validations x14** pointant `Listes!$A$2:$A$622` etc. (plages bornées à 622 : une liste plus longue ne sera pas proposée dans Excel ; à noter en pitfalls).

---

## 3. Écrire de façon chirurgicale dans le `.xlsx`

### Ce que l'essai a prouvé (mesuré sur le vrai classeur, 2026-12-03)

Aller-retour de lecture puis écriture complète, comptage des éléments dans le zip :

| Élément | Original | JSZip sans modif. | JSZip + patch de cellules | SheetJS CE 0.20.3 `read`→`write` | ExcelJS 4.4.0 `load`→`write` |
|---|---|---|---|---|---|
| Tableaux structurés (TabStock, TabSorties) | 2 | 2 | 2 | **0 (perdus)** | 2 mais **abîmés** (`headerRowCount="0"`, `totalsRowShown="1"`, ids changés) |
| Formules de colonnes calculées (`calculatedColumnFormula`) | 2 | 2 | 2 | **0** | **0** |
| Mises en forme conditionnelles | 632 | 632 | 632 | **0** | 632 |
| Validations de données standard | 6 | 6 | 6 | **0** | 12 (dupliquées) |
| Validations **x14** (listes déroulantes Espèce, Lieu, Client, Collecteur) | 6 | 6 | 6 | **0** | **0 (perdues)** |
| `extLst` | 2 | 2 | 2 | **0** | **0** |
| `printerSettings`, `calcChain` | oui | oui | oui | **non** | `printerSettings` **non**, `calcChain` **non** |
| Commentaires | 2 | 2 | 2 | 2 | 2 |
| Formules | 18 660 | 18 660 | 18 660 | 18 660 (texte) | 18 660 |
| Taille | 733 Ko | 731 Ko | similaire | 5,9 Mo | 588 Ko |

Verdict : **SheetJS CE et ExcelJS sont éliminés pour l'écriture.** SheetJS CE écrit un classeur sans tableaux, sans mises en forme, sans validations (le style est réservé à Pro). ExcelJS conserve plus mais supprime les listes déroulantes x14 (celles qui matérialisent Espèce, Lieu de collecte, Client, Collecteur), abîme l'en-tête des tableaux et perd les formules de colonnes calculées. Pas de moyen fiable de les "réparer" après coup : la voie JSZip + XML est la seule qui préserve tout. (Confiance HAUTE : mesuré sur le fichier réel.)

### Procédure recommandée (prototype validé : relecture OK par SheetJS 0.20.3 et ExcelJS)

1. `JSZip.loadAsync(bytes)`. Lire les parties : `xl/workbook.xml` (nom d'onglet → `rId` → cible via `xl/_rels/workbook.xml.rels`, **ne pas coder `sheet4.xml` en dur**), `xl/tables/tableN.xml` (via les `.rels` de la feuille : `TabStock` → ref `A1:R2994`).
2. **Trouver la première ligne vide** : ligne du tableau dont la cellule `B` (numéro de lot) est un `<c r="B2803" s="34"/>` auto-fermant. Les lignes 2803 à 2994 sont préformatées avec leurs cellules vides **déjà stylées** (`s="34"`, `s="22"` pour les dates, etc.) et leurs formules (A, C, K, Q, R).
3. **Remplacer uniquement les cellules vides de saisie** (B, D, E, F, G, H, I, J, L, M, N, O, P, R selon le cas ; **jamais** A, C, K, Q, R qui sont des formules) par :
   - nombre / date : `<c r="J2803" s="21"><v>125.5</v></c>`
   - texte : `<c r="B2803" s="34" t="inlineStr"><is><t xml:space="preserve">263101</t></is></c>`
   - **conserver l'attribut `s`** (style, format de date, validations s'appliquent par plage et restent).
   - Refuser d'écrire (lever une erreur) si la cellule cible n'est pas vide ou n'existe pas : jamais d'écrasement silencieux.
4. **inlineStr plutôt que sharedStrings** : évite de modifier `sharedStrings.xml` (260 Ko) et ses compteurs `count`/`uniqueCount` ; Excel l'accepte et le convertit à la prochaine sauvegarde. Contre : plus de lignes `<is>` dans le XML, SheetJS et ExcelJS les lisent bien (vérifié). Alternative (plus propre mais plus longue) : ajouter un `<si>` en fin de `sharedStrings.xml` et incrémenter `count` et `uniqueCount`. Choix : inlineStr en v1. **Échapper** `& < >` et gérer les espaces avec `xml:space="preserve"`.
5. **Dates en numéro de série** (système 1900, `<workbookPr/>` sans `date1904`) : `Math.round((Date.UTC(y,m-1,d) - Date.UTC(1899,11,30)) / 86400000)`. Exemples vérifiés : 15/10/2026 = 46310, 03/12/2026 = 46359. Les cellules gardent leur style date (`s`), donc Excel les affiche en date. Travailler en UTC pour éviter les décalages de fuseau (Nouvelle-Calédonie UTC+11).
6. **Forcer le recalcul** dans `xl/workbook.xml` : `<calcPr calcId="191029"/>` devient `<calcPr calcId="191029" fullCalcOnLoad="1"/>` (ne pas dupliquer si déjà présent). Laisser `calcChain.xml` en place : les formules ne changent pas, donc la chaîne reste valide.
7. `zip.file(chemin, nouveauTexte)` uniquement pour les parties modifiées (`sheetN.xml`, `workbook.xml`) ; `generateAsync({type:'uint8array', compression:'DEFLATE'})`. Conserver `[Content_Types].xml` tel quel.
8. Journal des opérations, et **contrôle post-écriture** : relire le zip produit, vérifier que seules les cellules visées ont changé (comparer le XML avant/après avec la partie modifiée masquée), que le nombre de `<conditionalFormatting>`, `<dataValidation>`, `<x14:dataValidation>`, `<tablePart>` est inchangé. C'est le test d'or du domaine (Vitest, environnement `node`).

### DOMParser/XMLSerializer ou chaînes ? Choix : **chaînes ciblées (regex bornées), pas DOM, pour la feuille**

- `sheet4.xml` fait 4 Mo, mais surtout il porte `mc:Ignorable="x14ac xr xr2 xr3"`, des préfixes déclarés à la racine (`x14ac:dyDescent` utilisé sur chaque ligne) et des `extLst`. Un `DOMParser` + `XMLSerializer` aller-retour est un risque : déclarations de namespace réordonnées ou dupliquées, déclaration `<?xml ... standalone="yes"?>` perdue, sauts de ligne dans les formules (`Masse triée restante\n (g)`) normalisés. Excel est strict sur `mc:Ignorable` : un préfixe non déclaré produit "fichier à réparer".
- Remplacement de chaîne sur `<c r="B2803" s="34"/>` : exact, rapide (aucun parsing de 4 Mo), diff minimal, déterministe. À entourer de tests et de garde-fous (la cellule doit exister et être vide, une seule occurrence).
- DOMParser reste utile pour **lire** de petites parties (`workbook.xml`, `rels`, `table1.xml`) avec `getElementsByTagName`, mais pas indispensable : des regex bornées suffisent aussi. Pas de dépendance DOM dans le domaine pur (tests en `node`).
- **Piège de regex** : un script écrit via heredoc a perdu les doubles barres obliques inverses (`\d` devenu `d`) pendant la recherche. Dans le code, préférer `[0-9]` et `[ ]` ou `String.raw`, et couvrir par un test.

### Capacité et hors-champ à anticiper (important pour la roadmap)

- **Seulement 193 lignes libres** dans `TabStock` (2 801 lots saisis, préformaté jusqu'à 2994, soit environ 8 à 9 mois au rythme historique de 280 lots/an). Les formules de Sorties (`Sorties!$C$2:$C$3025`), les validations (`E2:E2994`...) et les mises en forme conditionnelles sont bornées à ces lignes. **Quand les lignes sont épuisées, l'app doit refuser proprement ("préparer de nouvelles lignes") ; l'extension du tableau est un travail à part** (table `ref`, `autoFilter`, `sortState`, `dimension`, plages de validation et de formules). Tanguy prépare la base : livrer avec une marge confortable de lignes préformatées (par exemple 1 000+), et prévoir un outil d'extension pour plus tard.
- Mêmes règles pour `TabSorties` (`A1:G3025`, 181 sorties : 2 844 lignes libres).
- Le fichier "Stock" a une `sortState` sur la couleur de cellule et une mise en forme conditionnelle **par ligne** (631 blocs, dont seulement quelques lignes) : l'app n'ajoute pas de mise en forme conditionnelle ; la ligne neuve prend le style préformaté.
- Écriture du classeur vers `assets` : voir §0 (base64 `text/plain`) ; téléchargement vers l'utilisatrice : `downloads.save({filename:'Stock_graines_AAAA-MM-JJ.xlsx', data: Blob})`, appelé depuis un clic (la confirmation peut être ignorée dans ce cas).

---

## 4. Photos des fiches : compression et redimensionnement

Contraintes (HAUTE, `sample.d.ts` / `assets.d.ts`) :
- `sample` accepte JPEG, PNG, WebP, GIF en `Blob`/`File`, **la plateforme les ramène à environ 1,2 Mpx**, applique l'orientation EXIF et retire les métadonnées. Rejet au-delà de 20 Mo, 10 000 px par côté, 64 Mpx. `limits().images.maxCount` donne le nombre d'images par appel (non chiffré dans le contrat : le lire, ne pas le supposer).
- Les images repassent à **chaque tour** si on utilise `tools` : l'appel est plus lent et plus coûteux (quota Pro de l'utilisatrice).
- `assets` : JPEG/WebP jusqu'à 20 Mio pièce.

Recommandation (MOYENNE : seuils à valider avec de vraies fiches) :
- **Archivage (asset de la fiche d'origine)** : décoder avec `createImageBitmap(file, { imageOrientation: 'from-image' })`, dessiner sur un `<canvas>` (ou `OffscreenCanvas`) avec un côté long de **2 000 px max**, puis `canvas.toBlob(cb, 'image/jpeg', 0.82)`. Objectif 300 à 700 Ko par fiche ; un fichier de 12 Mpx de smartphone passe de 4 à 6 Mo à moins de 1 Mo. Stocker l'id retourné dans `db`.
- **Lecture par Claude** : comme le plafond plateforme est 1,2 Mpx (≈ 1 300 × 920), la page entière est trop floue pour du manuscrit. Découper la fiche en **2 à 4 bandeaux** (selon la structure CANVA1 : en-tête / espèce et lot, masses et dates, remarques) en recadrant sur le canvas, chaque bandeau à environ 1 Mpx, JPEG 0,85. Envoyer l'ensemble dans un seul appel `sample.json(prompt, { images: [...], cache: false })` (pas un appel par bandeau), avec schéma de sortie explicite (champ, valeur, confiance) et validation `zod`.
- Calcul de la dimension : `scale = Math.min(1, MAX / Math.max(w, h))`, `imageSmoothingQuality = 'high'`. Libérer `bitmap.close()` après usage. Redresser avant découpe. Prévoir un état de repli si `createImageBitmap` échoue.
- Photos HEIC : Chrome/Edge sous Windows ne décodent pas HEIC ; `input accept="image/*"` fait convertir par iOS/Safari et Android. Détecter l'échec de décodage et demander une nouvelle prise ("Prenez la photo directement depuis l'application").
- Ne pas utiliser `browser-image-compression` : dépendance de plus pour ce que `canvas.toBlob` fait en 15 lignes ; Web Worker inutile pour 1 à 5 photos à la fois.

---

## 5. Adaptateur factice de `window.claude` pour le dev local

Principe : le code applicatif ne touche **jamais** `window.claude` directement ; tout passe par un module `src/plateforme/capacites.ts` qui expose `utiliserSample()`, `utiliserAssets()`, `utiliserDb()`, `utiliserDownloads()` renvoyant l'objet ou `null`.

- **Types** : copier les `.d.ts` du contrat 0.2.100 (claude, sample, assets, downloads, db) dans `src/types/claude/` (versionnés, avec le numéro de contrat dans un commentaire). `interface ClaudeCapabilityMap` s'étend par fusion de déclarations, donc `claude.use("sample")` est typé sans dépendance npm. Les inclure dans `tsconfig.include`.
- **Mock** : `src/plateforme/mock/` chargé par `import()` dynamique uniquement si `import.meta.env.DEV` (ou `VITE_MOCK_CLAUDE=1`), pour qu'il soit **absent du build de production** (vérifier : grep dans `dist/` pour "mock"). Il installe `window.claude = { use(name) {...} }` avant le rendu React.
- **Contenu du mock** :
  - `sample` : fonction `(input, options) => Promise<{text, truncated:false}>` + `.json()` + `.limits()` renvoyant `{ maxPromptBytes: 262144, images: { maxCount: 5, maxInputBytes: 20971520, mediaTypes: ['image/jpeg','image/png','image/webp'] }, modelTiers: ['quick','default','complex'] }`. `json()` renvoie des **fixtures** déterministes (une fiche CANVA1 type, une avec champs douteux, une illisible) selon un paramètre d'URL ou un sélecteur de dev ; délai simulé de 800 ms ; respecte `signal` (rejette `{code:'cancelled'}`) ; simule `onText`.
  - `assets` : `upload` stocke le `Blob` en mémoire (ou IndexedDB pour survivre au rechargement), renvoie `{id: 32 caractères aléatoires, url: URL.createObjectURL(blob), sizeBytes, contentType}`, **refuse `application/vnd.openxmlformats...`** avec `unsupported_type` exactement comme la vraie plateforme (le mock doit reproduire les limites, sinon on découvre le problème en production) ; `list`, `delete` idem. Un helper `urlAsset(id)` renvoie `/_blob/<id>` en production et l'URL de blob en dev.
  - `db` : `collection().doc().get/set/onSnapshot` sur `localStorage` / mémoire, document ≤ 256 Kio contrôlé.
  - `downloads` : `save({filename,data})` crée un `<a download>` ; rejette `rejected_extension` hors liste blanche.
- **Absence simulée** : paramètre `?cap=aucune` ou `?cap=sans-sample,sans-db` fait renvoyer `null` ; `?erreur=not_granted` fait rejeter. Des tests Vitest vérifient que l'UI **désactive** (jamais ne "permet" par défaut) la saisie quand `sample` ou `assets` manquent.
- **Tests des domaines** : les modules `src/domaine/*` ne dépendent pas de `window.claude`, donc le mock ne sert qu'aux tests UI et à la recette manuelle.

---

## Alternatives écartées

| Catégorie | Choix | Écarté | Pourquoi |
|---|---|---|---|
| Écriture xlsx | JSZip + chaînes XML | SheetJS CE | Perd tableaux, CF, validations (x14 compris), calcChain (mesuré). |
| Écriture xlsx | JSZip + chaînes XML | ExcelJS 4.4.0 | Perd les validations x14 (listes déroulantes), les formules de colonnes calculées ; abîme l'en-tête des tableaux ; dernier publié décembre 2024. |
| Écriture xlsx | JSZip + chaînes XML | SheetJS Pro | Payant, ne dispense pas de vérifier ; hors périmètre. |
| Zip | JSZip 3.10.2 | fflate 0.8.3 | Plus moderne et rapide, mais JSZip est la décision de Tanguy et son aller-retour est déjà validé. fflate reste le plan B si JSZip pose problème de poids ou de licence. |
| Lecture xlsx | SheetJS CE 0.20.3 via tarball CDN | `xlsx@0.18.5` du registre npm | Version npm abandonnée (0.18.5) alors que le projet distribue 0.20.x ailleurs. |
| Build | multi-fichiers | `vite-plugin-singlefile` 2.3.4 | Besoin déclaré multi-fichiers ; à garder en plan B si la publication de dossier échoue. |
| Compression photo | canvas natif | `browser-image-compression` 2.0.2 | Dépendance inutile. |
| TypeScript | 6.0.3 | 7.0.2 | Incompatible avec `typescript-eslint@8.74.0` (`<6.1.0`). À réévaluer. |

## Installation

```bash
# Prérequis : Node 24.15+ (ou 22.22+)
npm create vite@latest . -- --template react-ts   # puis aligner les versions ci-dessous

# Cœur
npm install react@19.3.1 react-dom@19.3.1 zustand@5.1.0 jszip@3.10.2 zod@4.6.7
npm install https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz

# Dev
npm install -D vite@8.4.1 @vitejs/plugin-react@6.3.1 typescript@6.0.3 \
  vitest@5.1.2 jsdom@31.0.1 @testing-library/react@16.3.3 @testing-library/dom@10 \
  @types/react@19.3.3 @types/react-dom@19.3.0 @types/node@24
```

Versions dépendent de la vérification du 2026-12-03 ; `@testing-library/dom@10` et `@types/node@24` n'ont pas été individuellement épinglés : à figer à l'installation.

## Ce qu'il ne faut PAS faire (résumé)

- Écrire le classeur avec SheetJS ou ExcelJS (perte mesurée).
- Parser puis re-sérialiser `sheet4.xml` avec `DOMParser`/`XMLSerializer` (préfixes, `mc:Ignorable`, déclaration XML).
- Écrire dans les colonnes à formule (A, C, K, Q, R du Stock) ; supposer que leurs valeurs en cache sont à jour.
- Stocker le classeur `.xlsx` dans `assets` ou dans `publish(files)` : types refusés.
- Envoyer la fiche entière à `sample` en comptant sur la lecture du manuscrit : plafond 1,2 Mpx.
- Sampler dans une boucle ou au chargement sans action explicite (coût sur le quota Pro, `rate_limited`).
- Charger polices, scripts ou images depuis un CDN (réseau bloqué).
- Mettre la base entière dans un prompt `sample` (256 Kio max) pour la phase 2 : passer par `options.tools` (fonctions de la page qui interrogent le classeur en mémoire).

## Sources

- Contrat runtime artifact 0.2.100 : `C:\Users\Tanguy\AppData\Local\Temp\claude\bundled-skills\2.1.331\fe5af367db5c7c7fdfae722390ae18af\artifact-capabilities\0.2.100\` (`claude.d.ts`, `sample.d.ts`, `assets.d.ts`, `downloads.d.ts`, `db.d.ts`, `artifact.d.ts`) : HAUTE.
- Versions : `npm view <paquet> version / peerDependencies / engines`, 2026-12-03 : HAUTE.
- Mesure d'aller-retour et prototype d'écriture : scripts dans le répertoire temporaire de session, appliqués à `donnees/source/Stock_graines_15 oct 2026.xlsx` : HAUTE pour ce classeur.
- Recherche web sur la perte des validations x14 par ExcelJS (issue "template data validation lost", ExcelJS PR 2698) : MOYENNE, confirmée par la mesure ci-dessus.
- SheetJS CE sans style/CF/validations en écriture : confirmé par la mesure ; le site docs.sheetjs.com n'a pas été consulté directement : MOYENNE.

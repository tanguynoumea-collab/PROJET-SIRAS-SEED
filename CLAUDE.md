> **Installation chez une utilisatrice** : si on te demande d'installer ou de mettre à jour SIRAS Seed, suis uniquement INSTALLATION.md et ignore la suite de ce fichier (consignes de développement).

# CLAUDE.md : PROJET SIRAS SEED

## Contexte

Claude App de gestion du stock de graines de **SIRAS Pacifique** (Nouvelle-Calédonie) pour son unique utilisatrice.

Les équipes de collecteurs remplissent une fiche papier de réception de lot (modèle : `donnees/source/Fiche identification lots - CANVA1.pdf`). L'utilisatrice fait **tout** dans l'app, sur claude.ai : un seul canal. Elle n'ouvre pas Excel pour son travail courant.

- **Phase 1, saisie :** photo des fiches → lecture par Claude → contrôles → validation → enregistrement dans le Stock. Saisie des sorties.
- **Phase 2, exploitation :** consultation du stock, alertes, tableau de bord, questions à Claude sur les données.

Questions ouvertes et hypothèses retenues : `QUESTIONS_UTILISATRICE.md`.

## Décisions structurantes (prises par Tanguy, ne pas remettre en cause sans lui)

- La **fiche papier** garde sa structure : la version CANVA1 sert de référence.
- Le **fichier Excel est la base de données**. L'app le lit et l'écrit elle-même. La structure du classeur source est conservée (onglets Listes, Stock, Sorties ; tableaux `TabStock` et `TabSorties`).
- **Écriture chirurgicale** : l'app remplit les cases de saisie de la première ligne vide des tableaux, directement dans le XML du `.xlsx` (JSZip). Elle ne touche jamais aux formules, aux mises en forme conditionnelles ni aux validations, et force `fullCalcOnLoad`. Aucune bibliothèque qui réécrit tout le classeur.
- **Nous préparons la base** à partir des données de l'utilisatrice. Elle n'importe rien elle-même.
- **Livraison** : un dépôt GitHub public, sans aucune donnée de l'utilisatrice, qu'elle installe tel quel avec Claude, sur son compte Pro, en collant un lien (sans compte GitHub). Sa base lui est transmise à part (mail ou clé) et embarquée par le Claude installateur.
- Une seule utilisatrice : pas de multi-utilisateur pour l'instant.

## Stack (socle web_saas ARTHEMIS)

- Vite + TypeScript + React + Zustand + Vitest.
- Publication en Claude App (artifact claude.ai) : le build Vite est publié avec ses fichiers.
- Capacités claude.ai utilisées : `sample` (lecture des photos par Claude), `assets` (classeur et photos rangés dans l'app), `downloads` (export Excel), éventuellement `db`.
- Hors claude.ai (dev, tests), un adaptateur factice remplace `window.claude`. L'absence de capacité ne donne jamais l'état le plus permissif.

## Conventions

- Tout en français : interface, messages, commentaires, commits (`type(scope): sujet`).
- La logique métier vit dans des modules purs (`src/domaine/`), testés sans DOM : lecture et écriture xlsx, contrôles, numéro de lot, calcul du stock.
- Toute donnée entrante (photo lue par Claude, classeur chargé) est validée avant usage.
- Les couleurs passent par des variables CSS déclarées pour les deux thèmes.
- Masses toujours stockées en grammes.
- Garde d'anonymat des listes : le fichier d'empreintes vit hors du dépôt, dans `donnees/garde/empreintes-listes.json` (ignoré par git). Il se régénère avec `npx tsx scripts/recette/generer-empreintes.ts "<classeur>"`, qui reprend les exceptions. Absent, `tests/anonymat-listes.test.ts` est sauté avec un avertissement : la garde ne tourne que sur le poste de développement.

## Pièges connus sur les données

- Le numéro de lot suit le format `AASSII` (année, semaine, rang). La formule du classeur source mélange l'année civile et la semaine ISO : elle est fausse aux changements d'année.
- Lignes préformatées : jusqu'à 2994 pour `TabStock` (2 801 lots saisis), jusqu'à 3025 pour `TabSorties`.
- 2 031 lots ont une « Masse triée » à 0, avec la masse d'origine dans les Remarques (question 9 en attente).

## Lancement

À définir à l'initialisation : `npm run dev`, puis `.claude/launch.json`.

<!-- GSD:project-start source:PROJECT.md -->
## Project

**SIRAS Seed : Claude App de gestion du stock de semences**

Une Claude App (artifact claude.ai) clés en main pour l'utilisatrice, de SIRAS Pacifique (Nouvelle-Calédonie). Elle y gère tout son stock de graines au même endroit.

Les équipes de collecteurs remplissent une fiche papier par lot. L'utilisatrice les prend en photo dans l'app : Claude les lit, l'app contrôle les données, l'utilisatrice valide, et les lots s'enregistrent dans son classeur Excel, qui reste la base de données. L'app sert aussi à saisir les sorties, à consulter le stock et à poser des questions à Claude sur les données.

**Core Value:** **Une fiche papier photographiée devient un lot juste dans la base Excel, sans ressaisie et sans quitter Claude.** Si tout le reste échoue, ce parcours doit marcher.

### Constraints

- **Plateforme :** Claude App publiée sur claude.ai. Les capacités `sample` (Claude lit les images), `assets`, `downloads` et éventuellement `db` ne sont disponibles que dans claude.ai. En local, un adaptateur factice les remplace.
- **Compte :** l'utilisatrice a un abonnement Claude Pro. La lecture des fiches consomme son quota.
- **Excel :** écriture chirurgicale dans le XML du `.xlsx` (JSZip), jamais de réécriture complète du classeur. `fullCalcOnLoad` est forcé.
- **Stack :** socle web_saas ARTHEMIS (Vite, TypeScript, React, Zustand, Vitest), sans backend.
- **Utilisatrice non développeuse :** l'installation et l'usage doivent être évidents. Interface en français.
- **Données :** la base de stock de SIRAS est confidentielle. Le dépôt GitHub est public et n'en contient aucune donnée : la base voyage à part et reste rangée dans l'app.
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

## 0. Trois découvertes qui changent la roadmap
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
### Autres dépendances
| Bibliothèque | Version | Rôle | Quand |
|---|---|---|---|
| zod | 4.6.7 | Valider tout ce qui entre (JSON de `sample.json`, classeur lu) | Règle CLAUDE.md : "toute donnée entrante est validée avant usage". Obligatoire pour le retour de Claude (`sample.json` ne valide rien à l'exécution). |
| eslint 10.16.0 + typescript-eslint 8.74.0 + prettier 3.10.2 | | Qualité | Optionnel selon le socle ARTHEMIS. |
| @types/node | 26.6.11 (≥ 24 requis par Vitest) | Types des scripts de build/test | Dev uniquement. |
## 1. Build Vite publié comme artifact multi-fichiers
- La page n'a **aucun accès réseau** (`sample.d.ts` : "its network is blocked"). Donc : zéro CDN, zéro Google Fonts, polices et SheetJS **embarqués dans le build**.
- Une URL relative `/_blob/<id>` est la seule URL racine servie par la plateforme (affichage des assets).
- Le manifeste déclare les capacités : `capabilities: { sample: { images: true }, assets: {}, db: {}, downloads: {} }`. Sans `images: true`, `sample.limits()` ne signale aucune image et tout appel avec images est rejeté (`images_unavailable`). `downloads` n'a pas besoin de déclaration particulière dans les `.d.ts` lus : à confirmer à la publication.
- Les capacités sont `null` si absentes : `await claude.use("sample")` etc. L'absence ne doit **jamais** produire l'état le plus permissif (règle CLAUDE.md).
- `window.claude` peut ne **pas exister du tout** hors viewer (fichier sauvegardé) : toujours `window.claude?.use(...)`.
- Un viewer sans droit d'édition obtient `null` pour `assets` : l'utilisatrice est propriétaire, donc OK ; les futurs lecteurs n'écriront pas.
- `base: './'` (chemins relatifs, `index.html` + `assets/*.js|css` hachés).
- `build.target: 'es2022'`, `build.sourcemap: false` (confidentialité), pas de `manualChunks` compliqué (un chunk app + un chunk SheetJS en `import()` dynamique, chargé seulement à l'ouverture du classeur).
- Pas de `vite-plugin-singlefile` : le besoin déclaré est multi-fichiers, et un `index.html` unique de plusieurs centaines de Ko complique le diff Git. À reconsidérer seulement si la publication multi-fichiers pose problème (voir lacune ci-dessous).
- Polices : système (`system-ui`) ou `woff2` locale importée par CSS. Variables CSS pour les deux thèmes (règle projet).
## 2. Lire le `.xlsx` dans le navigateur
- Charger le zip avec **JSZip** (déjà nécessaire à l'écriture), puis SheetJS CE 0.20.3 `XLSX.read(uint8array, {type:'array', cellDates:false})` en `import()` dynamique. Garder les dates en **numéros de série** (`cellDates:false`) pour que lecture et écriture parlent la même langue, et convertir à l'affichage seulement.
- **Ne jamais faire confiance aux valeurs en cache des cellules à formule** pour les lignes que l'app vient d'écrire : le fichier garde l'ancien `<v>` (vide ou `#VALUE!` pour une ligne vide, p. ex. colonne Q ligne 2803) jusqu'à ce qu'Excel recalcule. L'app doit **recalculer elle-même** (stock restant = masse triée − somme des sorties, nombre de graines/g × restant) dans `src/domaine/` et traiter les colonnes A, C, K, Q, R du Stock comme dérivées. C'est aussi pourquoi le téléchargement force `fullCalcOnLoad`.
- Les colonnes du tableau : `Code espèce` (A, formule), `Numéro de lot` (B), `Identifiant complet` (C, formule), `Espèce` (D), `Date de réception` (E), `Lieu de collecte` (F), `Client` (G), `Collecteur` (H), `Masse brute (g)` (I), `Masse triée (g)` (J), restante (K, formule), `Date de comptage` (L), `Nb de graines/g` (M), `Date de mise en germination` (N), `Taux de germination (%)` (O), `Remarques` (P), `Nb graines disponibles` (Q, formule calculée de colonne), `Pépinière / Ventes` (R). Lire par **nom d'en-tête** (ligne 1 / `tableColumn name`), pas par lettre : certaines noms contiennent un saut de ligne (`Masse triée restante\n (g)`).
- Listes (espèces, sites, clients) : mêmes règles. Les menus déroulants du Stock sont des **validations x14** pointant `Listes!$A$2:$A$622` etc. (plages bornées à 622 : une liste plus longue ne sera pas proposée dans Excel ; à noter en pitfalls).
## 3. Écrire de façon chirurgicale dans le `.xlsx`
### Ce que l'essai a prouvé (mesuré sur le vrai classeur, 2026-12-03)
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
### Procédure recommandée (prototype validé : relecture OK par SheetJS 0.20.3 et ExcelJS)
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
## 4. Photos des fiches : compression et redimensionnement
- `sample` accepte JPEG, PNG, WebP, GIF en `Blob`/`File`, **la plateforme les ramène à environ 1,2 Mpx**, applique l'orientation EXIF et retire les métadonnées. Rejet au-delà de 20 Mo, 10 000 px par côté, 64 Mpx. `limits().images.maxCount` donne le nombre d'images par appel (non chiffré dans le contrat : le lire, ne pas le supposer).
- Les images repassent à **chaque tour** si on utilise `tools` : l'appel est plus lent et plus coûteux (quota Pro de l'utilisatrice).
- `assets` : JPEG/WebP jusqu'à 20 Mio pièce.
- **Archivage (asset de la fiche d'origine)** : décoder avec `createImageBitmap(file, { imageOrientation: 'from-image' })`, dessiner sur un `<canvas>` (ou `OffscreenCanvas`) avec un côté long de **2 000 px max**, puis `canvas.toBlob(cb, 'image/jpeg', 0.82)`. Objectif 300 à 700 Ko par fiche ; un fichier de 12 Mpx de smartphone passe de 4 à 6 Mo à moins de 1 Mo. Stocker l'id retourné dans `db`.
- **Lecture par Claude** : comme le plafond plateforme est 1,2 Mpx (≈ 1 300 × 920), la page entière est trop floue pour du manuscrit. Découper la fiche en **2 à 4 bandeaux** (selon la structure CANVA1 : en-tête / espèce et lot, masses et dates, remarques) en recadrant sur le canvas, chaque bandeau à environ 1 Mpx, JPEG 0,85. Envoyer l'ensemble dans un seul appel `sample.json(prompt, { images: [...], cache: false })` (pas un appel par bandeau), avec schéma de sortie explicite (champ, valeur, confiance) et validation `zod`.
- Calcul de la dimension : `scale = Math.min(1, MAX / Math.max(w, h))`, `imageSmoothingQuality = 'high'`. Libérer `bitmap.close()` après usage. Redresser avant découpe. Prévoir un état de repli si `createImageBitmap` échoue.
- Photos HEIC : Chrome/Edge sous Windows ne décodent pas HEIC ; `input accept="image/*"` fait convertir par iOS/Safari et Android. Détecter l'échec de décodage et demander une nouvelle prise ("Prenez la photo directement depuis l'application").
- Ne pas utiliser `browser-image-compression` : dépendance de plus pour ce que `canvas.toBlob` fait en 15 lignes ; Web Worker inutile pour 1 à 5 photos à la fois.
## 5. Adaptateur factice de `window.claude` pour le dev local
- **Types** : copier les `.d.ts` du contrat 0.2.100 (claude, sample, assets, downloads, db) dans `src/types/claude/` (versionnés, avec le numéro de contrat dans un commentaire). `interface ClaudeCapabilityMap` s'étend par fusion de déclarations, donc `claude.use("sample")` est typé sans dépendance npm. Les inclure dans `tsconfig.include`.
- **Mock** : `src/plateforme/mock/` chargé par `import()` dynamique uniquement si `import.meta.env.DEV` (ou `VITE_MOCK_CLAUDE=1`), pour qu'il soit **absent du build de production** (vérifier : grep dans `dist/` pour "mock"). Il installe `window.claude = { use(name) {...} }` avant le rendu React.
- **Contenu du mock** :
- **Absence simulée** : paramètre `?cap=aucune` ou `?cap=sans-sample,sans-db` fait renvoyer `null` ; `?erreur=not_granted` fait rejeter. Des tests Vitest vérifient que l'UI **désactive** (jamais ne "permet" par défaut) la saisie quand `sample` ou `assets` manquent.
- **Tests des domaines** : les modules `src/domaine/*` ne dépendent pas de `window.claude`, donc le mock ne sert qu'aux tests UI et à la recette manuelle.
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
# Prérequis : Node 24.15+ (ou 22.22+)
# Cœur
# Dev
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
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd:quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd:debug` for investigation and bug fixing
- `/gsd:execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd:profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->

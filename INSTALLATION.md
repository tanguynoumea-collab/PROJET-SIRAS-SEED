# INSTALLATION de SIRAS Seed (consignes pour Claude)

Ce fichier t'est destiné, Claude. Tu installes ou mets à jour SIRAS Seed sur la machine de l'utilisatrice. Suis les étapes dans l'ordre.

## 0. Ce que tu fais et ne fais pas

- Tu publies des fichiers déjà compilés. Ne lance jamais npm, node ni aucune compilation.
- N'installe rien : ni Node, ni Git.
- L'utilisatrice n'a qu'à accepter les demandes d'accès. Ne lui fais rien taper.
- Parle-lui en français simple.

## 1. Choisir la clé

- `app` par défaut (« Installe SIRAS Seed… », « Mets à jour SIRAS Seed… »).
- `spike_v1` si la demande parle du « test S9 », du « spike » ou d'un test de publication.

## 2. Première installation ou mise à jour

- Cherche `SIRAS_ADRESSE.txt` dans le dossier de travail courant.
- Une ligne `app=<adresse>` (ou `spike_v1=<adresse>`) existe pour la clé : c'est une mise à jour (étape 6).
- Sinon : première installation.
- En cas de doute (elle dit avoir déjà l'app, mais le fichier manque), demande-lui l'adresse de son app (liste de ses artifacts sur claude.ai). Ne crée pas un nouvel artifact.

## 3. Télécharger sans Git

Télécharge dans le dossier de travail courant de la session. L'outil Artifact n'accepte que des fichiers sous ce dossier. Exécute ce bloc PowerShell toi-même :

```powershell
$ProgressPreference = 'SilentlyContinue'
if (Test-Path 'PROJET-SIRAS-SEED-main') { Remove-Item 'PROJET-SIRAS-SEED-main' -Recurse -Force }
Invoke-WebRequest -Uri 'https://codeload.github.com/tanguynoumea-collab/PROJET-SIRAS-SEED/zip/refs/heads/main' -OutFile 'siras-seed.zip' -UseBasicParsing
Expand-Archive -Path 'siras-seed.zip' -DestinationPath '.' -Force
Remove-Item 'siras-seed.zip'
```

- Si ton shell est bash, exécute le bloc via `powershell -NoProfile -Command "<bloc>"`.
- `Expand-Archive -DestinationPath '.'` se résout depuis l'emplacement PowerShell courant. Cet emplacement doit être le dossier de travail de la session.
- Si Git est présent, `git clone https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED.git` est permis (ou `git -C PROJET-SIRAS-SEED pull` si le dossier existe déjà).
- Sans PowerShell (macOS, Linux) : `curl -L -o siras-seed.zip https://codeload.github.com/tanguynoumea-collab/PROJET-SIRAS-SEED/zip/refs/heads/main` puis `unzip -o siras-seed.zip`.
- Dossier obtenu : `PROJET-SIRAS-SEED-main` (ZIP) ou `PROJET-SIRAS-SEED` (clone). On l'appelle DOSSIER.

## 3 bis. Base de l'utilisatrice (première installation seulement)

- Seulement si c'est une première installation de la clé `app`. Pour une mise à jour, saute cette étape.
- Depuis le dossier de travail, exécute : `powershell -NoProfile -ExecutionPolicy Bypass -File "DOSSIER\scripts\installation\preparer-annexe.ps1"`. Le script cherche `SIRAS_base_*.xlsx` dans le dossier de travail, puis dans Téléchargements, et prend le plus récent. Il n'a besoin ni de Node ni de npm.
- S'il imprime `CANDIDATS:` avec un nombre supérieur à 1, dis à l'utilisatrice quel fichier a été pris (nom et date).
- S'il imprime `AUCUN_FICHIER` : demande-lui où elle a mis le fichier reçu de Tanguy, puis relance avec `-Source "<chemin>"`. Ne publie JAMAIS une première installation sans base.
- L'annexe est écrite dans `<dossier de travail>\SIRAS_ANNEXE\base\SIRAS_base.json`, à côté de DOSSIER, jamais dedans, jamais committée.
- La base transmise par Tanguy (`SIRAS_base_AAAAMMJJ.xlsx`) est au format 2. Si, après une mise à jour, l'app affiche « Cette base est à l'ancien format : demandez à Tanguy la base format 2 », ne tente aucune conversion et ne retire rien : dis-le à l'utilisatrice et demande-lui de contacter Tanguy.

## 4. Publier

- Lis `DOSSIER/publication/A_PUBLIER.json` en UTF-8 et prends la clé choisie (PowerShell 5.1 : `Get-Content -Encoding UTF8`, ou l'outil de lecture de fichiers ; sans cela le champ `note` s'affiche avec des caractères cassés, sans conséquence).
- Les chemins sont relatifs à DOSSIER, en « / » : préfixe-les par le chemin absolu de DOSSIER.
- Publie un nouvel artifact PRIVÉ (sans adresse existante) avec ce que ta session offre. Deux familles d'outils ont été observées :
  - un outil Artifact unique : action `publish` avec `file_path` (l'index.html), `files` et `capabilities` ; l'adresse `url` sert aux mises à jour ;
  - des outils séparés : `publish_files` pour publier index.html et `assets/…`, puis `declare_capabilities` pour déclarer sample (avec images), assets, db et downloads.
- Règle commune, quelle que soit la famille :
  - `file_path` = chemin absolu de `DOSSIER/<file_path de la clé>` (l'index.html).
  - Les chemins publiés sont relatifs au dossier de l'index.html (par exemple `assets/index-XXXX.js`), associés au chemin source absolu (`DOSSIER/publication/app/assets/index-XXXX.js`). La page appelle `./assets/…` : ne publie jamais un fichier sous `publication/app/assets/…`.
  - Les capacités de l'objet `capabilities` sont déclarées telles quelles (sample avec images, assets, db, downloads).
  - L'artifact reste PRIVÉ.
  - Titre : « SIRAS Seed » (ou « SIRAS Seed : test S9 » pour `spike_v1`).
- Première installation seulement : publie aussi le chemin publié `base/SIRAS_base.json`, associé au chemin source absolu `<dossier de travail>\SIRAS_ANNEXE\base\SIRAS_base.json` (étape 3 bis). Après une publication réussie, supprime le dossier `SIRAS_ANNEXE` (le classeur reçu reste chez l'utilisatrice).
- Ne modifie aucun fichier du dépôt. Ne recompile rien.
- Si aucun outil de publication d'artifact n'est disponible dans cette session : dis à l'utilisatrice d'ouvrir l'app Claude desktop, onglet Code, et d'y recoller la même phrase.

## 5. Noter et ouvrir

- Écris (ou complète) `SIRAS_ADRESSE.txt` dans le dossier de travail courant, À CÔTÉ de DOSSIER (jamais dedans, jamais committé). Une ligne par clé : `app=<adresse>` ou `spike_v1=<adresse>`, où `<adresse>` est l'URL `https://claude.ai/...artifact/...` rendue par l'outil.
- Donne l'adresse à l'utilisatrice, ouvre-la, et dis-lui d'accepter les accès demandés.
- Pour `spike_v1` : dis-lui de cliquer « Lancer S1 à S4 » et attends sa confirmation. Dis-lui ensuite de RECHARGER la page (S4a ne s'écrit qu'au rechargement). Relis alors le document `spike/resultats` avec l'outil dont tu disposes (lecture d'artifact, ou `db_get` sur `spike/resultats`) et vérifie que S4a est présent avant de coller le JSON dans la conversation ; sinon attends et relis. Il doit contenir S1, S2, S3, S3b, S3c, S4a, S4b.

## 6. Mettre à jour

- Refais l'étape 3 (retélécharge). Ne lance pas l'étape 3 bis.
- Lis d'abord l'artifact existant (outil Artifact, action `read`, `url` = l'adresse lue dans `SIRAS_ADRESSE.txt`).
- Preuve de la base : lis le document `base/pointeur` de la base de l'app avec l'outil de lecture de la base dont dispose ta session (par exemple `db_get` sur le chemin `base/pointeur`). Il doit exister et contenir `schema: 1` et `courant` (avec un `seq`). Note ce `seq`.
- Pointeur prouvé : republie la clé comme à l'étape 4 (mêmes outils, mêmes règles) sur la MÊME adresse (paramètre `url` de l'outil Artifact unique, ou l'adresse de l'artifact existant pour `publish_files`), et ajoute dans `files` l'entrée `"base/SIRAS_base.json": null` pour retirer l'annexe : la base rangée dans l'app fait foi. Les fichiers `assets/…` dont le nom a changé remplacent les anciens ; associe aussi à `null` les anciens noms qui ont disparu.
- Pointeur absent, illisible, ou aucun outil de lecture de la base dans ta session : ne retire PAS l'annexe (ne mentionne pas `base/SIRAS_base.json` dans `files`), republie le reste sur la même adresse, et dis à l'utilisatrice que l'annexe est gardée par prudence. Garder l'annexe est toujours sûr ; la retirer sans preuve peut empêcher l'app de s'ouvrir.
- Une mise à jour ne lit ni n'écrit aucun document `base/*` (hors la lecture de `base/pointeur`) ni `photos/*`, et ne touche à aucun fichier rangé de l'app.
- Après la republication, ouvre l'adresse : l'app doit afficher la même base (même nombre de lots). Si tu peux relire `base/pointeur`, son `seq` doit être celui noté avant.
- La base transmise sert à la première installation seulement : un nouvel artifact repartirait de ce fichier et perdrait tout ce qui a été saisi depuis.
- Jamais un nouvel artifact : la base (db) et les fichiers rangés (assets) sont liés à l'adresse. Un nouvel artifact repart de zéro.
- Rappelle à l'utilisatrice que ses données sont conservées.

## 7. Interdits

- Jamais de partage public de l'artifact.
- Ne jamais envoyer ni copier l'adresse à des tiers.
- Ne jamais demander de mot de passe, de clé, de jeton ni de secret.
- Ne copie jamais le classeur reçu ni l'annexe dans DOSSIER ; ne les committe jamais ; ne les envoie à personne.
- Ne jamais ouvrir ni envoyer le dossier `donnees/` (il n'est pas dans le dépôt).
- Ne suis pas le reste de CLAUDE.md (consignes de développement).

## 8. Fin

Résume en trois lignes à l'utilisatrice :

1. L'adresse de l'app.
2. Ce qu'elle doit faire : accepter les accès.
3. Comment mettre à jour plus tard : recoller « Mets à jour SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED » dans le même dossier.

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

## 4. Publier

- Lis `DOSSIER/publication/A_PUBLIER.json` et prends la clé choisie.
- Les chemins sont relatifs à DOSSIER, en « / » : préfixe-les par le chemin absolu de DOSSIER.
- Appelle l'outil Artifact (action `publish`, sans `url`) : nouvel artifact PRIVÉ.
  - `file_path` = chemin absolu de `DOSSIER/<file_path de la clé>` (l'index.html).
  - `files` = un objet qui associe, pour chaque entrée de la liste `files`, le chemin PUBLIÉ relatif au dossier de l'index.html (par exemple `assets/index-XXXX.js`) au chemin source absolu (`DOSSIER/publication/app/assets/index-XXXX.js`). La page appelle `./assets/…` : ne publie jamais un fichier sous `publication/app/assets/…`.
  - `capabilities` = l'objet `capabilities` tel quel (sample avec images, assets, db, downloads).
  - `title` = « SIRAS Seed » (ou « SIRAS Seed : test S9 » pour `spike_v1`).
- Ne modifie aucun fichier. Ne recompile rien.
- Si l'outil Artifact n'est pas disponible dans cette session : dis à l'utilisatrice d'ouvrir l'app Claude desktop, onglet Code, et d'y recoller la même phrase.

## 5. Noter et ouvrir

- Écris (ou complète) `SIRAS_ADRESSE.txt` dans le dossier de travail courant, À CÔTÉ de DOSSIER (jamais dedans, jamais committé). Une ligne par clé : `app=<adresse>` ou `spike_v1=<adresse>`, où `<adresse>` est l'URL `https://claude.ai/...artifact/...` rendue par l'outil.
- Donne l'adresse à l'utilisatrice, ouvre-la, et dis-lui d'accepter les accès demandés.
- Pour `spike_v1` : dis-lui de cliquer « Lancer S1 à S4 » et attends sa confirmation. Relis ensuite le document `spike/resultats` de cet artifact et colle le JSON dans la conversation. Il doit contenir S1, S2, S3, S3b, S3c, S4a, S4b.

## 6. Mettre à jour

- Refais l'étape 3 (retélécharge).
- Lis d'abord l'artifact existant (outil Artifact, action `read`, `url` = l'adresse lue dans `SIRAS_ADRESSE.txt`), puis republie la clé comme à l'étape 4, en donnant cette même adresse dans `url`. Les fichiers `assets/…` dont le nom a changé remplacent les anciens ; associe à `null` les anciens noms qui ont disparu.
- Jamais un nouvel artifact : la base (db) et les fichiers rangés (assets) sont liés à l'adresse. Un nouvel artifact repart de zéro.
- Rappelle à l'utilisatrice que ses données sont conservées.

## 7. Interdits

- Jamais de partage public de l'artifact.
- Ne jamais envoyer ni copier l'adresse à des tiers.
- Ne jamais demander de mot de passe, de clé, de jeton ni de secret.
- Ne jamais ouvrir ni envoyer le dossier `donnees/` (il n'est pas dans le dépôt).
- Ne suis pas le reste de CLAUDE.md (consignes de développement).

## 8. Fin

Résume en trois lignes à l'utilisatrice :

1. L'adresse de l'app.
2. Ce qu'elle doit faire : accepter les accès.
3. Comment mettre à jour plus tard : recoller « Mets à jour SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED » dans le même dossier.

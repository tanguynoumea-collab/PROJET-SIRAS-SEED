# Brouillon de PUBLICATION : (ré)installer SIRAS Seed par Claude Code

Brouillon écrit au plan 01-11, à tester en S9 sur un autre PC. Le guide final (livraison, phase 4, LIVR-01) en sera tiré.
Le dépôt existe : `tanguynoumea-collab/PROJET-SIRAS-SEED` (public). La procédure part d'un clone de ce dépôt, comme le `README.md`.

## Avant de commencer

- Git pour Windows, Node.js 22.12 ou plus.
- Claude Code est installé et connecté au compte Claude qui deviendra PROPRIÉTAIRE de l'artifact.

## Étape 1 : préparer les fichiers

Copier tout le bloc ci-dessous dans PowerShell et le lancer.

```powershell
Set-Location "$env:USERPROFILE\Documents"
git clone https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED.git
Set-Location "$env:USERPROFILE\Documents\PROJET-SIRAS-SEED"
npm ci
npm run spike:build
node scripts/spike/preparer-publication.mjs
claude
```

Résultat : le fichier `spike/A_PUBLIER.json` est (ré)écrit. Il liste, pour la clé `spike_v1`, le fichier principal (`file_path`), les fichiers annexes (`files`) et le manifeste `capabilities` à utiliser.
Les chemins de `spike/A_PUBLIER.json` sont relatifs au dossier du dépôt : Claude Code doit être ouvert dedans.

## Étape 2 : publier

Dans Claude Code, ouvert dans le dossier du projet, dire exactement :

> Publie le spike décrit dans spike/A_PUBLIER.json (clé spike_v1) comme nouvel artifact privé, avec son manifeste capabilities.

Claude Code utilise l'outil Artifact avec `file_path`, `files` et `capabilities` lus dans ce fichier (sample avec images, assets, db, downloads). Il rend une adresse en `claude.ai/artifact/...`.

Attention : Claude Code peut demander d'approuver les accès (capacités). Les accepter.

## Étape 3 : essayer

1. Ouvrir l'adresse donnée dans claude.ai, connecté au même compte.
2. Accepter les accès demandés.
3. Cliquer « Lancer S1 à S4 ».

## Étape 4 : relire les résultats

Dans Claude Code, demander : « Relis le document spike/resultats de cet artifact et colle-moi le JSON. »
Le JSON doit contenir S1, S2, S3, S3b, S3c, S4a et S4b.

## Mettre à jour sans perdre la base

Pour changer le code, republier sur la MÊME URL (demander à Claude Code de mettre à jour l'artifact existant, pas d'en créer un nouveau). La base db et les fichiers rangés survivent à la republication (leçon S5). Un nouvel artifact repart de zéro.

## Ne jamais partager l'artifact publiquement

L'artifact reste PRIVÉ. Ne jamais activer de partage public ni envoyer le lien à des tiers : il donne accès aux données du classeur.

## S9 : essai sur un autre PC par clone du dépôt public

À jouer sur l'autre PC, avec le compte Claude connecté à son Claude Code, en suivant le `README.md` à la lettre : étapes 1 à 3, puis l'étape 4 de relecture ci-dessus. Noter chaque friction (étape incomprise, message inattendu, demande d'approbation) et la durée totale.

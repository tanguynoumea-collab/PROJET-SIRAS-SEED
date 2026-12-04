# Brouillon de PUBLICATION : (ré)installer SIRAS par Claude Code

Brouillon écrit au plan 01-11, à tester en S9 sur un second compte Claude. Le guide final (livraison, phase 4, LIVR-01) en sera tiré.
Pas encore de dépôt GitHub : la procédure part d'un dossier local copié ou cloné. La partie GitHub (clone depuis l'adresse du dépôt) sera ajoutée en phase 4.

## Avant de commencer

- Claude Code est installé et connecté au compte Claude qui deviendra PROPRIÉTAIRE de l'artifact.
- Le dossier du projet est présent sur le PC (copie ou clone). Ici : `C:\Users\Tanguy\Documents\PROGRAMMES\DEV\PROJET SIRAS`.
- Node.js est installé.

## Étape 1 : préparer les fichiers

Copier tout le bloc ci-dessous dans PowerShell et le lancer.

```powershell
Set-Location "C:\Users\Tanguy\Documents\PROGRAMMES\DEV\PROJET SIRAS"
npm ci
npm run spike:build
node scripts/spike/preparer-publication.mjs
```

Résultat : le fichier `spike/A_PUBLIER.json` est (ré)écrit. Il liste, pour la clé `spike_v1`, le fichier principal (`file_path`), les fichiers annexes (`files`) et le manifeste `capabilities` à utiliser.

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

## S9 : essai sur un second compte

Ouvrir une NOUVELLE fenêtre PowerShell et coller :

```powershell
Set-Location "C:\Users\Tanguy\Documents\PROGRAMMES\DEV\PROJET SIRAS"
$env:CLAUDE_CONFIG_DIR = "$env:USERPROFILE\.claude-compte2"
claude
```

Dans cette session : taper `/login`, se connecter avec le second compte, puis suivre les étapes 1 à 4 ci-dessus à la lettre. Noter chaque friction (étape incomprise, message inattendu, demande d'approbation) et la durée totale.

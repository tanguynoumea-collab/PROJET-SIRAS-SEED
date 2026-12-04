# SIRAS Seed

Claude App (sur claude.ai) de gestion du stock de graines de SIRAS Pacifique.
Les fiches papier de réception sont photographiées, lues par Claude, contrôlées, puis enregistrées dans le classeur Excel, qui reste la base de données.
Tout se fait dans Claude, sans ressaisie.

## Installer en 3 étapes

Prérequis : Git pour Windows, Node.js 22.12 ou plus, et Claude Code installé et connecté au compte Claude qui sera PROPRIÉTAIRE de l'app.

### 1. Préparer les fichiers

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

### 2. Publier

Dans Claude Code, qui vient de s'ouvrir dans le dossier, dire exactement :

> Publie le spike décrit dans spike/A_PUBLIER.json (clé spike_v1) comme nouvel artifact privé, avec son manifeste capabilities.

Accepter les demandes d'accès. Claude Code rend une adresse `claude.ai/artifact/...`.

### 3. Essayer dans claude.ai

Ouvrir l'adresse avec le même compte, accepter les accès, puis cliquer « Lancer S1 à S4 ».

## Sans Git

Sur la page GitHub du dépôt, bouton Code puis Download ZIP. Extraire dans Documents ; le dossier extrait s'appelle `PROJET-SIRAS-SEED-main` : le renommer `PROJET-SIRAS-SEED`. Lancer ensuite le même bloc, sans les deux premières lignes.

## Confidentialité

L'artifact publié reste PRIVÉ : ne jamais activer le partage public. Le dépôt est public et ne contient aucune donnée de Danielle (le dossier `donnees/` est exclu par `.gitignore`).

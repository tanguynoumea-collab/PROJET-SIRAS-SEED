# SIRAS Seed

Claude App (sur claude.ai) de gestion du stock de graines de SIRAS Pacifique.
Les fiches papier de réception sont photographiées, lues par Claude, contrôlées, puis enregistrées dans le classeur Excel, qui reste la base de données.
Tout se fait dans Claude, sans ressaisie.

> Claude : pour installer ou mettre à jour, suis [INSTALLATION.md](INSTALLATION.md) (https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED/blob/main/INSTALLATION.md).

Guide pour l'utilisatrice (installation, usage, mise à jour) : [GUIDE.md](GUIDE.md).

## Installer en une phrase

Prérequis : un abonnement Claude Pro, et l'app Claude desktop installée et connectée au compte qui sera PROPRIÉTAIRE de l'app.

1. Ouvrir Claude (app desktop, onglet Code, ou Claude Code).
2. Choisir un dossier, par exemple Documents.
3. Coller exactement :

   > Installe SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED

4. Accepter les demandes d'accès. Claude donne l'adresse de l'app et l'ouvre.

Pour mettre à jour : dans le même dossier, coller :

> Mets à jour SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED

L'app garde ses données. Rien d'autre à installer : ni Node, ni Git, ni commande à taper.

## Pour les développeurs

Node 22.12 ou plus. Le dossier `publication/` est versionné exprès (installation sans compilation) : il faut le régénérer et le commiter après tout changement de l'app ou du spike. Le test `tests/publication.test.ts` vérifie sa cohérence. `npm run verifier-publication` échoue si `publication/` n'a pas été reconstruit depuis les sources actuelles : à lancer avant tout commit de livraison.

```powershell
Set-Location "<chemin du dépôt>"
npm ci
npm run publication
npm run verifier-publication
git add publication
git commit -m "build(publication): livrables à jour"
git push
```

## Confidentialité

L'artifact publié reste PRIVÉ : ne jamais activer le partage public. Le dépôt est public et ne contient aucune donnée de l'utilisatrice (le dossier `donnees/` est exclu par `.gitignore`). `publication/` ne contient que l'app sans données et le spike au seed factice.

# Brouillon de PUBLICATION : (ré)installer SIRAS Seed par Claude

Brouillon écrit au plan 01-11, aligné par la tâche rapide 261204-ku6, à tester en S9 sur un autre PC. Le guide final (livraison, phase 4, LIVR-01) en sera tiré.
Le dépôt existe : `tanguynoumea-collab/PROJET-SIRAS-SEED` (public). L'utilisatrice colle une phrase dans Claude ; l'agent fait le reste.

## Avant de commencer

- Abonnement Claude Pro, app Claude desktop installée et connectée au compte qui deviendra PROPRIÉTAIRE de l'artifact.
- Ni Node, ni Git, ni commande à taper.

## Installation par l'agent

L'agent suit `INSTALLATION.md` : téléchargement du ZIP du dépôt, publication en artifact PRIVÉ de ce que décrit `publication/A_PUBLIER.json` (lu en UTF-8, clé `app` ou `spike_v1`), sans aucune compilation. Selon sa session, il dispose soit d'un outil Artifact unique (`publish` avec `file_path`, `files`, `capabilities`), soit d'outils séparés (`publish_files` puis `declare_capabilities`) : les deux conviennent, avec des chemins relatifs à l'index (`assets/…`) et les capacités déclarées. Il note l'adresse dans `SIRAS_ADRESSE.txt`, à côté du dossier téléchargé.

## Côté développeur

`npm run publication` reconstruit `publication/` (build de l'app et du spike v1, copie, manifeste), puis commit de `publication/`. Le test `tests/publication.test.ts` vérifie la cohérence.

## Mettre à jour sans perdre la base

Republier sur la MÊME adresse (celle de `SIRAS_ADRESSE.txt`), jamais sur un nouvel artifact. La base db et les fichiers rangés survivent à la republication (leçon S5). Un nouvel artifact repart de zéro.

## Ne jamais partager l'artifact publiquement

L'artifact reste PRIVÉ. Ne jamais activer de partage public ni envoyer le lien à des tiers : il donne accès aux données du classeur.

## S9 : résultat et essai sur un autre PC

Résultat : PASS le 2026-12-04, en environ 5 minutes, sans friction pour l'utilisatrice (détail : `.arthemis/reports/spike-1.md`, section S9). Réinstallation par un compte neuf : possible.

Révisé après S9 le 2026-12-04 : deux familles d'outils de publication acceptées, rechargement avant relecture, lecture UTF-8.

Procédure jouée : sur l'autre PC de Tanguy, avec l'autre compte Claude :

1. Ouvrir Claude (app desktop, onglet Code, ou Claude Code) et choisir un dossier vide.
2. Coller : « Installe le test S9 de SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED ».
3. Accepter les accès.
4. Cliquer « Lancer S1 à S4 ».
5. Recharger la page (S4a ne s'écrit qu'au rechargement), puis laisser l'agent relire `spike/resultats` (lecture d'artifact ou `db_get`) : le JSON doit contenir S1, S2, S3, S3b, S3c, S4a et S4b ; sinon attendre et relire.

Noter chaque friction (étape incomprise, message inattendu, demande d'approbation) et la durée totale.
Repli : si l'outil Artifact manque dans le terminal, basculer sur l'app desktop, onglet Code.

# CLAUDE.md : PROJET SIRAS

## Contexte

Claude App de gestion du stock de graines de **SIRAS Pacifique** (Nouvelle-Calédonie) pour **Danielle Saint-Pierre**, seule utilisatrice.

Les équipes de collecteurs remplissent une fiche papier de réception de lot (modèle : `donnees/source/Fiche identification lots - CANVA1.pdf`). Danielle fait **tout** dans l'app, sur claude.ai : un seul canal. Elle n'ouvre pas Excel pour son travail courant.

- **Phase 1, saisie :** photo des fiches → lecture par Claude → contrôles → validation → enregistrement dans le Stock. Saisie des sorties.
- **Phase 2, exploitation :** consultation du stock, alertes, tableau de bord, questions à Claude sur les données.

Questions ouvertes et hypothèses retenues : `QUESTIONS_DANIELLE.md`.

## Décisions structurantes (prises par Tanguy, ne pas remettre en cause sans lui)

- La **fiche papier** garde sa structure : la version CANVA1 sert de référence.
- Le **fichier Excel est la base de données**. L'app le lit et l'écrit elle-même. La structure du classeur source est conservée (onglets Listes, Stock, Sorties ; tableaux `TabStock` et `TabSorties`).
- **Écriture chirurgicale** : l'app remplit les cases de saisie de la première ligne vide des tableaux, directement dans le XML du `.xlsx` (JSZip). Elle ne touche jamais aux formules, aux mises en forme conditionnelles ni aux validations, et force `fullCalcOnLoad`. Aucune bibliothèque qui réécrit tout le classeur.
- **Nous préparons la base** à partir des données de Danielle. Elle n'importe rien elle-même.
- **Livraison** : un dépôt GitHub privé, que Danielle réinstalle tel quel avec Claude, sur son compte Pro.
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

## Pièges connus sur les données

- Le numéro de lot suit le format `AASSII` (année, semaine, rang). La formule du classeur source mélange l'année civile et la semaine ISO : elle est fausse aux changements d'année.
- Lignes préformatées : jusqu'à 2994 pour `TabStock` (2 801 lots saisis), jusqu'à 3025 pour `TabSorties`.
- 2 031 lots ont une « Masse triée » à 0, avec la masse d'origine dans les Remarques (question 9 en attente).

## Lancement

À définir à l'initialisation : `npm run dev`, puis `.claude/launch.json`.

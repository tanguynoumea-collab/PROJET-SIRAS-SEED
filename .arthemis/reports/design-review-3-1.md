# DESIGN_REVIEW cycle 3, itération 1

- Date : 30/12/2026. Objet : phases 8 à 10 (tableau de bord, fiche espèce, finitions), jusqu'à 7511ae8.
- Rendu : serveur de développement, bases fictives seulement (464 lots avec alertes ; premier jour sans attribut ; ancien format), navigateur intégré.
- Captures : `docs/ui-baseline/` (23 images, première base de comparaison du projet).

## Couverture

| Écran | 1280 clair | 1280 sombre | 768 clair | 768 sombre | 375 clair | 375 sombre |
|---|---|---|---|---|---|---|
| Tableau de bord | vu | vu | vu | vu | vu | vu |
| Fiche espèce | vu | vu | vu | non vu | vu | vu (modification) |
| Stock et fiche du lot | vu | vu | vu | non vu | vu | vu |
| Sorties | vu | vu | non vu | vu | vu | vu (ancien format) |
| Réglages, Aide | non vu | non vu | non vu | non vu | vu (Réglages) | vu (Aide) |
| Réception, Export | non vu | non vu | non vu | non vu | arbre seul | vu (ancien format) |

Les cases non vues partagent les mêmes feuilles de style que la case voisine. Réception et Export n'ont pas changé de mise en page dans ce cycle.

| État | Résultat |
|---|---|
| Premier jour, aucun attribut | « Pas encore d'alerte possible » et « Renseigner » ; la fiche s'ouvre sur « Seuil minimal », champ visible |
| Base à l'ancien format | Pastille ambre, message sur les quatre écrans, rien de permis |
| Aucun résultat | Recherche du Stock puis « Effacer les filtres », focus rendu au champ |
| Erreur de lecture, chargement | Non vus à l'écran (trop brefs ou non simulables) ; couverts par les tests de composant |

## Écarts bloquants, tous corrigés (7511ae8) et revus à l'écran

| Réf. | Constat | Correction |
|---|---|---|
| DR3-B1 | « Derniers mouvements » : tableau de 905 px dans une carte de 294 px à 375 px ; « Annuler » hors écran, coupé aussi à 768 px | Cartes quand la place manque ; aucun débordement à 375, 768 et 1280 px ; rôles du tableau conservés |
| DR3-B2 | Focus perdu après une annulation de mouvement ou un refus ; le message s'affichait hors de l'écran (même classe que DR2-B2) | Le focus va au message, qui devient visible |
| DR3-B3 | La phrase de confirmation passait sous la barre d'onglets (cellule jusqu'à 812 px, barre à 756 px) | Confirmation entière au-dessus de la barre (732 px) |

Mineurs corrigés au passage : champs de Sorties et filtre du Stock portés à 44 px, boutons des Réglages espacés, double clic sur « Revenir » du panneau de geste.

## Arbre d'accessibilité, clavier, console

- Neuf écrans parcourus : aucun élément interactif sans nom, un seul titre de niveau 1, aucun niveau sauté, aucune zone cliquable qui ne soit pas un bouton ou un lien, page jamais plus large que la fenêtre.
- Au clavier dans le tableau : nom de l'espèce puis planche, contour visible, noms explicites (« Voir les 157 lots de … »).
- Console : aucune erreur.

## Mineurs restants, à trier avec les audits

| Réf. | Constat |
|---|---|
| DR3-M1 | Ancien format : le message apparaît deux fois (bandeau et écran) sur Sorties, Stock, Tableau et Fiche espèce |
| DR3-M2 | Bandeau d'alertes à 768 px : la seconde alerte passe à la ligne sans s'aligner sur la première |
| DR3-M3 | Tableau à 1280 px : grand vide sous « Stock par espèce » quand les cartes de droite sont longues |
| DR3-M4 | Stock : « Effacer les filtres » même quand seule une recherche est en cause |
| DR3-M5 | Saisie d'un lot : « Aucun lot … » s'affiche sous des propositions qui existent |
| DR3-M6 | Mémoire d'écran non vidée quand la base change |
| DR3-M7 | En-tête à 375 px : « SIRAS Seed » et « 464 lots » sur deux lignes |

## Verdict

**Rectifié le 30/12 : NON CONFORME, DR3-B2 rouvert.** L'audit a montré (FIAB-202) que le focus n'atteint pas le message après le refus d'un geste ; seule l'annulation d'un mouvement avait été vue à l'écran. Correction en phase 10.1, puis itération 2. Verdict initial, erroné : conforme, zéro bloquant restant, sept mineurs. Non vérifiable ici : le doigt sur un vrai téléphone et le rendu dans claude.ai (contrôle de publication).

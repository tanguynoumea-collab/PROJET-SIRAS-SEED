# Questions à poser à l'utilisatrice

Mises à jour le 3 décembre 2026.

**Décisions déjà prises :**
- La fiche papier garde sa structure.
- Le fichier Excel reste la base de données.
- Tout se fait dans une Claude App : un seul canal.
- Nous préparons la base Excel pour elle, à partir de ses données. Elle ne fait pas d'import elle-même.
- Elle récupère l'app depuis un dépôt GitHub et la réinstalle telle quelle.
- Elle est la seule utilisatrice. Le travail à plusieurs se verra plus tard.

## Réponses de Tanguy, à prendre comme hypothèses

| N° | Question | Hypothèse retenue |
|---|---|---|
| 1 | Fiches réelles | Le zip WeTransfer est introuvable sur le PC : on les redemande à l'utilisatrice |
| 2 | Fiche de référence | La version CANVA1 en projet |
| 3 | Qui remplit la fiche | Les collecteurs, à faire confirmer par l'utilisatrice |
| 4 | Compte Claude | Abonnement Pro (20 $ par mois) |
| 5 | GitHub | Sans objet : le dépôt est public, elle installe en collant un lien, sans compte GitHub |
| 6 | Classeur complet | Oui, celui du 15 octobre 2026 ; il pourra être modifié après coup |
| 7 | Autres fichiers à reprendre | Non |
| 8 | Historique | On reprend tout, depuis 2016 |

## Questions encore ouvertes, envoyées à l'utilisatrice

- 1 : renvoyer les fiches réelles.
- 3 : confirmer que ce sont les collecteurs qui remplissent la fiche.
- 9 à 20 : ci-dessous.

## B. Ses données, pour préparer la base

9. **Masse triée = 0 pour 2 031 lots**, avec la masse d'origine notée dans les Remarques. Est-ce le stock relevé lors d'un inventaire ? Peut-on séparer « masse triée reçue » et « stock restant » ?
10. **Numéros de lot à trancher :**
    - 21 doublons ;
    - 26 hors format (`bis`, `C`, `O`, `?`) ;
    - 30 dont l'année ne correspond pas à la date de réception.

    Fait-on la liste et c'est elle qui décide ?
11. **Clients combinés** (« Client exemple », « routine » en minuscule) : quelle règle appliquer ?
12. **Plusieurs comptages ou tests de germination pour un même lot :** faut-il garder tout l'historique ?
13. **Nombre de sacs et lieu de stockage** figurent sur la fiche mais pas dans l'Excel (la masse brute a bien sa colonne « Masse brute (g) »). Faut-il ajouter des colonnes, les mettre dans les Remarques, ou les laisser de côté ?
14. **Espèces hors liste** (`sp.`, `cf.`, « À VÉRIFIER », 19 valeurs) : faut-il les ajouter à la liste des espèces ?

21. **Colonne « Pépinière / Ventes » (R) du Stock :** sa formule utilise `TEXT(…;"0.00")`, qui affiche `#VALEUR!` dans un Excel réglé en français (constaté le 04/12 sur le PC de Tanguy). Voit-elle bien des valeurs dans cette colonne sur son Excel ? Si non, on corrige la formule dans la base préparée.

22. **Numéros de lot portés par plusieurs lots :** 21 numéros sont portés par plusieurs lots (18 par deux lots, 3 par trois), et l'un d'eux a des sorties. L'app ne peut pas savoir à quel lot rattacher ces sorties. En attendant, la fiche affiche un avertissement et le stock restant « à vérifier ». Faut-il renuméroter certains de ces lots, et lequel a reçu les sorties ?

23. **Lieu de collecte :** la fiche a deux cases (commune, site) et l'Excel une seule colonne. L'app écrit « Commune (site) » quand la valeur n'est pas dans la liste, et la commune seule si le site est vide. Est-ce la bonne forme ?

24. **Clients à deux valeurs :** 100 lots portent deux valeurs dans la case « Client », presque toujours un client et un même second libellé. Ce second libellé est-il un vrai client, ou un type de collecte (programme) ? En attendant, la nouvelle base les range dans deux colonnes (« Client » et « Second client ou programme ») sans rien perdre.

## C. Suggestions sur la fiche (à valider, rien n'est imposé)

15. **Unité de masse :** avec les cases kg / g, une erreur multiplie ou divise la valeur par 1 000. Peut-on écrire toujours en grammes ?
16. **Date de collecte :** l'ajouter à côté de la date de réception ?
17. **Nom de l'équipe ou du collecteur :** dans l'Excel, la colonne Collecteur ne contient que Interne ou Externe. Le nom est-il utile ?
18. **Nombre de semenciers** (pieds récoltés) et **état de maturité** : est-ce utile ? 52 lots ont été éliminés parce que les graines étaient immatures.
19. **Une case par chiffre** pour les masses, les dates et le code espèce, pour fiabiliser la lecture ?
20. **Qualité et sorties sur la fiche :** les blocs « Données qualité » et « Étiquettes pépinière / vente » sont remplis des semaines plus tard. Faut-il les garder sur la fiche, ou les saisir directement dans l'app ?

# Notes pour la DESIGN_REVIEW du cycle 2

Relevé par Claude le 14/12/2026, à l'écran (aperçu local, base de test mini-v2, 1024 px, thème sombre), après la vague 5 de la phase 7. Les quatre gestes fonctionnent : tri (le tampon tombe, le lot passe Disponible), clôture Éliminé (mouvement du restant, 0 g), annulation de clôture (confirmation, retour au statut calculé), saisie d'un comptage. Aucune erreur de console.

Points mineurs à trancher en revue :

1. Le tampon de l'étiquette chevauche la fin de l'identifiant (« À TRIER » ou « ÉLIMINÉ » posé sur le dernier chiffre). Effet de tampon voulu ou chevauchement à corriger ?
2. Casse incohérente : « Masse triée » avant le tri, « masse triée » après.
3. Dans le panneau d'annulation de clôture, « Annuler » (fermer le panneau) côtoie « Annuler la clôture… » : ambigu. L'étape de confirmation dit déjà « Revenir » ; même mot souhaitable au premier écran.
4. Le bouton « Saisir un test » du bloc Tests reste affiché pendant que le panneau de test est ouvert (doublon).
5. « ≈ 0 graines » affiché sur un lot épuisé : information sans valeur.

Points déjà gardés de la phase 6 : erreurs affichées avant toute saisie (DR1-M1, backlog 999.1) ; identifiant de la fixture différent du code espèce (artefact du fichier de test).

## Recette 07-D1 jouée par Claude (14/12/2026)

Classeur de recette v2 après gestes (fixture synthétique mini-v2), ouvert par COM sur une copie, instance Excel propre, fermé sans enregistrer :

- aucune réparation demandée ; 0 cellule en erreur sur les 8 onglets ;
- lot trié : Disponible, restant égal à la masse triée ;
- fusion : source Fusionné à 0 g, destination créditée du restant transféré (mouvements « fusion sortie » et « fusion entrée » de somme nulle) ;
- élimination puis annulation de la clôture : lot revenu à son statut calculé (Épuisé, le restant étant sorti par l'élimination), date d'annulation écrite ;
- tests ajoutés visibles dans TabTests, dernier comptage et dernier test de germination remplis.

Verdict : 07-D1 passé.

Deux règles à examiner à l'audit (choix des plans, pas des défauts) :

6. Au geste de tri, une masse triée supérieure à la masse brute n'est qu'un avertissement (la masse brute ne se corrige que dans Excel), alors qu'à la réception c'est une erreur. Le classeur de recette contient un tel cas (500 g triés pour 200 g bruts).
7. À date égale, le « dernier test » est la première ligne du tableau (parité avec la formule Excel) : un second test saisi le même jour n'apparaît pas comme dernier.

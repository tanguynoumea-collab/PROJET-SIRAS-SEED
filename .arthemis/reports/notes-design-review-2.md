# Notes pour la DESIGN_REVIEW du cycle 2

Relevé par Claude le 14/12/2026, à l'écran (aperçu local, base de test mini-v2, 1024 px, thème sombre), après la vague 5 de la phase 7. Les quatre gestes fonctionnent : tri (le tampon tombe, le lot passe Disponible), clôture Éliminé (mouvement du restant, 0 g), annulation de clôture (confirmation, retour au statut calculé), saisie d'un comptage. Aucune erreur de console.

Points mineurs à trancher en revue :

1. Le tampon de l'étiquette chevauche la fin de l'identifiant (« À TRIER » ou « ÉLIMINÉ » posé sur le dernier chiffre). Effet de tampon voulu ou chevauchement à corriger ?
2. Casse incohérente : « Masse triée » avant le tri, « masse triée » après.
3. Dans le panneau d'annulation de clôture, « Annuler » (fermer le panneau) côtoie « Annuler la clôture… » : ambigu. L'étape de confirmation dit déjà « Revenir » ; même mot souhaitable au premier écran.
4. Le bouton « Saisir un test » du bloc Tests reste affiché pendant que le panneau de test est ouvert (doublon).
5. « ≈ 0 graines » affiché sur un lot épuisé : information sans valeur.

Points déjà gardés de la phase 6 : erreurs affichées avant toute saisie (DR1-M1, backlog 999.1) ; identifiant de la fixture différent du code espèce (artefact du fichier de test).

# Phase 10 : points relevés hors des plans

À regarder en revue de design :
- « Derniers mouvements » à 375 px est un tableau qui défile de côté : le bouton « Annuler » est à droite, hors de l'écran, sans indice.
- Après l'annulation d'un mouvement enregistrée, ou un refus dans un panneau de geste, le focus n'est rendu à rien (la fiche espèce, elle,
  le donne au message).

À trier avec les audits :
- Les confirmations « Oui, … » (Secours, version de la base, repartir d'une version) n'ont pas la garde contre le double clic. Non reproduit :
  un texte ou un chargement précède le bouton.
- Défilement : un saut de plusieurs pages par le menu long de « Précédent » vers la même adresse ne rend pas la hauteur (lu dans le code).

# DESIGN_REVIEW cycle 2, itération 1

- Date : 2026-12-14
- Objet : phases 6 et 7 du milestone v1.1 (format v2, statuts, gestes tri, clôture, annulation de clôture, tests), contre le delta « Cycle 2 » de `docs/design/DESIGN_PLAN.md`
- Rendu : `npm run dev` (adaptateur factice, fixture `tests/fixtures/v2/mini-v2.xlsx`), navigateur intégré ; contrôle complémentaire sur la vraie base v2 (port 5174, comptes seulement)
- Matrice : 1280 px, 768 px et 375 px, en thème clair et en thème sombre
- Captures : non versionnées (dépôt public)
- Recettes humaines reprises : 06-D3 (Stock et fiche), 06-D4 (Réception), 06-D5 (Sorties), 06-D8 (bandeau du format 2), 07-D2 (gestes au clavier)

## Ce qui est conforme

| Écran | Constat |
|---|---|
| Stock, 1280 / 768 / 375 | Aucun débordement horizontal (`scrollWidth` égal à la largeur). Statuts lisibles en pastille avec icône et texte, sans dépendre de la couleur. Filtre de statut présent. |
| Fiche du lot | Ordre du plan respecté : étiquette, statut, restant, action principale selon le statut, « Autres actions », Mouvements, Tests, Contrôles, Fiche d'origine. |
| Geste tri | Focus au premier champ (« Masse triée (g) », contour visible), message de succès annoncé dans une région live, tampon qui tombe, lot qui passe Disponible. 375 px sombre : panneau sur une colonne, boutons pleine largeur. |
| Clôture, annulation | Récapitulatif du restant qui part avec la clôture ; annulation en deux temps (Revenir / Confirmer l'annulation) ; lot revenu à son statut calculé. |
| Menu « Autres actions » | S'ouvre à Entrée, Échap le referme et rend le focus au bouton. |
| Réception (06-D4) | Groupes Identification, Collecte, Masses, Qualité, Remarques ; tampon À TRIER tant que la masse triée est vide, qui tombe à la saisie ; unité kg ou g obligatoire ; lot enregistré, compteur passé de 29 à 30 lots. Tous les champs ont un libellé associé. |
| Sorties (06-D5) | Types de mouvement en liste ; lot reconnu avec pastille et restant ; refus explicite d'un lot à masse inconnue (« aucune sortie possible ») ; 375 px : bouton d'enregistrement au-dessus de la barre d'onglets. |
| Bandeau du format 2 (06-D8, partie v2) | Texte, lien de filtre « 1 lot à masse inconnue », « Compris » qui masque le bandeau. Réapparition au rechargement en dev : attendue, l'adaptateur factice garde `db` en mémoire (persistance couverte par `EtatBase.test.tsx` et `baseStore`). |
| Accessibilité | Aucun bouton sans nom accessible ; aucun champ sans libellé ; console sans erreur pendant toute la revue. |
| Vraie base (06-D7, rappel) | 2 801 lots lus, bandeau « 22 à trier, 439 à masse inconnue », aucune erreur. |

## Écarts bloquants

| Réf. | Écart | Preuve | Correction proposée |
|---|---|---|---|
| DR2-B1 | Le tampon de l'étiquette de la fiche recouvre la fin du numéro de lot. Viole « numéro jamais coupé » (06-D3). | Recouvrement mesuré : 6 px à 1280 px (TST-260109, À TRIER), 70 px à 375 px (TST-260110, MASSE INCONNUE : « 260110 » illisible). | Réserver la place du tampon : le poser sous le numéro (ou à droite d'une étiquette qui s'élargit), jamais par-dessus le texte. |
| DR2-B2 | Après « Enregistrer le tri », le focus retombe sur `BODY` : le bouton d'origine disparaît avec le changement de statut. 07-D2 attend un retour au bouton d'origine ou à défaut un point d'ancrage stable. | `document.activeElement` = BODY après l'enregistrement. | Rendre le focus à la nouvelle action principale de la fiche ou au message de succès (`tabIndex=-1`). Même règle pour toutes les fermetures de panneau de geste. |
| DR2-B3 | Le menu « Autres actions » déclare `role="menu"` mais les flèches ne déplacent pas le focus : la flèche bas reste sur la première entrée. Le motif ARIA promis n'est pas tenu. | Deux appuis sur flèche bas : focus toujours sur « Saisir un test ». | Flèches haut et bas (avec bouclage), Début et Fin dans la liste ; Tab referme le menu. |
| DR2-B4 | À 375 px, la liste du Stock garde quatre colonnes : le nom d'espèce est réduit à une ou deux lettres (« E… », « Es… »). Le plan prévoit sur téléphone une liste à deux niveaux (numéro et restant, puis espèce et statut). | Capture 375 px clair. | Sous 640 px : grille à deux lignes (numéro, restant / espèce, statut). |
| DR2-B5 | Outillage de recette : l'aperçu de dev ne sert pas une base v1 (`SIRAS_ANNEXE_SOURCE` sur `tests/fixtures/mini-classeur.xlsx` donne une erreur 500, car `annexeDev` tente de signer la base et la signature refuse le format 1). La moitié v1 de 06-D8 (message D-09) n'est pas jouable à l'écran. | Écran « Base préparée introuvable » au lieu du message D-09. | Servir une base v1 telle quelle (sans la signer) dans `annexeDev`, puis rejouer 06-D8 sur la v1. |

## Écarts mineurs (roadmap, pas de correction dans ce cycle)

| Réf. | Écart |
|---|---|
| DR2-M1 | « Masse triée » avant le tri, « masse triée » après (casse incohérente). |
| DR2-M2 | Panneau d'annulation de clôture : « Annuler » (fermer) côtoie « Annuler la clôture… ». Utiliser « Revenir » comme à l'étape de confirmation. |
| DR2-M3 | « Saisir un test » du bloc Tests reste affiché pendant que le panneau de test est ouvert. |
| DR2-M4 | « ≈ 0 graines » affiché sur un lot épuisé. |
| DR2-M5 | Le panneau du geste s'ouvre sous les masses, pas juste sous l'étiquette. |
| DR2-M6 | L'aperçu « Masse triée » de l'étiquette ne suit pas la saisie pendant le tri (le tampon pâlit bien). |
| DR2-M7 | « 2 801 » dans l'en-tête contre « 2801 lots » dans la liste. |
| DR2-M8 | Entrée ne valide aucun formulaire (aucun `<form>` dans l'app) : cohérent, mais à trancher pour les gestes. |
| DR2-M9 | Après « Compris », le focus retombe sur `BODY` (le bandeau disparaît). |
| DR2-M10 | Réception, fin de fiche : « Voir la fiche du lot » apparaît deux fois (message et actions). |
| DR2-M11 | Un restant s'affiche sur deux lots réels clôturés hérités (donnée, pas affichage). |
| DR2-M12 | Règles à examiner à l'audit : masse triée supérieure à la brute (avertissement au tri, erreur à la réception) ; à date égale, le dernier test retenu est la première ligne. |

Rappels de la phase 6 toujours ouverts : DR1-M1 (erreurs affichées avant toute saisie, backlog 999.1).

## Verdict

Itération 1 : **5 écarts bloquants** (DR2-B1 à DR2-B5), retour en correction. Les recettes 06-D3, 06-D4, 06-D5 et 07-D2 sont jouées ; elles passeront à `pass` après la revue ciblée de l'itération 2. 06-D8 attend la correction de DR2-B5 pour sa partie v1.

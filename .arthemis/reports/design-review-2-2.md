# DESIGN_REVIEW cycle 2, itération 2 (revue ciblée)

- Date : 2026-12-14
- Objet : corrections DR2-B1 à DR2-B5 par le quick 261214-mcv (commits 6f6d9f1, ee87726, d3b3a70, 29f873b, 825ee2f ; gate vert : 139 fichiers, 1 443 tests, build), puis DR2-B6 relevé pendant cette itération et corrigé en `/gsd:fast` (commit 3bd9756)
- Rendu : `npm run dev` (fixture v2) et configuration « SIRAS Seed (dev, base v1) » (fixture v1, port 5175), navigateur intégré
- Captures : non versionnées (dépôt public)

## Mesures sur le rendu réel

| Réf. | Contrôle | Résultat |
|---|---|---|
| DR2-B1 | Recouvrement tampon / numéro, lots À TRIER et MASSE INCONNUE | 0 px à 1280 px clair et à 375 px sombre ; à 375 px le tampon passe sous le numéro. Étiquette de la Réception : 0 px. |
| DR2-B2 | Focus après « Enregistrer le tri » (validé au clavier) | Focus sur « Enregistrer une sortie », la nouvelle action principale. |
| DR2-B3 | Menu « Autres actions » au clavier | Flèche bas ouvre sur la première entrée, puis descend ; Fin va à la dernière ; flèche bas sur la dernière boucle vers la première ; Tab referme le menu et avance au bouton suivant. |
| DR2-B4 | Liste du Stock à 375 px sombre | `grid-template-areas` « numero restant » / « identite statut » ; 0 espèce tronquée sur 29 ; aucun débordement. Inchangée à 1280 px (`none`). |
| DR2-B5 | Fixture v1 | Message D-09 « Cette base est à l'ancien format : demandez à Tanguy la base format 2 » ; Stock vide avec le même message ; « Enregistrer le mouvement » désactivé. |
| DR2-B6 (nouveau) | Bandeau du format 2 à 375 px | Avant : `flex-wrap: nowrap`, « Compris » dépassait de 27 px hors du cadre, texte écrasé en colonne. Après : texte sur toute la ligne, boutons dessous, aucun dépassement (−129 et −23 px du bord), lien de filtre fonctionnel. |
| Console | Toute l'itération | Aucune erreur. |

## Nouveaux mineurs relevés

| Réf. | Écart |
|---|---|
| DR2-M13 | Base v1 : le message D-09 apparaît deux fois sur la Réception (bandeau et région) ; l'écran Sorties dit « Votre base n'est pas encore ouverte » au lieu de la raison D-09. |
| DR2-M14 | Base v1 : l'en-tête affiche « Tout est disponible » alors qu'aucune écriture n'est possible. |

## Verdict

Les six écarts bloquants (DR2-B1 à DR2-B6) sont corrigés et vérifiés à l'écran. Zéro bloquant restant. Mineurs DR2-M1 à DR2-M14 à reporter en roadmap. Recettes 06-D3, 06-D4, 06-D5 et 06-D8 passées (06-HUMAN-UAT complet, 8 sur 8) ; 07-D2 passée, à reporter dans le futur 07-HUMAN-UAT à la vérification de la phase 7. Sortie de DESIGN_REVIEW vers AUDIT_COUNCIL.

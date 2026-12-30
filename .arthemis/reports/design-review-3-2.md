# DESIGN_REVIEW cycle 3, itération 2 (ciblée)

- Date : 30/12/2026. Objet : phase 10.1 (corrections de l'audit), jusqu'à e434d8b. Reprend DR3-B2, rouvert par l'audit (FIAB-202).
- Rendu : serveur de développement, base fictive (464 lots), navigateur intégré. Pannes provoquées dans la page : dépôt refusé, coupure après l'écriture, coupure avant l'écriture.
- Captures : `lot-tri-refuse-375-sombre.jpg`, `tableau-sort-modification-375-sombre.jpg`, `tableau-refus-defile-768-clair.jpg` dans `docs/ui-baseline/`. La troisième est antérieure au décalage des volets, qui ne touche pas cet écran.

## Ce qui a été vu

| Parcours | Résultat |
|---|---|
| Tri refusé, envoyé par Entrée puis au clic (375 px) | Focus sur le message, visible, masse saisie gardée |
| Modification d'espèce refusée pendant qu'elle est sur un autre écran | Bandeau nommé sur la fiche d'une autre espèce, le Stock, la fiche d'un lot et le Tableau de bord |
| « Revenir à la fiche » | Panneau ouvert, valeur saisie intacte, message lu une seule fois, focus dessus |
| « Abandonner la saisie » | Bandeau parti, focus sur le titre de l'écran, gestes de nouveau permis |
| Enregistrement en cours, puis refus en attente | « Modifier les attributs », « Enregistrer le tri » et « Saisir un test » grisés, raison lisible sous le bouton |
| Coupure après l'écriture | « N'est peut-être pas enregistrée », puis après relecture « était bien enregistrée » ; valeur présente sur la fiche |
| Relecture qui échoue | Message d'échec, focus resté sur « Relire la base » |
| Coupure avant l'écriture, saisie annulée, relecture | « N'a pas été enregistrée », « Voir la fiche » et « Compris » |
| Annulation d'un mouvement | Confirmation en deux temps, message de succès avec le focus |

## Écarts trouvés et corrigés (e434d8b), revus à l'écran

| Réf. | Constat | Correction |
|---|---|---|
| DR3-B4 | Page défilée, un refus arrivait 2 400 px au-dessus de l'écran : elle ne pouvait pas le voir | Bandeau collant, en un seul bloc ; vu à 375 px sombre, 768 et 1280 px clair |
| DR3-B5 | À 375 px, le message qui reçoit le focus s'arrêtait sous la barre d'onglets (808 px, barre à 756) | Marge de défilement : le message s'arrête à 740 px |
| DR3-B6 | À 1280 px, la fiche du lot, collante aussi, passait sous le bandeau et son numéro était coupé | Volets collants décalés à 150 px tant qu'un refus attend (bandeau jusqu'à 134 px) |

## Mineur ajouté au triage

| Réf. | Constat |
|---|---|
| DR3-M8 | « Relire la base » du bandeau général : après une relecture réussie, le bouton disparaît et le focus retombe sur la page |

## Non vu à l'écran, couvert par les tests seulement

- Refus d'annuler un mouvement qui a changé de place (D-14), et « a changé de place » pour une espèce ou un lot.
- Deux refus à la fois : l'écran grise le second geste tant que le premier attend ; seul un test produit ce cas.
- Refus d'un nouveau mouvement dans Sorties ; bandeau à 768 et 1280 px en thème sombre, à 375 px en clair.
- Le doigt sur un vrai téléphone, un vrai lecteur d'écran, le rendu dans claude.ai.

## Verdict

**CONFORME : DR3-B2 fermé, aucun écart bloquant restant.** Huit mineurs (DR3-M1 à M8) vont au triage.

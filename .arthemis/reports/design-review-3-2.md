# DESIGN_REVIEW cycle 3, itération 2 (ciblée)

- Date : 30/12/2026. Objet : phase 10.1 (corrections de l'audit), jusqu'à cadd9f3. Reprend DR3-B2, rouvert par l'audit (FIAB-202).
- Rendu : serveur de développement, base fictive (464 lots), navigateur intégré. Pannes provoquées dans la page : dépôt refusé, coupure après l'écriture, coupure avant l'écriture, base affichée réordonnée en mémoire.
- Captures : `lot-tri-refuse-375-sombre.jpg`, `tableau-sort-modification-375-sombre.jpg`, `tableau-refus-defile-768-clair.jpg` dans `docs/ui-baseline/`, plus `espece-refus-deplacee-375-clair.jpg` et `sorties-annulation-refusee-375-clair.jpg`. La troisième est antérieure au décalage des volets, qui ne touche pas cet écran.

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
| Annulation, la liste change entre les deux clics (cadd9f3) | Refus « Ce mouvement a changé de place dans la base », focus dessus, aucune ligne ajoutée |
| Espèce refusée, sa ligne porte ensuite une autre espèce (cadd9f3) | Bandeau au bon nom sur la fiche et au Tableau de bord, aucune saisie sous l'autre nom, « Abandonner la saisie » libère tout |
| Lot refusé, sa ligne porte ensuite un autre lot (cadd9f3) | Bandeau au bon numéro, panneau fermé, « Abandonner la saisie » |

## Écarts trouvés et corrigés (e434d8b), revus à l'écran

| Réf. | Constat | Correction |
|---|---|---|
| DR3-B4 | Page défilée, un refus arrivait 2 400 px au-dessus de l'écran : elle ne pouvait pas le voir | Bandeau collant, en un seul bloc ; vu à 375 px sombre, 768 et 1280 px clair |
| DR3-B5 | À 375 px, le message qui reçoit le focus s'arrêtait sous la barre d'onglets (808 px, barre à 756) | Marge de défilement : le message s'arrête à 740 px |
| DR3-B6 | À 1280 px, la fiche du lot, collante aussi, passait sous le bandeau et son numéro était coupé | Volets collants décalés à 150 px tant qu'un refus attend (bandeau jusqu'à 134 px) |

## Mineurs ajoutés au triage

| Réf. | Constat |
|---|---|
| DR3-M8 | « Relire la base » du bandeau général : après une relecture réussie, le bouton disparaît et le focus retombe sur la page |
| DR3-M9 | Sorties à 375 px : l'icône d'erreur est écrasée quand le message tient sur trois lignes. **Corrigé en 10.1.1** |

## Complément, phase 10.1.1 (f35d322, 038e111)

| Parcours | Résultat |
|---|---|
| Sortie du lot A refusée pendant qu'elle est sur la fiche de B (1 211 px sombre, 375 px clair) | Bandeau au nom de A, « Enregistrer une sortie » grisé avec sa raison |
| « Revenir au mouvement », puis nouvel essai | Lot et masse intacts ; 40 g écrits sur A, rien sur B |
| Sortie refusée en attente, « Derniers mouvements » (375 px sombre) | « Annuler » grisé, raison écrite une fois au-dessus |

Captures : `lot-sortie-refusee-ailleurs-1211-sombre.jpg`, `sorties-annulation-en-attente-375-sombre.jpg`.

## Non vu à l'écran, couvert par les tests seulement

- Deux refus à la fois : l'écran grise le second geste tant que le premier attend ; seul un test produit ce cas.
- Refus d'un nouveau mouvement dans Sorties ; bandeau à 768 et 1280 px en thème sombre.
- Le doigt sur un vrai téléphone, un vrai lecteur d'écran, le rendu dans claude.ai.

## Verdict

**CONFORME : DR3-B2 fermé, aucun écart bloquant restant.** Huit mineurs (DR3-M1 à M8) vont au triage.

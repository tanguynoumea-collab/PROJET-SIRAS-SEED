# Décisions à prendre par Tanguy, cycle 3 (version 0.3.0)

État au 30/12/2026. Aucune n'empêche de publier. Sans réponse, le défaut s'applique.

## Avant ou avec le go

| # | Sujet | Défaut |
|---|---|---|
| 1 | Triage des points mineurs (liste plus bas) | tout reporté au backlog |
| 2 | Tests automatiques dans un vrai navigateur : absents, parcours faits à la main | accepté pour la 0.3.0, comme aux deux versions précédentes |
| 3 | `CLAUDE.md:19-20` : la règle « jamais de réécriture » ignore la fiche espèce, que tu as validée, et cite `TabSorties`, devenu `TabMouvements` | je corrige la phrase si tu dis oui, sinon elle reste |
| 4 | Rapports publics : quelques comptes agrégés de la vraie base (nombre de lots, d'espèces), sans nom ni masse par lot (SEC-203) | laissés |
| 5 | Le prénom de l'utilisatrice reste dans l'historique git public. Le retirer demande de réécrire l'historique | laissé |

## Limites connues de la 0.3.0

Rien de faux n'est écrit dans les deux premiers cas.

- Un geste ou une sortie au résultat incertain, relu ensuite : l'app ne dit pas toujours s'il a été écrit. La fiche du lot, elle, est juste (DS3-02).
- Une annulation refusée pendant qu'elle est sur un autre écran ne se lit qu'au retour dans Sorties.
- Deux mouvements du même lot, même jour, même masse : annuler l'un peut marquer l'autre « annulé » et laisser le premier annulable. Une seconde annulation remettrait la masse deux fois (DS3-03). Existe déjà en 0.2.0. **À corriger en tête du prochain cycle.**
- Une date de réception aberrante, tapée dans Excel, ralentit le tableau de bord de plusieurs secondes (DS3-04).

## Mineurs reportés

- Écran : DR3-M1 à M8 (`design-review-3-1.md`, `design-review-3-2.md`).
- Code : ARCH-203 = MAINT-202 (trois copies de la même mécanique d'écriture, à réunir en premier), MAINT-201 à 208, DS3-05.
- Reports des phases 9 et 10 (`deferred-items.md`), infos de l'audit du 30/12, dette de `.planning/v1.2-MILESTONE-AUDIT.md`.

## À savoir

- Pendant l'audit, un agent a ouvert la vraie base malgré la consigne, en lecture seule. Rien n'en est sorti ; c'est écrit dans le rapport d'audit.
- Un lancement d'agents groupés est parti par erreur pendant ce même audit. Il s'est arrêté à vide : aucun agent n'a tourné.

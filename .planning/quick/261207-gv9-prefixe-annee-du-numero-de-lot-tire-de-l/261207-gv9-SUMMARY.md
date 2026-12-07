---
quick: 261207-gv9
subsystem: fiche-papier
tags: [numero-lot, d-15, anonymat]
key-files:
  modified:
    - src/domaine/fiche-papier/versSaisie.ts
    - src/domaine/fiche-papier/versSaisie.test.ts
    - src/domaine/fiche-papier/promptLecture.ts
    - src/domaine/fiche-papier/fichePapier.test.ts
    - .planning/quick/261207-gka-rapprochement-exact-seulement-si-egalite/261207-gka-SUMMARY.md
    - publication/
completed: 2026-12-07
---

# Quick 261207-gv9 : préfixe d'année du numéro de lot tiré de la date de réception

Le « 26 » imprimé n'est plus codé en dur : n'importe quel préfixe de 2 chiffres seul vaut une case vide. 4 chiffres seuls prennent l'année ISO (D-15) de la date de réception lue, sinon le préfixe imprimé lu, sinon ils restent tels quels, « à vérifier ».

## Tâche 1 : préfixe d'année (commit aef2e36)

- `versSaisie.ts` : `PREFIXE_NUMERO_IMPRIME` supprimé. Ajout de `anneeIsoReception` (valeur et brut de la date concordants, ou un seul lisible, puis `semaineIso`), `prefixeLu` (2 chiffres seuls, ou les 2 premiers d'une lecture à 6 chiffres). Un numéro qui n'a pas 6 chiffres est rabattu à « à vérifier ».
- La date de réception prime sur le préfixe imprimé lu : une fiche 2026 réutilisée en janvier 2027 donne bien 27.
- La cohérence semaine/date reste assurée par le contrôle existant `semaine_differente`.
- Prompt : les 2 chiffres imprimés sont l'année sur 2 chiffres (26, 27 sur une fiche réimprimée). Claude ne rend jamais l'année seule.
- Tests fictifs :
  - « 27 __ __ » est proposé ;
  - 4903 reçu le 06/01/2027 donne 274903, avec `semaine_differente` ;
  - 4903 reçu le 10/12/2026 donne 264903 ;
  - 5301 reçu le 28/12/2026 (lundi, 2026-W53) donne 265301 ;
  - 5301 reçu le 01/01/2027 (vendredi, encore 2026-W53) donne 265301 ;
  - 0101 reçu le 04/01/2027 donne 270101 ;
  - sans date, avec le préfixe 27 lu, le numéro est complété en 27 ;
  - sans date ni préfixe lu, ou avec des dates contradictoires, « 4903 » reste « à vérifier ».

## Tâche 2 : anonymisation (commit 845bbdf)

- `261207-gka-SUMMARY.md` : le nom latin de la fiche B est remplacé par « espèce B (nom de la liste) ».
- `verifier-anonymat.ts` passé sur les 30 fichiers suivis de `.planning/quick/261207-*` et `.planning/phases/03-reception-par-photo/`. Les correspondances restantes sont des noms botaniques publics des fixtures (Acacia), des mots génériques (« illisible », « triée », un client préimprimé cité dans la recherche) et des termes de plans antérieurs à la recette. Aucune valeur de la séance de recette : rien d'autre n'a été modifié.

## Portail

- Typecheck, lint et build verts. 574 tests sur 62 fichiers.
- `npm run publication` régénéré et commité (ba693a6). `grep -rl SIRAS_FACTICE_7f3a publication` ne renvoie rien. `tests/publication.test.ts` : 10 tests sur 10.

## Écarts

- Ajout non demandé : un numéro lu qui n'a pas 6 chiffres passe en « à vérifier ». C'est nécessaire pour signaler les 4 chiffres non complétés.
- Le libellé d'écran « LOT 26 _ _ _ _ » (`EcranReception.tsx`) est un repère visuel de la fiche. Il n'a pas été modifié et reste hors périmètre.

## Self-Check: PASSED

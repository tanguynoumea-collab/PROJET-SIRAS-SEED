---
quick: 261207-fs2
completed: 2026-12-07
key-files:
  modified:
    - src/domaine/fiche-papier/versSaisie.ts
    - src/domaine/fiche-papier/versSaisie.test.ts
    - src/domaine/fiche-papier/promptLecture.ts
    - src/domaine/fiche-papier/fichePapier.test.ts
    - src/domaine/fiche-papier/gabarit.ts
    - src/domaine/image/preparer.ts
    - src/domaine/image/preparer.test.ts
    - src/domaine/image/fauxMoteur.ts
    - publication/
---

# Quick 261207-fs2 : numéro pré-imprimé « 26 » et compression des photos Summary

**Le « 26 » imprimé sur la fiche CANVA1 n'est plus pris pour un numéro lu (proposé à la place, D-01), 4 chiffres écrits
donnent `26xxxx`, et l'archive de la photo est réencodée à 0,72 puis 0,62 tant qu'elle dépasse 900 Ko (côté inchangé).**

## Commits

1. `902d7f4` : numéro de lot pré-imprimé 26 (versSaisie, prompt, tests)
2. `5eb45c1` : archives de photos sous 900 Ko (gabarit, preparer, faux moteur, tests)
3. `aa58518` : publication régénérée

## Détail

- `versSaisie` : valeur puis brut nettoyés (espaces, soulignés, tirets). Un texte réduit à « 26 » ou à rien est ignoré.
  Sans chiffre écrit : `origineNumero: 'propose'`, aucun texte, aucun indice. 4 chiffres seuls : préfixe « 26 » ajouté.
  Si valeur et brut nettoyés divergent, le numéro (valeur) passe à vérifier.
- Prompt : « 26 » est imprimé devant les cases, rendre les 4 chiffres écrits, sinon `brut` et `valeur` null.
- `preparerArchive` : `OCTETS_ARCHIVE_MAX = 900_000`, `QUALITES_REPLI_ARCHIVE = [0.72, 0.62]`, au plus deux réencodages,
  dimension 2 000 px conservée (jamais sous 1 600 px).

## Portail

`typecheck`, `lint`, `test` (62 fichiers, 561 tests), `build` verts. `npm run publication` : `grep -rl SIRAS_FACTICE_7f3a
publication` vide, `tests/publication.test.ts` 10/10. Assets : `index-CI38useO.js`, `index-D1VI4Zfg.css`, `xlsx-BN1j4uYL.js`.

## Écarts

- [Précision] La règle « valeur ou brut réduit à 26 » est appliquée champ par champ : si la valeur se réduit à « 26 » mais
  que le brut porte des chiffres écrits (ou l'inverse), le numéro écrit est retenu au lieu d'être perdu.
- [Précision] Une case `numero_lot` entièrement vide marquée illisible ne crée plus d'indice illisible (aucun indice
  d'erreur sur un numéro vide, comme demandé).

## À vérifier en recette

Taille réelle des archives sur l'app publiée (cible 300 à 700 Ko) et lecture d'une fiche sans numéro écrit.

## Self-Check: PASSED

Commits `902d7f4`, `5eb45c1`, `aa58518` présents ; fichiers modifiés présents.

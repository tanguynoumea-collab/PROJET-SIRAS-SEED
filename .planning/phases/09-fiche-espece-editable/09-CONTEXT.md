# Phase 9: Fiche espèce éditable - Context

**Gathered:** 2026-12-30
**Status:** Ready for planning
**Source:** cadrage 3, conseil d'approche 3 (sections 4 à 6) et plan de design 16.6, tous validés par Tanguy (30/12/2026) ;
effacement d'un attribut autorisé par Tanguy le 28/12/2026 ; reports de la phase 8

<domain>
## Phase Boundary

L'utilisatrice ouvre la fiche d'une espèce, lit ses sept attributs, son stock et ses lots, et renseigne, corrige ou vide un
attribut dans `TabEspeces`, avec relecture. Aucune autre table n'est jamais réécrite.

Exigences : ESP-01, ESP-02, ESP-03, et TDB-04 (reste de la phase 8, D-28).

**Hors phase :** ajouter, renommer ou supprimer une espèce ; écrire dans Code ou Espèce ; saisie en masse ; seuil en nombre de
plants (ESP-04) ; finitions DR2 et champs FIN-01 (phase 10).

</domain>

<decisions>
## Implementation Decisions

### Écriture (à faire en premier)
- **D-01:** Opération séparée `modifierEspece` (`src/domaine/xlsx/`), sans paramètre de table. `preparerCellule`,
  `completerCellulesV2`, `COLONNES_COMPLETABLES` et les gardes des lots ne changent pas. Seule la fin commune d'`appliquerOperation`
  (réversibilité des patchs, zip, contrôle des parties) est extraite dans une fonction partagée, à comportement identique.
- **D-02:** Les sept colonnes permises portent un marqueur dans `colonnesV2.ts` (par exemple `modifiable: true`). Code et Espèce ne
  l'ont pas et sont refusées. Le marqueur ne change ni SPEC_V2 écrite dans un classeur, ni aucune empreinte.
- **D-03:** Préconditions, toutes vérifiées avant la moindre modification : ligne, code et nom exacts ; ancienne valeur exacte
  de chaque champ modifié (y compris « vide » et « illisible, texte lu ») ; cellule présente et sans formule. Un écart refuse tout.
- **D-04:** Trois écritures possibles par champ : renseigner, corriger, vider. Vider rend la cellule vide **avec son style**
  (`<c r s/>`). Le style de la cellule est conservé dans les trois cas. Une cellule illisible, erreur Excel comprise, se corrige ou se vide.
- **D-05:** Preuve : la feuille « Espèces » est la **seule** partie du fichier dont les octets changent. Toute la table est relue, et
  seules les cellules visées ont changé. Un test le montre pour lots, mouvements et tests (critère 5).
- **D-06:** Un seul enregistrement par fiche, tous champs groupés. Aucun changement : rien n'est écrit, « Aucun changement à
  enregistrer ». Un texte égal après retrait des espaces de bord n'est pas un changement.
- **D-07:** Valeurs admises : durée entière strictement positive (mois) ; seuil strictement positif (g), virgule ou point décimal
  et deux décimales au plus (jamais d'arrondi en silence, contrairement à `analyserPoids`) ; « 1 000 » est admis quand l'espace sépare
  des groupes de trois chiffres, car l'app affiche les nombres ainsi ; textes sans espaces de bord, nettoyés, 200 caractères au plus. Toute autre saisie est une erreur
  affichée sous le champ, jamais corrigée en silence.
- **D-08:** Une colonne d'attribut dont une cellule porte une formule est aujourd'hui classée « calculée » par le lecteur (`schema.ts`,
  `avecFormule`), et toute la colonne est lue « non renseigné ». Pour `TabEspeces`, la valeur de chaque cellule est lue quand même ;
  la cellule à formule est « illisible » et non modifiable (« Cette case contient une formule : corrigez-la dans Excel »), les autres
  lignes restent justes et modifiables. La lecture des trois autres tables ne change pas.
- **D-09:** Réutiliser `confirmerEcriture` (accusé perdu, base modifiée, relecture) et `executerEcriture` (verrou, base à jour,
  blocage après issue incertaine). Nouvelle clé de verrou `'espece'`. Le comparateur après accusé perdu lit la ligne de l'espèce :
  chaque champ écrit porte la nouvelle valeur, vidage compris.
- **D-10:** Valeur changée ailleurs depuis l'ouverture : refus, « Cette valeur a changé depuis l'ouverture : vérifiez-la, puis
  enregistrez de nouveau » (l'app vient de relire la base, ne pas le redemander). Le formulaire reste ouvert avec la saisie ; « Avant » montre la valeur relue.
- **D-11:** Permission : une fonction pure dans le style de `disponibilites.ts`. Capacité absente, base en repli ou non prête : lecture
  seule, bouton désactivé avec sa raison. Une information manquante donne toujours « refusé ».
- **D-12:** L'export garde `SIRAS_EMPREINTE` inchangée après modification d'une espèce, et `SIRAS_EMPREINTE_ESPECES` suit les
  nouvelles valeurs. Un export v0.3.0 modifié s'importe de nouveau, et garde l'empreinte principale lue par la v0.2.0.

### Fiche et navigation
- **D-13:** Adresse `#espece/l<ligne>` ; « Tableau de bord » reste actif dans le rail et l'onglet. Le bouton Précédent du
  navigateur ramène à l'écran d'origine. Ligne inconnue ou espèce disparue après relecture : « Relisez la base », jamais un écran vide.
- **D-14:** La vue de la fiche vient d'une fonction pure du domaine : attributs, stock trié et brut, planche, plants, rapport au seuil,
  lots. Mêmes calculs que la synthèse (`syntheseStock.ts`), extraits et partagés, jamais recopiés : les nombres de la fiche et du
  tableau de bord sont égaux pour chaque espèce, et un test le vérifie.
- **D-15:** Colonnes, ordre des attributs, champs « Avant : », « Vider » / « Rétablir », récapitulatif, propositions des valeurs déjà
  saisies, focus et vocabulaire : plan de design 16.6, 16.8, 16.9 et 16.11, à la lettre. Un attribut vide s'écrit « non renseigné ».
- **D-16:** Lots de la fiche : lots encore en stock, dix lignes, puis « Voir les n lots dans le Stock » avec le filtre espèce +
  « Encore en stock ». Une ligne ouvre la fiche du lot. Sans lot : « Aucun lot de cette espèce » ; si elle
  n'a que des lots épuisés ou clôturés : « Plus aucun lot en stock ».
- **D-17:** Quitter la fiche ou changer d'espèce avec une saisie en cours suit le comportement actuel du panneau de geste. Pas de
  nouveau mécanisme.
- **D-18:** « Espèce suivante à renseigner », après un enregistrement réussi : la suivante, dans l'ordre de « Stock par espèce », qui a
  des lots encore en stock et aucun attribut renseigné (même règle que `estRenseignee`, donc que le compteur « Fiches espèce
  renseignées ») ; après la dernière, on repart du début, l'espèce courante exclue. Aucune : « Toutes les espèces en stock ont une fiche ».

### Liens à brancher (reportés de la phase 8)
- **D-19:** Vers la fiche : nom dans « Stock par espèce » (bouton distinct de la planche, 44 px, jamais superposés) ; ligne de « Sous le
  seuil » (toute la ligne, y compris à 0 g ; elle ouvrait le Stock en phase 8) ; bouton « Renseigner <espèce> » de l'invitation du
  bandeau, qui ouvre la modification avec le curseur dans « Seuil minimal » ; « Voir l'espèce » sur la fiche du lot, sous l'étiquette,
  absent quand l'espèce du lot n'est pas dans la liste.
- **D-20:** « Trouver une espèce » cherche dans toute la liste, même sans lot (16.5), et ouvre la fiche.
- **D-21:** Sans aucun seuil valide mais avec des seuils illisibles, le bandeau et la carte le disent, au lieu de « aucune espèce n'a
  encore de seuil minimal ». Même règle pour la durée.
- **D-22:** Un code d'erreur Excel (`#VALUE!`, `#REF!`…) s'affiche en français : « erreur de calcul Excel ».
- **D-23:** Une carte du tableau de bord en échec se recalcule quand la base est relue ; aujourd'hui son repli peut rester affiché.
- **D-24:** Les styles des sachets, dans `stockParEspece.css`, doivent s'appliquer aussi sur la fiche espèce : les sortir dans une
  feuille propre à la planche plutôt que d'importer la carte.

### Écarts de la vérification de la phase 8 (08-VERIFICATION.md)
- **D-28 (E1, TDB-04, critère 3 de la phase 8) :** les espèces qui ont des lots encore en stock et pas de durée valide se retrouvent
  une par une depuis « Ce qui vieillit » : le nombre « Durée de conservation non renseignée pour n espèces » déplie leur liste (dix
  lignes puis « Afficher plus »), chaque ligne porte « non renseigné », ou « illisible » si la
  durée l'est, et ouvre la fiche. Replié par défaut. Idem au premier jour, sous
  l'invitation. TDB-04 reste ouverte jusque-là et s'ajoute aux exigences de la phase 9.
- **D-29 (E3) :** un lot dépassé de quelques jours s'affiche « 36 / 36 mois ». La ligne dit alors « 36 mois dépassés depuis
  moins d'un mois » ; un lot classé dépassé n'affiche jamais deux nombres égaux sans explication. Le classement ne change pas.
- **D-30 (E2) :** colonnes de l'histogramme de 24 px au moins. 12 et 13 colonnes tiennent sans défilement à 1280 et 375 px (13 dès
  janvier 2027 sur la vraie base) ; sur téléphone, le graphique peut empiéter sur le retrait de sa carte. Au-delà, il défile.
- **D-31 (E4) :** le comparateur de parité couvre aussi l'âge et la durée en mois, les espèces suivies, les espèces sans durée et
  l'espèce qui a le plus de lots. E5 est D-23.

### Tests
- **D-25:** Tests décisifs : renseigner, corriger, vider ; ancienne valeur changée ailleurs ; accusé perdu retrouvé et non retrouvé ;
  Code, Espèce et formule refusés ; octets des autres parties identiques ; nouvelle valeur visible dans la synthèse et les alertes
  après écriture (critère 4) ; propriété fast-check sur les textes si l'outil est déjà utilisé dans les suites voisines.
- **D-26:** Les tests d'écriture sur un classeur entier sont lents. Répartir les nouveaux tests dans plusieurs fichiers (Vitest les lance
  en parallèle), partager les octets préparés entre tests d'un même fichier, et ne rien ajouter à `enregistrerFiche.test.ts`.
- **D-27:** L'ouverture dans Excel sans réparation est contrôlée par l'orchestrateur, sur un classeur fictif modifié. Le plan fournit
  un script qui fabrique ce classeur ; aucun exécuteur ne lance Excel.

### Claude's Discretion
- Noms de fichiers et de composants, découpage des stores, forme exacte des types d'issue.
- Seuils d'avertissement non bloquants sur des valeurs improbables : à éviter, sauf raison forte écrite dans le plan.

</decisions>

<canonical_refs>
## Canonical References

- `.arthemis/reports/llm-council-3.md` : architecture retenue, sections 4 à 6
- `docs/design/DESIGN_PLAN.md` : 16.3, 16.4, 16.6 à 16.9, 16.11 ; 15.5 pour le panneau de geste
- `docs/design/maquette-cycle3.html` : fiche espèce en modification
- `.planning/REQUIREMENTS.md` : ESP-01 à ESP-03 ; `.planning/ROADMAP.md` : phase 9, cinq critères
- `.planning/phases/08-calculs-tableau-de-bord-et-alertes/08-CONTEXT.md` : D-01 à D-24
- `src/domaine/xlsx/{operation,ecritureV2,cellules,integrite,tables,schema}.ts` ; `src/domaine/modele/{colonnesV2,typesV2}.ts`
- `src/domaine/especes/attributs.ts`, `src/domaine/stock/syntheseStock.ts`, `src/domaine/base/signature.ts`
- `src/base/{enregistrerGeste,confirmerEcriture}.ts`, `src/store/{gesteStore,executerEcriture,baseStore,uiStore,disponibilites}.ts`
- `src/ui/stock/{PanneauGeste,FicheLotVue}.tsx`, `src/ui/tableau/`
- `tests/fixtures/{attributsV2,baseV2,baseSyntheseV2}.ts`

</canonical_refs>

<deferred>
## Deferred Ideas

- Finitions DR2, FIN-01 à FIN-03, fixture figée de `SIRAS_EMPREINTE_ESPECES` à la publication : phase 10.
- Contrôles à l'écran restants de la phase 8 (375 px sombre, focus au clavier) : DESIGN_REVIEW.

</deferred>

---

*Phase: 09-fiche-espece-editable*
*Context gathered: 2026-12-30*

# Audit senior du cycle 2 : re-vérification ciblée après la phase 07.3

- **Rapport d'origine :** `.arthemis/reports/dev-senior-2-2.md` (DS2-04 volet « deux règles », DS2-05, DS2-06, DS2-07, tous Mineurs).
- **Périmètre :** branche `cycle/amelioration-tableau`, commits `c7912c7..e0038f3` (12 commits ; code touché : `ecritureRetrouvee.ts`, `enregistrerFiche.ts`, `numerosReserves.ts`, `numeroLotFiche.ts`, `receptionStore.ts` et leurs tests).
- **Décisions lues :** `.planning/phases/07.3-regle-unique-de-rapprochement-de-la-reception/07.3-CONTEXT.md` (dont D-02 amendée), SUMMARY 01 et 02, VERIFICATION.
- **Mode :** lecture seule. Seul ce fichier a été créé dans le dépôt. Sondes dans le scratchpad de session, jamais dans le dépôt. Rien lu sous `donnees/`. Ni serveur de dev, ni `npm ci`, ni `npm run publication`.
- **Date :** 15/12/2026.

## 0. Verdict

| Finding | Verdict | En une ligne |
|---|---|---|
| DS2-04, volet « deux règles » (Mineur) | **Partiel** | Une seule fonction (`lotEcritParLeJournal(lots, journal, mode)`), mais deux modes qui donnent deux réponses sur un même état atteignable : `journalEnCollision` vrai et `lotEnregistreAbsent` faux pour le même lot (sonde N1). Voir DS2-10. |
| DS2-05 (Mineur) | **Fermé** (scénario du rapport) | La contre-sonde d'origine échoue pour la bonne raison : X revient « a_valider ». Reste le résidu accepté par D-02 amendée, démontré (N1), et évitable sans coût (DS2-10). |
| DS2-06 (Mineur) | **Partiel** | Le scénario du rapport est fermé (X reçoit 264902, un lot de plus, photo de Y intacte). Mais une fiche presque vide est encore conclue sur le lot d'une autre quand celle-ci ne diffère que par des colonnes `completable` (masse triée) : démontré (N2), voir DS2-11. |
| DS2-07 (Mineur) | **Fermé** | Numéro saisi nettoyé par l'expression partagée du contrôle, numéro du journal réservé en plus, sans doublon. |

**Régressions recherchées :** aucune. Une fiche réellement écrite n'est pas jugée non écrite par le mode `'fiche'`, ni après les gestes réels (tri, test, clôture Introuvable / Éliminé, annulation de clôture, fusion côté source et côté destination), ni sur la ligne préformatée, ni avec un journal sans `valeursStock`.

**Nouveaux défauts :** DS2-10 (Mineur), DS2-11 (Mineur), DS2-12 (Info).

**Conclusion : zéro bloquant**, zéro Majeur.

## 1. Commandes lancées

| Commande | Résultat |
|---|---|
| `git log --oneline c7912c7^..e0038f3` puis `git diff c7912c7^..e0038f3 -- src` | 12 commits ; 10 fichiers de `src/`, +300 / −28 |
| `npx vitest run --config <scratchpad>/sonde/vitest.sonde.config.ts contre-verif` (sonde d'origine, **inchangée**) | 1 échec, 2 verts. L'échec est attendu : test 2 « résidu reexamen », `expected 'a_valider' to be 'enregistree'` (`contre-verif.sonde.test.ts:118`). Sortie : `{"absentApresRetour":true,"reserves":[],"numeroY":"264901","statutX":"a_valider","lotsN":["Fiche Y"],"collision":true}` |
| `npx vitest run --config <sonde> contre-verif-2-3` (copie adaptée + contre-sondes nouvelles, scratchpad) | 6 verts ; résultats dans `resultats-2-3.jsonl`, détaillés en §2 et §3 |
| `npm run typecheck` | code 0 |
| `npx vitest run` sur `enregistrerFiche`, `ecritureRetrouvee`, `numerosReserves`, `numeroLotFiche`, `receptionStore`, `enregistrerGeste` | 6 fichiers, 197 tests verts |

L'API n'a pas changé : la sonde d'origine tourne telle quelle. Vitest 5 masque la sortie des tests verts ; la copie `contre-verif-2-3.sonde.test.ts` rejoue donc les tests 1 et 3 d'origine en écrivant leurs résultats dans un fichier (R1, R3), et ajoute quatre contre-sondes (N1 à N4).

Fichiers du scratchpad :
- `C:\Users\Tanguy\AppData\Local\Temp\claude\8ae09ffbba376597\f17c1693-f454-44f0-b75a-6fce98a17936\scratchpad\sonde\contre-verif.sonde.test.ts` (d'origine)
- `C:\Users\Tanguy\AppData\Local\Temp\claude\8ae09ffbba376597\f17c1693-f454-44f0-b75a-6fce98a17936\scratchpad\sonde\contre-verif-2-3.sonde.test.ts` (nouvelle)
- `C:\Users\Tanguy\AppData\Local\Temp\claude\8ae09ffbba376597\f17c1693-f454-44f0-b75a-6fce98a17936\scratchpad\sonde\resultats-2-3.jsonl`

Sorties des contre-sondes :

| Sonde | Sortie |
|---|---|
| R1, D-01 de 07.2 bout à bout | `{"n":"264901","numeroY":"264902","typeY":"enregistree"}` |
| R3, rejeu DS2-06 (X minimale, Y complète, deux onglets) | `{"issueX2":"enregistree","numeroX2":"264902","lotsAvant":31,"lotsApres":32,"photoIdXA":"Y"}` |
| N1, résidu de D-02 amendée | `{"n":"264901","numeroY":"264901","absentCompletion":false,"collisionModeFiche":true,"statutX":"enregistree","photoIdX":"Y","lotsN":1}` |
| N2, Y = X + masse triée seulement | `{"valeursY":["Date de réception","Numéro de lot","Espèce","Masse triée (g)","Identifiant"],"issueX2":"enregistree","numeroX2":"264901","lotsAvant":31,"lotsApres":31,"photoIdX":"X"}` |
| N3, gestes réels non couverts par la phase | les trois gestes de A et la fusion B → C acceptés ; reprise de A, B et C : `enregistree`, `absent:false`, `collision:false` |
| N4, journal sans `valeursStock`, lot aux remarques et collecteur changés | `{"reprise":"enregistree","absent":false,"collision":false}` |

## 2. Findings d'origine

### 2.1 DS2-05 : fermé

- `lotEnregistreAbsent` passe par `lotEcritParLeJournal(lots, fiche.journal, 'completion')` (`src/base/enregistrerFiche.ts:214-219`) au lieu de l'identifiant seul. Il sert à `reexaminerFiches` (`:593`), aux « restées » (`src/store/receptionStore.ts:400`) et à `compterARevalider` (`:788-789`, appelé par `src/ui/reglages/VersionsBase.tsx:47` avec des lots v2 ; le typecheck le confirme).
- **Sonde d'origine :** le test 2 échoue désormais sur `statutX`, et c'est la bonne raison. X revient « a_valider » quand Y diffère de X sur une valeur que X a écrite.
- **Test de la phase :** « DS2-05 » (`enregistrerFiche.test.ts`, bloc 07.3). Il vérifie le code `CODE_LOT_ABSENT_APRES_RETOUR`, le document remis à valider et `photos/<id>` qui reste à Y.
- **Résidu :** il est accepté par D-02 amendée, et la sonde N1 le démontre. X enregistrée avec seulement l'espèce et la date, retour de version, puis Y complète qui reprend N : X reste « enregistree », sa ligne n'existe plus et le lot de Y porte son identifiant. Ce résidu est évitable, voir DS2-10.

### 2.2 DS2-04, volet « deux règles » : partiel

- **Fait :**
  - une seule fonction de rapprochement, paramétrée par le mode (`enregistrerFiche.ts:186-194`) ;
  - `ligneRelueConforme` n'a plus que deux appelants : cette fonction et `ecritureRetrouvee` ;
  - la liste des colonnes vient de la spécification (`role === 'saisie'`, `completable`), et non d'une copie (`ecritureRetrouvee.ts:49-58`).
- **Reste :** les deux modes répondent différemment sur un état que l'app peut atteindre. Dans N1, pour le même journal et les mêmes lots, `journalEnCollision` (mode `'fiche'`, `:197-201`) vaut **vrai** et `lotEnregistreAbsent` (mode `'completion'`) vaut **faux**. Le module dit donc à la fois « ce lot n'est pas celui de X » et « X est bien écrite ». La raison donnée pour garder deux modes ne tient pas : voir DS2-10.

### 2.3 DS2-06 : partiel

- **Le mode `'fiche'`** (`ecritureRetrouvee.ts:46-58`) exige vides les colonnes de saisie que la fiche n'a pas écrites, sauf les colonnes `completable`. `lotEcritParLeJournal` l'utilise pour la reprise, la revalidation et la collision (`enregistrerFiche.ts:200`, `:205`).
- **Le scénario du rapport est fermé.** Dans R3, X minimale revalidée reçoit 264902, le nombre de lots passe de 31 à 32 et `photos/<id de X>` reste à Y.
- **Le cas n'est pas fermé en général.** Les colonnes `completable` sont ignorées, et une fiche peut elle-même écrire la masse triée et la date de tri. La comparaison se réduit donc encore à « même espèce, même date » quand Y ne diffère de X que par ces colonnes. Démontré par N2 (deux onglets, X minimale) :
  - Y écrit `Masse triée (g)` en plus de l'espèce et de la date ;
  - X revalidée est conclue « enregistree » sous 264901 ;
  - le nombre de lots reste 31 ;
  - `photos/<id>` passe de Y à X.

  X n'est jamais écrite, et la photo de Y est détachée. Voir DS2-11.

### 2.4 DS2-07 : fermé

- `nettoyerNumeroLot` est exporté d'un seul endroit (`src/domaine/controles/numeroLotFiche.ts:24-27`). Le contrôle (`:32`) et `numerosReserves` (`src/domaine/controles/numerosReserves.ts:18`) l'utilisent tous les deux.
- Le numéro saisi nettoyé et `journal.numeroRetenu` sont réservés tous les deux, sans doublon (`:18-21`). Le store les passe aux deux appels (`receptionStore.ts:606`, `:668`).
- Les tests couvrent « 26 49 05 » et « 26.49-05 », les deux numéros N et M, le dédoublonnage, et le titre a été corrigé.
- **Effet de bord, Info :** voir DS2-12.

## 3. Régressions recherchées

**Une fiche réellement écrite peut-elle être jugée non écrite, puis réécrite en doublon ?** Non, pour aucun état que l'app peut atteindre. Le mode `'fiche'` ne peut se tromper que si une colonne de saisie non `completable` que la fiche n'a pas écrite devient non vide sur sa ligne. Trois invariants l'empêchent :
1. **La ligne écrite est vide à l'écriture.** La première ligne libre est celle qui suit la dernière ligne portant une valeur de saisie (`src/domaine/xlsx/ecritureV2.ts:22-43`). La lecture applique la même règle (`lectureV2.ts:183-194`), et une cellule vide est lue `null` (`schemasV2.ts:8-31`).
2. **Rien dans l'app ne complète une colonne non `completable`.** Le noyau d'écriture refuse toute complétion hors de `COLONNES_COMPLETABLES` (`ecritureV2.ts:91-95`). Les seules complétions viennent des gestes de tri, de clôture et d'annulation (`controlerTri.ts`, `controlerCloture.ts`, `controlerAnnulationCloture.ts`), et chacune exige une cellule vide. Les tests et les mouvements écrivent dans d'autres tableaux.
3. **Rien n'entre de l'extérieur après l'installation.**
   - Le secours refuse un export modifié (`src/domaine/base/signature.ts:46`).
   - Un retour de version ne restaure que des versions écrites par l'app.
   - Une mise à jour ne touche jamais à la base (`INSTALLATION.md:81-83`).

**Gestes réels :**
- La phase teste le tri, le test de germination et la clôture « Introuvable ».
- N3 ajoute la clôture « Éliminé » avec motif puis son annulation, et une fusion, côté source (`fusionneDans`) et côté destination (mouvement seul).
- Les trois fiches sont reprises « enregistree », sans absence ni collision.

**Ligne préformatée :** vérifiée sur la fixture mini-v2, avec des écritures réelles et une relecture par `lireClasseurV2` (N3). Le vrai classeur n'a pas été ouvert (`donnees/`), mais l'invariant 1 ne dépend pas de son contenu.

**Journal sans `valeursStock` :** la règle de l'identifiant seul vaut dans les deux modes, inchangée (`enregistrerFiche.ts:192`, N4). Aucun journal de ce type n'existe en production : v0.1.0 n'a jamais été installée, et v0.2.0 sera la première installation (`.arthemis/state.json:258`).

**Deux onglets :**
- Le cas de DS2-06 est fermé (R3).
- Il reste le sous-cas `completable` (N2, DS2-11).
- Dans un seul onglet, D-01 de 07.2 et D-03 de 07.3 l'empêchent (R1).

**Retouche hors app, test de la phase :** le test « retouche hors app » affirme qu'une fiche non conclue dont la ligne a été retouchée hors app n'est **pas** reprise, donc qu'elle serait réécrite. Si cette menace était réelle, la phase aurait ouvert là une voie de doublon. Elle ne l'est pas (invariant 3) : ce n'est donc pas une régression, mais cela montre que la raison donnée par D-02 amendée est incohérente (DS2-10).

## 4. Nouveaux défauts

### DS2-10 : D-02 amendée garde le mode `completion` contre une menace qui n'existe pas, et laisse ainsi un résidu de DS2-05 évitable

- **Gravité : Mineur.**
- **Conséquence :** une fiche enregistrée est perdue en silence. Sa photo est rattachée au lot d'une autre fiche, et elle n'est pas comptée dans `compterARevalider`.
- **Déclencheur :** il est plus étroit que DS2-05. Il faut les trois conditions de DS2-05, plus une fiche X presque vide et une fiche Y qui contient toutes ses valeurs.
- **Localisation :**
  - `src/base/enregistrerFiche.ts:177-183` (commentaire du résidu) ;
  - `:214-219` (`lotEnregistreAbsent` en mode `'completion'`).
- **Preuve :** sonde N1. On obtient `absentCompletion:false`, `collisionModeFiche:true` et `statutX:"enregistree"`, et `photos/<id de X>` va à Y.
- **Analyse :**
  - D-02 amendée justifie `'completion'` par une « retouche faite hors app » sur une colonne non écrite. Aucune voie ne la permet (§3, invariant 3).
  - Sur tous les états atteignables, `'fiche'` et `'completion'` ne diffèrent donc que dans ce résidu, où `'fiche'` a raison.
  - Inversement, la même retouche ferait réécrire en doublon une fiche non conclue, que la phase passe en mode `'fiche'`. La raison donnée ne vaut donc pas dans un cas sans valoir aussi dans l'autre.
- **Refactoring proposé (non appliqué), iso-fonctionnel sur tous les états atteignables hors résidu :**
  1. `lotEnregistreAbsent` appelle `lotEcritParLeJournal(lots, fiche.journal, 'fiche')`.
  2. Le paramètre `mode` de `lotEcritParLeJournal` disparaît : une seule règle, réellement.
  3. Le commentaire du résidu est retiré.
  4. Le test « retouche hors app » est réécrit : une fiche enregistrée retouchée hors app est alors « absente », ce qui est cohérent avec le traitement de la fiche non conclue.
  5. Test : N1 inversée (X « a_valider » avec `CODE_LOT_ABSENT_APRES_RETOUR`).

  Effort XS.

### DS2-11 : une fiche presque vide reste conclue sur le lot d'une autre quand celle-ci ne diffère que par des colonnes `completable`

- **Gravité : Mineur.** C'est un résidu de DS2-06, plus étroit que lui. Il faut :
  - deux onglets ;
  - une fiche X avec seulement l'espèce et la date, en échec ;
  - une fiche Y de même espèce et même date, avec seulement une masse triée et/ou une date de tri en plus, qui prend le numéro de X.
- **Localisation :**
  - `src/domaine/xlsx/ecritureRetrouvee.ts:52-53` (les colonnes `completable` sont ignorées même quand c'est une autre fiche, et non un geste, qui les a écrites) ;
  - `src/base/enregistrerFiche.ts:236-240` (`rattacherPhoto` écrase `photos/<identifiant>` sans regarder à quelle fiche il appartient).
- **Preuve :** sonde N2. On obtient `issueX2:"enregistree"`, `numeroX2:"264901"`, `lotsAvant:31` et `lotsApres:31` : X n'est pas écrite, et `photos/<id>` passe de Y à X.
- **Refactoring proposé (non appliqué) :** la ligne seule ne permet pas de distinguer une masse triée écrite par un tri d'une masse triée écrite par la fiche Y. Il faut une seconde preuve, qui existe déjà : le document `photos/<identifiant>`.
  - Dans `conclureEnregistree`, pour une reprise ou une revalidation, lire `photos/<identifiant>` avant de rattacher la photo.
  - S'il existe et désigne une autre fiche, ne pas conclure : traiter comme `journalEnCollision`, donc remettre à valider, ce qui donne un nouveau numéro.
  - Une vraie reprise de X trouve soit ce document absent, soit ce document pointant déjà vers X : iso-fonctionnel.
  - Test : N2 inversée. Effort S.
- **Autre voie :** chercher dans `reception/*` une autre fiche « enregistree » dont le journal porte le même identifiant. C'est plus coûteux.

### DS2-12 : le numéro du journal reste réservé après une correction du numéro saisi

- **Gravité : Info.** Ce compromis est voulu par D-03, sans perte de données.
- **Localisation :** `src/domaine/controles/numerosReserves.ts:18-21`.
- **Effet :**
  - Une fiche X en échec (journal N) dont l'utilisatrice corrige le numéro en M réserve N **et** M jusqu'à son écriture.
  - Une fiche Z dont le papier porte vraiment N est refusée avec « Le numéro N est déjà pris par une autre fiche en cours » (`numeroLotFiche.ts`, code `doublon`), alors qu'aucune fiche n'affiche N à l'écran.
  - L'action proposée, « Utiliser le numéro suivant », donne à Z un numéro qui n'est pas celui de sa fiche papier.
  - Une fois le lot de X écrit sous M, N reste un trou dans la semaine.
- **Proposition :** au choix,
  - ne réserver le numéro du journal que si le numéro saisi est vide ou égal au journal, ou si la fiche est en « enregistrement » : après un échec certain, le mode `'fiche'` suffit à ne pas conclure X sur le lot d'une autre ;
  - nommer dans le message la fiche qui réserve le numéro.

  Effort XS.

## 5. Conclusion

- **DS2-05 : fermé** pour le scénario du rapport. Le résidu accepté est réel et évitable (DS2-10).
- **DS2-07 : fermé.**
- **DS2-04 (deux règles) et DS2-06 : partiels**, Mineurs. Une seule fonction, mais deux modes qui divergent. Une fiche presque vide se conclut encore sur un lot qui ne diffère d'elle que par des colonnes `completable`.
- **Aucune régression.** Une fiche réellement écrite reste trouvée : gestes réels, ligne préformatée, journal ancien, deux onglets.
- **Nouveaux défauts :**
  - DS2-10 (Mineur, XS) et DS2-11 (Mineur, S), à corriger ensemble ou à porter au backlog 999.4 avec DS2-08 et DS2-09 ;
  - DS2-12 (Info).

**Zéro bloquant.** AUD-03 reste cochable sur la base de ce rapport.

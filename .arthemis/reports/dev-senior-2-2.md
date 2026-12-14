# Audit senior du cycle 2 : re-vérification ciblée après la phase 07.2

- **Rapport d'origine :** `.arthemis/reports/dev-senior-2-1.md` (DS2-01 Bloquant, DS2-02 Majeur, DS2-04 Mineur).
- **Périmètre :** branche `cycle/amelioration-tableau`, commits `849f4de..7db1997` (17 commits, 31 fichiers).
- **Mode :** lecture seule. Seul ce fichier a été créé dans le dépôt. Sondes et contre-sondes dans le scratchpad de session, jamais dans le dépôt. `publication/` n'a pas été régénéré.
- **Date :** 14/12/2026.

## 0. Verdict

| Finding | Verdict | En une ligne |
|---|---|---|
| DS2-01 (Bloquant) | **Fermé** | La sonde d'origine échoue pour les bonnes raisons. Y reçoit un autre numéro, X n'est plus conclue sur le lot de Y, la photo de Y reste à Y. Deux résidus, tous deux Mineurs (DS2-05, DS2-06). |
| DS2-02 (Majeur) | **Fermé côté code**, une action d'orchestrateur reste due | La garde existe, échoue aujourd'hui comme prévu et passerait au vert après `npm run publication`. La ligne de pré-vol promise par D-06 n'est pas encore dans `.arthemis/dod/cycle-2.md`. |
| DS2-04, cœur (Mineur) | **Partiel** | Les numéros réservés sont dans le domaine, et le rapprochement de la reprise passe par `ligneRelueConforme`. Mais `lotEnregistreAbsent` garde la règle de l'identifiant seul, ce qui laisse deux règles « écrit ou pas » et porte DS2-05. |

**Nouveaux défauts :** DS2-05 (Mineur), DS2-06 (Mineur), DS2-07 (Mineur), DS2-08 (Info), DS2-09 (Info).

**Conclusion : zéro bloquant.** Aucun Majeur nouveau non plus. AUD-03 (« dev-senior sans bloquant ») peut être coché sur la base de ce rapport.

## 1. Commandes lancées

| Commande | Résultat |
|---|---|
| `git log --oneline 849f4de..HEAD` | 17 commits, de `797c3a7` à `7db1997` |
| `npx vitest run --config <scratchpad>/sonde/vitest.sonde.config.ts journal-perime` (sonde d'origine, inchangée) | **2 échecs**, voir §2.1 |
| `npx vitest run --config <sonde> contre-verif` (contre-sonde, nouvelle, scratchpad) | 3 verts : D-01 bout à bout, puis deux résidus démontrés (§3) |
| `npx vitest run --config <sonde> empreinte` (sonde DS2-02, scratchpad) | 1 vert, voir §2.2 |
| `npx vitest run` sur les 7 fichiers de test touchés par la phase | 7 fichiers, 256 tests verts (`enregistrerFiche`, `receptionStore`, `numerosReserves`, `reception`, `EcranValidation`, `empreinte-publication`, `tests/publication`) |
| `npm run typecheck` | code 0 |
| `node scripts/verifier-publication.mjs` | code 1, « publication/A_PUBLIER.json ne porte pas d'empreinte des sources : relancez npm run publication sur le commit à livrer. » |

Sondes du scratchpad : `C:\Users\Tanguy\AppData\Local\Temp\claude\8ae09ffbba376597\f17c1693-f454-44f0-b75a-6fce98a17936\scratchpad\sonde\journal-perime.sonde.test.ts`, `...\sonde\contre-verif.sonde.test.ts`, `...\sonde\empreinte.sonde.test.ts`.

## 2. Findings d'origine

### 2.1 DS2-01 : fermé

**Sonde d'origine rejouée sans modification.** L'API n'a pas changé. Ses assertions décrivent le bug. Elles échouent toutes les deux, et pour la bonne raison.

1. **Échec certain** (panne sur `db.acquire base/verrou`). Sortie :
   `{"issueX2":"enregistree","statutDocX":"enregistree","lotsAvant":31,"lotsApres":32,"seqAvant":2,"seqApres":3,"photoDuLot":"Y"}`.
   L'échec porte sur `expected 32 to be 31` (`journal-perime.sonde.test.ts:106`). X est maintenant **écrite** : une ligne de plus, seq +1. Le document `photos/<identifiant de Y>` pointe toujours vers Y.
   La sonde passe `numerosFile: []`, donc elle contourne D-01. Y y prend encore le numéro N. C'est D-02 seul qui protège ici : X n'est pas conclue sur le lot de Y et repasse par le contrôle, qui lui donne un autre numéro.
2. **Issue inconnue** (panne sur `db.set base/pointeur`). Sortie : `{"variante":"issue_inconnue","statutX":"a_valider","lots":[400]}`.
   L'échec porte sur `expected 'a_valider' to be 'enregistree'` (`:151`). La reprise ne conclut plus X sur le lot de Y. X revient « à valider ».

**D-01 bout à bout** (contre-sonde, test 1). On passe `numerosReserves([X après échec, Y], Y.id)` à `enregistrerFiche` pour Y. Sortie : `{"n":"264901","numeroY":"264902","typeY":"enregistree"}`. **Y reçoit un autre numéro.**

**Lecture du correctif :**
- Le journal porte `valeursStock: controle.valeurs.stock` (`src/base/enregistrerFiche.ts:390`), et le schéma zod le valide (`src/base/reception.ts:130-134`, `:162`). Ce schéma correspond exactement au type `ValeurCellule` (`src/domaine/modele/types.ts:74-77`).
- `lotEcritParLeJournal` exige l'identifiant, puis `ligneRelueConforme('TabStock', lot, valeursStock, 'completion')` (`enregistrerFiche.ts:178-182`). Les deux chemins qui concluent une fiche passent par là :
  - la revalidation (`:301`) ;
  - la reprise, donc le démarrage, « Vérifier dans la base » et `reexaminerFiches` (`:531`).
- Le comparateur lit les lots par la même projection `lireTables` que la relecture d'écriture (`src/domaine/xlsx/lectureV2.ts:152`, `schemasV2.ts:8-31`). Une fiche réellement écrite ne peut donc pas passer pour une collision : sa ligne a déjà été relue avec `valeurRelueConforme` avant l'envoi.
- Aucun geste ne réécrit une cellule écrite par la fiche. Toutes les complétions exigent une cellule vide (`operation.ts:97-107`, `controlerAnnulationCloture.ts:75-79`). Le mode `completion` ne crée donc pas de faux « absent ».
- `numerosReserves` est appelé aux deux endroits du store : `controler` (`src/store/receptionStore.ts:607`) et `valider` (`:669`). L'écran et l'écriture voient donc le même numéro proposé (`EcranValidation.tsx:60-65`).
- Le contrôle `identifiant_existant` ne lit que les lots (`controlerReception.ts:251-257`). Les numéros réservés passent par `numerosFile` (`numeroLotFiche.ts:34`, `:104`). Ce sont deux protections distinctes, et elles sont cohérentes.

**Cas adverses demandés :**

| Cas | Résultat |
|---|---|
| `reexaminerFiches`, `lotEnregistreAbsent` | Résidu, voir **DS2-05**. L'identifiant seul y suffit encore pour garder une fiche « enregistree ». |
| Reprise au démarrage (`demarrer`, `receptionStore.ts:468`, `:475`) | Passe par `trouverLotDuJournal` : règle stricte. En cas de collision, la fiche revient « à valider » **sans message** ; seul « Vérifier dans la base » affiche `MESSAGE_NUMERO_PRIS` (voir DS2-08). Aucune perte. |
| Fiche « a_valider » au journal antérieur à `valeursStock` | Règle de l'identifiant seul (`:180`), testée (`enregistrerFiche.test.ts`, « journal sans valeursStock »). D-01 réserve quand même son numéro dans la file. Aucune fiche de ce type chez l'utilisatrice (v0.2.0 = première installation). **Info.** |
| X et X' en échec avec le même numéro réservé | Dans un onglet, impossible : X' voit le journal de X dans `numerosFile` et prend N+1. Dans deux onglets, c'est possible. Le premier revalidé ne trouve pas N et reçoit un nouveau numéro (`proposerNumeroLot` prend max+1, `numeroLot.ts:22-36`). Le second trouve le lot du premier : valeurs différentes, donc contrôle. Pas de perte, sauf avec une fiche clairsemée (**DS2-06**). |
| `numerosReserves` côté UI contre `identifiant_existant` | Cohérents (voir plus haut). Petit écart de forme sur le numéro saisi, voir **DS2-07**. |
| Fiche en `role="alert"` pour une collision | `EcranValidation.tsx:195-203` : le message est en alerte et la fiche redevient « à valider ». La revalidation écrit X sous un autre numéro (test de store `receptionStore.test.ts`, « Vérifier dans la base : identifiant du journal pris… »). Le message vit dans l'état du composant et se perd si l'on quitte l'écran, sans conséquence sur les données. |
| Mode `completion`, même lot écrit par une autre fiche | **Partiellement d'accord avec la phase.** Le cas n'exige pas des valeurs identiques. Il suffit que les valeurs écrites par X soient un **sous-ensemble** de celles de Y. Pour une fiche minimale, cela se réduit à « même espèce, même date » : on retrouve la règle du cycle 1. Démontré, voir **DS2-06**. Improbable sur une vraie fiche (masse brute, collecteur et site renseignés), d'où la gravité Mineur. |

**Tests de la phase :**
- `enregistrerFiche.test.ts` (5 nouveaux) : les deux scénarios de la sonde, inversés et complets. Ils vérifient le numéro de X, le compte de lots, le seq, `photos/<id Y>` qui reste à Y, `photos/<id X>` qui va à X, et le geste après écriture.
- `receptionStore.test.ts` (2 nouveaux) : X échoue, Y reçoit N+1, X revalidée prend un troisième numéro et chaque numéro n'a qu'un lot. L'autre test couvre « Vérifier dans la base » en collision.
- Ces tests couvrent bien le finding. Il leur manque un cas : une fiche **enregistrée** dont le lot a disparu, puis un numéro repris (DS2-05).

### 2.2 DS2-02 : fermé côté code, action d'orchestrateur due

- **Échoue aujourd'hui, comme attendu :** `node scripts/verifier-publication.mjs` sort en code 1 avec `MESSAGE_SANS_EMPREINTE`. `publication/A_PUBLIER.json` n'a que `note`, `app` et `spike_v1`, et son dernier commit reste `62547fc`.
- **Passerait au vert après `npm run publication`** (sonde `empreinte.sonde.test.ts`, sans lancer la publication) :
  - deux calculs successifs donnent la même empreinte (`811a8d1865e9…`, 190 fichiers) ;
  - un manifeste écrit comme le fait `publication.mjs:88` (empreinte calculée après le build), relu en JSON, donne `{"ok":true}`.
  - Le build n'écrit dans aucune entrée : `vite build` sort dans `dist/`, `verifier-dist.mjs` ne fait que lire, et `annexeDev` est en `apply: 'serve'` (`scripts/dev/annexeDev.ts:42`). L'empreinte calculée après le build est donc celle des sources.
- **Couverture des entrées de l'app : complète.** On a comparé ce que le build consomme réellement :
  - `index.html`, qui charge `/src/main.tsx` ;
  - `vite.config.ts`, qui importe `scripts/dev/annexeDev.ts`, lequel n'importe que `src/` ;
  - `package.json` et `package-lock.json` ;
  - `capabilities.json` ;
  - `tsconfig.json`, en trop mais sans danger.

  Pas de `public/`, pas de `.env*`, aucune variable `import.meta.env.VITE_*` dans `src/`. Tout est couvert (`scripts/empreinte-publication.mjs:7-18`). Une entrée en trop ne peut que donner un faux rouge.
- **Ce que la garde ne couvre pas** (voir **DS2-09**, Info) :
  - les sorties : `publication/app` n'est pas haché ;
  - l'option `--sans-build` ;
  - le spike v1.
- **Action due, hors code :** D-06 confie à l'orchestrateur la ligne de pré-vol « `npm run verifier-publication` vert sur le commit tagué ». Elle n'est pas encore dans `.arthemis/dod/cycle-2.md` (PUB-01 à PUB-05, lignes 76-80). La garde ne protège rien tant que personne ne la lance. Ajouter cette ligne avant CLOTURE_MILESTONE est la condition pour que DS2-02 reste fermé.

### 2.3 DS2-04 (cœur) : partiel

- **Fait :**
  - `numerosReserves` est pur, dans `src/domaine/controles/numerosReserves.ts`, utilisé par les deux appels du store, et la duplication MAINT-004 est retirée ;
  - `lotDuJournal` est complété par `ligneRelueConforme`, le comparateur unique du domaine (`enregistrerFiche.ts:178-182`).
- **Reste :**
  - `lotEnregistreAbsent` (`:199-208`) garde la règle de l'identifiant seul. Il sert à `reexaminerFiches` (`:581`), au compte des « restées » (`receptionStore.ts:399-404`) et à `compterARevalider` (`:790`). La justification en commentaire (`:197`, « un lot complété depuis par un geste reste présent ») ne tient pas : le mode `completion` tolère déjà les gestes, puisqu'aucun geste ne réécrit une cellule de la fiche. Il reste donc deux règles « écrit ou pas » pour la réception, et c'est par cette porte que passe DS2-05.
  - La règle de rapprochement vit encore dans `src/base/`, pas dans le domaine (le comparateur, lui, y est). L'en-tête de `enregistrerFiche.ts` n'est pas réduit : il est renvoyé au backlog 999.4, ce qui est acceptable.

## 3. Nouveaux défauts

### DS2-05 : une fiche « enregistree » dont le lot a disparu après un retour de version peut être masquée par la fiche suivante, qui reprend son numéro

- **Gravité : Mineur.** Il faut trois conditions :
  1. un retour à une version antérieure au lot de X, geste volontaire et confirmé ;
  2. un réexamen qui n'aboutit pas avant la validation suivante : relecture ratée après le retour (`baseStore.ts:213`, puis `marquerARelire`), ou écriture db ratée pendant le réexamen (`receptionStore.ts:405`) ;
  3. une fiche de la même semaine validée juste après.

  Ce défaut est antérieur à 07.2 : c'est le même mécanisme que DS2-01, sur le seul chemin resté à l'identifiant seul.
- **Localisation :**
  - `src/base/enregistrerFiche.ts:199-208` (`lotEnregistreAbsent`, identifiant seul) ;
  - `:580-586` (`reexaminerFiches`) ;
  - `src/store/receptionStore.ts:399-408` (le réexamen retenté juge « aucune restée » et marque la version traitée) ;
  - `src/domaine/controles/numerosReserves.ts:14` (une fiche « enregistree » ne réserve rien).
- **Preuve par test** (contre-sonde, test 2, au niveau des fonctions) :
  - X est écrite (264901) ;
  - `depot.restaurer(mini)` est appelé : `lotEnregistreAbsent(X)` vaut `true` ;
  - `numerosReserves([X])` vaut `[]`, donc Y prend 264901 ;
  - `reexaminerFiches([X])` laisse ensuite **X « enregistree »** alors que `journalEnCollision` vaut `true`.

  Sortie : `{"absentApresRetour":true,"reserves":[],"numeroY":"264901","statutX":"enregistree","lotsN":["Fiche Y"],"collision":true}`.
- **Chemin dans le store** :
  - `valider` prend le verrou avant `assurerBaseAJour` (`receptionStore.ts:643`, `:649`). Le réexamen déclenché par la relecture sort donc sur `ecritureEnCours !== null` (`:359`) : Y s'écrit avant lui.
  - Le réexamen suivant voit le lot de Y sous l'identifiant de X et conclut qu'il ne reste rien à revalider. X est alors perdue en silence : elle n'apparaît plus dans `compterARevalider`, et la photo de X sous `photos/<id>` est remplacée par celle de Y.
- **Refactoring proposé (non appliqué), iso-fonctionnel hors de ce cas :**
  1. Dans `lotEnregistreAbsent`, utiliser `lotEcritParLeJournal` quand `valeursStock` est présent. Le mode `completion` tolère déjà les gestes.
  2. Ou bien, dans `numerosReserves`, réserver aussi le numéro d'une fiche « enregistree » dont le lot est absent. Cela demande les lots en entrée.
  3. Test : `reexaminerFiches` sur une base où l'identifiant de X porte le lot de Y. Attendu : X « a_valider » avec `CODE_LOT_ABSENT_APRES_RETOUR`.

  Effort S.

### DS2-06 : en mode `completion`, une fiche clairsemée est conclue sur le lot d'une autre fiche qui a pris son numéro dans un autre onglet

- **Gravité : Mineur.** Démontré, mais il faut deux conditions :
  - deux onglets, ce qui est précisément le déclencheur `verrou_occupe` de DS2-01 ;
  - une fiche X dont tous les champs renseignés sont égaux à ceux de Y.

  Dans un seul onglet, D-01 l'empêche.
- **Mécanisme :**
  - `valeursStock` ne contient que les colonnes non vides de X.
  - Le contrôle n'exige que l'espèce et la date (`controlerReception.ts:61`, `:138`).
  - L'identifiant v2 contient déjà le code d'espèce.
  - Pour une fiche minimale, la comparaison stricte se réduit donc à « même date de réception ». Or les fiches d'un même lot de collecte ont souvent la même date.
  - En pratique, il faut aussi que collecteur, commune, site, client, masses, sacs, lieu et remarques soient tous absents chez X ou égaux à ceux de Y.
- **Preuve par test** (contre-sonde, test 3) :
  - X minimale (espèce, date) échoue ; son journal porte `["Date de réception","Numéro de lot","Espèce","Identifiant"]` ;
  - Y complète, sans réservation, prend 264901 ;
  - X revalidée : `{"issueX2":"enregistree","numeroX2":"264901","lotsAvant":31,"lotsApres":31}`. X n'est pas écrite et sa photo remplace celle de Y.
- **Avis sur la décision de la phase** : le choix de `completion` plutôt que `ajout` est juste, car `ajout` donnerait de faux « absents » après un tri ou une clôture, donc des doublons. Le raisonnement « il faut les mêmes valeurs » est en revanche trop optimiste : il suffit d'un sous-ensemble.
- **Refactoring proposé (non appliqué)** : un mode intermédiaire. En plus des colonnes écrites, exiger vides les colonnes de saisie que la fiche pouvait écrire et qu'aucun geste n'écrit : commune, site, client, second client, collecteur, masse brute, sacs, lieu de stockage, remarques. On écarte seulement `masseTriee`, `dateTri` et les colonnes de clôture. Test : la contre-sonde 3, inversée. Effort S.

### DS2-07 : `numerosReserves` ne normalise pas le numéro saisi comme le contrôle, et ne réserve jamais les deux numéros d'une fiche

- **Gravité : Mineur.** Antérieur à 07.2 pour la forme, et sans perte grâce à D-02 ; au pire, un refus « doublon » à la validation.
- **Localisation :**
  - `src/domaine/controles/numerosReserves.ts:15-17` : `trim()` seulement. De plus, le numéro saisi **remplace** celui du journal au lieu de s'y ajouter.
  - `src/domaine/controles/numeroLotFiche.ts:28` : le contrôle compare `nettoye`, sans espaces, points ni tirets.
  - `numeroLot.ts:13-14` : `proposerNumeroLot` ignore un numéro non analysable.
- **Effets :**
  - Un numéro saisi « 26 49 05 » ne réserve rien : il n'est pas reconnu par `proposerNumeroLot`, et `includes` ne le retrouve pas.
  - Une fiche avec journal N et un numéro saisi M ne réserve que M. N peut alors être repris par une autre fiche : sans perte (D-02), mais avec une revalidation de plus.
  - Le test unitaire s'intitule « le numéro saisi, nettoyé, passe avant le journal » alors que le numéro n'est que rogné (`numerosReserves.test.ts`).
- **Refactoring proposé :** réserver le numéro saisi nettoyé (même expression que `numeroLotFiche.ts:28`) **et** le numéro du journal. Effort XS.

### DS2-08 : collision détectée au démarrage ou au réexamen, la fiche revient « à valider » sans explication

- **Gravité : Info.** Aucune perte : la revalidation donne un nouveau numéro. Seul « Vérifier dans la base » affiche `MESSAGE_NUMERO_PRIS` (`receptionStore.ts:760-765`).
- **Localisation :** `reprendreFiches` (`enregistrerFiche.ts:539-542`) ne pose aucun `erreurLecture`. Le retour de version, lui, en pose un (`CODE_LOT_ABSENT_APRES_RETOUR`).
- **Proposition :** poser un code `numero_pris` dans `erreurLecture` quand `journalEnCollision` est vrai, et l'afficher comme `lotRetire` (`EcranValidation.tsx:129`).

### DS2-09 : la garde de publication relie le manifeste aux sources, pas le bundle au manifeste

- **Gravité : Info.** Le pré-vol prévu (`npm run publication` sans option, puis `npm run verifier-publication`) couvre le cas nominal.
- **Ce qui échappe :**
  1. `npm run publication --sans-build` sur un `dist/` périmé écrit l'empreinte des sources actuelles : faux vert. C'est documenté en commentaire seulement (`scripts/publication.mjs:5`).
  2. Un `publication/app` remplacé ou modifié à la main, avec un `A_PUBLIER.json` conservé, reste vert : `verdictPublication` ne regarde pas `app` (démontré, sonde `empreinte`, second verdict `ok: true`).
  3. Le spike v1 (`spike/**`, `vite.spike.config.ts`) n'est pas couvert. Il est publié lui aussi, mais avec des données factices.
- **Proposition :** écrire aussi dans `A_PUBLIER.json` un sha256 de chaque fichier de `publication/app`, le vérifier dans `verifier-publication`, et faire refuser `--sans-build` quand `dist/` est plus ancien que la plus récente des entrées. Effort S.

## 4. Conclusion

- **DS2-01 : fermé.** Le scénario du rapport ne se reproduit plus, ni par la revalidation, ni par la reprise.
- **DS2-02 : fermé côté code.** Il reste une condition d'orchestration : ajouter la ligne de pré-vol à la DoD du cycle 2 et régénérer `publication/` sur le commit tagué.
- **DS2-04 : partiel**, Mineur. `lotEnregistreAbsent` reste à l'identifiant seul.
- **Nouveaux défauts :**
  - Mineurs : DS2-05, DS2-06, DS2-07, à porter au backlog 999.4 ou à corriger d'un coup. DS2-05 et DS2-06 se ferment par la même idée : une seule règle stricte de rapprochement pour toute la réception.
  - Infos : DS2-08, DS2-09.

**Zéro bloquant.**

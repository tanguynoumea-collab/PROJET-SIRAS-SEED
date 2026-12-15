# Audit senior du cycle 2 : re-vérification ciblée après la phase 07.4

- **Rapport d'origine :** `.arthemis/reports/dev-senior-2-3.md` (DS2-10 et DS2-11, Mineurs ; DS2-04 volet « deux règles » et DS2-06 restés partiels).
- **Périmètre :** branche `cycle/amelioration-tableau`, commits `3b8c319..8b64dcc` (13 commits ; code touché : `src/base/enregistrerFiche.ts`, `src/base/reception.ts` et leurs tests, `src/store/receptionStore.test.ts`).
- **Décisions lues :** `.planning/phases/07.4-rapprochement-sans-mode-et-preuve-par-la-photo/07.4-CONTEXT.md` (D-01 à D-04), SUMMARY 01 et 02, VERIFICATION (dont les deux « limites connues »).
- **Mode :** lecture seule. Seul ce fichier a été créé dans le dépôt. Sondes dans le scratchpad de session, jamais dans le dépôt. Rien lu sous `donnees/`. Ni serveur de dev, ni `npm ci`, ni `npm run publication`. Rien n'a été commité.
- **Date :** 15/12/2026.

## 0. Verdict

| Finding | Verdict | En une ligne |
|---|---|---|
| DS2-10 (Mineur) | **Fermé** | Une seule règle, sans mode. N1 rejouée telle quelle : `absentCompletion:true`, X « a_valider », photo de Y intacte. |
| DS2-11 (Mineur) | **Partiel** | Le scénario du rapport est fermé (N2 rejouée : X écrite sous 264902, 31 → 32 lots, photo de Y intacte). Mais la preuve par la photo n'existe qu'**après** l'écriture du lot : si la photo de Y n'est pas encore rattachée, X est encore conclue sur le lot de Y, et désormais Y est ensuite **réécrite en doublon** (M1). Voir DS2-13. |
| DS2-04, volet « deux règles » (Mineur) | **Fermé** pour le rapprochement de ligne | `lotEcritParLeJournal(lots, journal)` n'a plus de mode. Un nouveau dédoublement apparaît à l'étage au-dessus : la preuve par la photo ne vaut que dans les chemins asynchrones (DS2-14, Info). |
| DS2-06 (Mineur) | **Partiel** (inchangé) | Résidu plus étroit qu'en 2-3, mais il reste deux voies : Y saisie à la main (limite (a), M3) et Y dont la photo n'est pas encore rattachée (non déclarée, M1). |

**Régression trouvée :** une. Une fiche réellement écrite (Y) peut être remise « à valider » par la photo qu'une autre fiche (X) a posée à tort, puis réécrite en doublon (M1, DS2-13). Avant 07.4, Y était conclue normalement (témoin sur le code `a47a469`).

**Nouveaux défauts :** DS2-13 (Mineur, régression), DS2-14 (Info).

**Conclusion : zéro bloquant**, zéro Majeur.

## 1. Commandes lancées

| Commande | Résultat |
|---|---|
| `git log --oneline 3b8c319^..8b64dcc` puis `git diff 3b8c319^..8b64dcc -- src` | 13 commits ; 5 fichiers de `src/`, +343 / −46 |
| `npx vitest run --config <scratchpad>/sonde/vitest.sonde.config.ts contre-verif-2-3` (sonde de 2-3, **inchangée**) | 6 verts ; 6 nouvelles lignes dans `resultats-2-3.jsonl` (l'ancien contenu est copié dans `resultats-2-3.avant-07.4.jsonl`) |
| `npx vitest run --config <sonde> contre-verif-2-4` (contre-sondes nouvelles M1 à M4, scratchpad) | 5 verts ; résultats dans `resultats-2-4.jsonl` |
| `npx vitest run --config <sonde> temoin-avant-07.4 -t M1` (M1 rejouée sur le code d'avant la phase, `git archive a47a469` extrait dans le scratchpad) | 2 verts ; résultats dans `resultats-2-4-ancien.jsonl` |
| `npm run typecheck` | code 0 |
| `npx vitest run src/base/reception.test.ts src/store/receptionStore.test.ts` | 2 fichiers, 126 tests verts |
| `npx vitest run src/base/enregistrerFiche.test.ts` | 1 fichier, 77 tests verts (296 s) |

L'API n'a changé que par l'ajout de `DepotReception.lireRattachementPhoto` : la sonde de 2-3 tourne telle quelle. Aucun processus vitest ne reste actif à la fin (vérifié par `Get-CimInstance Win32_Process`).

Fichiers du scratchpad :
- `C:\Users\Tanguy\AppData\Local\Temp\claude\8ae09ffbba376597\f17c1693-f454-44f0-b75a-6fce98a17936\scratchpad\sonde\contre-verif-2-3.sonde.test.ts` (de 2-3, inchangée)
- `C:\Users\Tanguy\AppData\Local\Temp\claude\8ae09ffbba376597\f17c1693-f454-44f0-b75a-6fce98a17936\scratchpad\sonde\contre-verif-2-4.sonde.test.ts` (nouvelle)
- `C:\Users\Tanguy\AppData\Local\Temp\claude\8ae09ffbba376597\f17c1693-f454-44f0-b75a-6fce98a17936\scratchpad\sonde\temoin-avant-07.4.sonde.test.ts` (copie de la précédente pointée sur l'ancien code)
- `C:\Users\Tanguy\AppData\Local\Temp\claude\8ae09ffbba376597\f17c1693-f454-44f0-b75a-6fce98a17936\scratchpad\ancien-07.3\` (code `a47a469`, `node_modules` en jonction)
- résultats : `resultats-2-3.jsonl`, `resultats-2-4.jsonl`, `resultats-2-4-ancien.jsonl` dans le dossier `sonde`.

Sorties des sondes de 2-3 rejouées après 07.4 :

| Sonde | Avant 07.4 (2-3) | Après 07.4 |
|---|---|---|
| R1 | `numeroY:"264902"` | identique |
| R3 | X sous 264902, 31 → 32 lots, photo à Y | identique |
| N1 | `absentCompletion:false`, `statutX:"enregistree"`, photo à Y | `absentCompletion:true`, `collisionModeFiche:true`, `statutX:"a_valider"`, photo à Y |
| N2 | `issueX2:"enregistree"`, `numeroX2:"264901"`, 31 → 31, photo passée à X | `issueX2:"enregistree"`, `numeroX2:"264902"`, 31 → 32, photo restée à Y |
| N3 (gestes réels, reprise de A, B, C) | `enregistree`, ni absence ni collision | identique |
| N4 (journal sans `valeursStock`) | `enregistree` | identique |

Sorties des contre-sondes nouvelles :

| Sonde | Scénario | Sortie |
|---|---|---|
| M1 | X presque vide en échec (N) ; onglet B : Y = X + masse triée prend N, lot écrit, **rattachement de sa photo en panne** (Y reste « enregistrement ») ; X revalidée ; reprise de Y ; Y revalidée | `issueX2:"enregistree"`, `numeroX2:"264901"`, `photoApresX:"X"`, `repriseY:"a_valider"`, `issueY2:"enregistree"`, `numeroY2:"264902"`, lots 31 → 32, **`lotsGTA400:2`** |
| M1 témoin, code d'avant 07.4 | même scénario | `repriseY:"enregistree"`, revalidation de Y `deja_traitee`, lots 31, `lotsGTA400:1` |
| M1bis | même scénario sans la panne de photo | `issueX2:"enregistree"`, `numeroX2:"264902"` (X écrite, DS2-11 fermé) |
| M2 | limite (b) : X enregistrée presque vide, retour de version, Y = X + masse triée prend N avant le réexamen | `reserves:[]`, `absentApresY:false`, `statutXApresReexamen:"enregistree"`, photo à Y, `lectureSeuleDetecterait:true` |
| M3 | limite (a) : Y saisie à la main (sans photo) = X + masse triée | `issueX2:"enregistree"`, `numeroX2:"264901"`, 31 → 31, photo posée par X, `listeDetecterait:true` |
| M4 | lecture de `photos/` toujours servie par le cache | reprise ×2 : `enregistrement` ; revalidation : `injoignable` ; réseau revenu : `enregistree` ; lots inchangés |

## 2. Findings d'origine

### 2.1 DS2-10 : fermé

- `lotEcritParLeJournal(lots, journal)` n'a plus de paramètre de mode et appelle `ligneRelueConforme(..., 'fiche')` (`src/base/enregistrerFiche.ts:184-188`). Les quatre usages passent par elle : `journalEnCollision` (`:191-195`), `trouverLotDuJournal` (`:197-199`), `lotEnregistreAbsent` (`:208-214`).
- Il ne reste aucun `'completion'` dans `enregistrerFiche.ts` hors commentaires (grep). `ligneRelueConforme` garde ses trois modes pour `ecritureRetrouvee` (`src/domaine/xlsx/ecritureRetrouvee.ts:67`, `:78`), qui n'est pas touché.
- **Sonde N1, inchangée :** `absentCompletion:true`, X « a_valider », photo de Y intacte. Le test de la phase (« 07.4 D-01 ») vérifie en plus `CODE_LOT_ABSENT_APRES_RETOUR` et le document ; `receptionStore.test.ts` vérifie que `compterARevalider` compte la fiche.
- Le test « retouche hors app » est réécrit de façon cohérente : fiche non conclue pas reprise, fiche enregistrée absente.
- **Iso-fonctionnel :** N3 (tri, clôture « Éliminé », annulation, fusion source et destination) et N4 (journal sans `valeursStock`) donnent les mêmes sorties qu'en 2-3. Les invariants de 2-3 §3 tiennent toujours : rien dans l'app ne remplit une colonne de saisie non `completable` après l'écriture.

### 2.2 DS2-04, volet « deux règles » : fermé pour le rapprochement de ligne

- Une seule fonction, sans mode, pour toutes les fiches, conclues ou non. Les deux modes ne peuvent plus répondre différemment sur la ligne.
- **Mais** la décision « cette fiche est-elle écrite ? » repose maintenant sur deux étages, la ligne puis la photo, et le second n'est appliqué que dans les chemins asynchrones (reprise et revalidation). `journalEnCollision` et `lotEnregistreAbsent` restent sur la ligne seule. Le module peut donc encore dire « pas de collision » (`journalEnCollision` faux, test N2 de la phase, `enregistrerFiche.test.ts`, aide `xEnEchecPuisY`) tout en remettant la fiche à valider pour collision. C'est la source des deux « limites connues » et du message manquant de « Vérifier dans la base ». Voir DS2-14.

### 2.3 DS2-11 : partiel

**Ce qui est fait :**
- `preuveParLaPhoto` (`enregistrerFiche.ts:235-247`) lit `photos/<segmentLot(clé)>` par `lireRattachementPhoto` (`src/base/reception.ts:356-364`), hors cache, et rend `libre`, `autre_fiche` ou `panne`.
- Elle est appliquée avant de conclure en revalidation (`enregistrerFiche.ts:336-355`) et en reprise (`:574-582`), donc au démarrage, à « Vérifier dans la base » et au réexamen.
- **Clé de lecture :** `clePhoto(journal)` = `identifiant ?? numeroRetenu` (`:217-219`), la même que le rattachement en reprise (`:263`). Le chemin d'écriture normal rattache sous `controle.identifiant` (`:519`), qui est aussi `journal.identifiant` (`:430`). Les deux passent par `segmentLot`. Concordant.
- **Document ancien sans `ficheId`, ou posé par la fiche elle-même lors d'une tentative précédente :** `libre`, donc conclusion (tests iso-fonctionnels de la phase ; N3 rejouée).
- **Lecture qui rejette :** jamais de conclusion. En reprise, la fiche reste « enregistrement » ; en revalidation, refus `injoignable`. Elle n'est **pas** bloquée indéfiniment : dès qu'une lecture confirmée revient, la reprise conclut (M4). C'est le même contrat que `lireHorsCache`.
- **Ordre des étapes :**
  - en revalidation : base confirmée (`:335`), lot trouvé, `documentDejaTraite` (`:338-339`), **puis** la photo (`:341`). Sur `autre_fiche`, la fiche passe au contrôle, et `documentDejaTraite` est relu avant le journal d'intention. Correct ;
  - en reprise : la photo est lue avant la garde de fraîcheur. Sur `autre_fiche`, `lot = undefined` puis la garde s'applique (`base.confirmee && base.seq >= journal.seqAvant`) : une base non confirmée ne remet rien à valider. Correct.
- **N2 rejouée :** X écrite sous 264902, 31 → 32 lots, photo de Y intacte (M1bis aussi).

**Ce qui reste :**
- La photo est écrite **après** le lot (étape 6, `:516-531`). Tant qu'elle n'est pas rattachée, son absence vaut `libre`. Si le rattachement de la photo de Y échoue, Y reste « enregistrement » sans document `photos/`, et X presque vide est encore conclue sur le lot de Y (M1). Ce cas n'est pas dans les limites déclarées.
- Pire, X pose alors **sa** photo sur le lot de Y. Quand Y est reprise, la photo désigne X : Y revient « à valider » sans message, et sa revalidation l'écrit une seconde fois (M1, `lotsGTA400:2`). Voir DS2-13.
- Limite (a), Y saisie à la main : démontrée (M3), voir §3.

### 2.4 DS2-06 : partiel (inchangé)

Le scénario du rapport d'origine est fermé depuis 07.3. Le résidu se réduit à X presque vide face à une Y qui ne diffère d'elle que par des colonnes `completable` **et** qui n'a pas de document `photos/` au moment où X est revalidée : Y saisie à la main (M3), ou Y dont la photo n'est pas encore rattachée (M1). Toujours deux onglets, toujours une X en échec.

## 3. Les deux limites connues déclarées

### (a) Fiche Y saisie à la main, sans photo

- **Réelle :** M3. X est conclue sous 264901, 31 → 31 lots, et c'est X qui pose le document `photos/` du lot de Y.
- **Étroite :** il faut deux onglets, une X presque vide en échec, une Y saisie à la main (« Saisir à la main », `src/ui/reception/EcranReception.tsx:80`, `src/store/receptionStore.ts:570`) de même espèce et même date, qui ne diffère que par la masse triée ou la date de tri.
- **Fermable sans écrire dans `db` :** oui. Le journal d'intention est écrit **avant** le lot (`enregistrerFiche.ts:421-437`), contrairement à la photo. Une lecture des fiches (`reception.lister()`, ou la liste que le store a déjà en mémoire) trouve une autre fiche « enregistrement » ou « enregistree » dont `journal.identifiant` a la même `cleIdentifiant` (M3 : `listeDetecterait:true`). Cette preuve couvre aussi M1, puisque Y est « enregistrement » avec son journal au moment où X est revalidée. Deux précautions : lire hors cache (une liste périmée ne doit pas inventer une collision sur le vrai lot d'une fiche), et `menage` efface les fiches enregistrées après 30 jours (la photo reste alors la seconde preuve). Effort S à M.

### (b) `lotEnregistreAbsent` synchrone, sans lecture de la photo

- **Réelle :** M2. X reste « enregistree » après le réexamen, et la photo du lot est à Y.
- **Étroite :** il faut qu'Y prenne N **avant** le réexamen. Dans un seul onglet, le réexamen suit le retour de version et remet X à valider tout de suite (`absentAvantY:true`). Il faut donc un réexamen raté et retenté plus tard, ou deux onglets. Une X « enregistree » ne réserve pas son numéro (`reserves:[]`).
- **Fermable sans écrire dans `db` :** oui, simplement. `reexaminerFiches` est déjà asynchrone et a le dépôt de réception (`enregistrerFiche.ts:620-660`). Pour une fiche « enregistree » dont le lot est retrouvé par la ligne, appeler `preuveParLaPhoto` : `autre_fiche` vaut absent, `panne` laisse la fiche telle quelle (M2 : `lectureSeuleDetecterait:true`). C'est une lecture par fiche enregistrée de moins de 30 jours, quelques dizaines au plus.
  - `compterARevalider` reste synchrone : c'est un compte affiché dans la confirmation d'un retour de version (`src/ui/reglages/VersionsBase.tsx:47`), calculé sur les lots de la version **cible**, alors que les documents `photos/` décrivent l'état courant. Il peut rester une approximation sans conséquence.
  - Les « restées » du store (`receptionStore.ts:398-403`) devraient recevoir l'information, par exemple un ensemble d'identifiants renvoyé par `reexaminerFiches`, pour que l'échec d'écriture d'une remise par la photo soit retenté.
  - Effort XS à S.

## 4. Nouveaux défauts

### DS2-13 : la photo posée à tort par une fiche fait réécrire en doublon la fiche qui a réellement écrit le lot

- **Gravité : Mineur.** C'est une régression : une fiche réellement écrite est réécrite en doublon, ce que 04.2 D-03 interdit (« une fiche à journal dont le lot est déjà en base n'est jamais réécrite »). Le déclencheur est très étroit. Il faut :
  - deux onglets ;
  - une X presque vide en échec ;
  - une Y de même espèce et même date, qui ne diffère que par des colonnes `completable` et prend le numéro de X ;
  - **le rattachement de la photo de Y en échec** (étape 6), ou X revalidée dans la fenêtre entre l'écriture du lot de Y et ce rattachement.
- **Localisation :**
  - `src/base/enregistrerFiche.ts:246` : l'absence de document vaut `libre`, alors que le document n'est posé qu'après le lot (`:516-531`) ;
  - `:263` : `conclureEnregistree` écrase `photos/<clé>` au nom de la fiche qui conclut, quelle qu'elle soit ;
  - `:581` : en reprise, `autre_fiche` remet à valider une fiche « enregistrement » dont le lot est en base et lui est conforme ;
  - `:354` : en revalidation, `autre_fiche` envoie au contrôle une fiche dont le lot est en base, qui reçoit un autre numéro et est réécrite.
- **Preuve :** sonde M1. Après 07.4 : `repriseY:"a_valider"`, puis `issueY2:"enregistree"` sous 264902, `lotsGTA400:2` ; X n'est jamais écrite. Témoin sur le code d'avant la phase (`a47a469`) : `repriseY:"enregistree"`, `lotsGTA400:1`. La phase transforme donc une erreur (X conclue à tort, le DS2-11 d'origine) en deux (X conclue à tort et Y en doublon). Aucun test de la phase ne couvre une Y sans document `photos/` au moment de la revalidation de X.
- **Refactoring proposé (non appliqué), deux volets :**
  1. **Départage par la ligne, sans lecture nouvelle (XS).** Sur `autre_fiche`, avant de conclure à une collision, regarder si la ligne porte **exactement** les valeurs de cette fiche : `ligneRelueConforme('TabStock', lot, journal.valeursStock, 'ajout')`, colonnes `completable` comprises. Si oui, cette fiche explique toute la ligne : elle en est l'auteure, la photo a été posée à tort. On conclut et on re-rattache la photo. Sinon (la ligne porte des colonnes `completable` que la fiche n'a pas écrites), c'est la collision de DS2-11. Dans M1, Y est conforme en mode `'ajout'` et X ne l'est pas. Deux fiches seraient toutes deux conformes seulement si elles portaient exactement les mêmes valeurs, donc le même lot. À appliquer au moins à la reprise (fiche « enregistrement », qui a réellement tenté cette écriture). Test : M1 inversée (`lotsGTA400:1`, Y « enregistree », photo de Y à Y).
  2. **Empêcher X de conclure à la source.** Soit par la preuve par le journal (§3 (a)), qui existe avant le lot. Soit, en revalidation seulement (fiche « a_valider », donc échec certain ou lot trouvé absent), en exigeant une preuve **positive** quand la ligne porte des colonnes `completable` que la fiche n'a pas écrites : un document `photos/` à son nom. Un document absent ne suffit plus. Le cas légitime (X écrite, triée, retour de version, puis version restaurée) garde son document `photos/` à son nom, sauf pour une fiche sans photo. Effort S.

### DS2-14 : la seconde preuve ne vaut que dans deux des quatre points de décision

- **Gravité : Info.**
- **Localisation :** `enregistrerFiche.ts:191-195` (`journalEnCollision`) et `:208-214` (`lotEnregistreAbsent`), synchrones et fondés sur la ligne seule. `preuveParLaPhoto` n'est appelée que dans `enregistrerFiche` et `reprendreFiches`.
- **Effets :**
  - la limite (b) (§3) ;
  - « Vérifier dans la base » rend une fiche « à valider » sans `MESSAGE_NUMERO_PRIS` quand la collision vient de la photo seule (`receptionStore.ts:759-764`). La phase le signale elle-même et le renvoie à DS2-08 ;
  - le module redevient capable de deux réponses pour un même état : `journalEnCollision` faux, mais la reprise conclut à une collision.
- **Proposition :** un seul prédicat asynchrone « lot de cette fiche ? » (ligne, puis photo ou journal), qui rend `ecrit | absent | collision | panne`. `reprendreFiches`, `enregistrerFiche` et `reexaminerFiches` l'utilisent ; « Vérifier dans la base » reçoit `collision` pour afficher le message ; `compterARevalider` garde la ligne seule, en approximation documentée. Effort S, à grouper avec DS2-13 et DS2-08.

## 5. Conclusion

- **DS2-10 : fermé.** Une seule règle, sans mode ; N1 inversée ; iso-fonctionnel sur les gestes réels et le journal ancien.
- **DS2-04, volet « deux règles » : fermé** pour le rapprochement de ligne. Le dédoublement réapparaît entre chemins synchrones et asynchrones (DS2-14, Info).
- **DS2-11 et DS2-06 : partiels.** Le scénario des rapports est fermé, mais la preuve par la photo arrive après le lot. Il reste Y saisie à la main (limite (a)) et Y dont la photo n'est pas encore rattachée (non déclarée).
- **Les deux limites déclarées sont réelles et étroites, et toutes deux fermables sans écrire dans `db` :**
  - (b) par un appel à `preuveParLaPhoto` dans `reexaminerFiches` (XS à S) ;
  - (a) par une lecture des journaux des autres fiches, qui couvre aussi M1 (S à M).
- **Une régression, DS2-13 (Mineur) :** une Y réellement écrite peut être réécrite en doublon après qu'une X a posé sa photo sur son lot. Le déclencheur est très étroit : deux onglets, une X presque vide en échec, une Y qui ne diffère que par des colonnes complétables, et le rattachement de la photo de Y en échec. Le correctif minimal (départage en mode `'ajout'`) est XS et sans lecture nouvelle.

**Zéro bloquant.** AUD-03 reste cochable sur la base de ce rapport. DS2-13 mérite d'être corrigé avant la publication de v0.2.0, ou porté explicitement au backlog 999.4 avec DS2-14, DS2-08 et DS2-12.

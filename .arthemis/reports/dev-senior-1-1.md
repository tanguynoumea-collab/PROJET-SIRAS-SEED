# Audit développeur senior : SIRAS Seed, cycle 1, passe 1

| Rubrique | Valeur |
|---|---|
| Date | 2026-12-08 |
| Commit audité | `61e29a8` (arbre propre) |
| Périmètre | les 5 points de `AUDIT_POINTS.md`, et seulement eux |
| Méthode | skill dev-senior : carte d'identité, rétro-ingénierie (couches et flux), puis diagnostic. Lecture seule, aucun fichier du code modifié |
| Vérité-terrain | `npm test` : 79 fichiers, 840 tests verts. `npm run typecheck` : propre. Aucun outil de clones ni de complexité relancé (jscpd et la complexité sont dans l'audit council du même jour) |
| Exclusions | dossier `donnees/` ni lu, ni listé, ni cité. Audit `audits/saas-council-2026-12-08.md` pris comme acquis : aucun finding fermé et re-vérifié n'est re-signalé |

## 1. Carte d'identité et architecture

App purement cliente (Vite, React 19, Zustand 5, TypeScript 6), publiée en artifact claude.ai. Pas de backend : la base vit dans les capacités `db` (pointeur, file de réception, réglages) et `assets` (classeur en base64, photos). Environ 30 600 lignes, dont près de la moitié de tests.

Couches réelles, sens des imports respecté (une seule exception connue : ARCH-002) :

```
ui/ (écrans React)  ->  store/ (Zustand : baseStore, receptionStore, sortiesStore, disponibilites)
                    ->  base/ (dépôt : depot.ts, enregistrerFiche.ts, enregistrerSortie.ts, reception.ts)
                    ->  domaine/ (pur : xlsx, controles, fiche-papier, lot, stock, sorties, base/signature)
plateforme/ (window.claude résolu, fermé par défaut ; factice en dev seulement) injectée depuis main.tsx
```

Style constaté : hexagonal léger. Le domaine ne connaît ni React ni `window.claude`. Le dépôt reçoit `db`, `assets` et l'horloge par injection (`src/main.tsx:25-56`).

### Flux 1 : fiche photo -> lot en base

1. Photo : `receptionStore.ajouterPhotos` (`src/store/receptionStore.ts:362-399`) redimensionne (`preparerArchive`), téléverse l'asset JPEG, crée `reception/<id>` en « a_lire » (`src/base/reception.ts:411-429`).
2. Lecture, sur clic seulement, au plus 10 fiches par clic : `seanceDeLecture` puis `lireUne` (`receptionStore.ts:219-311`). Découpe en bandeaux (`preparerImagesLecture`), un appel `sample.json` sans cache ni réessai (`src/plateforme/lireFiche.ts:85-111`), validation zod (`src/domaine/fiche-papier/schemaLecture.ts:142-150`), conversion en saisie et indices de confiance (`versSaisie.ts:281-375`). Échec de lecture : fiche « a_valider » à saisir à la main.
3. Saisie : `modifierSaisie` met à jour la mémoire, puis une écriture db regroupée après 600 ms (`receptionStore.ts:196-212`).
4. Validation : `valider` (`receptionStore.ts:485-559`) prend le verrou d'onglet (`baseStore.prendreEcriture`), relit la base si elle est marquée « à relire », puis appelle `enregistrerFiche` (`src/base/enregistrerFiche.ts:143-385`) : contrôle sur la base à jour, journal d'intention en db (statut « enregistrement »), `ajouterLigne` (écriture chirurgicale, contrôle d'intégrité, relecture), `depot.enregistrer`, relecture de la base, rattachement de la photo, statut « enregistree ».
5. Dépôt (`src/base/depot.ts:135-241`) : file interne, bail db de 30 s, relecture du pointeur hors cache, contrôle du seq, upload, vérification sha256, renouvellement du bail, seconde relecture du pointeur, un seul `set`, puis ménage (3 versions gardées).
6. Reprise : au démarrage (`reprendreFiches`, `enregistrerFiche.ts:391-428`) ou sur « Vérifier dans la base » (`receptionStore.ts:572-628`), seule la base relue et confirmée tranche.

### Flux 2 : sortie

`sortiesStore.executer` (`src/store/sortiesStore.ts:328-394`) : verrou d'onglet, relecture si nécessaire, `enregistrerSortie` (`src/base/enregistrerSortie.ts:113-248`) : contrôle, `ajouterLigne` sur TabSorties, `depot.enregistrer`. Pas de journal : une issue inconnue relit la base et compare la ligne écrite (`ligneConforme`, l.88-101). Si l'issue reste incertaine, la saisie est bloquée jusqu'à une relecture (`bloqueJusquaRelecture`).

### Flux 3 : export Excel

`EcranExport` (`src/ui/export/EcranExport.tsx:41-80`) prépare à l'avance `preparerExport` (`src/domaine/base/signature.ts:243-251`) : signature dans `docProps/custom.xml` et `fullCalcOnLoad`, avec contrôle que seules 4 parties changent. Le clic n'appelle que `downloads.save`.

### Flux 4 : installation et mise à jour

`INSTALLATION.md` : un Claude installateur télécharge le zip du dépôt public, publie `publication/app` (versionné, déjà compilé). À la première installation seulement, il convertit le classeur reçu en annexe `base/SIRAS_base.json` (`scripts/installation/preparer-annexe.ps1`). L'app amorce la base depuis l'annexe uniquement si `base/pointeur` n'existe pas (`depot.ts:250-298`). La mise à jour republie sur la même adresse et ne retire l'annexe qu'après avoir lu le pointeur.

### Carte des verrous (utile au point 4)

| Niveau | Où | Protège contre |
|---|---|---|
| Bail db `base/verrou` (30 s, renouvelé) | `depot.ts:148-152`, `:189-192` | deux onglets ou appareils qui écrivent le classeur en même temps |
| Contrôle du seq avant et après upload | `depot.ts:154-162`, `:195-203` | écrire sur une base devenue périmée |
| File interne `enFile` | `depot.ts:125-133` | deux écritures du même dépôt (fiche, sortie, restauration) |
| Verrou d'onglet `ecritureEnCours` | `src/store/baseStore.ts:95-102` | réception, sorties et restauration simultanées dans l'onglet |
| `enregistrementEnCours` (deux stores) | `receptionStore.ts:515`, `sortiesStore.ts:342` | double clic, édition pendant l'écriture |
| `baseARelire`, `bloqueJusquaRelecture` | `baseStore.ts:44-45`, `sortiesStore.ts:291` | écrire depuis une base dont la relecture a échoué ou dont l'issue est incertaine |
| Garde de `reception.ecrire` | `src/base/reception.ts:369-389` | écraser une fiche en « enregistrement » par une écriture ordinaire |

## 2. Diagnostic par point

### Point 1 : base et écritures

**Verdict : dans un seul onglet, aucune saisie validée n'est perdue ni écrite deux fois (le chemin est solide et testé). Avec deux appareils ou deux onglets ouverts en même temps, une fiche déjà enregistrée peut revenir « à valider » puis être écrite une seconde fois (DS-01).**

Ce qui tient, vérifié ligne à ligne : le repli n'a lieu que sur une corruption avérée (`depot.ts:81-104`). Une lecture servie par le cache est refusée (`:78-79`, `:155`, `:196`). Le pointeur est relu après le renouvellement du bail (`:195-203`). L'asset n'est jamais supprimé quand `set` a pu aboutir (`:218-229`). La fiche à journal est cherchée dans la base avant d'être réécrite (`enregistrerFiche.ts:166-180`). La sortie à l'issue inconnue est tranchée par la base relue et confirmée (`enregistrerSortie.ts:209-229`). DATA-001, DATA-003, FIAB-003, FIAB-009, DATA-R01 et A1 sont bien fermés.

#### DS-01 : une fiche enregistrée sur un appareil peut être réécrite depuis un autre (lot en double)

- **Gravité : Majeur.** C'est une corruption (lot en double), mais il faut deux appareils ou onglets ouverts et une seconde validation de la même fiche. Le chemin est démontré par lecture, pas reproduit en test.
- **Localisation** : `src/base/reception.ts:374-386`, `src/base/enregistrerFiche.ts:79-90`, `:237-256`, `src/store/receptionStore.ts:196-212`, `:327-360`, `src/store/baseStore.ts:119-138`, `src/main.tsx:43-52`.
- **Preuve** :
  - La file de réception est lue une seule fois, au démarrage (`main.tsx:43-52`, `receptionStore.demarrer` l.338-353). Aucun abonnement ne la rafraîchit, ni elle ni `base/pointeur` (aucun `onSnapshot` hors du factice, vérifié par recherche). Un onglet ouvert le matin montre encore « à valider » une fiche qu'un autre appareil a enregistrée depuis.
  - La garde de `reception.ecrire` ne protège que le statut « enregistrement » (`reception.ts:379-385`). Un document « enregistree » peut donc être écrasé par une écriture ordinaire « a_valider » (sauvegarde regroupée de la saisie, `receptionStore.ts:204-209`).
  - Le journal est écrit sans aucune garde, puisque son statut est « enregistrement » (`enregistrerFiche.ts:249`). La remise à valider passe `depuisEnregistrement: true` (`:85`), qui saute toute garde. Le test `reception.test.ts:167-173` (« enregistree et enregistrement s'écrivent sans option ») confirme ce comportement.
  - `enregistrerFiche` ne relit jamais le document de la fiche : il se fie au statut en mémoire (`:162`, `:166`).
- **Scénario concret, sans aucune saisie au clavier sur le second appareil** :
  1. Le PC est ouvert depuis le matin, sa base est au seq 40 et le dernier lot est N-1. Sur le téléphone, l'utilisatrice valide Y (qui reçoit N), puis X (qui reçoit N+1).
  2. Sur le PC, X apparaît encore « à valider ». Elle clique Valider. La base du PC est périmée sans être marquée « à relire » : le contrôle propose N et le journal {N, espèce de X, date de X} écrase le document « enregistree » de X.
  3. `depot.enregistrer` répond `base_modifiee`. `remettreAValider` écrit X en « a_valider » avec ce journal. Le message dit « rechargez la page ».
  4. Après rechargement, X est « à valider ». Elle valide : la recherche par journal cherche le lot N avec l'espèce et la date de X. Le lot N est celui de Y, donc rien n'est trouvé. Le contrôle propose N+2 et, comme la case numéro est vide (`origineNumero` « propose »), il n'y a pas de `numero_change` (`enregistrerFiche.ts:195-200`). **X est écrite une seconde fois, sous N+2, sans aucun avertissement.**
  - Variante : elle corrige un champ de X sur le PC après la validation sur le téléphone. La sauvegarde regroupée remet X « a_valider », sans journal ni résultat, et la suite est la même.
- **Refactoring proposé (iso-fonctionnel en un seul onglet, non appliqué)** :
  1. Dans `reception.ecrire`, étendre la garde : une écriture sans option ne remplace jamais un document « enregistree » (même mécanisme que `CODE_FICHE_EN_ENREGISTREMENT`).
  2. Dans `enregistrerFiche`, avant le journal, relire `reception/<id>` hors cache. S'il est « enregistree » ou « enregistrement », refuser avec un code « deja_traitee » et rendre la fiche relue.
  3. `remettreAValider` ne quitte « enregistrement » que si le journal du document est le sien (comparer `journal.debuteLe`), sinon il ne touche à rien.
  4. Plus tard : s'abonner à `base/pointeur` (`onSnapshot`) pour marquer la base « à relire » et relister la file quand le seq change ailleurs.
  - Tests à écrire d'abord : deux dépôts de réception sur le même factice ; fiche « enregistree » par l'un, puis écriture ordinaire, journal ou remise par l'autre. Le document doit rester « enregistree ».

### Point 2 : classeur Excel

**Verdict : le classeur exporté s'ouvre juste. L'écriture est chirurgicale, l'intégrité est contrôlée après chaque ajout, `fullCalcOnLoad` est posé partout, et une recette Excel réelle a été faite. Quand les lignes s'épuisent, l'app refuse proprement, mais sans prévenir avant et sans outil d'extension (DS-02).**

Ce qui tient :

- Seules les cellules vides de saisie de la ligne libre sont remplacées. Les colonnes à formule doivent être exactement la liste figée (`src/domaine/xlsx/ecriture.ts:232-244`, `:345-356`), et la cellule doit avoir la forme vide exacte (`:379-385`).
- Seule la feuille cible peut changer, sinon l'écriture est refusée (`ajouterLigne.ts:101-109`). La ligne écrite est relue et comparée (`:111-121`).
- `fullCalcOnLoad` est posé à l'amorçage (`depot.ts:293`), à la restauration (`signature.ts:226`) et à l'export (`signature.ts:169`). La signature vérifie que seules 4 parties changent (`signature.ts:180-187`).
- La recette `.arthemis/reports/recette-excel-1.md` constate : ouverture sans réparation, tableaux, listes déroulantes et mises en forme intacts.

#### DS-02 : aucune alerte avant l'épuisement des lignes, aucune voie outillée pour en ajouter

- **Gravité : Mineur.** La marge livrée est d'environ 1 190 lignes Stock (TabStock étendu jusqu'à 3994 par `scripts/base/preparer-base.ps1:10`), soit plusieurs années au rythme historique noté dans `CLAUDE.md`.
- **Localisation** : `src/base/enregistrerFiche.ts:216-219`, `src/base/enregistrerSortie.ts:157-160`, recherche sans résultat d'un compteur de lignes restantes dans `src/ui/`.
- **Preuve** : `premiereLigneLibre` et `derniereLigne` ne servent qu'au refus (recherche `premiereLigneLibre|derniereLigne` dans `src/`). Aucun écran ne montre les lignes restantes. `preparer-base.ps1` travaille sur le classeur source par COM Excel sur le poste de Tanguy, pas sur la base vivante rangée dans l'app.
- **Scénario** : le jour où la dernière ligne est prise, chaque fiche validée est refusée (« demandez à Tanguy d'en ajouter ») et le parcours principal s'arrête. La reprise suppose un export, une extension par COM, puis une restauration (que la signature accepte en principe, puisque l'empreinte ne porte que sur les valeurs, `signature.ts:54-88`). Ce chemin n'est ni écrit ni testé.
- **Refactoring proposé** : afficher `derniereLigne - premiereLigneLibre + 1` pour Stock et Sorties dans Réglages, avec une alerte sous 100 lignes (lecture seule, aucun changement d'écriture). Écrire la procédure « export, extension, restauration » dans un document développeur, avec un test sur le mini-classeur.

#### DS-03 : l'export peut partir d'une base en repli ou à relire, sans le dire

- **Gravité : Mineur.**
- **Localisation** : `src/ui/export/EcranExport.tsx:41-66`.
- **Preuve** : l'export prend `etat.base.octets` dès que `etat.statut === 'pret'`. Ni `base.repli` (version de secours, plus ancienne) ni `baseARelire` (dernière écriture faite, relecture ratée) n'est consulté. Le fichier porte la date du jour.
- **Scénario** : juste après une fiche dont la relecture a échoué, l'utilisatrice exporte « sa copie de secours du jour ». Il y manque la dernière fiche. Si elle restaure un jour cet export (Réglages > Secours), cette fiche disparaît.
- **Refactoring proposé** : dans `EcranExport`, en repli ou avec `baseARelire`, relire d'abord (`assurerBaseAJour`) ou afficher « cet export ne contient pas la dernière version ». Comportement inchangé dans le cas nominal.

**Info (point 2)** : les colonnes Q et R affichent `#VALEUR!` dans un Excel en français (lignes vides et formule `TEXT` dépendante de la locale). Le défaut est antérieur à l'app et noté en recette (F1, F2) ; la question 21 de `QUESTIONS_UTILISATRICE.md` est toujours ouverte. Le classeur s'ouvre, mais des erreurs y sont visibles : à trancher avant la livraison.

### Point 3 : lecture des fiches par Claude

**Verdict : une lecture fausse ne passe pas en silence sur les champs critiques (numéro, masses, remarques toujours à vérifier ; contrôles métier ; repli manuel). En revanche, un champ que Claude omet est rangé parmi les « champs sûrs » repliés, vide : une lecture absente peut entrer sans que l'utilisatrice la voie (DS-04).**

Ce qui tient :

- Un appel par fiche, sans réessai, au plus 10 fiches par clic, sur geste seulement (`receptionStore.ts:296-311`, `lireFiche.ts:85-111`).
- Réponse validée par zod. Un champ illisible ou vide n'a jamais de valeur (`schemaLecture.ts:134-140`).
- La confiance est rabattue quand la valeur et le brut divergent (`versSaisie.ts:295`, `:328-332`, `:344`, `:365-371`).
- Champs toujours à vérifier (`versSaisie.ts:193-199`), contrôle bloquant sur l'espèce et la date (`controlerFiche.ts:88-96`, `:160-168`), saisie manuelle indépendante de `sample` (`disponibilitesReception.ts:57`).

#### DS-04 : un champ absent de la réponse est classé « sûr » et replié

- **Gravité : Majeur.** C'est la réponse « oui » à la question du point 3. Les données sont incomplètes plutôt que fausses, et la photo archivée permet de les rattraper.
- **Localisation** : `src/domaine/fiche-papier/schemaLecture.ts:144-149`, `src/domaine/fiche-papier/versSaisie.ts:292-294`, `:313-318`, `src/ui/reception/EcranValidation.tsx:204-214`, `:510-521`.
- **Preuve** :
  - Le schéma rend chaque champ optionnel (`champ.optional()`).
  - Pour un champ absent, `illisible()` ne pose aucun indice (`if (c)`, l.293). `douteux()` ne retient un champ que s'il est dans la liste « toujours », s'il a un indice « a_verifier » ou « illisible », ou s'il a un problème de contrôle (`EcranValidation.tsx:207-213`).
  - Un champ facultatif absent (commune, site, client, collecteur, dates de comptage et de germination, graines par gramme, taux) n'a ni indice ni problème. Il est compté dans « N champs sûrs (déplier) », vide, et Valider reste actif.
- **Scénario** : Claude rend 12 champs sur 18 et omet `client` et `collecteur` (une omission fréquente dans une sortie JSON). L'écran affiche « 3 champs à vérifier » (numéro, masses), les autres sont repliés comme sûrs. L'utilisatrice valide : le lot est écrit sans client ni collecteur, alors qu'ils figurent sur la fiche papier.
- **Refactoring proposé** : dans `saisieDepuisLecture`, pour une fiche lue, poser un indice `illisible` (brut null) sur chaque `NomChampPapier` absent. Le champ passe alors parmi les champs à vérifier, et rien ne change pour les fiches manuelles. Test : lecture factice sans `client`, `douteux` doit le retenir.

**Info (point 3)** : les champs « sûrs » repliés restent une décision prise (IA-001, D-09 de la phase 04.1). L'espèce et la date de réception y figurent : une espèce mal lue mais présente dans la liste, ou une date cohérente mais fausse, passent repliées. Le calibrage attend le corpus de vraies fiches (IA-004). Le coût est tenu : 10 fiches par clic, aucun réessai, aucune donnée de la base dans le prompt.

### Point 4 : reprenabilité

**Verdict : oui, un développeur trouve où vit chaque règle en une demi-journée pour le domaine et le dépôt (fichiers courts, en-têtes explicatifs, tests à côté du code). Il bute sur trois choses : la carte des verrous et des états n'est écrite nulle part, `receptionStore.ts` mêle quatre responsabilités, et les références de décision se télescopent.**

Findings antérieurs toujours ouverts dans ce périmètre (non re-numérotés) : MAINT-001 (`EcranValidation.tsx`, 603 lignes), MAINT-002 (traduction d'erreurs copiée entre `enregistrerFiche.ts:290-328` et `enregistrerSortie.ts:187-207`), MAINT-003, MAINT-004 (numéros de la file calculés deux fois, toujours en `receptionStore.ts:471-476` et `:527-532`), MAINT-009, ARCH-005.

MAINT-006 (Info) est à reconsidérer : `D-05` désigne trois décisions différentes, parfois dans le même fichier. Dans `receptionStore.ts`, c'est le plafond de lecture (l.33) et la fiche incertaine (l.496). Dans `baseStore.ts:108` et `:191`, c'est la base non confirmée de la phase 04.2. Pour qui cherche où vit une règle, c'est le principal fil de navigation, et il est ambigu.

#### DS-05 : `receptionStore.ts` porte quatre responsabilités dans 646 lignes

- **Gravité : Mineur.**
- **Localisation** : `src/store/receptionStore.ts`. Orchestration de la lecture `sample` (l.219-311), sauvegarde regroupée (l.173-212), validation (l.485-559), vérification dans la base (l.572-628), plus le démarrage avec reprise et ménage (l.327-360).
- **Preuve** : c'est le plus long fichier de production après le factice (`wc -l`). La lecture par Claude et l'écriture dans la base, deux sujets sans rapport, partagent les mêmes fermetures (`deps`, `minuteurs`, `controleur`).
- **Refactoring proposé** : extraire `lireUne` et `seanceDeLecture` dans `src/store/lectureFiches.ts` (fonctions recevant `get`, `set` et `deps`), et le calcul de `numerosFile` dans une fonction pure (ferme aussi MAINT-004). Iso-fonctionnel : `receptionStore.test.ts` reste vert sans modification.

#### DS-06 : la documentation d'entrée dit l'inverse de l'état réel

- **Gravité : Mineur.**
- **Localisation** : `CLAUDE.md:191` (« Conventions not yet established ») et `:197` (« Architecture not yet mapped »).
- **Preuve** : le code a des conventions nettes (domaine pur, injection, en-têtes de fichier, codes d'erreur typés) et six niveaux de verrou ou de blocage (carte en §1). Le seul endroit où cette architecture est écrite est l'en-tête de `depot.ts:1-6` et ce rapport. Le README n'a qu'une section de build.
- **Scénario** : un développeur qui débarque lit `CLAUDE.md` en premier, conclut qu'il n'y a pas d'architecture et ajoute, par exemple, une écriture de fiche hors `enregistrerFiche`, sans le verrou d'onglet.
- **Refactoring proposé** : remplacer ces deux sections par une carte d'une page (les couches, les 4 flux, le tableau des verrous de §1, « le seul chemin d'écriture du classeur est `ajouterLigne` »). Documentation seulement.

**Info (point 4)** : deux dossiers `base/` de sens différent coexistent. `src/base/` est le dépôt db et assets ; `src/domaine/base/` regroupe la signature, le base64 et l'annexe. Le mot « base » désigne aussi le classeur. Ce n'est pas un défaut, mais c'est une source de confusion à signaler dans la carte de DS-06.

### Point 5 : livraison et confidentialité

**Verdict : une mise à jour ne peut ni écraser ni exposer la base rangée dans l'app. L'annexe n'est retirée qu'après preuve du pointeur, l'app n'amorce jamais si le pointeur existe (`depot.ts:255-256`), et `publication/` est gardé par `scripts/verifier-dist.mjs` (aucun factice, aucune sourcemap, aucun classeur, aucun long base64). En revanche, le dépôt public contient déjà des valeurs des listes de la base (DS-07).**

Le nom de l'utilisatrice n'apparaît plus dans aucun fichier suivi (recherche : 0 fichier ; garde `tests/anonymat-depot.test.ts`). L'angle mort A4 est traité.

#### DS-07 : des valeurs des listes de la base sont publiées dans le dépôt public

- **Gravité : Majeur.** Ce sont des libellés (un site, un client, une destination, des noms d'espèces), pas des quantités ni des lots. Si Tanguy tient les listes pour aussi confidentielles que les lots, la gravité monte à Bloquant (fuite de données confidentielles). SEC-005 (Info, « non vérifié ») n'est donc pas propre.
- **Localisation** : `.arthemis/reports/recette-excel-1.md:12` et `:15`, `.planning/phases/02-base-vivante-et-consultation/02-RESEARCH.md:286`. Les deux fichiers sont suivis par git, et le remote est le dépôt GitHub public de la livraison.
- **Preuve** :
  - Le projet définit lui-même ces valeurs comme sensibles : `scripts/recette/verifier-anonymat.ts:22-32` compte comme fuite toute valeur des listes espèces, sites, clients et collecteurs, et des lots.
  - La recette Excel recopie une ligne écrite avec ces libellés réels (les valeurs ne sont pas reproduites ici).
  - Ce contrôle est manuel, rapport par rapport. Il a été ajouté le 2026-12-07 (`916d953`), après le rapport en cause (2026-12-04). La seule garde automatique ne couvre que le nom de la cliente.
- **Scénario** : n'importe qui lit sur GitHub le nom d'un client et d'un site de collecte de l'organisation, ce qui contredit la décision « dépôt public sans aucune donnée de l'utilisatrice » (`CLAUDE.md`, Décisions structurantes). Retirer les lignes ne suffit pas : elles restent dans l'historique git.
- **Refactoring proposé** : remplacer ces valeurs par des placeholders dans les deux fichiers. Décider avec Tanguy s'il faut réécrire l'historique ou l'accepter. Étendre `tests/anonymat-depot.test.ts` avec des empreintes des valeurs des listes, calculées hors dépôt par un script sur `donnees/` comme la garde du nom, pour que tout futur document suivi soit contrôlé automatiquement.

#### DS-08 : une demande de mise à jour sans `SIRAS_ADRESSE.txt` peut créer un second artifact

- **Gravité : Mineur.** Rien n'est écrasé : l'ancienne app garde sa base. Mais l'utilisatrice peut continuer dans une app neuve, amorcée sur le classeur transmis, donc ancien.
- **Localisation** : `INSTALLATION.md:19-22`, `:44-47`.
- **Preuve** : seul le fichier `SIRAS_ADRESSE.txt` du dossier courant distingue la mise à jour de la première installation. La phrase « Mets à jour SIRAS Seed… » n'est pas un critère explicite : la ligne 22 ne parle que du cas où « elle dit avoir déjà l'app ». À l'étape 3 bis, le script prend le `SIRAS_base_*.xlsx` le plus récent des Téléchargements, qui est probablement toujours là.
- **Scénario** : elle ouvre Claude dans un autre dossier que la première fois et colle « Mets à jour SIRAS Seed… ». Un installateur qui lit strictement l'étape 2 publie un nouvel artifact depuis le vieux classeur. Elle travaille ensuite dans deux apps divergentes.
- **Refactoring proposé** : à l'étape 2, écrire qu'une demande de mise à jour (le mot « Mets à jour ») sans `SIRAS_ADRESSE.txt` n'est jamais une première installation : il faut demander l'adresse ou la retrouver dans la liste de ses artifacts. Documentation seulement.

**Info (point 5)** : des agrégats de la base (nombre de lots, de masses à 0, de numéros en double) figurent dans `CLAUDE.md` et `QUESTIONS_UTILISATRICE.md`, qui sont suivis. Ce ne sont pas des valeurs au sens de `verifier-anonymat.ts`. Ils restent néanmoins des informations sur un stock déclaré confidentiel : à couvrir par la décision de DS-07.

## 3. Verdict final

| Gravité | Nombre | IDs |
|---|---|---|
| Bloquant | 0 | (DS-07 passe Bloquant si les listes sont jugées confidentielles) |
| Majeur | 3 | DS-01, DS-04, DS-07 |
| Mineur | 5 | DS-02, DS-03, DS-05, DS-06, DS-08 |
| Info | 6 | un par point, plus MAINT-006 à reconsidérer |

Le parcours « fiche photographiée -> lot juste en base » tient dans le cas nominal, et dans un onglet il ne perd ni ne double aucune saisie. Les trois Majeurs sont ciblés et se corrigent sans toucher au noyau xlsx :

- **DS-01** : garde du document de fiche et relecture avant le journal.
- **DS-04** : indice « illisible » sur les champs absents.
- **DS-07** : retrait des valeurs et garde automatique.

Non vérifié : le comportement réel de la plateforme quand l'accusé de `set` est perdu (rejeu éventuel d'une écriture en attente), dont seul le contrat 0.2.x a été lu ; et l'absence d'autres valeurs des listes dans les fichiers suivis. La recherche n'a porté que sur les libellés visibles dans la recette, puisque la base n'a pas été lue. Lancer `scripts/recette/verifier-anonymat.ts` sur tous les `.md` suivis le trancherait.

## Re-vérification ciblée après la phase 04.3 (2026-12-08)

| Rubrique | Valeur |
|---|---|
| Commit vérifié | `8cad48a` (arbre propre), après les plans 04.3-01 à 04.3-04 |
| Périmètre | DS-01, DS-04, DS-07, et les régressions de 04.3 dans ces zones |
| Méthode | lecture du code actuel (numéros de ligne relevés dans les fichiers), rejeu mental des scénarios. Lecture seule, aucun commit |
| Vérité-terrain | `npx vitest run` sur `deuxAppareils`, `reception`, `enregistrerFiche`, `receptionStore`, `versSaisie`, `EcranValidation`, `anonymat-listes`, `anonymat-depot`, `empreintes` : 9 fichiers, 202 tests verts |
| Exclusions | `donnees/` ni lu, ni listé, ni cité. Le contenu des valeurs n'a pas été vérifié (consigne) : seule la mécanique de la garde l'est |

### DS-01 : fermé pour le scénario du rapport et tous les chemins déterministes ; un résidu Mineur (DS-01-R1)

Preuves dans le code actuel :

- **Écriture ordinaire** : `reception.ecrire` relit le document avant chaque `set` et refuse de remplacer un document « enregistree », sauf la conclusion du même `journal.debuteLe` (`src/base/reception.ts:199-228`, garde `:219-225`). Une fiche rejetée depuis l'onglet périmé passe par la même garde (`reception.ts:284-288`, `src/store/receptionStore.ts:591-599`).
- **Sauvegarde regroupée** : le store reçoit `fiche_deja_enregistree`, prend le document relu, ne marque rien « non sauvegardé » et marque la base à relire (`receptionStore.ts:177-203`).
- **Nouvel enregistrement** : `valider` sauve d'abord, puis refuse `deja_traitee` si la fiche est devenue « enregistree » (`receptionStore.ts:541-552`). `enregistrerFiche` refuse une fiche « enregistree » en mémoire (`src/base/enregistrerFiche.ts:181`), puis relit le document hors cache (`lireHorsCache`, `reception.ts:239-248`, qui refuse `fromCache` et `hasPendingWrites`) avant le journal (`enregistrerFiche.ts:290-291`) et avant la conclusion d'une fiche à journal (`:210-211`). Un document « enregistree », ou « enregistrement » avec un autre journal, rend `deja_traitee` (`:186-203`). Une lecture impossible rend `injoignable`, et rien n'est écrit.
- **Remise à valider** : elle exige un document « enregistrement » qui porte son propre journal (`reception.ts:207-213`, `enregistrerFiche.ts:90-108`). Si un autre appareil a conclu entre-temps, le résultat est `deja_traitee` (`:302-310`).
- **Reprise et « Vérifier dans la base »** : `reprendreFiches` passe par la même garde de journal et rend le document stocké sur `journal_different` (`enregistrerFiche.ts:443-460`). `verifierDansLaBase` s'appuie sur `reprendreFiches` après une relecture forcée (`receptionStore.ts:602-658`).
- **Scénario du rapport rejoué** (PC périmé, téléphone qui enregistre Y puis X) : au clic Valider sur le PC, la sauvegarde préalable reçoit `fiche_deja_enregistree`, la fiche devient « enregistree » et `deja_traitee` est rendu. Aucun journal, aucun upload, aucun N+2. La variante « correction d'un champ » est refusée par la même garde. Tests `src/base/deuxAppareils.test.ts:118-205` (A1 à A5), verts.
- **Course entre deux validations simultanées** : rejouée et sans doublon. Le journal est toujours écrit avant l'upload, et la base est chargée avant la relecture du document. Un appareil dont la base précède le commit de l'autre reçoit donc `base_modifiee` (contrôle du seq de `depot.ts`). Les autres cas voient le journal ou la conclusion de l'autre appareil.

#### DS-01-R1 (Mineur, résidu) : la garde de `reception.ecrire` est un get-then-set non atomique, lu sans contrôle de provenance

- **Localisation** : `src/base/reception.ts:202` (`get()` sans examen de `metadata`), `:226` (`set`).
- **Preuve** : le contrat de la plateforme le dit lui-même : « Writes are last-writer-wins; there are no transactions » (`src/types/claude/db.d.ts:401`), et un get-then-set nu « races and both callers believe they won » (`:442`). Il ajoute qu'une écriture réessayée peut s'appliquer deux fois (`:420`). `lireHorsCache` contrôle la provenance de sa lecture, mais pas la garde d'`ecrire`.
- **Scénario** : le PC périmé montre X « à valider » pendant une coupure réseau. Elle clique Valider. `sauverMaintenant` lit le cache (X « a_valider ») et la garde laisse passer le `set`. `enregistrerFiche` refuse ensuite (`injoignable`, lecture en cache), donc rien n'est écrit dans le classeur. Mais si la plateforme rejoue le `set` à la reconnexion, le document « enregistree » de X redevient « a_valider », sans journal. Au Valider suivant, sur une base relue, `documentDejaTraite` voit « a_valider » et le contrôle propose un nouveau numéro : X est en double. Le rejeu hors ligne dépend de la plateforme et n'a pas été vérifié. La variante en ligne demande deux écritures du même document dans la même fenêtre de quelques dizaines de millisecondes.
- **Refactoring proposé (non appliqué)** :
  1. Dans `ecrire`, lever `injoignable` quand la lecture de garde est `fromCache` ou `hasPendingWrites` : la sauvegarde regroupée marque alors la fiche « non sauvegardée », comme pour tout autre échec.
  2. Encadrer le get-then-set par un bail court `acquire` sur `reception/<id>`, le motif que recommande le contrat (`db.d.ts`, `acquire`).
  - Test : factice avec `fromCache` vrai sur `reception/<id>` stocké « enregistree ». `ecrire` d'une fiche « a_valider » doit lever, sans aucun `set`.

**Info (DS-01)** :

- `documentDejaTraite` ne regarde que « enregistree » et « enregistrement » (`enregistrerFiche.ts:193-201`). Une fiche rejetée sur un autre appareil, ou supprimée par le ménage, peut donc être validée depuis l'onglet périmé. Ce n'est pas un doublon : c'est un geste explicite de l'unique utilisatrice. À noter seulement.
- Chaque écriture de fiche coûte désormais une lecture de plus (`reception.ts:202`), sauvegarde regroupée comprise. C'est acceptable au rythme de 600 ms.

### DS-04 : fermé

- `saisieDepuisLecture` complète les indices sur les 18 champs : un champ papier absent de la réponse, et sans indice, reçoit `{ confiance: 'illisible', brut: null }` (`src/domaine/fiche-papier/versSaisie.ts:223-229`, correspondance `ZONE_DU_CHAMP` en `:17-36`). Un champ présent mais vide ou illisible l'avait déjà (`:141-143`, schéma `schemaLecture.ts:23-29`).
- `douteux` retient tout champ `illisible` (`src/ui/reception/EcranValidation.tsx:205-214`). Le champ omis sort donc du repli des champs sûrs. Le test d'écran le vérifie : sans client ni collecteur, « 7 champs à vérifier ».
- La correction s'applique aussi aux fiches déjà lues avant 04.3 : les indices sont recalculés depuis `lecture.champs` stocké à chaque démarrage (`receptionStore.ts:107-110`).
- Seul cas sans indice, voulu : une case numéro qui ne contient que le préfixe imprimé (`versSaisie.ts:148-160`). Le numéro est alors proposé et figure parmi les champs toujours à vérifier (`:42-48`). La saisie manuelle ne change pas (`sansLecture`, `EcranValidation.tsx:203`).

Aucune régression vue.

### DS-07 : partiellement fermé (retrait fait, garde réelle mais trouée) ; un nouveau défaut Majeur (DS-07-N1)

Ce qui tient :

- La garde est automatique et tourne sans `donnees/` (`tests/anonymat-listes.test.ts:17`). Elle hache chaque fenêtre de 1 à 4 mots de chaque ligne des fichiers suivis et ne rend que `chemin:ligne` (`scripts/recette/empreintes.ts:65`).
- La normalisation absorbe la casse, les accents décomposables (NFD puis retrait des diacritiques) et toute ponctuation, tirets et apostrophes compris (`empreintes.ts:13-20`). Les variantes « MAJUSCULES », « sans accent » et « tiret au lieu d'espace » sont donc détectées.
- Le périmètre des valeurs est large : espèces, sites, clients, collecteurs, lieux de stockage, destinations, et les mêmes champs dans les lots et les sorties (`scripts/recette/anonymat.ts`, `valeursSensibles`).
- Exceptions : 6 au total, dont 3 limitées à des chemins. Les 3 globales (mots courants) neutralisent leur empreinte partout. « routine », valeur de la liste des clients, attend la confirmation de Tanguy (SUMMARY 04.3-03).

#### DS-07-N1 (Majeur, introduit par 04.3) : les empreintes publiées sont réversibles par dictionnaire

- **Localisation** : `tests/empreintes-listes.json` (suivi et déjà présent sur `origin/main`), `scripts/recette/generer-empreintes.ts:21` et `:48`, `scripts/recette/empreintes.ts:9-11` et `:23-26`.
- **Preuve** : chaque empreinte est un `sha256` nu, sans sel ni clé, de la forme normalisée d'une valeur. L'algorithme de normalisation est public dans le même dépôt. Les valeurs ont une entropie très faible : noms botaniques (une flore régionale publiée suffit comme dictionnaire), communes et lieux-dits, raisons sociales, et **noms de collecteurs, donc de personnes** (`anonymat.ts:15`). Un produit croisé prénoms × noms de quelques millions de candidats se hache en quelques secondes.
- **Scénario** : quelqu'un récupère le dépôt public, applique `mots()` puis `sha256` à une liste d'espèces et à un annuaire de noms, et croise le résultat avec le fichier d'empreintes. Il retrouve la liste des espèces collectées, les sites, les clients, et les prénoms et noms des collecteurs. Il obtient donc, sous une autre forme, ce que DS-07 voulait retirer, avec des données personnelles en plus. C'est la même condition que DS-07 : si les listes sont confidentielles, ce point est Bloquant.
- **Refactoring proposé (non appliqué, décision de Tanguy requise)** :
  1. Remplacer `sha256` par un HMAC-SHA256 dont la clé reste hors du dépôt, à côté de `donnees/` ou dans une variable d'environnement. Le test échoue de façon explicite quand la clé manque sur le poste de Tanguy, et se déclare « ignoré » ailleurs : jamais un faux vert.
  2. Ou bien sortir le fichier d'empreintes du dépôt et faire de la garde un contrôle local avant push.
  3. Dans les deux cas, décider du sort de la version déjà poussée : réécrire l'historique, ou l'accepter comme le reste de DS-07.

#### DS-07-N2 (Mineur) : couverture des fichiers incomplète

- **Localisation** : `tests/anonymat-listes.test.ts:11-12`, `:22`, `:28`.
- **Preuve** :
  - **Extensions** : la liste ignore `.mts` (`scripts/spike/evaluer.d.mts` est suivi et non contrôlé), les fichiers sans extension (`.prettierignore`, `.gitattributes`), et les fichiers binaires. Elle ignore surtout `.xlsx` : une fixture de classeur est le vecteur le plus probable d'une fuite de vraies valeurs, et `tests/fixtures/mini-classeur.xlsx` n'est couvert que parce que ses valeurs ont été jugées publiques.
  - **Fichiers non suivis** : seul `git ls-files` est lu, sans `--others --exclude-standard`. Un nouveau rapport n'est donc contrôlé qu'après son premier commit, souvent déjà poussé.
  - **Faux vert** : si `git` échoue, le test passe sans rien contrôler (`:28`).
- **Proposition** : ajouter les fichiers non suivis et non ignorés, inverser la liste (tout fichier suivi lisible en UTF-8, sauf une liste d'exclusions binaires), ouvrir les `.xlsx` (chaînes partagées) avec le lecteur existant, et faire échouer le test quand `git` est absent.

#### DS-07-N3 (Mineur) : contournements évidents non couverts

- **Retour à la ligne** : le découpage se fait ligne par ligne avant la fenêtre de mots (`empreintes.ts:65`). Une valeur de plusieurs mots coupée par un retour à la ligne échappe à la garde : paragraphe markdown à retour forcé, cellule de tableau, chaîne de code sur deux lignes.
- **Mention partielle** : seule la forme complète (les 4 premiers mots) est hachée (`generer-empreintes.ts:21`, `empreintes.ts:23-26`). Le nom de famille seul d'un collecteur (la façon courante de citer une personne), le genre seul d'une espèce ou la fin d'un nom de site ne sont pas détectés.
- **Lettres non décomposables** : `œ`, `æ`, `ß` et `ø` deviennent des séparateurs (`empreintes.ts:18`). Une valeur écrite « oe » dans un document et « œ » dans la base (ou l'inverse) n'est pas reconnue.
- **Encodages et échappements** : `é`, `\xE9`, entités HTML, encodage d'URL, identifiants en camelCase. Le bundle de `publication/` contient 70 `\u` et 112 `\x` : la source reste contrôlée, mais pas cette forme-là.
- **Fichier UTF-16** : il est lu comme de l'UTF-8 (`tests/anonymat-listes.test.ts:35`) et ne correspond donc jamais. Les `.log` et `.ps1` suivis sont en UTF-8 aujourd'hui, mais PowerShell 5.1 écrit en UTF-16 par défaut avec `Out-File`.
- **Valeurs de moins de 6 caractères** : jamais couvertes (décision prise, rappel).
- **Proposition** :
  - Normaliser le texte entier avant de le découper : remplacer `œ`/`æ` par `oe`/`ae`, décoder `\uXXXX` et les entités, et faire glisser la fenêtre sur les fins de ligne (en gardant le numéro de la ligne de départ).
  - Ajouter des empreintes par mot distinctif pour les collecteurs (nom de famille de 6 caractères ou plus), avec des exceptions pour les mots courants.
  - Refuser un fichier qui n'est pas en UTF-8.

### Verdict de la re-vérification

| Finding | Statut |
|---|---|
| DS-01 | **Fermé** pour le scénario du rapport et tous les chemins déterministes (écriture ordinaire, journal, remise, reprise, vérification, rejet). Résidu DS-01-R1 Mineur (garde get-then-set non atomique, lue sans contrôle de cache) |
| DS-04 | **Fermé** |
| DS-07 | **Partiellement fermé** : retrait des valeurs fait, garde automatique réelle (casse, accents et ponctuation couverts), mais trouée (N2, N3) et porteuse d'un nouveau défaut (N1) |

| Gravité | Ouverts après 04.3 |
|---|---|
| Bloquant | 0 (DS-07-N1 passe Bloquant si les listes sont jugées confidentielles, même condition que DS-07) |
| Majeur | 1 : DS-07-N1 (empreintes sha256 non salées, réversibles par dictionnaire, déjà poussées, dont des noms de personnes) |
| Mineur | 3 : DS-01-R1, DS-07-N2, DS-07-N3 (plus les mineurs DS-02, DS-03, DS-05, DS-06 et DS-08, inchangés et hors périmètre) |

Non vérifié : le rejeu des écritures hors ligne par la plateforme (il conditionne DS-01-R1), et le contenu réel des valeurs (consigne). D-08 n'a pas été rejoué en 04.3-04 (SUMMARY) : le retrait repose sur le test par empreintes, dont N2 et N3 bornent la portée.

## Re-vérification ciblée après la phase 04.4 (2026-12-08)

| Rubrique | Valeur |
|---|---|
| Commit vérifié | `df1a751` (arbre propre, égal à `origin/main`), après le plan 04.4-01 (`880dbf3`) |
| Périmètre | DS-07-N1, et les régressions de 04.4 (générateur, chemin injecté, git absent, saut visible) |
| Méthode | `git ls-files`, `git grep` (chaînes hexadécimales de 64 caractères dans tout fichier suivi), `git check-ignore`, `git log --all`, lecture du code et des tests. Lecture seule, aucun commit |
| Vérité-terrain | `npx vitest run tests/anonymat-listes.test.ts tests/anonymat-depot.test.ts scripts/recette/` : 7 fichiers, 27 tests verts, garde exécutée (0 sauté). Avec `SIRAS_GARDE_EMPREINTES` vers un fichier inexistant : 24 verts, 2 sautés, avertissement en sortie d'erreur. Générateur sans argument ou avec un classeur absent : usage, code 2, rien d'écrit |
| Exclusions | `donnees/` ni lu, ni listé, ni cité. Aucune valeur ni empreinte réelle reprise ici |

### DS-07-N1 : fermé pour le dépôt suivi ; l'exposition passée reste dans l'historique (risque accepté par Tanguy)

- **Arbre suivi** : `tests/empreintes-listes.json` n'existe plus dans `HEAD` ; aucun fichier suivi ne contient « empreintes-listes » hors code et documentation ; `git ls-files donnees` est vide. `donnees/garde/` est ignoré (`.gitignore:11`, confirmé par `git check-ignore`).
- **Chaînes de 64 caractères hexadécimaux dans les fichiers suivis** : 7 fichiers. Aucune ne vient de la garde des listes : le vecteur de test sha256 de « abc » (`base.test.ts:26`, `02-01-PLAN.md`), des sommes de contrôle de fichiers (`02-05-SUMMARY.md`, `04-08-SUMMARY.md`, base de recette synthétique), la somme d'un spike dans `publication/spike_v1/`, et les deux empreintes de `tests/anonymat-depot.test.ts`, traitées plus bas (DS-07-N4).
- **Autres formes dérivées** : le SUMMARY 04.4-01 ne publie que des nombres (empreintes générées, exceptions reprises, formes écartées), non réversibles. Le générateur n'imprime que des comptes. Les trois mots courants neutralisés par exception sont nommés en clair dans le SUMMARY 04.3-03 depuis 04.3 : décision antérieure, valeurs préimprimées sur la fiche ou publiques. Ce n'est pas une régression de 04.4.
- **Historique** : le fichier retiré reste lisible dans l'historique public (`git log --all -- tests/empreintes-listes.json` : `fcf2bf2`, `36a63ca`, `d6c1231`, puis retrait en `880dbf3`). N'importe quel clone le récupère. L'exposition est figée à l'état de la base en 04.3 : les valeurs ajoutées depuis ne sont plus publiées. Tanguy a refusé la réécriture de l'historique (04.4-CONTEXT). C'est donc un risque accepté, pas un défaut ouvert. Il reste réel : ce que N1 décrivait (espèces, sites, clients, noms de collecteurs retrouvables par dictionnaire) reste vrai pour qui consulte l'historique.

### La garde reste effective sur le poste du développeur

- Le fichier local est présent, le contrôle complet tourne (`anonymat-listes` exécuté, 0 sauté). `expect(f.empreintes.length).toBeGreaterThan(0)` empêche un fichier vide de passer au vert, et un JSON corrompu fait échouer `schemaFichierEmpreintes.parse`.
- Le gate de 04.4 (`.arthemis/reports/gate-1-04.4.log`) indique 888 passés et aucun sauté : la garde a bien tourné au gate.

### Le saut ailleurs est visible ; pas de vert silencieux, mais un vert quand même

- Sans fichier : deux tests marqués « sauté », dont un nommé « garde locale absente : contrôle sauté sur ce poste… », plus `console.warn` en sortie d'erreur (`tests/anonymat-listes.test.ts:15`, `:57`). Conforme à D-03.
- **Git absent avec la garde présente** : échec explicite (`:33-36`), au lieu du `return` silencieux d'avant. Le N2 « faux vert si git échoue » est donc corrigé.
- **Chemin injecté** : la variable est lue, débarrassée des espaces, et résolue depuis la racine. Une variable vide retombe sur le chemin par défaut (`garde-locale.ts:15-21`, 5 tests).

#### DS-07-N5 (Mineur, introduit par 04.4) : l'absence de la garde ne bloque pas le gate

- **Preuve** : sans fichier, `vitest run` sort en code 0 (vérifié). Le projet n'a pas de CI (`.github/` absent), donc le seul endroit où la garde doit tourner est le gate local. Or le gate est vert avec « 2 skipped » : un gate lancé depuis un worktree (où `donnees/`, ignoré, n'existe pas), depuis un clone neuf ou après la perte de `donnees/garde/` passerait sans contrôler l'anonymat. Seul le compte « skipped » le signale, et rien ne le vérifie.
- **Proposition (non appliquée)** : une variable `SIRAS_GARDE_OBLIGATOIRE=1`, posée par le script de gate, qui transforme l'absence en échec. Ou bien la porte 4 du gate exige « 0 skipped » pour `anonymat-listes`.

### Régressions de 04.4

- **Générateur, gestion d'erreur** : usage ou classeur absent donnent le code 2 avant toute écriture (vérifié). Toute exception passe par `principal().catch` (code 2, message seul). Un fichier local corrompu fait échouer `parse` avant l'écriture : le fichier n'est jamais écrasé par un fichier vide. Il est écrit en une seule fois, à la fin. Aucune régression.
- **Info, exceptions sans copie** : les 6 exceptions ne vivent plus que dans `donnees/garde/` sur un seul disque. Si ce fichier est perdu, la régénération repart sans exceptions. Le résultat est un rouge (faux positifs sur les mots courants), pas un faux vert, et les exceptions se récupèrent dans l'historique. À sauvegarder avec la base.
- **Info, chemin injecté côté générateur** : le générateur suit aussi `SIRAS_GARDE_EMPREINTES` (`generer-empreintes.ts:18`). Une variable mal posée vers un dossier suivi y écrirait les empreintes, qu'un `git add .` publierait. Le risque est faible (réglage de développeur), mais on peut le fermer en une ligne : le générateur refuse une sortie que `git check-ignore` ne déclare pas ignorée.
- **Info, chemins relatifs** : le générateur résout la sortie et l'ancien fichier depuis `process.cwd()`. Il doit donc être lancé depuis la racine, comme le dit sa documentation. Ce comportement n'a pas changé.

#### DS-07-N4 (Majeur, antérieur à 04.4, hors du périmètre de la phase) : la garde du nom de la cliente publie le même type d'empreinte réversible

- **Localisation** : `tests/anonymat-depot.test.ts:12-15` (suivi, sur `origin/main`), recopié dans `.planning/phases/04.1-corrections-audit-council-1/04.1-07-PLAN.md:83-84` et `:143`.
- **Preuve** : deux `sha256` nus, sans sel ni clé, de la forme normalisée du prénom (un mot) et du nom complet (deux mots) de la cliente. L'algorithme de normalisation est dans le même fichier (`mots()`, `:30-37`). Le prénom seul a une entropie minime : une liste publique de prénoms (quelques dizaines de milliers) le retrouve en moins d'une seconde. Avec le prénom, un annuaire de noms de famille donne le nom complet. C'est exactement le mécanisme de DS-07-N1, appliqué à la donnée personnelle que D-11 (04.1) voulait retirer du dépôt.
- **Pourquoi c'est nouveau** : 04.4-CONTEXT a exclu ce fichier (« décision D-11 de 04.1, inchangée »), et la re-vérification après 04.3 ne l'avait pas relevé. Ce n'est pas une régression de 04.4.
- **Gravité** : Majeur, par cohérence avec N1. Il descend en risque accepté si Tanguy juge que le nom de l'utilisatrice est déjà public par son rattachement à l'organisation.
- **Refactoring proposé (non appliqué, décision de Tanguy requise)** :
  - Appliquer le schéma de 04.4 : les deux empreintes passent dans `donnees/garde/`, par exemple dans le même fichier sous une clé `nomCliente`, et le test est sauté de façon visible quand ce fichier est absent.
  - Retirer aussi les deux valeurs du PLAN 04.1-07.
  - Décider du sort de l'historique, comme pour N1.

### Verdict final de l'audit senior (cycle 1)

| Finding | Statut |
|---|---|
| DS-01 | Fermé (résidu DS-01-R1 Mineur, backlog 999.3) |
| DS-04 | Fermé |
| DS-07 | Fermé pour l'arbre suivi (retrait fait, garde automatique) ; N2 et N3 Mineurs au backlog 999.3 |
| DS-07-N1 | **Fermé** pour le dépôt suivi. Exposition passée figée dans l'historique : risque accepté par Tanguy |
| DS-07-N4 | **Ouvert**, Majeur (empreintes réversibles du nom de la cliente, depuis 04.1) |
| DS-07-N5 | Ouvert, Mineur (absence de garde non bloquante au gate) |

| Gravité | Ouverts après 04.4 |
|---|---|
| Bloquant | 0 |
| Majeur | 1 : DS-07-N4 (correction d'environ une heure, sur le modèle de 04.4, ou acceptation explicite de Tanguy) |
| Mineur | DS-01-R1, DS-07-N2, DS-07-N3, DS-07-N5, plus DS-02, DS-03, DS-05, DS-06, DS-08 inchangés |

Le parcours central (fiche photographiée vers lot juste en base) n'a pas de défaut ouvert. L'audit senior est vert sur le code applicatif. Il ne devient pleinement vert qu'une fois DS-07-N4 corrigé ou accepté par Tanguy. Non vérifié : le contenu réel des valeurs (consigne), et le rejeu des écritures hors ligne par la plateforme (DS-01-R1).

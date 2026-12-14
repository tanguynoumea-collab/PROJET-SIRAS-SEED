# Audit développeur senior : SIRAS Seed, cycle 2, passe 1

| Rubrique | Valeur |
|---|---|
| Date | 2026-12-14 |
| Commit audité | `3471460` (branche `cycle/amelioration-tableau`, arbre propre avant et après l'audit) |
| Périmètre | les 5 points de `AUDIT_POINTS.md`, et seulement eux, centrés sur ce que le cycle 2 a ajouté depuis `61e29a8` : format v2, gestes, mouvements typés, exécuteur commun, migration et rejeu, signature des exports, format 1 rangé sous `src/domaine/v1/`, phase 07.1 |
| Méthode | skill dev-senior : carte d'identité, rétro-ingénierie des couches et des flux, puis diagnostic. Lecture seule : aucun fichier du code modifié, aucun commit. Les refactorings proposés ne sont pas appliqués |
| Vérité-terrain | `npm run typecheck` : 0 erreur. `npx eslint src scripts tests` : 0 erreur, 33 avertissements `complexity` (les mêmes qu'au re-GATE). `npx jscpd src` hors tests et `.d.ts` : 10 clones, 149 lignes (0,62 %). `npx vitest run` ciblé (`enregistrerFiche`, `deuxAppareils`, `enregistrerMouvement`, `enregistrerGeste`, `confirmerEcriture`, `ecritureRetrouvee`, `executerEcriture`, `publication`) : 7 fichiers, 152 tests verts. Suite complète non relancée (re-GATE vert à `fd4c51c` : 146 fichiers, 1 531 tests) |
| Sonde | un fichier de test hors dépôt (dossier temporaire de session, lancé par `vitest run --config` sur le banc factice du projet) : 2 tests verts qui démontrent DS2-01. Aucun fichier du dépôt n'a été créé pour cela |
| Exclusions | dossier `donnees/` ni lu, ni listé, ni cité. Les tests de garde d'anonymat (qui lisent `donnees/garde/`) n'ont pas été relancés : on s'appuie sur le re-GATE. Aucune valeur réelle de la cliente dans ce rapport |
| Acquis | `audits/saas-council-2026-12-14.md`, sa re-vérification, le backlog 999.1 à 999.4 : rien de fermé ni de déjà inscrit n'est re-signalé, sauf DS-06, cité explicitement comme sous-estimé (point 4) |

## 1. Carte d'identité et architecture

App purement cliente (Vite 8, React 19, Zustand 5, TypeScript 6), publiée en artifact claude.ai. Pas de backend : la base vit dans `db` (pointeur, bail, file de réception, réglages) et `assets` (classeur en base64, photos). Environ 31 000 lignes hors tests dans `src/` et `scripts/` (CSS et `.d.ts` du contrat compris), 58 500 avec les tests ; 117 fichiers de test sous `src/`.

Couches réelles (sens des imports respecté, aucun cycle relevé par le council) :

```
ui/  ->  store/   baseStore, receptionStore, sortiesStore, gesteStore,
                  executerEcriture (07.1), disponibilites, messages
     ->  base/    depot, reception, enregistrerFiche (journal db),
                  enregistrerMouvement, enregistrerGeste, confirmerEcriture, photos
     ->  domaine/ xlsx (operation, ecritureV2, ajouterLignes, completerLigne,
                  ecritureRetrouvee, lectureV2, cellules), modele (SPEC_V2),
                  gestes, mouvements, controles, stock, base/signature, migration
                  v1/ isolé : 0 import depuis l'app (recherche)
scripts/ (migration, base, recette, installation) -> domaine/ seulement
plateforme/ résolue et injectée depuis main.tsx
```

Style : hexagonal léger, confirmé. Le cycle 2 a ajouté un vrai noyau d'écriture v2 (`appliquerOperation`) et une queue commune aux mouvements et aux gestes (`executerEcriture` puis `confirmerEcriture` puis `ecritureRetrouvee`). La réception, elle, garde son propre protocole (journal db), hors de cette queue.

### Flux 1 : fiche photo -> lot en base (format 2)

1. Photo, lecture `sample`, conversion en saisie : inchangés depuis le cycle 1 (DS-04 reste fermé, voir point 3).
2. Validation : `receptionStore.valider` (`src/store/receptionStore.ts:617-705`) prend le verrou d'onglet, relit la base si besoin, sauve la fiche, calcule `numerosFile` à partir des seuls textes saisis (`:669-674`), puis appelle `enregistrerFiche`.
3. `enregistrerFiche` (`src/base/enregistrerFiche.ts:223-480`) :
   - si la fiche porte déjà un journal, cherche son lot dans la base (`:268-285`) et, s'il le trouve, conclut sans rien écrire ;
   - sinon : contrôle sur la base à jour (`:288-297`), journal d'intention en db (`:350-372`), `ajouterLignes` sur TabStock et TabTests (`:388-391`), `depot.enregistrer` (`:407`), relecture (`:430`), photo rattachée (`:447`), statut final (`:468`).
4. Reprise : `reprendreFiches` (`:486-531`) au démarrage et sur « Vérifier dans la base » ; `reexaminerFiches` (`:538-579`) après un retour de version.

### Flux 2 : mouvement typé ou annulation

`sortiesStore.executer` (`src/store/sortiesStore.ts:125-167`) -> `executerEcriture` (`src/store/executerEcriture.ts:59-97` : refus si bloqué, verrou, base à jour, `catch` de préparation) -> `enregistrerMouvement` (`src/base/enregistrerMouvement.ts:104-202` : contrôle avec avertissement `mouvement_en_double`, `ajouterLignes`) -> `confirmerEcriture` (`src/base/confirmerEcriture.ts:35-93`) -> après un accusé perdu, `ecritureRetrouvee` (`src/domaine/xlsx/ecritureRetrouvee.ts:54-72`).

### Flux 3 : geste (tri, masse triée, clôture avec fusion, annulation de clôture, test)

`gesteStore.executer` (`src/store/gesteStore.ts:134-163`) -> `executerEcriture` -> `enregistrerGeste` (`src/base/enregistrerGeste.ts:166-271`) -> `appliquerOperation` (`src/domaine/xlsx/operation.ts:65-247`) :
- préconditions lues et localisation par identifiant (`:97-107`) ;
- complétions (`:127-138`), puis ajouts (`:150-160`) ;
- patchs réversibles (`:162-167`), intégrité des parties (`:177-185`), relecture valeur par valeur (`:187-238`).

Ensuite `confirmerEcriture` et `ecritureRetrouvee`, comme pour les mouvements. Une fusion (deux lots, deux tableaux) tient en un zip et un `set`.

### Flux 4 : dépôt

`depot.enregistrerInterne` (`src/base/depot.ts:149-249`) : structure du cycle 1 inchangée (bail, contrôle du seq avant et après upload, vérification sha256, un seul `set`, ménage à 3 versions). Nouveau : refus du format 1 sans repli (`:56-61`, `:116`).

### Flux 5 : export, restauration, amorçage

- Export : `EcranExport` (`src/ui/export/EcranExport.tsx:50-65`) prépare `preparerExport`, puis `signerClasseur` (`src/domaine/base/signature.ts:165-214`) : empreinte de toutes les colonnes de saisie des trois tableaux et des listes, `fullCalcOnLoad`, seules 4 parties changent. Bandeau si la base est en repli ou à relire (`:74`, `:98-106`).
- Restauration et amorçage : `validerExportSiras` (`:235-269`), puis `depot.demarrer` qui valide l'annexe signée et pose `fullCalcOnLoad` (`depot.ts:299-309`).

### Flux 6 : migration, rejeu, transmission (poste de Tanguy)

`scripts/migration/migrer.ts` (plan), `construire-v2.ps1` (Excel COM), `controler-v2.ts` ; rejeu sur l'inventaire à jour par `scripts/migration/rejeu.ts` (préflight, références protégées) ; `scripts/base/preparer-transmission.ts` signe et relit le fichier à transmettre. Toutes les sorties vont sous `donnees/`.

### Flux 7 : installation et mise à jour

`INSTALLATION.md` : téléchargement du zip de `main`, publication de `publication/app` tel quel, annexe au format 2 à la première installation seulement, retrait de l'annexe après preuve du pointeur. `publication/` est produit par `scripts/publication.mjs`.

### Carte des mécanismes « écrit ou pas ? » après une coupure (utile aux points 1 et 4)

| Chemin | Mécanisme | Clé de correspondance | Où |
|---|---|---|---|
| Mouvement, geste | relecture de la base : seq plus récent ET valeurs relues aux lignes écrites | numéro de ligne + toutes les valeurs écrites (`valeurRelueConforme`) | `confirmerEcriture.ts:79`, `ecritureRetrouvee.ts:54-72` |
| Fiche | journal db écrit avant l'upload, lot cherché par le journal | **identifiant seul** (format 2) ; numéro, espèce et date sans identifiant | `enregistrerFiche.ts:147-162` |

Les deux mécanismes ne disent pas la même chose avec la même force : c'est l'origine de DS2-01.

## 2. Diagnostic par point

### Point 1 : base et écritures

**Verdict : pour les mouvements et les gestes, aucune saisie validée n'est perdue ni écrite deux fois. Pour les fiches, oui : une fiche validée peut être déclarée « ajoutée » sans jamais avoir été écrite (DS2-01, Bloquant, démontré par test).**

Ce qui tient, vérifié ligne à ligne :

- **Exécuteur commun** : refus si bloqué ou déjà en cours, verrou d'onglet, base relue si elle est marquée à relire, jamais depuis un repli, exception de préparation convertie en refus (`executerEcriture.ts:62-89`).
- **Accusé perdu** : la sortie ou le geste n'est déclaré écrit que si la base relue est confirmée, plus récente, et porte les valeurs aux lignes écrites (`confirmerEcriture.ts:71-82`). Sinon l'issue est incertaine et la saisie est bloquée jusqu'à une relecture (`sortiesStore.ts:138-143`, `gesteStore.ts:144-149`).
- **Second clic après une relecture** :
  - pour un mouvement, l'avertissement `mouvement_en_double` doit être confirmé (`enregistrerMouvement.ts:126-133`) ;
  - pour un tri ou une clôture, la précondition de cellule vide le refuse (`operation.ts:103-104`).
- **Seq** : un appareil en retard reçoit `base_modifiee` avant toute écriture (`depot.ts:171-173`, `:209-211`). Une relecture plus ancienne ne remplace jamais la base affichée (`baseStore.ts:122-124`).
- **Versions** : retour à une version et repli inchangés depuis le cycle 1 ; le format 1 n'est jamais un repli (`depot.ts:116`).

#### DS2-01 : une fiche dont l'écriture a échoué peut être « retrouvée » sur le lot d'une autre fiche, puis déclarée ajoutée sans avoir été écrite

- **Gravité : Bloquant.** Perte démontrée d'une saisie validée, dans un seul onglet, sur un seul appareil. L'écran affiche « Lot N ajouté » (`src/ui/reception/EcranValidation.tsx:76`, `:232-233`). Les données de la fiche ne sont jamais écrites, et la photo de l'autre lot est remplacée.
- **Axe** : architecture (règle de rapprochement plus faible que celle des mouvements) et duplication (numéros réservés calculés à part).
- **Localisation** :
  - `src/base/enregistrerFiche.ts:112-130` : `remettreAValider` garde le journal sur un échec certain (`{ ...fiche, statut: 'a_valider' }`, décision D-06) ;
  - `:147-162` : `lotDuJournal` ne compare que l'identifiant quand il est posé ;
  - `:268-285` : une fiche à journal dont « le lot » est trouvé est conclue sans contrôle ni écriture ;
  - `:184-221` : `conclureEnregistree` rattache la photo au lot trouvé ;
  - `:500` et `:528` : même chemin à la reprise ;
  - `src/store/receptionStore.ts:603-608` et `:669-674` : `numerosFile` ne lit que `saisie.textes.numeroLot`, jamais `journal.numeroRetenu` ;
  - `src/domaine/controles/numeroLotFiche.ts:30-54` : un numéro « proposé » est recalculé à chaque contrôle sur la base et la file ;
  - `src/ui/reception/validation/ChampsValidation.tsx:126-127` : le numéro proposé n'est qu'un texte d'aide ; la saisie reste vide ;
  - `src/base/reception.ts:340-344` : `rattacherPhoto` écrase `photos/<identifiant>`.
- **Preuve par lecture** :
  - L'identifiant v2 est `code d'espèce-numéro` (`src/domaine/stock/identifiant.ts:31-56`). Deux fiches de la même espèce et de la même semaine sans numéro sur le papier reçoivent le même numéro proposé si l'une n'est pas comptée dans `numerosFile`.
  - Le test existant `enregistrerFiche.test.ts:242-261` fixe l'état de départ : après un échec certain, la fiche est « a_valider », le journal est conservé avec son identifiant, et `saisie.textes.numeroLot` est indéfini.
  - Au cycle 1, la recherche exigeait aussi l'espèce et la date de réception, et le scénario de DS-01 s'appuyait sur cette différence pour conclure « rien n'est trouvé ». Le format 2 ne compare plus que l'identifiant : la date ne discrimine plus.
- **Preuve par test (sonde hors dépôt, 2 tests verts sur le banc factice et la fixture fictive `miniV2`)** :
  1. Fiche X (numéro proposé), panne `unavailable` sur `db.acquire base/verrou` après le journal. Issue : refus `injoignable`, X « a_valider », journal conservé (identifiant `<code>-N`).
  2. Fiche Y, même espèce, validée ensuite : elle reçoit le même N, et l'identifiant `<code>-N` est écrit avec les masses de Y.
  3. X revalidée : issue `enregistree`, document de X « enregistree ». Le compte de lots est inchangé (31 avant, 31 après) et le seq aussi (2 avant, 2 après) : X n'est pas dans la base. Le document `photos/<code>-N` pointe vers la fiche X.
  4. Variante sur l'issue inconnue : panne sur `db.set base/pointeur` avant effet, X reste « enregistrement ». Y est validée sur la base relue et prend N. `reprendreFiches`, le chemin de « Vérifier dans la base », conclut X « enregistree » sur le lot de Y.
- **Déclencheurs réalistes** :
  - une coupure réseau pendant l'upload du classeur, ou pendant la prise du bail (`enregistrerFiche.test.ts:785-795` couvre déjà la panne d'upload) ;
  - un bail tenu par un autre onglet (`verrou_occupe`).

  Ensuite, l'utilisatrice passe à la fiche suivante du lot de fiches, souvent de la même espèce, avant de revenir à X. Aucune action inhabituelle n'est requise.
- **Pourquoi c'est Bloquant** : la saisie validée de X est perdue sans aucun signal. La confirmation affichée est fausse. Y garde ses valeurs mais perd le lien vers sa photo d'archive. Seule une comparaison fiche papier contre base le révélerait.
- **Refactoring proposé (non appliqué)**, du plus ciblé au plus structurant :
  1. **Numéros réservés** : dans le calcul de `numerosFile` (les deux copies du store, à factoriser, ce qui ferme aussi MAINT-004), compter `journal.numeroRetenu` pour toute fiche « a_valider » ou « enregistrement » qui porte un journal. Effet : Y reçoit N+1, comme le veut la règle déjà écrite (« deux fiches d'une même semaine ont des rangs consécutifs », `numeroLotFiche.ts:30`). Comportement inchangé quand aucune fiche n'a de journal.
  2. **Rapprochement aussi strict que pour les mouvements** : `lotDuJournal` exige l'identifiant ET les valeurs écrites. Le journal garde `controle.valeurs.stock`, et la comparaison passe par `ligneRelueConforme('TabStock', lot, valeurs, 'ajout')` (`ecritureRetrouvee.ts:27-52`). On a alors une seule règle « écrit ou pas » dans le domaine, comme pour ARCH-101. Une fiche dont l'identifiant existe avec d'autres valeurs n'est pas conclue : elle repasse par le contrôle, qui refuse `identifiant_existant` (`controlerReception.ts:251-257`) ou propose un autre numéro.
  3. **À décider par Tanguy** (touche D-06 et D-03) : après un échec certain, ne plus chercher de lot par le journal pour une fiche « a_valider ». Le journal passe en trace (`journalPrecedent`), puisque rien n'a été écrit.
  - **Tests à écrire d'abord**, dans `enregistrerFiche.test.ts` : les deux scénarios de la sonde. Attendus : X écrite sous un autre numéro ou refusée avec un message, aucune issue `enregistree` sans nouvelle ligne, `photos/<identifiant de Y>` inchangé. Ajouter le même enchaînement au niveau du store (`receptionStore.test.ts`) pour couvrir `numerosFile`.
  - **Effort** : S pour 1, M pour 2. Risque résiduel : les fiches déjà « a_valider » à journal dans une db existante. Il n'y en a aucune chez l'utilisatrice, puisque la v0.2.0 sera la première installation réelle.

### Point 2 : classeur Excel

**Verdict : le classeur exporté s'ouvre juste. L'écriture v2 est chirurgicale et vérifiée. La preuve COM 07-D1 est passée, et la signature v2 survit à un réenregistrement par Excel (`.planning/phases/07-nouveaux-gestes-et-publication-de-la-version-0-2-0/07-06-SUMMARY.md:43`). Quand les lignes s'épuisent, l'app refuse proprement, tableau par tableau, avant toute écriture.**

Ce qui tient :

- **Forme exacte** : une cellule n'est remplacée que si elle a la forme vide exacte (`ecritureV2.ts:111-129`). Les colonnes et les rôles doivent suivre `SPEC_V2` (`:11-20`). Une colonne calculée ou non complétable est refusée (`:85-96`).
- **Contrôles avant l'envoi** : patchs réversibles, aucune autre partie du zip modifiée, relecture de chaque valeur et du reste de la ligne complétée (`operation.ts:162-238`). Tout échec lève avant l'upload.
- **Épuisement des lignes** : refus avant le journal pour les fiches, TabStock et TabTests (`enregistrerFiche.ts:321-331`) ; avant l'écriture pour les gestes et les mouvements (`enregistrerGeste.ts:191-199`, `enregistrerMouvement.ts:153-155`). Les messages sont distincts. L'absence d'alerte préalable reste DS-02 et DATA-105 (backlog).
- **`fullCalcOnLoad`** : posé à l'amorçage, à la restauration et à l'export (`depot.ts:309`, `signature.ts:194`, `:259`).
- **Signature** : elle couvre toutes les colonnes de saisie des trois tableaux (comparaison faite entre `CHAMP_DE_CLE`, `typesV2.ts:94-137`, et `serialiserContenuV2`, `signature.ts:63-111`).

#### DS2-03 : aucune borne de longueur sur les textes écrits dans les cellules (hypothèse à vérifier)

- **Gravité : Mineur, hypothèse à vérifier.** Il faut un texte de plus de 32 767 caractères, la limite d'une cellule Excel, donc un collage anormal dans une remarque. Le comportement d'Excel (réparation ou troncature) n'a pas été vérifié.
- **Localisation** : `src/domaine/xlsx/cellules.ts:127-141` (`construireCellule`), `src/domaine/mouvements/controlerMouvement.ts:326-334`, aucun `maxLength` dans `src/ui/` (recherche). Pour les textes lus par Claude, c'est IA-104 (Info, acquis) ; il n'en évalue pas l'effet sur le classeur.
- **Scénario** : une remarque énorme est collée. L'app l'écrit, la relit et la signe sans erreur. L'export peut alors demander une réparation dans Excel.
- **Refactoring proposé** : dans `construireCellule`, lever `valeur_invalide` au-delà de 32 767 caractères, avec un test. Dans les contrôles, ajouter un avertissement de longueur au-delà de 1 000 caractères. Aucun changement pour les saisies normales.

### Point 3 : lecture des fiches par Claude

**Verdict : non, une lecture fausse ou absente n'entre pas sans être vue, et les champs du format 2 sont couverts.**

- `ZONE_DU_CHAMP` couvre les 18 champs, dont commune, site, nombre de sacs et lieu de stockage (`src/domaine/fiche-papier/versSaisie.ts:17-36`). Un champ absent reçoit l'indice illisible (`:223-229`) : DS-04 reste fermé au format 2.
- `CHAMPS_TOUJOURS_A_VERIFIER` contient le numéro, les masses, les sacs, les graines par gramme, les remarques et le lieu de stockage (`:42-50`).
- Coût inchangé : un appel par fiche, au plus 10 par clic, sans réessai.

Rien de nouveau hors acquis (IA-102 et IA-106 : mesure sur vraies fiches en attente). Lien avec le point 1 : une case numéro vide produit un numéro « proposé » non mémorisé (`ChampsValidation.tsx:126-127`). C'est l'une des deux conditions de DS2-01.

### Point 4 : reprenabilité

**Verdict : oui pour les mouvements et les gestes. Le chemin est unique (un exécuteur, une queue, un comparateur dans le domaine), le format 1 est isolé (0 import depuis l'app), la duplication est à 0,62 % et le typage est propre. Non pour la réception : la règle « cette fiche est-elle déjà écrite ? » vit ailleurs, sous une autre forme, et c'est là que DS2-01 s'est glissé (DS2-04).**

#### DS2-04 : deux règles « écrit ou pas » et une règle de numéros réservés hors du domaine

- **Gravité : Mineur** (le défaut de comportement est porté par DS2-01 ; il reste la frontière).
- **Localisation** :
  - `src/base/enregistrerFiche.ts:147-162` (`lotDuJournal`) contre `src/domaine/xlsx/ecritureRetrouvee.ts:54-72` ;
  - `src/store/receptionStore.ts:603-608` et `:669-674` (numéros réservés calculés dans le store, en deux copies : MAINT-004 au backlog, sans le volet « journal ») ;
  - en-tête de `enregistrerFiche.ts:1-14`, qui empile les décisions de 6 phases.
- **Constat** :
  - Le cycle 2 a rangé dans le domaine la règle « l'écriture est retrouvée » (ARCH-101, `ecritureRetrouvee`), mais seulement pour les mouvements et les gestes.
  - La réception garde son protocole propre (journal db, rapprochement par identifiant, reprise, réexamen), plus faible, et qui n'est pas testé contre une collision d'identifiant.
  - La notion de « numéro réservé par une fiche en cours » n'existe que sous forme de filtre de store sur un champ de saisie.
  - Un développeur qui cherche « comment l'app sait si une écriture a eu lieu » trouve la queue commune et conclut à tort que tout y passe.
- **Charité** : le journal db était nécessaire au cycle 1 (photo, fiche multi-étapes, reprise au démarrage). La queue commune est venue après, pour d'autres écritures.
- **Refactoring proposé (iso-fonctionnel une fois DS2-01 corrigé)** :
  - `numerosReserves(fiches, idCourant)` pur dans `src/domaine/controles/`, utilisé par les deux appels du store ;
  - `lotDuJournal` réécrit sur `ligneRelueConforme` ;
  - en-tête de `enregistrerFiche.ts` réduit à l'ordre des étapes, avec un renvoi vers la carte des mécanismes (§1).
  - Tests : ceux de DS2-01 et ceux d'`enregistrerFiche.test.ts`, inchangés.

#### DS-06 (cycle 1, backlog 999.3) : sévérité sous-estimée, à remonter en Majeur

`CLAUDE.md` dit toujours « Conventions not yet established » et « Architecture not yet mapped ». Or le cycle 2 a créé :
- trois chemins d'écriture (fiche à journal, mouvement, geste) ;
- deux mécanismes de reprise (§1) ;
- un exécuteur commun dont la réception est exclue ;
- un format 1 rangé à part.

Au barème, « casse probable au prochain changement » est un Majeur, et DS2-01 en est l'illustration : la règle des numéros réservés n'est écrite nulle part. Pour la question du point 4, c'est désormais le premier obstacle d'un développeur qui débarque. La correction proposée au cycle 1 reste valable : une carte d'une page dans `CLAUDE.md`, que le §1 de ce rapport peut alimenter.

### Point 5 : livraison et confidentialité

**Verdict : une mise à jour ne peut ni écraser ni exposer la base rangée dans l'app.**
- La base vit dans `assets` et `db`, pas dans les fichiers publiés.
- L'annexe ne sert que si le pointeur est absent (`depot.ts:263-264`). Elle doit être un export signé au format 2 (`:299-309`), et n'est retirée qu'après preuve du pointeur (`INSTALLATION.md`, étape 6).
- Les scripts du cycle 2 écrivent sous `donnees/` (`produire-base-livraison.ts:13-19` garde la sortie sous `donnees/`).
- Les seuls fichiers de données suivis sont des fixtures fictives (`tests/fixtures/v2/*`, `src/domaine/stock/verite.json`, décrite « table de vérité fictive »).

En revanche, le build livré dans `publication/` n'est pas celui du code audité (DS2-02).

#### DS2-02 : `publication/app` précède la phase 07.1 ; aucune garde ne lie le build publié au code

- **Gravité : Majeur.** Il passe Bloquant si la v0.2.0 est poussée sur `main` sans régénération : la première installation réelle recevrait le code d'avant ARCH-101, dont la double sortie est démontrée par le council.
- **Localisation** :
  - `publication/app/assets/index-DZWaXlWN.js`, dernier commit `62547fc` (« publication régénérée », plan 07-10) ;
  - `tests/publication.test.ts` (manifeste, fichiers, capacités, aucune comparaison avec les sources) ;
  - `.planning/REQUIREMENTS.md:80-84` (PUB-01 à PUB-05, aucun « publication régénérée depuis le commit livré ») ;
  - `INSTALLATION.md`, étapes 3 et 4 (l'installateur publie `publication/app` tel quel depuis `main`).
- **Preuve** :
  - `git log 62547fc..HEAD -- src` : 42 commits sur `src/` depuis la dernière régénération, dont toute la phase 07.1.
  - Recherche dans le bundle publié : `mouvement_en_double` 0 occurrence (avertissement de doublon, 07.1 D-03) ; « Un problème a empêché d'afficher cet écran » 0 occurrence (frontière d'erreur, FIAB-104).
  - Le gate est vert : rien ne le relie à l'état de `publication/`.
- **Scénario** : la clôture et la publication suivent le gate. Si `npm run publication` n'est pas relancé sur le commit livré, `main` reçoit le code corrigé et un bundle sans les corrections. L'installateur, qui ne compile jamais (consigne `INSTALLATION.md` §0), publie ce bundle.
- **Refactoring proposé (non appliqué)** :
  - `scripts/publication.mjs` écrit dans `A_PUBLIER.json` une empreinte des sources (`git rev-parse HEAD:src` ou sha256 de l'arbre `src/`, `capabilities.json`, `package-lock.json`) ;
  - `tests/publication.test.ts` la compare à l'arbre courant et échoue si elles diffèrent ;
  - en attendant, une case PUB explicite : « `npm run publication` relancé sur le commit tagué ».
  - Iso-fonctionnel pour l'app. Effort S.

## 3. Findings Info

- **Réception hors exécuteur commun** : déjà au backlog (MAINT-104). Noté ici parce que DS2-01 montre que la différence n'est pas que de style.
- **D-06 et D-03 (cycle 1)** : garder le journal d'un échec certain et chercher le lot de toute fiche à journal étaient des décisions de prudence. DS2-01 en montre le coût avec un identifiant v2. La proposition 3 de DS2-01 demande à Tanguy de les revoir.
- **Isolation du format 1** : propre. Aucun import de `domaine/v1` depuis l'app, seulement depuis les scripts de migration.
- **Le reste de l'écriture v2 est solide.** Points vérifiés :
  - fusion atomique ;
  - annulation de clôture limitée à une date, mouvements conservés (D-06 des gestes, `controlerAnnulationCloture.ts:1-2`) ;
  - préconditions de complétion relues sur le classeur (`operation.ts:97-107`) ;
  - comparateur unique pour les gestes et les mouvements.

## 4. Verdict

| Gravité | Nombre | IDs |
|---|---|---|
| Bloquant | 1 | DS2-01 (fiche perdue après un échec certain ou incertain, démontré par 2 tests) |
| Majeur | 1 (+1 remonté) | DS2-02 ; DS-06 (cycle 1) jugé sous-estimé, à remonter en Majeur |
| Mineur | 2 | DS2-03 (hypothèse), DS2-04 |
| Info | 4 | §3 |

**L'audit senior du cycle 2 n'est pas vert.**
- Le parcours central (« une fiche papier photographiée devient un lot juste ») a un défaut démontré. Il se déclenche sur une simple coupure réseau suivie de la fiche suivante de la même espèce : X est annoncée ajoutée sans être écrite, et Y perd sa photo.
- La correction est ciblée et ne touche pas au noyau xlsx. Les deux premières propositions de DS2-01 suffisent : numéros réservés depuis le journal, et rapprochement par identifiant et valeurs. Une phase insérée courte, avec les deux tests de la sonde en tête, suffit.
- DS2-02 doit être fermé avant le go de publication : régénérer `publication/` sur le commit tagué et ajouter la garde.
- Le reste du cycle 2 (format v2, gestes, mouvements, exécuteur, signature, migration) ne laisse aucun défaut de comportement ouvert dans le périmètre.

**Non vérifié** :
- le comportement d'Excel au-delà de 32 767 caractères (DS2-03) ;
- les gardes d'anonymat, non relancées (elles lisent `donnees/garde/`) : on s'appuie sur le re-GATE ;
- le comportement réel de la plateforme sur un `set` rejoué ou hors ligne (DS-01-R1, backlog) ;
- la sonde de DS2-01 vit dans le dossier temporaire de session : elle est à recopier dans `src/base/enregistrerFiche.test.ts` par la phase de correction.

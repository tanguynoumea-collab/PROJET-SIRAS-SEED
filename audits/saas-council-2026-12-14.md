# Audit saas-team-council : SIRAS Seed, 2026-12-14 (fin du cycle 2)

## Couche 1 : carte d'identité de l'audit

| Rubrique | Valeur |
|---|---|
| Projet | SIRAS Seed, application entièrement côté client, publiée en artifact claude.ai |
| Commit audité | e5601ec (branche `cycle/amelioration-tableau`, milestone v1.1, phases 5 à 7), arbre propre |
| Périmètre | changements depuis 9d468c9 (audit du 08/12) : 241 fichiers, +28 094 / −3 609 lignes. Format v2 du classeur, écriture v2 (`appliquerOperation`, `completerCellulesV2`), gestes tri, clôture, annulation et test, `confirmerEcriture`, migration et rejeu, signature des exports, écrans Stock et fiche du lot. Fermeture des findings du 08/12 |
| Écosystème | Node 24, Vite 8, TypeScript 6, React 19, Zustand 5, Vitest 5. Pas de backend : stockage `db` et `assets` de la plateforme. Classeur Excel écrit en XML par JSZip, photos lues par `sample` |
| Six faits de contexte | (1) Mono-tenant : une seule utilisatrice, propriétaire de l'artifact privé. (2) Authentification claude.ai, aucune authentification maison. (3) Données personnelles quasi nulles (prénoms de collecteurs), base confidentielle hors du dépôt public. (4) Aucune facturation (quota Claude Pro). (5) Trois environnements : local (adaptateur factice), artifact de test, artifact final. (6) **Prototype recetté par Tanguy, jamais installé chez l'utilisatrice : la v0.2.0 sera la première installation réelle**, depuis un artifact neuf (`.arthemis/state.json:267`, `.planning/MILESTONES.md:24`, `INSTALLATION.md:19-21`) |
| Correction du fait n°6 | Le brief remis aux auditeurs disait à tort « v0.1.0 installée chez l'utilisatrice ». Le sceptique l'a relevé. Seuls DATA-101 et DATA-102 s'appuyaient sur ce fait ; ils sont réévalués plus bas. Les autres findings n'en dépendent pas |
| Accord d'exécution | typecheck, lint, test et build autorisés (gate vert : 139 fichiers, 1 443 tests). Aucun serveur de dev, rien lu sous `donnees/` par les auditeurs |
| Roster actif | Tier 1 : saas-architecte, saas-mainteneur, saas-tests. Tier 2 : saas-tenancy, saas-securite, saas-fiabilite, saas-donnees. Spécialiste : saas-ia (capacité `sample`). Filtre : saas-sceptique |
| Non activés | saas-perfcout, saas-livraison, saas-pertinence : Tier 3 sauté, comme le 08/12 (choix de Tanguy). saas-billing : aucun paiement. saas-seo : aucune page publique. saas-conformite : seuls des prénoms de collecteurs (l'angle mort A4 du 08/12 a été traité) |
| Outillage | `rg` présent. semgrep, osv-scanner, gitleaks, madge et knip absents : mode dégradé, comme le 08/12. jscpd lancé par `npx --no-install`. Graphe d'imports et lint typé par sondes hors projet (scratchpad) |
| Mode | complet sur le roster retenu, en lecture seule. `git status --short` vide avant et après chaque agent. Seul `dist/` (ignoré par git) a été reconstruit par saas-securite |

## Couche 2 : verdict et résumé exécutif

**Verdict : livrable pour la v0.2.0, sous réserve du triage. Aucun Bloquant, un seul Majeur (ARCH-101), 26 Mineurs.** Les quatre findings graves du 08/12 restent fermés à HEAD, chacun vérifié par deux rôles :
- DATA-001 : repli sur panne passagère ;
- DATA-002 : retour à une version gardée ;
- DATA-003 : pointeur écrasé ;
- FIAB-003 : fiche à l'issue incertaine.

Le cœur du cycle 2 est sain.
- **Écriture v2 chirurgicale et vérifiée.** Contrôle complet avant toute modification, patchs réversibles, intégrité des parties du zip, relecture valeur par valeur, `fullCalcOnLoad` conservé.
- **Gestes à plusieurs tableaux atomiques.** Une clôture par fusion tient en un seul zip et un seul `set` du pointeur. Aucun état intermédiaire n'est possible.
- **Aucune erreur structurelle.** Domaine pur, aucun cycle d'imports, aucune violation de couches, aucun `any`, duplication à 0,80 %.
- **Sécurité.** Aucun secret, aucune vulnérabilité npm. L'adaptateur factice, les sourcemaps et les données réelles sont absents du bundle.
- **Tests.** 1 443 tests verts, dont les 10 fichiers de données réelles. La parité avec le cache Excel est à zéro écart.

Le seul Majeur :

- **ARCH-101 (Majeur)**, cité par architecte, mainteneur, fiabilité et données. Après une coupure (accusé perdu), une sortie dont la remarque contient un caractère retiré à l'écriture est déclarée « non enregistrée, réessayez », alors qu'elle est écrite. Un second clic l'écrit une deuxième fois. Le défaut vient de deux comparateurs de relecture stricts dans `src/base/`, alors que le domaine en a un juste. Le déclencheur plausible est le saut de ligne manuel de Word (U+000B) collé dans la remarque : il n'est pas démontré en navigateur. Fiabilité et Données le classent Mineur, l'architecte et le sceptique Majeur (voir « Arbitrages »).

Taux d'invalidation du sceptique : 27 % (9 abaissés et 1 invalidé sur 37 findings Mineur ou plus). Ce taux reste sous le seuil de 60 %, donc pas d'auto-surveillance à reprendre. L'inflation se concentre sur le mainteneur : ses 5 Majeurs ont tous été ramenés à Mineur, par absence de défaut de comportement, avec un seul développeur et au stade de prototype.

### Points NON VÉRIFIÉS

- **Couverture de code** : `@vitest/coverage-v8` n'est pas installé (TEST-108).
- **Outils de sécurité et de code mort** : sans semgrep, osv-scanner ni gitleaks, il n'y a eu ni analyse statique, ni scan OSV (notamment SheetJS 0.20.3, tarball hors registre, SEC-107), ni scan de secrets par entropie. Le repli `rg` donne 0 secret dans l'arbre et dans l'historique.
- **Code mort et graphe** : knip et madge sont absents. Ils sont remplacés par un graphe maison (0 cycle, 26 modules non atteignables) et un script d'exports (plancher, pas un inventaire).
- **Comportement réel de la plateforme** : délais, `set` ou `upload` hors ligne, rejeu d'un `set` déjà accusé, `fromCache`, CSP, droits d'un lecteur non propriétaire. Seul le contrat `.d.ts` 0.2.103 fait foi.
- **Déclencheur d'ARCH-101** : on ne sait pas si un collage depuis Office dans un `<input type="text">` garde réellement U+000B.
- **Données réelles** : base réelle, construction Excel COM, rejeu sur l'inventaire réel, taille de la base v2 face au quota `assets`. Le rôle Données n'a pas pu lire `donnees/` ; les tests réels, eux, ont tourné (rôle Tests).
- **Précision réelle de la lecture par `sample`** : il n'y a pas de corpus de vraies fiches (IA-102).

### Angles morts remontés par le sceptique

| # | Localisation | Catégorie §5.2 atteignable | Suite |
|---|---|---|---|
| A1 | Fait de contexte n°6 du brief, contredit par `.arthemis/state.json:267` | aucune (calibration du stade) | Corrigé en couche 1. Seuls DATA-101 et DATA-102 étaient pondérés sur ce fait : réévalués |
| A2 | TEST-101, `src/store/receptionStore.test.ts:354-365` et `:531-546` : le parcours cœur (photo, lecture, validation, lot) n'est jamais chaîné dans un seul test | aucune (plafond Majeur : absence de test sur un parcours critique) | Désaccord avec saas-tests (Mineur). **Porté au triage** : Majeur ou Mineur, à trancher par Tanguy |

### Arbitrages

Il n'y a pas de council d'arbitrage. Les deux désaccords restants portent seulement sur Majeur ou Mineur, sans catégorie §5.2 en jeu. Ils sont portés au triage humain avec les arguments des deux camps.

- **ARCH-101.**
  - Pour Majeur (architecte et sceptique) : le barème réserve Mineur à « aucun impact sur le comportement ». Ici, le message est faux et une double sortie est possible.
  - Pour Mineur (fiabilité et données) : il faut deux événements rares à la fois. La structure reste intacte, et la double sortie est visible dans les mouvements et annulable. La base affichée montre déjà la sortie.
  - Retenu dans ce rapport : **Majeur**, avec la dissidence notée.
- **TEST-101.** Voir l'angle mort A2. Retenu dans ce rapport : Mineur.

## Couche 3 : plan de remédiation priorisé

Ordre retenu : sévérité, puis tier, puis rayon d'impact. Les findings sont groupés par module. Les numéros entre crochets renvoient aux findings de la couche 4.

1. **Relecture après coupure : un seul comparateur** [ARCH-101 ; avec le volet comparateurs de MAINT-107 et DATA-109].
   - `confirmerEcriture.ts:34-52` (`mouvementConforme`) et `enregistrerGeste.ts:121-130` (`valeurEgale`) doivent comparer comme `valeurRelueConforme` (`operation.ts:45-54`), après `nettoyerTexte` et la normalisation des retours à la ligne. Idéalement, « écriture retrouvée » passe dans le domaine.
   - Nettoyer la remarque dès `controlerMouvement`.
   - Ajouter un avertissement `mouvement_en_double`, calqué sur `controlerTest.ts:65-74`. Il couvre aussi le renvoi après une issue incertaine.
   - Test : une remarque avec `\u000b`, un accusé perdu, puis l'issue « enregistrée, retrouvée ».
2. **Stores d'écriture** (`src/store/`, `src/base/`).
   - FIAB-102 : `remplacer` ignore une base de seq inférieur ; tous les boutons « Relire la base » sont grisés pendant une écriture ; facultatif, `SIRAS_SEQ` dans la signature.
   - FIAB-101 : un `catch` dans `executer()` des gestes et des sorties.
   - MAINT-104 : extraire `executerEcriture` commun et `store/messages.ts`.
   - MAINT-106 : un seul `MESSAGE_VERROU` et un seul traducteur d'erreurs exhaustif.
3. **Écrans** (`src/ui/`).
   - FIAB-104 : frontière d'erreur à la racine et par écran.
   - FIAB-103 : distinguer « photo absente » et « indisponible ».
   - DATA-104 : « demandez à Tanguy » au lieu de « dans Excel ».
   - ARCH-106 : `cloturesPossibles()` exposée par le domaine.
4. **Lecture des fiches** (`src/domaine/fiche-papier/`).
   - IA-101 : ajouter `nombreSacs` et `grainesParGramme` à `CHAMPS_TOUJOURS_A_VERIFIER`.
   - IA-102 : corpus d'évaluation sur vraies fiches. C'est une action humaine : il faut des photos réelles.
5. **Gardes d'anonymat du dépôt public** (`tests/`).
   - SEC-101 : lire les `.xlsx` suivis.
   - TEST-106 : échouer si git est indisponible, comme `anonymat-listes`.
6. **Tests.**
   - TEST-101 : chaîner photo, lecture, validation, lot.
   - TEST-103 : statut exact après annulation, et fusion annulée en intégration.
   - TEST-104 : falsification par modification de valeur.
   - TEST-105 : retours silencieux et date fixe dans `tests/reel`.
   - TEST-107 : horloges injectées.
   - TEST-102 : assertion tautologique du rejeu.
7. **Scripts du poste** (`scripts/`).
   - SEC-102 : neutraliser `= + - @` dans les CSV.
   - DATA-103 : garde des références par chemin résolu.
8. **Dette de lisibilité** (Mineurs du mainteneur). Ces chantiers n'ont aucun effet sur le comportement ; à placer avant les prochains gestes, pour ne pas multiplier les copies.
   - MAINT-101 : en-têtes dérivés de `SPEC_V2`.
   - MAINT-102 : ranger le format 1 sous `domaine/v1/`.
   - MAINT-103 : une seule correspondance formulaire, demande, contrôle.
   - MAINT-105 : découper `EcranValidation`, règle `complexity`.
   - MAINT-107 : duplication interne d'`ecritureV2`.
   - MAINT-110.
9. **Info à traiter avant l'installation chez l'utilisatrice**, parce que la v0.2.0 est la première installation réelle.
   - TEN-102 : une phrase « Ne partagez jamais cette app » dans `GUIDE.md`.
   - TEN-101 : règle `db` admin dans le manifeste, à décider par Tanguy.
   - DATA-101 : texte de Secours faux sur une base au format 1, inatteignable chez l'utilisatrice mais visible sur l'artifact de test.

## Couche 4 : findings détaillés

Format §8 abrégé : ID, sévérité, rôles, localisation, preuve, constat, recommandation, statut challenge. Les IDs sont stables : ce sont ceux des auditeurs.

### Bloquant

Aucun.

### Majeur

**ARCH-101 : deux comparateurs de relecture plus stricts que l'écriture, avec double sortie possible après une coupure**
- **Rôles** : saas-architecte (émetteur), saas-mainteneur (MAINT-107, volet comparateurs), saas-fiabilite, saas-donnees (DATA-109).
- **Localisation** :
  - `src/base/confirmerEcriture.ts:34-52` (`mouvementConforme`) ;
  - `src/base/enregistrerGeste.ts:121-130` (`valeurEgale`) ;
  - référence correcte : `src/domaine/xlsx/operation.ts:45-54` (`valeurRelueConforme`).
- **Preuve** :
  - OUTIL : sonde tsx sur la fixture fictive mini-v2. `"collé\u000bdepuis Word"` est relu `"collédepuis Word"`, ce qui donne `mouvementConforme` = false et `valeurRelueConforme` = true.
  - CITATION : `cellules.ts:135` nettoie à l'écriture. `confirmerEcriture.ts:50` compare en égalité stricte. `confirmerEcriture.ts:106-109` refuse avec `injoignable`, et non `incertaine`. `sortiesStore.ts:187` ne bloque que sur `incertaine`, et `:171` ne vide le formulaire qu'en cas de succès.
- **Constat** :
  - Après un accusé perdu, la sortie est écrite et la base relue la contient.
  - Le message dit pourtant « le mouvement n'a pas été enregistré. Réessayez. ».
  - Un second clic écrit une seconde ligne identique : rien ne détecte un mouvement en double.
  - `nettoyerTexte` ne retire que des caractères de contrôle rares, des demi-paires isolées et U+FFFE/FFFF. Le seul cas plausible est U+000B, collé depuis Office.
  - Les gestes ne sont pas atteints en pratique : leurs textes sont des constantes ou viennent du classeur.
- **Impact** : le stock est décompté deux fois (catégorie 4 en conséquence). Le déclencheur n'est pas démontré, d'où le plafond à Majeur.
- **Recommandation** : voir la couche 3, point 1.
- **Statut challenge** : confirmé Majeur par le sceptique. Fiabilité et Données le contestent et proposent Mineur. Porté au triage.

### Mineurs

| ID | Rôles | Localisation | Constat | Recommandation |
|---|---|---|---|---|
| MAINT-101 (+ARCH-102) | mainteneur, architecte | `colonnesV2.ts:1-2` ; `ecritureV2.ts:157-165` ; `enregistrerGeste.ts:111-119` | Le commentaire désigne `SPEC_V2` comme source unique des colonnes, mais les en-têtes sont recopiés en littéraux dans une quinzaine de modules. La liste des colonnes complétables existe en 2 exemplaires, la projection en 3 | Constantes d'en-tête et drapeau `completable` dérivés de `SPEC_V2`, ou commentaire corrigé |
| MAINT-102 (+ARCH-104, MAINT-108) | mainteneur, architecte | `ajouterLigne.ts` / `ajouterLignes.ts` ; `controlerReception.ts:8` → `controlerFiche.ts` ; `enregistrerFiche.ts:18` ; `tests/isolation-v1.test.ts:8-16` | Les modules v1 et v2 cohabitent sans frontière, sous des noms plus naturels pour le v1. La réception v2 importe des aides d'un module v1. 6 exports n'ont aucun usage, 4 modules ne servent qu'aux tests. La liste d'isolation est incomplète | Ranger le format 1 sous `src/domaine/v1/` avec sa garde ; module neutre pour `analyserTaux` et `NOMS_LISTE` ; supprimer le code mort |
| MAINT-103 | mainteneur | `gesteStore.ts:107-135` et `:256-283` ; `enregistrerGeste.ts:135-147` ; `PanneauGeste.tsx:49`, `:84-101` | La conversion formulaire → saisie est codée 2 fois, le switch type → contrôleur 3 fois. La confirmation vit dans 2 états. Ajouter un champ demande de toucher environ 10 fichiers | `controlerDemande` partagé par le store et `enregistrerGeste` ; un seul état de confirmation |
| MAINT-104 (+ARCH-103) | mainteneur, architecte | `gesteStore.ts` ↔ `sortiesStore.ts` (jscpd : 61 lignes) ; `disponibilitesReception.ts` | L'invariant d'écriture (verrou, base à jour, blocage après issue incertaine) est copié dans chaque store. `RAISON_BASE` est défini 4 fois. Le nom `disponibilitesReception` ne dit pas que le module sert aussi aux gestes et aux sorties | `executerEcriture` commun, `store/messages.ts`, renommer en `disponibilites.ts` |
| MAINT-105 | mainteneur | `EcranValidation.tsx` (651 lignes, complexité 83 contre 63 le 08/12) ; `creerReceptionStore` (577 lignes) | Les trois fichiers les plus modifiés grossissent encore. Aucune règle `complexity` n'est configurée. Le double bouton de retour (ancien MAINT-001) est toujours là. Remontée en Majeur refusée | `complexity: ['warn', 20]`, découper `EcranValidation`, supprimer un des deux boutons |
| MAINT-106 | mainteneur | `enregistrerFiche.ts:68`, `:382-395` ; `enregistrerMouvement.ts:149-162` ; `enregistrerGeste.ts:225-247` ; `erreurs.ts:23` | La traduction erreur → refus existe en 3 copies, sans exhaustivité. Le délai de réessai annoncé diffère : « une minute » ou « un instant » | `refusDepuisErreurEcriture` complet avec `never` ; `MESSAGE_VERROU` unique |
| MAINT-107 | mainteneur | `ecritureV2.ts:82-153` ↔ `:194-246` ; `ValeurAttendue` défini 2 fois | La validation d'une cellule et l'application des remplacements sont écrites deux fois. Le volet « comparateurs » est fusionné dans ARCH-101 | `preparerCellule`, `appliquerRemplacements`, un seul type |
| MAINT-110 | mainteneur | `lectureV2.ts:135` ; `depot.ts:66-85`, `:168-173`, `:209-214` ; `DependancesGeste` ×2 | `slice(2)` dépend de l'ordre de `TABLES_LISTES`. La lecture du pointeur est écrite 3 fois. Deux types portent le même nom | Liste explicite, réutiliser `lirePointeur`, renommer un des types |
| ARCH-106 | architecte | `GesteCloture.tsx:18-21` ↔ `controlerCloture.ts:121` | La règle « fusion réservée à un lot Disponible » est écrite à la fois dans l'UI et dans le domaine | `cloturesPossibles()` exposée par le domaine |
| IA-101 | ia | `versSaisie.ts:42-48` | `nombreSacs` et `grainesParGramme` peuvent être repliés en champs « sûrs » sur une confiance non calibrée | Les ajouter à `CHAMPS_TOUJOURS_A_VERIFIER` |
| IA-102 | ia | lecture des fiches (reprise d'IA-004) | Aucun corpus d'évaluation sur de vraies fiches | Corpus de 10 à 20 photos réelles, avec un taux par champ |
| SEC-101 | securite | `tests/anonymat-listes.test.ts:17-18`, `:38-39` | La garde d'anonymat ignore les `.xlsx` suivis par git. Les fixtures actuelles sont fictives, le risque est latent (catégorie 3 si une fixture venait de la base) | Extraire le texte des `.xlsx` suivis et passer `chercherEmpreintes`, ou liste blanche par sha-256 |
| SEC-102 | securite | `src/domaine/anomalies/formats.ts:21-23` ; `src/domaine/migration/rapports.ts:8` | Les CSV des scripts ne neutralisent pas `= + - @`. Exemple : une remarque « -5 sacs » s'affiche `#NOM?` dans Excel | Préfixer d'une apostrophe, et ajouter un test |
| TEST-101 | tests | `receptionStore.test.ts:354-365`, `:531-546` | Le parcours cœur (photo, lecture, validation, lot relu) n'est jamais chaîné dans un seul test. Angle mort A2 : peut-être Majeur | Un test qui enchaîne `ajouterPhotos`, `lireFichesRestantes` et `valider` |
| TEST-102 | tests | `scripts/migration/rejeu.test.ts:80-87` ; `rejouer-inventaire.ts` | Une assertion est tautologique. La décision finale du rejeu n'a aucun test | Extraire la décision dans `rejeu.ts` et la tester |
| TEST-103 | tests | `enregistrerGeste.test.ts:216` ; `operation.test.ts:137` | L'annulation de clôture n'a qu'une assertion négative (`not.toBe('Éliminé')`). Aucune annulation de fusion n'est testée en intégration | Statut exact attendu, et test « fusion puis annulation » |
| TEST-104 | tests | `signature.test.ts:95-107` | La falsification n'est testée que par l'ajout d'une ligne, jamais par la modification d'une valeur | `it.each` avec une cellule modifiée par table |
| TEST-105 | tests | `tests/reel/gestes-reels.test.ts:19`, `:40`, `:54`, `:69`, `:108` | Des `return` silencieux et l'horloge murale : un faux vert est possible si la base n'a plus de candidat | `skipIf` après chargement, date fixe |
| TEST-106 | tests | `tests/anonymat-depot.test.ts:83-87` ; `tests/livraison.test.ts:48-53` | Deux gardes de confidentialité passent si git échoue | Échec volontaire et `maxBuffer`, comme `anonymat-listes` |
| TEST-107 | tests | `creerClaudeFactice.test.ts:113-117` ; `contrat.factice.test.ts:20`, `:26` ; `EcranExport.tsx:49` | Assertion de durée sur l'horloge murale ; horloge de l'export non injectée (TEST-004 et TEST-007 ouverts) | `vi.useFakeTimers()`, horloge injectée |
| FIAB-101 | fiabilite | `enregistrerGeste.ts:249` ; `gesteStore.ts:151-169` ; `PanneauGeste.tsx:136` ; `enregistrerMouvement.ts:171` | Une exception pendant la préparation d'un geste ou d'une sortie est ignorée par `void` : aucun message ne s'affiche. Aucun risque pour les données | `catch` qui transforme l'exception en refus affiché |
| FIAB-102 (+note de l'architecte) | fiabilite, donnees, architecte | `baseStore.ts:119-131`, `:136-147` ; `gesteStore.ts:208-221` ; `EtatBase.tsx:202-207` ; `FormulaireSortie.tsx:189-193` ; `EcranExport.tsx:67` | Une relecture lente pendant une écriture remet en mémoire la base précédente. Elle lève `baseARelire` et le blocage d'incertitude. Un export signé peut alors manquer la dernière écriture, sans avertissement ; Secours ne compare que des comptes. La base réelle n'est jamais faussée | Ignorer une base de seq inférieur ; griser les boutons pendant `ecritureEnCours` ; `SIRAS_SEQ` dans la signature |
| FIAB-103 | fiabilite | `src/base/photos.ts:16-18` ; `PhotoLot.tsx:27`, `:34` | Une panne de lecture de la photo s'affiche « Pas de photo pour ce lot (saisi avant l'app) » | État « indisponible » avec un bouton Réessayer |
| FIAB-104 | fiabilite | `src/main.tsx:21-23` | Il n'y a aucune frontière d'erreur React : une exception au rendu donne une page blanche | Frontière à la racine et une par écran, en français, avec « Recharger » |
| DATA-103 | donnees | `scripts/migration/rejeu.ts:183-196` ; `migrer.ts:38-41` ; `scripts/base/preparer-base.ps1:9`, `:53` | La protection des références compare des chaînes : `"donnees/migration/"` passe (sonde). `migrer.ts` et `preparer-base.ps1` peuvent écraser les références. Cela touche seulement le poste de Tanguy | Garde par chemin résolu, appliquée aussi à `migrer.ts` |
| DATA-104 | donnees | `src/domaine/gestes/types.ts:130` | « Une nouvelle clôture se fait dans Excel » mène à une impasse : un export retouché est refusé par la signature | « Demandez à Tanguy », et documenter la boucle de correction |

### Info

| ID | Rôles | Constat court |
|---|---|---|
| ARCH-105 | architecte | `src/ui/stock/baseDeTestV2.ts:13` importe `tests/fabriques`. Le fichier n'est importé que par des tests, donc il est absent du bundle |
| MAINT-109 | mainteneur | 190 références « D-xx » sans numéro de phase (ancien MAINT-006) |
| MAINT-111 (+DATA-107) | mainteneur, donnees | Deux définitions de la première ligne libre (`lectureV2.ts:179`, `ecritureV2.ts:23`). Ancien DATA-008 |
| IA-103, IA-104 (+SEC-106) | ia, securite | Le prompt ne dit pas que le texte de la fiche est une donnée et non une consigne ; aucune longueur maximale sur les chaînes du modèle. Injection bornée par zod, validation humaine et `inlineStr` |
| TEN-101 | tenancy | `capabilities.json:4` `"db": {}` sans règles (reprise de TEN-001). Aucun chemin d'abus en Pro privé |
| TEN-102 | tenancy | `GUIDE.md:65` ne dit pas de ne jamais partager l'app (reprise de TEN-003). **À traiter avant la première installation** |
| TEN-103 | tenancy | `scripts/dev/annexeDev.ts` sert la base préparée à toute requête. Le risque n'existe qu'avec `vite --host` |
| SEC-103 | securite | Le nom du développeur figure dans `docProps/core.xml` de `tests/fixtures/v2/mini-v2.xlsx` |
| SEC-104 | securite | Aucun plafond de taille sur le classeur de secours ni sur la décompression (ex-SEC-001) |
| SEC-105 (+DATA-106) | securite, donnees | La signature ne couvre que les valeurs de saisie, pas les formules ni `TabRepriseV1` (ex-SEC-002) |
| SEC-107 | securite | SheetJS installé hors registre, invisible pour `npm audit` (ex-SEC-004) |
| TEST-108 | tests | Couverture non mesurable ; `passWithNoTests: true` (TEST-006) |
| TEST-109 | tests | Aucun E2E ni test de fumée de `main.tsx`. La suite dure 7 min, dont 215 s pour la boucle de pannes (TEST-002) |
| DATA-101 | donnees | Abaissé de Majeur à Info (fait n°6 corrigé). Une bascule v1 → v2 dans un artifact existant perdrait les saisies v1 postérieures à l'export, et Secours promet à tort une version récupérable. Cela ne concerne que l'artifact de test de Tanguy : l'utilisatrice part d'un artifact neuf. Reste un texte faux, à corriger à bas coût |
| DATA-105 | donnees | Capacité bornée (TabTests : environ 4,6 ans), sans jauge ni outil d'extension v2. Le refus est propre |
| DATA-108 | donnees | Courant v2 corrompu avec une précédente au format 1 : le message « ancien format » est trompeur |

### Statut des findings de l'audit du 08/12

| ID | Statut à HEAD | Vérifié par |
|---|---|---|
| DATA-001 / FIAB-001 | Fermé | données, fiabilité (`depot.ts:97-103`, `:124` ; tests `depot.enregistrer.test.ts:393`, `:409`, `:429`) |
| DATA-002 | Fermé (code) | données (`depot.ts:372-384` ; `Secours.tsx:148-150`). Réserve sur le format 1 : voir DATA-101 (Info) |
| DATA-003 / FIAB-002 | Fermé | données, fiabilité (`depot.ts:203-217`, file `enFile`) |
| DATA-R01 | Fermé | données (`depot.ts:90-91` ; `confirmerEcriture.ts:111`) |
| FIAB-003 | Fermé | fiabilité (`receptionStore.ts:633-635`, `:713-714` ; `EcranValidation.tsx:625`, `:635`) |
| FIAB-007 | Ouvert (Mineur, backlog 999.2) | fiabilité. Aucun délai sur `db`, `assets` et `/_blob`. Au cycle 2, un appel bloqué garde le verrou `'geste'` |
| ARCH-001, ARCH-002 | Fermés | architecte (0 cycle d'imports, restauration sous verrou) |
| ARCH-003, ARCH-004 (+TEN-002), ARCH-005 | Ouverts | architecte, tenancy |
| MAINT-001 | Ouvert, aggravé | Voir MAINT-105 |
| MAINT-002, MAINT-003 | Ouverts, étendus | Voir MAINT-106 |
| MAINT-006, MAINT-008 | Ouverts | Voir MAINT-109 et MAINT-105 |
| MAINT-007 | Fermé | `exhaustive-deps` réactivé |
| MAINT-009 | Fermé en partie | Nouvel homonyme : voir MAINT-110 |
| TEST-001, TEST-003 | Fermés en partie | Voir TEST-101 et TEST-105 |
| TEST-002, TEST-004, TEST-006, TEST-007 | Ouverts | Voir TEST-107, TEST-108, TEST-109 |
| TEST-005 | Fermé | `enregistrerFiche.test.ts:585-587` |
| TEN-001, TEN-003 | Ouverts | Voir TEN-101 et TEN-102 |
| SEC-005 | Fermé pour le texte | La partie binaire est reprise en SEC-101 |
| IA-001 | Fermé en partie | ia (D-09) |
| IA-002, IA-003, IA-004 | Ouverts | Voir IA-103, IA-104, IA-102 |

### Cross-challenge (paires dont les deux agents ont tourné)

- **Architecte ↔ Tenancy** : aucune décision d'autorisation n'est laissée au navigateur. Les écritures du cycle 2 (gestes, mouvements, annulation de clôture, versions) passent toutes par `calculerDisponibilites` et par la garde de fond du dépôt (`depot.ts:153-154`, `:265`). Accord.
- **Architecte ↔ Tests** : la logique des gestes est testable hors composant ; les quatre contrôleurs sont testés sans DOM. Un trou est relevé en commun : aucun test de reprise après coupure avec un caractère retiré par `nettoyerTexte` (ARCH-101).
- **Tenancy ↔ Données** : sans objet en mono-tenant. La règle `db` du manifeste (TEN-101) reste le seul garde-fou côté plateforme.
- **Fiabilité ↔ Données** :
  - Une clôture par fusion (deux lots, deux tableaux) tient en un zip et un `set`. Aucun état intermédiaire n'est observable.
  - ARCH-101 : les deux rôles confirment le mécanisme et le classent Mineur. Données ajoute DATA-109 (aucun avertissement de doublon de mouvement), fusionné dans ARCH-101.
  - FIAB-102 : confirmé par Données. La base réelle n'est jamais faussée ; le défaut porte sur la mémoire et sur l'export signé.

## Annexe : écartés

- **DATA-102, invalidé.** Les photos des fiches reçues en 0.1.0 sont rangées sous `photos/<numéro>`, alors que la 0.2.0 lit `photos/<identifiant>`. Mais aucune photo 0.1.0 n'existe chez l'utilisatrice, qui n'a jamais eu la 0.1.0. Sur l'artifact de test de Tanguy, le message trompeur reste couvert par FIAB-103.
- **Proposition de remonter MAINT-105 en Majeur (ancien MAINT-001), rejetée.** Le sceptique n'élève jamais une sévérité, et l'arbitrage du 08/12 tient.
- **Majeurs du mainteneur ramenés à Mineur** : MAINT-101, MAINT-102, MAINT-103, MAINT-104, MAINT-105. Ce sont des duplications et des frontières floues, sans défaut de comportement démontré, avec un seul développeur et au stade de prototype.
- **Abaissés en Info** :
  - DATA-101 : inapplicable chez l'utilisatrice ;
  - DATA-105 : horizon de plusieurs années ;
  - MAINT-109 : préférence ;
  - ARCH-105 : sans impact sur le bundle.
- **Fusions** :
  - ARCH-102 dans MAINT-101 ;
  - ARCH-104 et MAINT-108 dans MAINT-102 ;
  - ARCH-103 dans MAINT-104 ;
  - volet comparateurs de MAINT-107 et DATA-109 dans ARCH-101 ;
  - note de l'architecte dans FIAB-102 ;
  - DATA-107 dans MAINT-111 ;
  - DATA-106 dans SEC-105 ;
  - SEC-106 dans IA-103 et IA-104.
- **Fusions refusées** :
  - FIAB-103 avec DATA-102 : DATA-102 est invalidé.
  - SEC-101 avec TEST-106 : ce sont deux défauts distincts, regroupés au point 5 du plan.

## Transition

- Aucun spécialiste non activé n'est devenu pertinent.
- Suite ARTHEMIS : triage par Tanguy (checkpoint `triage`). Il y a un Majeur à trancher (ARCH-101), plus la sévérité de TEST-101 (angle mort A2). Les findings retenus repartent en phase insérée (`/gsd:insert-phase`), suivie du gate puis de `/saas-council-role` sur les IDs corrigés. Ensuite vient AUDIT_SENIOR.

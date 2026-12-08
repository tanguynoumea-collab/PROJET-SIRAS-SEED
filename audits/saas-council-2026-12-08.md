# Audit saas-team-council : SIRAS Seed, 2026-12-08

## Couche 1 : carte d'identité de l'audit

| Rubrique | Valeur |
|---|---|
| Projet | SIRAS Seed, app purement cliente publiée en artifact claude.ai |
| Commit audité | 9d468c9 (après le quick 261207-l25), arbre propre |
| Écosystème | Node 24, Vite 8, TypeScript 6, React 19, Zustand 5, Vitest 5 ; pas de backend, stockage db et assets de la plateforme ; classeur Excel écrit en XML par JSZip ; lecture des photos par `sample` |
| Six faits de contexte | mono-tenant, une seule utilisatrice propriétaire de l'artifact privé ; authentification claude.ai, aucune auth maison ; données personnelles quasi nulles (prénoms de collecteurs sur les photos), base confidentielle ; aucune facturation (quota Claude Pro) ; environnements local (factice), artifact de test, artifact final ; stade prototype, livraison imminente |
| Accord d'exécution | typecheck, lint, test, build autorisés (gate du cycle : 690 tests verts) |
| Roster actif | Tier 1 : saas-architecte, saas-mainteneur, saas-tests. Tier 2 : saas-tenancy, saas-securite, saas-fiabilite, saas-donnees. Spécialiste : saas-ia (appel au modèle par la capacité `sample`, sans SDK). Filtre : saas-sceptique |
| Non activés | saas-perfcout, saas-livraison, saas-pertinence (Tier 3 sauté : prototype à une utilisatrice, choix de Tanguy) ; saas-billing (aucun paiement) ; saas-seo (aucune page publique) ; saas-conformite (données personnelles réduites aux prénoms des collecteurs ; voir l'angle mort A4, qui la rend pertinente) |
| Outillage | rg présent. semgrep, osv-scanner, gitleaks, jscpd installés : absents (jscpd lancé par npx). madge et knip refusés par les permissions |
| Mode | complet sur le roster retenu, lecture seule, `git status` identique avant et après chaque agent |

## Couche 2 : verdict et résumé exécutif

**Verdict : non livrable en l'état. Un Bloquant (catégorie 4, perte de données) et trois Majeurs, tous dans le dépôt de la base et la reprise des fiches.** Le reste (sécurité, accès, IA, architecture) est sain pour le stade. Le domaine est pur et bien testé : 690 tests, aucun `any`, 0,66 % de duplication, aucun secret, aucune vulnérabilité npm, et un build reproductible identique à `publication/`.

- **DATA-001 (Bloquant)** : une panne réseau passagère à la lecture de la version courante fait repartir l'app de la version précédente, sans blocage. L'enregistrement suivant efface en silence la dernière fiche ou sortie validée.
- **DATA-003 (Majeur)** : deux onglets, ou deux appareils, et un envoi de plus de 30 s : le premier écrase le pointeur du second.
- **FIAB-003 (Majeur)** : une fiche à l'issue incertaine reste validable ou rejetable. Le journal est effacé, avec un risque de lot en double (angle mort A1).
- **DATA-002 (Majeur)** : la restauration promet que l'ancienne version reste récupérable, mais aucune voie ne le permet.

Taux d'invalidation du sceptique : 0 % (15 abaissés sur 57). Le seuil de 60 % n'est pas atteint, donc pas d'auto-surveillance à reprendre.

### Points NON VÉRIFIÉS

- Analyse statique semgrep, scan OSV (dont SheetJS, tarball hors registre npm), scan gitleaks à entropie : outils absents. Le repli `rg` couvre seulement des motifs listés : 0 secret dans l'arbre et dans `git log -p` (270 commits).
- Couverture de code : fournisseur non installé.
- Code mort (knip) et cycles (madge) : refusés par les permissions. Remplacés par un graphe d'imports maison (1 cycle) et une sonde grep (5 exports morts).
- Absence de **valeurs** de la base dans les documents suivis : non vérifiable sans lire la base (SEC-005). L'outil du projet `scripts/recette/verifier-anonymat.ts` est à lancer par Tanguy.
- Comportement réel de la plateforme (délais, `/_blob` juste après un envoi, quotas réels, CSP) : contrat 0.2.103 seulement.
- Promesses non gérées : lint non typé (`no-floating-promises` absent), revue par lecture seulement.

### Angles morts remontés par le sceptique

| # | Localisation | Catégorie §5.2 atteignable | Re-vérification |
|---|---|---|---|
| A1 | `src/store/receptionStore.ts:455-470`, `src/base/enregistrerFiche.ts:68`, `:200-207` | 4 (corruption : lot en double). Après un premier enregistrement réussi sans accusé, une nouvelle validation donne `base_modifiee`, efface le journal et remet la fiche « à valider ». Une seconde validation peut proposer un autre numéro et écrire le même lot deux fois | `/saas-council-role donnees` après correction de FIAB-003 |
| A2 | `src/ui/reglages/Secours.tsx:59-69`, `src/base/depot.ts:111-148` | 4. Une écriture de réception lancée avant une restauration, et terminée après, écrase la restauration alors que l'écran affiche « Base restaurée » | `/saas-council-role architecte` |
| A3 | `src/base/depot.ts:156-158` | 4. La conservation sur deux écritures, sans voie de récupération (DATA-002), rend la perte de DATA-001 définitive | `/saas-council-role donnees` |
| A4 | Dépôt GitHub PUBLIC (vérifié : `gh repo view --json visibility` donne PUBLIC) | proche de la catégorie 2 (exposition). Le nom de l'utilisatrice et celui de son organisation apparaissent dans 82 fichiers Markdown suivis (`CLAUDE.md`, `QUESTIONS_UTILISATRICE.md`, `.planning/**`, `.arthemis/**`). Aucune valeur de la base n'est suivie, mais l'identité de la cliente et le contexte de son stock sont publics. Le dépôt public est une décision de Tanguy (D-06) ; l'exposition du nom n'a pas été tranchée | `/saas-council-role conformite` ; décision de Tanguy |

A1, A2 et A3 se rattachent aux findings DATA-001, FIAB-003 et ARCH-001. Ils passent en tête du plan de remédiation, avant les Majeurs (règle « perte de données d'abord »).

### Arbitrages

Il n'y a pas eu de council de re-jugement en aveugle. Les trois points débattus relèvent d'une décision de Tanguy ou d'une règle fermée :
1. **DATA-001, Bloquant ou Majeur.** Le chemin est démontré maillon par maillon, et la catégorie 4 ne se plafonne pas au stade (§5.3, règle 3). Retenu : **Bloquant**.
2. **IA-001.** Les champs « sûrs » sont repliés par la décision 03-D05 de la phase 3, alors que la confiance n'est pas calibrée (IA-004). Retenu : Mineur, **décision de Tanguy au triage**.
3. **TEST-002 et la porte 6 E2E.** Déjà inscrite comme porte non couverte (GATE-1-P6), à trancher au go de publication : outillage ou renoncement daté.

## Couche 3 : plan de remédiation priorisé

Ordre : sévérité, puis rayon d'impact (la base entière), puis regroupement par module.

| Rang | IDs | Module | Action |
|---|---|---|---|
| 1 | DATA-001 (+ FIAB-001), A3 | `src/base/depot.ts` `charger()`, `src/plateforme/lireAssetTexte.ts`, `src/store/disponibilitesReception.ts`, `src/ui/shell/EtatBase.tsx` | Se replier seulement sur une corruption avérée (sha256 faux, 404 réel). Une erreur réseau ou 5xx lève `injoignable`. En repli, aucune écriture (base en lecture seule) tant que l'utilisatrice n'a pas accepté de repartir de la version précédente. Test : panne passagère du courant, puis tentative d'enregistrement, qui doit être refusée |
| 2 | FIAB-003, A1 | `src/store/receptionStore.ts` `valider()`, `src/ui/reception/EcranValidation.tsx`, `src/base/enregistrerFiche.ts` | Une fiche en « enregistrement » n'est jamais revalidée ni rejetée : relire la base, puis `reprendreFiches`, sur le modèle de `bloqueJusquaRelecture` des sorties. Distinguer un échec avant `set` (certain) d'un échec après (incertain). Test : accusé perdu, puis nouveau clic sur Valider, sans doublon ni journal effacé |
| 3 | DATA-003 (+ FIAB-002), ARCH-001, A2 | `src/base/depot.ts` `enregistrer()` / `restaurer()`, `src/ui/reglages/Secours.tsx` | Relire `base/pointeur` après le renouvellement du bail et refuser si le seq a bougé. Sérialiser toutes les écritures (fiche, sortie, restauration) dans le dépôt lui-même. Tests : bail expiré pendant l'envoi ; restauration pendant un enregistrement |
| 4 | DATA-002 | `src/ui/reglages/VersionsBase.tsx`, `src/ui/reglages/Secours.tsx`, `src/base/depot.ts` | Ajouter « Revenir à cette version » (relecture de l'asset, sha256, enregistrement avec l'origine restauration), ou corriger le message de Secours. Montrer l'écart de lots et de sorties avant de confirmer |
| 5 | FIAB-004, DATA-004, FIAB-005 | `src/base/depot.ts:35-42`, Réglages | Code dédié pour les quotas (« espace plein : contactez Tanguy »), jauge `usage` avec alerte à 80 %, ménage des assets orphelins |
| 6 | IA-001, IA-004 | `src/ui/reception/EcranValidation.tsx`, `versSaisie.ts` | Décision de Tanguy : déplier les champs sûrs, ou rabattre masses, numéro et champs libres à « à vérifier », tant que le corpus réel n'est pas mesuré |
| 7 | MAINT-002, MAINT-003, MAINT-004 (+ DATA-005) | `src/base/erreurs.ts`, `enregistrerFiche.ts`, `enregistrerSortie.ts`, `receptionStore.ts` | Traduction d'erreurs partagée et exhaustive (`switch` + `never`), messages uniques, `numerosDeLaFile` normalisé et commun |
| 8 | TEST-001, TEST-002, TEST-003 | tests | Test de bout en bout de la réception sur le factice. Smoke Playwright, selon l'arbitrage de la porte 6. Signaler les tests réels sautés |
| 9 | Mineurs restants | divers | Au backlog (voir la couche 4) |

## Couche 4 : findings détaillés

Format §8 condensé. Les preuves complètes figurent dans les rapports des agents (session du 2026-12-08). Statut « confirmé » ou « abaissé » = verdict du sceptique.

### Bloquant

**DATA-001** (émetteurs : saas-donnees, saas-fiabilite FIAB-001)
- Localisation : `src/base/depot.ts:70-88`, `src/plateforme/lireAssetTexte.ts:12`, `src/ui/shell/EtatBase.tsx:52-57`, `src/base/enregistrerFiche.ts:240`, `src/base/enregistrerSortie.ts:220`.
- Preuve : `charger()` avale toute erreur (`catch { // candidat illisible : on essaie le suivant }`) et renvoie `seq: pointeur.courant.seq` même en repli. `lireAssetTexte` transforme un 5xx en `introuvable`. `repli` n'est lu que par `EtatBase.tsx:52`, pour un bandeau.
- Constat : une panne passagère fait charger l'ancienne version avec le seq courant. L'écriture suivante passe le contrôle de seq et retire la dernière saisie de la version courante. L'asset est supprimé deux écritures plus tard.
- Rayon d'impact : toute la base de l'utilisatrice.
- Statut : confirmé par le sceptique ; Bloquant retenu (arbitrage 1).

### Majeurs

**DATA-002** (saas-donnees) : `src/ui/reglages/Secours.tsx:122-125` promet « Votre version actuelle reste récupérable parmi les 3 versions gardées ». `VersionsBase.tsx:39-46` affiche seulement la liste, et `depot.restaurer()` n'accepte qu'un export signé. La recette 03-09 avait restauré un export Excel, pas une version gardée. Confirmé.

**DATA-003** (saas-donnees, saas-fiabilite FIAB-002) : `src/base/depot.ts:104-153`. Le pointeur est lu une seule fois (l.111), puis `set` est fait après le renouvellement du bail (l.143-148), sans relecture. Un bail expiré pendant un envoi lent laisse un autre onglet écrire, puis le premier écrase son pointeur. Confirmé.

**FIAB-003** (saas-fiabilite) : `src/store/receptionStore.ts:453-477`, `src/ui/reception/EcranValidation.tsx:160`, `src/base/enregistrerFiche.ts:64-75`, `:203-208`. `valider()` ne regarde pas le statut « enregistrement ». Valider et Rejeter restent actifs, et `remettreAValider` efface le journal. Les sorties traitent déjà ce cas. Confirmé (voir l'angle mort A1).

### Mineurs

| ID | Émetteur | Localisation | Constat | Statut |
|---|---|---|---|---|
| IA-001 | saas-ia | `EcranValidation.tsx:454-461`, `:506` ; `versSaisie.ts:149-153` | Champs « sûrs » (confiance auto-déclarée) repliés, Valider actif sans les déplier | abaissé de Majeur (décision 03-D05) ; décision de Tanguy |
| IA-004 | saas-ia | `.planning/todos/pending/2026-12-03-caler-lecture-sur-vraies-fiches.md` | Aucun corpus d'évaluation de la lecture | confirmé |
| ARCH-001 | saas-architecte | `Secours.tsx:59-68`, `baseStore.ts:32`, `depot.ts:105-114` | Restauration sans verrou d'écriture, sans contrôle de seq | abaissé de Majeur ; voir A2 |
| ARCH-002 | saas-architecte | `domaine/sorties/rectification.ts:7`, `domaine/fiche/construireFiche.ts:7` | Seul cycle d'imports (`formaterDate`) | confirmé |
| ARCH-004 | saas-architecte, saas-tenancy (TEN-002) | `ui/stock/PhotoLot.tsx:8-14`, `ui/diagnostic/Diagnostic.tsx:14-33` | `db` brut exposé aux composants ; Diagnostic contourne la plateforme résolue et écrit dans db en production | confirmé |
| ARCH-005 | saas-architecte | `store/disponibilitesReception.ts`, `ui/reglages/Secours.tsx:40` | Règle de permission recalculée dans Secours, module nommé « réception » | confirmé |
| TEST-001 | saas-tests | `store/receptionStore.test.ts:277-288`, `:437-452` | Réception jamais testée de bout en bout (lecture, validation, lot relu) | abaissé de Majeur (prouvée en recette 03-09) |
| TEST-002 | saas-tests | `main.tsx`, `plateforme/image/canvasMoteur.ts` | Aucun test de l'app assemblée ni du moteur d'image | abaissé de Majeur ; arbitrage 3 |
| TEST-003 | saas-tests | `tests/reel/*.test.ts` | Tests réels sautés sans signal hors du poste | confirmé |
| TEST-004 | saas-tests | `creerClaudeFactice.test.ts:113-117`, `contrat.factice.test.ts:20,26` | Assertions dépendantes de l'horloge murale | confirmé |
| TEST-005 | saas-tests | `base/enregistrerFiche.test.ts:585` | Assertion vide | confirmé |
| MAINT-001 | saas-mainteneur | `ui/reception/EcranValidation.tsx:96-530` | Composant de complexité 63 ; deux boutons identiques « ← File » et « Retour à la file » | abaissé de Majeur |
| MAINT-002 | saas-mainteneur | `enregistrerFiche.ts:178-235`, `enregistrerSortie.ts:163-196` | Traduction d'erreurs copiée-collée, non exhaustive | abaissé de Majeur |
| MAINT-003 | saas-mainteneur | `enregistrerFiche.ts:48`, `erreurs.ts` | Deux textes pour le même verrou (« une minute » et « un instant ») | confirmé |
| MAINT-004 | saas-mainteneur, saas-donnees (DATA-005) | `store/receptionStore.ts:439-444`, `:481-486` | Numéros de la file calculés deux fois, sans la normalisation du contrôle | confirmé |
| MAINT-005 | saas-mainteneur | `versSaisie.ts:37-61`, `EcranValidation.tsx:26-64` | Listes de champs non exhaustives (4 à 14 fichiers par champ) | confirmé |
| MAINT-009 | saas-mainteneur | `enregistrerFiche.ts:15`, `versSaisie.ts:162-163`, `depot.ts:163`, `:192` | `CodeRefus` homonyme, argument trompeur, variable `bascule` redondante, durée en dur | confirmé |
| DATA-004 | saas-donnees, saas-fiabilite (FIAB-004, FIAB-005) | `base/reception.ts`, `base/depot.ts:35-42`, `store/receptionStore.ts:338-355` | Quotas non surveillés et mal traduits (« injoignable ») ; trois sources d'assets orphelins, sans ménage | confirmé (FIAB-004 abaissé de Majeur) |
| FIAB-006 | saas-fiabilite | `enregistrerFiche.ts:295-325` | La reprise au démarrage remet à valider une fiche qu'un autre onglet enregistre | confirmé |
| FIAB-007 | saas-fiabilite | `store/baseStore.ts:86-97`, `ui/shell/EtatBase.tsx` | Aucun délai sur db, assets et `/_blob` : ouverture sans fin possible | confirmé |

### Info

| ID | Constat |
|---|---|
| TEN-001 | Aucune règle db dans le manifeste (lecture « view », écriture « interact » par défaut). Latent tant que l'artifact reste privé (abaissé de Mineur) |
| TEN-003 | La confidentialité repose sur le caractère privé de l'artifact : à dire dans le guide |
| IA-002 | Le prompt ne dit pas que le texte des images est une donnée (abaissé de Mineur) |
| IA-003 | Pas de longueur maximale sur les chaînes lues (abaissé de Mineur) |
| IA-005, IA-006, IA-007 | Coût tenu (10 fiches par clic, aucun réessai) ; niveau stocké = niveau demandé ; aucune donnée de la base dans le prompt |
| ARCH-003 | Les stores atteignent `baseStore` en singleton (abaissé de Mineur) |
| ARCH-006, ARCH-007 | Deux moteurs xlsx, divergence bien couverte ; deux lectures complètes par enregistrement, voulu |
| SEC-001 à SEC-005 | Zip de restauration sans plafond (auto-indisponibilité) ; signature d'export forgeable, modèle de menace assumé ; injection de prompt bornée ; SheetJS hors registre ; valeurs de la base dans les documents non vérifiées |
| TEST-006, TEST-007 | `passWithNoTests: true` ; horloge non injectée dans `EcranExport.tsx:47` |
| MAINT-006, MAINT-007, MAINT-008, MAINT-010 | Références D-xx sans préfixe de phase ; `exhaustive-deps` désactivé ; aucune règle de complexité ; 5 exports morts (abaissés de Mineur pour les trois premiers) |
| DATA-006 à DATA-010 | Intégrité intra-feuille non prouvée (abaissé) ; écarts volontaires entre l'app et Excel ; deux définitions de la première ligne libre ; aucun rappel d'export ; numéros historiques non trimés (non vérifié) |
| FIAB-008 | Aucune boucle sans plafond, aucun réessai ; pas d'observabilité |

### Cross-challenge (paires dont les deux agents ont tourné)

- **Architecte ↔ Tenancy** : aucune décision d'autorisation laissée au navigateur au-delà des statuts de capacité. La plateforme est fermée par défaut (`resoudrePlateforme`). Accord.
- **Architecte ↔ Tests** : domaine testable hors composant (hexagonale légère, injection depuis `main.tsx`). Le trou est au câblage (TEST-001), pas dans la structure. Accord.
- **Tenancy ↔ Données** : sans objet en mono-tenant. La règle db du manifeste (TEN-001) est le seul garde-fou de plateforme disponible.
- **Fiabilité ↔ Données** : même constat indépendant pour DATA-001 / FIAB-001 et DATA-003 / FIAB-002. `set` est « last-writer-wins » sans précondition : seule la discipline applicative protège. Accord, et confirmation croisée du Bloquant.

## Annexe : écartés

Aucun finding n'a été invalidé par le sceptique. Les fusions sont : FIAB-001 dans DATA-001, FIAB-002 dans DATA-003, DATA-005 dans MAINT-004, TEN-002 dans ARCH-004, FIAB-004 et FIAB-005 dans DATA-004. La contradiction soulevée par l'orchestrateur sur DATA-002 (restauration d'une version gardée pendant la recette 03-09) est levée : la recette avait restauré un export Excel par Réglages › Secours.

## Transition

- Spécialiste non activé devenu pertinent : **saas-conformite**, pour l'angle mort A4 (nom de la cliente dans le dépôt public). Commande : `/saas-council-role conformite`.
- Suite ARTHEMIS : triage par Tanguy (checkpoint `triage`). DATA-001 (Bloquant de catégorie 4) bloque le triage et ne peut pas être reporté. Les findings retenus partent en phase insérée, puis le gate est relancé, puis `/saas-council-role` vérifie les IDs corrigés.

---

## Re-vérification ciblée après la phase 04.1 (2026-12-08)

Rôles relancés : saas-donnees, saas-fiabilite (`/saas-council-role`), sur le commit 29c29f0, gate vert (782 tests).

| ID | Statut | Preuve |
|---|---|---|
| DATA-001 / FIAB-001 | FERMÉ | `src/base/depot.ts:79-98` (repli sur corruption avérée seulement), seq de la version chargée (l.104), refus en amont (`enregistrerFiche.ts:109`, `enregistrerSortie.ts:118`, `receptionStore.ts:500`) ; tests `depot.enregistrer.test.ts:400,416,436`, `receptionStore.test.ts:699` |
| DATA-002 | FERMÉ (code) ; réel en attente (04.1-D2) | `depot.ts:335-347` `revenirA`, `VersionsBase.tsx:29-57`, `Secours.tsx:138-139` ; tests `depot.concurrence.test.ts:216-265`, `VersionsBase.test.tsx` |
| DATA-003 / FIAB-002 | FERMÉ | `depot.ts:177-188` (pointeur relu après le bail), `enFile` l.116-124 ; tests `depot.concurrence.test.ts:107,308` |
| FIAB-003 | FERMÉ (fiche déjà « enregistrement ») | `receptionStore.ts:478,542`, `EcranValidation.tsx:290,572,582` ; tests `receptionStore.test.ts:579-634` |
| A2 | FERMÉ | verrou d'onglet, file du dépôt, seq lu au choix du fichier ; tests `depot.concurrence.test.ts:144,155` |
| A1 | PARTIEL | chemin direct fermé ; reste par DATA-R01 et FIAB-009 |
| A3 | PARTIEL | plus d'écriture silencieuse en repli ; limite de 3 versions non dite (DATA-R03) |

### Nouveaux findings

- **DATA-R01 = FIAB-010 (Majeur, catégorie 4 conditionnelle)** : `depot.charger` (`depot.ts:71-74`) et `enregistrerInterne` (l.145, 183) ignorent `fromCache` et `hasPendingWrites`, alors que le contrat (`src/types/claude/db.d.ts:308-314`) admet une copie non confirmée pendant une coupure. Les chemins qui tranchent une issue incertaine (`reprendreFiches`, `enregistrerFiche.ts:334-354` ; `enregistrerSortie.ts:206-225`) peuvent conclure « absent » sur un pointeur périmé : fiche remise à valider, puis lot ou sortie écrits deux fois. Correction : `fromCache` ou `hasPendingWrites` vaut « incertain » ; `reprendreFiches` compare `base.seq` à `journal.seqAvant` ; avant d'écrire une fiche qui porte un journal, chercher son lot dans la base.
- **FIAB-009 (Majeur, catégorie 4 possible)** : pendant l'enregistrement, la fiche en mémoire reste « a_valider ». `modifierSaisie` (`receptionStore.ts:426-440`) et `rejeter` (`:540-547`) ne sont pas gardés, et les champs et Rejeter restent actifs (`EcranValidation.tsx:582`). Une écriture de la fiche écrase alors le document « enregistrement » et son journal, la reprise l'ignore, et le lot peut être écrit deux fois. Correction : garde `enregistrementEnCours === id`, champs et Rejeter désactivés.
- **FIAB-011 (Mineur)** : une issue `issue_inconnue` ne marque pas la base « à relire » (`receptionStore.ts:521-532`, `baseStore.ts:184-188`), et Secours dit « Vérifiez dans la base » sans bouton.
- **DATA-R02 (Mineur)** : `lireAssetTexteReel` sans test direct (503, 404, 200 html, 200 texte).
- **DATA-R03 (Mineur)** : messages « restera récupérable » sans la limite de 3 versions (`Secours.tsx:138`, `VersionsBase.tsx:99`).
- **DATA-R04 (Info)** : en repli, `VersionsBase` compte une version de trop.
- **FIAB-007 aggravé (Mineur, déjà au backlog 999.2)** : sans délai sur db et assets, un appel qui ne répond pas bloque toutes les écritures (file et verrou) jusqu'au rechargement.

Verdict de la re-vérification : 0 Bloquant, 2 Majeurs nouveaux (DATA-R01/FIAB-010, FIAB-009), même famille que A1. Itération d'audit 2/3.

## Re-vérification ciblée 3/3 après la phase 04.2 (2026-12-08)

saas-donnees et saas-fiabilite, commit 262e223, gate vert (840 tests).

| ID | Statut | Preuve |
|---|---|---|
| DATA-R01 / FIAB-010 | FERMÉ | `depot.ts:78-79,155,196` (lecture `fromCache`/`hasPendingWrites` refusée), `enregistrerFiche.ts:166-180,409`, `enregistrerSortie.ts:216` ; tests `depot.cache.test.ts`, `enregistrerFiche.test.ts:715-803`, `receptionStore.test.ts:823` |
| FIAB-009 | FERMÉ | `reception.ts:171-185` (garde du document « enregistrement »), `receptionStore.ts:207-208,456-457,563-564`, `EcranValidation.tsx` (champs, Rejeter, Relire grisés) ; tests `receptionStore.test.ts:753-797`, `reception.test.ts:161-183` |
| FIAB-011 | FERMÉ | `marquerARelire` sur toute issue incertaine (`receptionStore.ts:548`, `baseStore.ts:111,192`), bouton « Relire la base » |
| DATA-R02 | FERMÉ | `lireAssetTexte.test.ts:11-47` |
| DATA-R03 | FERMÉ | `Secours.tsx:140-142`, `VersionsBase.tsx:102` |
| A1, A3 | FERMÉS | recherche du lot par journal avant écriture, journal conservé, aucune conclusion sur base non confirmée ; limite des 3 versions dite |

Reste, mineur et hors catégorie 4 (backlog 999.2) : si l'écriture de `remettreAValider` échoue, un Rejeter ultérieur est refusé par la garde sans message (`receptionStore.ts:184`) ; la fiche réapparaît au démarrage, sans perte ni doublon. Verdict final : **0 Bloquant, 0 Majeur ouvert.**

# Roadmap : SIRAS Seed

## Milestones

- ✅ **v1.0 SIRAS Seed v1 : saisie par photo, sorties, consultation** — Phases 1 à 4 et 04.1 à 04.5 (shipped 2026-12-08, version produit 0.1.0)
- 🚧 **v1.1 Amélioration du tableau** — Phases 5 à 7 (in progress, version produit visée 0.2.0)

## Phases

<details>
<summary>✅ v1.0 SIRAS Seed v1 (Phases 1 à 4, 04.1 à 04.5) — SHIPPED 2026-12-08</summary>

- [x] Phase 1: Plateforme et noyau classeur (13/13 plans) — completed 2026-12-04
- [x] Phase 2: Base vivante et consultation (9/9 plans) — completed 2026-12-07
- [x] Phase 3: Réception par photo (9/9 plans) — completed 2026-12-07
- [x] Phase 4: Sorties et livraison (8/8 plans) — completed 2026-12-07
- [x] Phase 04.1: Corrections audit council 1 (7/7 plans)
- [x] Phase 04.2: Corrections audit council 2 (4/4 plans)
- [x] Phase 04.3: Corrections audit senior 1 (4/4 plans)
- [x] Phase 04.4: Garde d'anonymat locale (1/1 plan)
- [x] Phase 04.5: Dettes d'intégration avant publication (4/4 plans)

Détail complet : [milestones/v1.0-ROADMAP.md](milestones/v1.0-ROADMAP.md).

</details>

### 🚧 v1.1 Amélioration du tableau (In Progress)

- [x] **Phase 5: Format v2 et migration de la base** - Le classeur v2 et le script de migration rejouable, avec rapports de contrôle et d'anomalies (completed 2026-12-08)
- [x] **Phase 6: L'app sur le format v2** - Lecture et écriture du format v2, stock et statuts calculés depuis les mouvements, réception enrichie, fiche du lot (completed 2026-12-14)
- [x] **Phase 7: Nouveaux gestes et publication de la version 0.2.0** - Tri, clôture, tests de germination, export et installation sur base v2, puis gate, audits et publication (completed 2026-12-15)
- [x] **Phase 07.1: Corrections de l'audit du cycle 2** (INSERTED) - ARCH-101 et les 26 mineurs retenus au triage du 14/12 (completed 2026-12-14)
- [x] **Phase 07.2: Corrections de l'audit senior du cycle 2** (INSERTED) - DS2-01 (fiche annoncée ajoutée sans être écrite) et DS2-02 (build publié relié au code) (completed 2026-12-14)
- [x] **Phase 07.3: Règle unique de rapprochement de la réception** (INSERTED) - DS2-05, DS2-06, reste de DS2-04 et DS2-07 : une seule règle stricte « fiche écrite ou pas » (completed 2026-12-15)
- [x] **Phase 07.4: Rapprochement sans mode et preuve par la photo** (INSERTED) - DS2-10 et DS2-11 : une seule règle sans mode, et la photo comme seconde preuve (completed 2026-12-15)
- [x] **Phase 07.5: Départage par la ligne quand la photo désigne une autre fiche** (INSERTED) - DS2-13 : pas de doublon quand la photo a été posée à tort (completed 2026-12-15)

## Phase Details

### Phase 5: Format v2 et migration de la base
**Goal**: Une base au format v2 existe et s'ouvre dans Excel : masses brute et triée distinctes, statuts calculés, mouvements typés, historique des tests, listes nommées, obtenue par un script de migration rejouable depuis la base v1.
**Depends on**: Nothing (première phase du milestone ; s'appuie sur la base v1 du 15 octobre 2026)
**Requirements:** MIGR-01, MIGR-02, MIGR-03, MIGR-04, LOT-01, LOT-02, LOT-03, LOT-04, LOT-05, LOT-06, MVT-02, GERM-01, LIST-01, LIST-02, CLAS-01
**Success Criteria** (what must be TRUE):
  1. Le script de migration produit un classeur v2 sans toucher au fichier v1, et se rejoue à l'identique sur un autre inventaire v1.
  2. Le rapport de contrôle avant/après montre le même nombre de lots, la même masse triée totale et le même restant par espèce et par lot, sauf écarts listés et justifiés.
  3. Le rapport d'anomalies v2 liste les lots sans masse, identifiants en double, numéros hors format et alertes de remarque, sans aucune correction silencieuse.
  4. Ouvert dans Excel, le classeur v2 ne demande aucune réparation, n'affiche aucun `#VALEUR!`, et montre pour chaque lot sa masse brute, sa masse triée, sa commune et son site, son statut calculé, ses derniers comptage et test, avec des listes déroulantes qui suivent les listes nommées (recette humaine).
  5. L'onglet Instructions décrit le format v2, l'onglet Assistant N° de lot a disparu, et la base offre au moins 5 000 lignes de lots et 10 000 lignes de mouvements préformatées.
**Plans:** 8/8 plans complete

Plans:
- [x] 05-01-PLAN.md — Spike COM à l'échelle (Excel français) et donnees/migration/ ignoré par git
- [x] 05-02-PLAN.md — Règles partagées : restant, statut, derniers tests, identifiant, table de vérité
- [x] 05-03-PLAN.md — Spécification unique du classeur v2, Instructions, contrat du plan, lecteur générique de tableaux
- [x] 05-04-PLAN.md — Lecture des Remarques v1 par motifs nommés et fichier de décisions
- [x] 05-05-PLAN.md — Transformation pure v1 vers plan v2 (lots, mouvements, reprise, tests, listes)
- [x] 05-06-PLAN.md — Constructeur COM, fixture v2, contrat de structure et parité TS / Excel
- [x] 05-07-PLAN.md — Commande de migration rejouable, contrôle, rapports, gardes du dépôt public
- [x] 05-08-PLAN.md — Migration de la vraie base, rejeu à l'identique, recette Excel en file (MIGR-04)

### Phase 6: L'app sur le format v2
**Goal**: L'utilisatrice enregistre réceptions et mouvements typés dans une base v2 depuis l'app, et voit un stock et des statuts justes, calculés depuis la masse triée et les mouvements.
**Depends on**: Phase 5
**Requirements:** APP-01, APP-02, APP-06, APP-07, APP-08, MVT-01, MVT-03, GERM-02
**Success Criteria** (what must be TRUE):
  1. L'utilisatrice charge une base v2 et l'app écrit une réception ou un mouvement par nom d'en-tête, sans jamais toucher une cellule non vide ni une colonne calculée.
  2. Elle enregistre une réception avec masse brute, commune et site, nombre de sacs et lieu de stockage ; la lecture d'une fiche par photo remplit ces champs.
  3. Elle saisit un mouvement typé (sortie chantier, semis pépinière, vente, élimination, ajustement) rattaché à l'identifiant unique du lot ; l'app refuse une sortie sur un lot non Disponible, sauf sortie de brut explicite sur un lot À trier.
  4. Le stock restant et le statut de chaque lot se calculent depuis la masse triée et tous les mouvements ; « stock inconnu » ne reste que pour les lots sans aucune masse.
  5. La fiche d'un lot montre son statut, ses masses brute et triée, ses mouvements typés, l'historique de ses tests ainsi que son dernier comptage et son dernier test dans le Stock.
**Plans:** 15/15 plans complete
**UI hint**: yes

Plans:
- [x] 06-01-PLAN.md — Lecture du format v2 : modèle zod, detecterFormat, lireClasseurV2, option saisieSeulement
- [x] 06-02-PLAN.md — Vue calculée par lot (parité Excel), recherche filtrée, contrôles de lot, modèle de la fiche
- [x] 06-03-PLAN.md — Écriture v2 : contrat SPEC_V2, ajouterLignes multi-tables atomique
- [x] 06-04-PLAN.md — Domaine : mouvement typé, annulation d'une sortie, contrôle de la réception v2
- [x] 06-05-PLAN.md — Dépôt et signature bilingues, annexe de dev v2, tests du dépôt sur v2
- [x] 06-06-PLAN.md — État de base (vue, bandeau format 2), état d'interface, pastille de statut et tampon
- [x] 06-07-PLAN.md — Écran Stock et fiche du lot v2 (liste, filtre, blocs, menu Autres actions)
- [x] 06-08-PLAN.md — Enregistrement d'un mouvement typé et de son annulation
- [x] 06-09-PLAN.md — Réception v2 : enregistrement d'une fiche (lot + tests) et store
- [x] 06-10-PLAN.md — Écran de validation enrichi (Collecte, Masses, tampon) et comptes des réglages
- [x] 06-11-PLAN.md — Nouveau mouvement : store et écran Sorties, Derniers mouvements
- [x] 06-12-PLAN.md — Refus du format 1 (dépôt, signature), donnees/recette ignoré, outillage de recette
- [x] 06-13-PLAN.md — État de base à modèle unique, bandeau de première ouverture, compteurs
- [x] 06-14-PLAN.md — Types de la base chargée à modèle unique, chemins d'écriture sans branche v1
- [x] 06-15-PLAN.md — Retrait des modules v1 inutilisés et garde d'isolation

### Phase 7: Nouveaux gestes et publication de la version 0.2.0
**Goal**: L'utilisatrice dispose de tous les gestes de vie d'un lot (tri, clôture, test) sur une base v2 exportable, restaurable et installable directement, et la version 0.2.0 est publiée après gate, revue de design et audits.
**Depends on**: Phase 6
**Requirements:** APP-03, APP-04, APP-05, APP-09, SOC-01, SOC-02, SOC-03, SOC-04, UX-01, UX-02, UX-03, AUD-01, AUD-02, AUD-03, PUB-01, PUB-02, PUB-03, PUB-04, PUB-05
**Success Criteria** (what must be TRUE):
  1. L'utilisatrice enregistre le tri d'un lot : la masse triée s'écrit sur la ligne existante et le lot passe de À trier à Disponible.
  2. Elle clôture un lot (éliminé avec motif, fusionné avec lot de destination, introuvable) et saisit un comptage ou un test de germination qui apparaît dans la fiche du lot.
  3. L'export, la restauration de secours et l'installation fonctionnent avec la base v2 : elle installe l'app directement avec cette base.
  4. Le gate est vert, les tests sont 100 % verts, la revue de design et les audits (council, dev-senior) ne laissent aucun écart bloquant ni critique ouvert, et les migrations se rejouent sur base vide et sur base au schéma du tag précédent.
  5. La version 0.2.0 est bumpée, taguée et poussée, avec CHANGELOG, go daté, vérification 11a en production et plan de retour arrière écrit.
**Plans:** 11/11 plans complete
**UI hint**: yes

Plans:
- [x] 07-01-PLAN.md — Noyau d'écriture : completerLigne et opération atomique (complétion + ajouts), test réel
- [x] 07-02-PLAN.md — Domaine pur des gestes : tri, clôture avec fusion, annulation de clôture, test
- [x] 07-03-PLAN.md — Livraison v2 : ResumeExport.mouvements, Secours et retour de version en mouvements
- [x] 07-04-PLAN.md — Orchestrateur idempotent du rejeu de la migration sur l'inventaire à jour
- [x] 07-05-PLAN.md — Queue d'écriture commune et enregistrerGeste (accusé perdu, export après geste)
- [x] 07-06-PLAN.md — Outillage de livraison et de recette v2, preuve COM, retrait des outils v1
- [x] 07-07-PLAN.md — gesteStore, verrou 'geste', sortie de brut préremplie
- [x] 07-08-PLAN.md — Panneau de geste (tri, clôture, test, annulation) et tampon qui tombe
- [x] 07-09-PLAN.md — Fiche du lot : actions par statut, menu Autres actions complet, Saisir un test
- [x] 07-10-PLAN.md — Aide, GUIDE.md, INSTALLATION.md au format 2, publication/ régénéré
- [x] 07-11-PLAN.md — Inventaire à jour (B1) : migration rejouée, base v2 signée à transmettre

### Phase 07.1: Corrections de l'audit du cycle 2 (INSERTED)
**Goal**: Les findings retenus au triage du 14/12 sont corrigés et re-vérifiés avant la publication de la v0.2.0 : une sortie n'est jamais écrite deux fois après une coupure (ARCH-101), et les 26 mineurs de l'audit (fiabilité des écrans, garde-fous, tests manquants, dette de lisibilité) sont soldés. Source : `audits/saas-council-2026-12-14.md`, triage consigné dans `.arthemis/events.jsonl`.
**Depends on**: Phase 7 (plans 07-01 à 07-10 ; 07-11 reste au checkpoint de l'inventaire et n'est pas touché)
**Requirements**: aucun nouveau (findings d'audit : ARCH-101, MAINT-101 à 107 et 110, ARCH-106, IA-101, IA-102, SEC-101, SEC-102, TEST-101 à 107, FIAB-101 à 104, DATA-103, DATA-104, et TEN-102 en Info)
**Success Criteria** (what must be TRUE):
  1. Après un accusé perdu, une sortie dont la remarque contient un caractère retiré à l'écriture est reconnue comme enregistrée ; une sortie identique à une sortie existante déclenche un avertissement de doublon.
  2. Une relecture ne remet jamais en mémoire une base plus ancienne que celle affichée, et un échec de préparation d'un geste ou d'une sortie s'affiche en clair ; une exception au rendu affiche une page d'erreur en français.
  3. Les gardes d'anonymat contrôlent les classeurs suivis et échouent si git est indisponible ; les CSV des scripts neutralisent les formules ; le guide dit de ne jamais partager l'app.
  4. Le parcours photo, lecture, validation, lot est testé de bout en bout ; l'annulation d'une fusion et la falsification d'une valeur signée sont testées.
  5. Les en-têtes de colonnes dérivent de la spécification v2, le format 1 est rangé à part, et l'invariant d'écriture des stores n'existe qu'en un exemplaire ; le gate complet reste vert.
**Plans:** 11/11 plans complete

Plans:
- [x] 07.1-01-PLAN.md — ARCH-101 : un seul comparateur de relecture, écriture retrouvée pure, valeurs nettoyées avant contrôle
- [x] 07.1-02-PLAN.md — FIAB-101/102 : relecture jamais plus ancienne, échec de préparation affiché, boutons Relire grisés
- [x] 07.1-03-PLAN.md — FIAB-103/104 : photo à réessayer, frontière d'erreur en français
- [x] 07.1-04-PLAN.md — DATA-104, ARCH-106, TEN-102 : clôture annulée sans impasse, cloturesPossibles, consigne de confidentialité
- [x] 07.1-05-PLAN.md — SEC-101, TEST-106, SEC-102 : gardes d'anonymat sur les xlsx suivis, échec volontaire, CSV neutralisés
- [x] 07.1-06-PLAN.md — DATA-103, TEST-102 : références protégées par chemin résolu, décision du rejeu testée
- [x] 07.1-07-PLAN.md — IA-101, IA-102 : champs toujours à vérifier, outil et protocole de mesure de la lecture (item 07.1-D1)
- [x] 07.1-08-PLAN.md — TEST-101/103/104 : parcours cœur chaîné, annulations exactes, falsification signée
- [x] 07.1-09-PLAN.md — TEST-105/107 : sauts visibles, date fixe, horloges simulées et injectées
- [x] 07.1-10-PLAN.md — ARCH-101 (D-03) : avertissement de mouvement en double avec confirmation
- [x] 07.1-11-PLAN.md — MAINT-101 : ENTETES_V2 et colonnes complétables dérivées de la spécification
- [x] 07.1-12-PLAN.md — MAINT-102 : code mort supprimé
- [x] 07.1-13-PLAN.md — MAINT-107/110 : duplications internes de l'écriture, du type ValeurAttendue et du pointeur
- [x] 07.1-14-PLAN.md — MAINT-102 : module neutre communFiche, ErreurEcriture depuis cellules
- [x] 07.1-15-PLAN.md — MAINT-102 : fabrique baseDeTestV2 rangée sous tests/
- [x] 07.1-16-PLAN.md — MAINT-102 : format 1 rangé sous src/domaine/v1, première moitié (xlsx/, modele/)
- [x] 07.1-17-PLAN.md — MAINT-102 : format 1 rangé sous src/domaine/v1, seconde moitié (stock/, anomalies/) et garde finale
- [x] 07.1-18-PLAN.md — MAINT-103/110 : controlerDemande partagé, un seul état de confirmation
- [x] 07.1-19-PLAN.md — MAINT-105 : EcranValidation découpé, règle complexity
- [x] 07.1-20-PLAN.md — MAINT-106 : MESSAGE_VERROU unique, traducteur d'erreurs exhaustif
- [x] 07.1-21-PLAN.md — MAINT-104 : exécuteur d'écriture commun, messages des stores, disponibilites.ts, gate final

### Phase 07.2: Corrections de l'audit senior du cycle 2 (INSERTED)
**Goal**: Une fiche validée n'est jamais annoncée « ajoutée » sans avoir été écrite, même après l'échec d'enregistrement d'une autre fiche sans numéro. Le build publié est relié au code livré. Source : `.arthemis/reports/dev-senior-2-1.md` (DS2-01 bloquant, DS2-02 majeur).
**Depends on**: Phase 07.1
**Requirements**: aucun nouveau (findings d'audit : DS2-01, DS2-02)
**Success Criteria** (what must be TRUE):
  1. Une fiche X sans numéro dont l'enregistrement a échoué, puis une fiche Y de la même espèce validée ensuite, reçoivent deux numéros différents ; à la revalidation de X ou sur « Vérifier dans la base », X n'est jamais conclue enregistrée sur le lot de Y, et la photo de Y n'est pas remplacée.
  2. Une fiche n'est conclue « enregistrée » par son journal que si le lot relu porte son identifiant et ses valeurs ; sinon elle reste à valider ou part en vérification.
  3. `npm run verifier-publication` échoue si `publication/` n'a pas été construit depuis les sources actuelles (empreinte dans `A_PUBLIER.json`) ; le calcul de l'empreinte est testé ; le gate complet reste vert.
**Plans:** 3/3 plans complete

Plans:
- [x] 07.2-01-PLAN.md — Journal avec ses valeurs et rapprochement strict : une fiche n'est plus conclue sur le lot d'une autre (DS2-01, D-02 à D-04)
- [x] 07.2-02-PLAN.md — Empreinte des entrées du build dans A_PUBLIER.json et npm run verifier-publication (DS2-02, D-05)
- [x] 07.2-03-PLAN.md — Numéros réservés par le journal, message de « Vérifier dans la base », gate complet (DS2-01, D-01, D-03)

### Phase 07.3: Règle unique de rapprochement de la réception (INSERTED)
**Goal**: Toute la réception juge « cette fiche est-elle écrite ? » par une seule règle stricte : identifiant, valeurs écrites par la fiche, et colonnes de saisie qu'aucun geste n'écrit restées vides. Une fiche n'est plus conclue « enregistrée » sur le lot d'une autre, ni après un retour de version (DS2-05), ni pour une fiche presque vide prise dans un autre onglet (DS2-06). Source : `.arthemis/reports/dev-senior-2-2.md` (DS2-05, DS2-06, reste de DS2-04, DS2-07).
**Depends on**: Phase 07.2
**Requirements**: aucun nouveau (findings d'audit : DS2-04 reste, DS2-05, DS2-06, DS2-07)
**Success Criteria** (what must be TRUE):
  1. Après un retour de version qui fait disparaître le lot d'une fiche X « enregistrée », puis une fiche Y qui reprend son numéro, le réexamen remet X « à valider » (code du retour de version) au lieu de la laisser « enregistrée » ; la photo de Y n'est pas remplacée.
  2. Une fiche presque vide (espèce et date seules), en échec, n'est pas conclue « enregistrée » sur le lot d'une fiche plus complète qui a pris son numéro ; un tri, une clôture ou un test fait après l'écriture d'une fiche ne la fait pas passer pour absente.
  3. `lotEnregistreAbsent` et le rapprochement de la reprise utilisent la même règle ; `numerosReserves` nettoie le numéro saisi comme le contrôle et réserve aussi le numéro du journal ; les sondes DS2-05 et DS2-06 sont inversées en tests ; le gate complet reste vert.
**Plans:** 2/2 plans complete

Plans:
- [x] 07.3-01-PLAN.md — Mode fiche du comparateur et une seule règle « écrite ou pas » : sondes DS2-05 et DS2-06 inversées, non-régression des gestes (D-01, D-02, D-04)
- [x] 07.3-02-PLAN.md — Numéros réservés nettoyés comme le contrôle, saisi et journal (D-03), gate complet de la phase

### Phase 07.4: Rapprochement sans mode et preuve par la photo (INSERTED)
**Goal**: La réception n'a plus qu'une règle « fiche écrite ou pas », sans mode, et une fiche n'est jamais conclue « enregistrée » sur un lot dont la photo appartient à une autre fiche. Source : `.arthemis/reports/dev-senior-2-3.md` (DS2-10, DS2-11).
**Depends on**: Phase 07.3
**Requirements**: aucun nouveau (findings d'audit : DS2-10, DS2-11)
**Success Criteria** (what must be TRUE):
  1. Une fiche « enregistrée » presque vide dont le lot disparaît après un retour de version, et dont le numéro est repris par une fiche Y qui contient toutes ses valeurs, repasse « à valider » au réexamen et compte dans `compterARevalider` ; la photo de Y n'est pas remplacée.
  2. Une fiche presque vide en échec n'est pas conclue « enregistrée » sur le lot d'une fiche Y qui ne diffère d'elle que par la masse triée ou la date de tri : si `photos/<identifiant>` désigne une autre fiche, la fiche n'est pas conclue et la photo n'est pas rattachée ; une vraie reprise (document absent ou pointant déjà vers la fiche) conclut comme avant.
  3. `lotEcritParLeJournal` n'a plus de paramètre de mode ; les sondes N1 et N2 du dev senior sont inversées en tests ; la non-régression par les gestes réels reste verte ; le gate complet reste vert.
**Plans:** 2/2 plans complete

Plans:
- [x] 07.4-01-PLAN.md — Règle unique sans mode : N1 inversée, lotEcritParLeJournal sans paramètre de mode (DS2-10)
- [x] 07.4-02-PLAN.md — La photo, seconde preuve : lireRattachementPhoto, N2 inversée (revalidation, reprise), iso-fonctionnel, panne, gate complet (DS2-11)

### Phase 07.5: Départage par la ligne quand la photo désigne une autre fiche (INSERTED)
**Goal**: Une fiche dont le lot est en base et porte exactement ses valeurs n'est jamais réécrite en doublon, même quand le document `photos/` du lot a été posé à tort par une autre fiche. Source : `.arthemis/reports/dev-senior-2-4.md` (DS2-13, régression de 07.4).
**Depends on**: Phase 07.4
**Requirements**: aucun nouveau (finding d'audit : DS2-13)
**Success Criteria** (what must be TRUE):
  1. Scénario M1 du dev senior (deux onglets, X presque vide en échec, Y qui prend son numéro et dont le rattachement de photo échoue, X conclue à tort sur le lot de Y) : à la reprise, Y est conclue « enregistrée », il n'y a qu'un lot, et la photo du lot redevient celle de Y.
  2. Le scénario N2 de 07.4 reste fermé : une fiche presque vide dont le lot porte des colonnes `completable` qu'elle n'a pas écrites, et dont la photo désigne une autre fiche, n'est pas conclue.
  3. Le départage n'ajoute aucune lecture ni écriture dans `db` ; les tests de 07.3 et 07.4 restent verts ; le gate complet reste vert.
**Plans:** 1/1 plans complete

Plans:
- [x] 07.5-01-PLAN.md — Départage par la ligne dans preuveParLaPhoto (mode ajout) : M1 inversée par la reprise et la revalidation, limite D-02 documentée, gate complet

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 5. Format v2 et migration de la base | 8/8 | Complete    | 2026-12-14 |
| 6. L'app sur le format v2 | 15/15 | Complete    | 2026-12-14 |
| 7. Nouveaux gestes et publication de la version 0.2.0 | 10/11 | Complete    | 2026-12-15 |
| 07.1. Corrections de l'audit du cycle 2 | 21/21 | Complete    | 2026-12-14 |
| 07.2. Corrections de l'audit senior du cycle 2 | 3/3 | Complete    | 2026-12-14 |
| 07.3. Règle unique de rapprochement de la réception | 2/2 | Complete    | 2026-12-15 |
| 07.4. Rapprochement sans mode et preuve par la photo | 2/2 | Complete    | 2026-12-15 |
| 07.5. Départage par la ligne quand la photo désigne une autre fiche | 1/1 | Complete    | 2026-12-15 |

## Backlog

### Phase 999.1: Finitions de l'interface relevées en design review 1 (BACKLOG)

**Goal:** [Captured for future planning] DR1-M1 n'afficher les erreurs du formulaire des sorties (et de la saisie manuelle) qu'après la première modification ou tentative d'enregistrement ; DR1-M2 afficher « Stock restant : X g » sous le champ Lot dès que le lot est reconnu ; DR1-M3 retirer le repère « LOT 26 » codé en dur de l'étiquette fantôme de la Réception. Source : `.arthemis/reports/design-review-1-1.md`.
**Requirements:** TBD
**Plans:** 0 plans

Plans:
- [ ] TBD (promote with /gsd:review-backlog when ready)

### Phase 999.2: Mineurs de l'audit council 1 (BACKLOG)

**Goal:** [Captured for future planning] Mineurs reportés au triage du 2026-12-08 (`audits/saas-council-2026-12-08.md`) : IA-004 corpus d'évaluation de la lecture ; ARCH-002 cycle d'imports formaterDate ; ARCH-004 db brut dans les composants et Diagnostic en production ; ARCH-005 permissions recalculées dans Secours ; TEST-001 test de bout en bout de la réception ; TEST-002 test navigateur (porte 6, renoncée pour le cycle 1) ; TEST-003 tests réels sautés sans signal ; TEST-004 assertions dépendantes de l'horloge ; TEST-005 assertion vide ; MAINT-001 écran de validation monolithique ; MAINT-002 traduction d'erreurs partagée et exhaustive ; MAINT-003 messages du verrou ; MAINT-004 numéros de la file (avec DATA-005) ; MAINT-005 listes de champs exhaustives ; MAINT-009 frictions de nommage ; DATA-004 quotas, jauge et assets orphelins (avec FIAB-004, FIAB-005) ; FIAB-006 reprise concurrente ; FIAB-007 délais sur db et assets.
**Requirements:** TBD
**Plans:** 0 plans

Plans:
- [ ] TBD (promote with /gsd:review-backlog when ready)

### Phase 999.3: Mineurs de l'audit senior 1 (BACKLOG)

**Goal:** [Captured for future planning] Mineurs reportés au triage du 2026-12-08 (`.arthemis/reports/dev-senior-1-1.md`) : DS-02 alerte avant l'épuisement des lignes préformatées et procédure outillée pour en ajouter ; DS-03 export depuis une base en repli ou à relire, à signaler ; DS-05 receptionStore.ts découpé par responsabilité ; DS-06 sections Architecture et Conventions de CLAUDE.md à jour ; DS-08 mise à jour sans SIRAS_ADRESSE.txt qui peut créer un second artifact. À trancher aussi : colonnes Q et R en #VALEUR! dans un Excel en français (question 21), référence D-05 ambiguë (MAINT-006). Ajoutés après la re-vérification de 04.3 : DS-01-R1 garde de reception.ecrire non atomique (rejeu hors ligne) ; DS-07-N2 types de fichiers non couverts par la garde d'anonymat (.mts, sans extension, .xlsx), fichiers non suivis, git absent ; DS-07-N3 contournements (valeur coupée par un retour à la ligne, forme partielle, œ/æ/ß/ø, échappements, UTF-16). DS-07-N5 sans fichier de garde local, les tests sortent en code 0 : exiger la garde au gate (SIRAS_GARDE_OBLIGATOIRE=1 ou 0 test sauté pour anonymat-listes). Ajoutés après l'audit du milestone v1.0 (.planning/v1.0-MILESTONE-AUDIT.md) : C5 niveau lecture seule de la base inatteignable ; C8 bouton Relire du bandeau sans verrou d'écriture ; C10 code mort (EmplacementAVenir, DepotReception.rejeter, useMode, amorcee) ; C11 contrôles d'une fiche ouverte non recalculés quand la base change. DS-03 est repris par la phase 04.5 (D-07). Relevés pendant la phase 04.5 : double annonce de l'erreur de base (bandeau et Réception) au lecteur d'écran ; bouton Relire la base sur 3 lignes à 375 px ; Réessayer collé au texte dans le Stock ; test de bout en bout fiche remise à valider puis revalidée, un seul lot. Délai maximal sur la lecture /_blob du classeur et sur l'appel sample (renoncé au go v0.1.0).
**Requirements:** TBD
**Plans:** 0 plans

Plans:
- [ ] TBD (promote with /gsd:review-backlog when ready)

### Phase 999.4: Mineurs de l'audit council 2 (BACKLOG)

**Goal:** [Captured for future planning] Points restés ouverts après la re-vérification de la phase 07.1 (`audits/saas-council-reverification-2026-12-14.md`).

À faire avant la mesure 07.1-D1 :
- **IA-106 :** noter `""` pour une case vide dans le protocole de mesure. Fait le 15/12/2026 (gsd:fast) : `""` imposé au protocole, cases vides et valeurs inventées comptées par la commande.

Mineurs nouveaux :
- **SEC-108 (+IA-105, TEST-110) :** ignorer `donnees/` en entier ; passer `livraison.test.ts` à `git ls-files -z` ; corriger la phrase « `donnees/` est ignoré » du protocole.
- **FIAB-106 :** une absence de photo lue depuis le cache doit s'afficher « indisponible ».
- **DATA-110 :** `preparer-base.ps1` doit refuser une cible égale à la source.
- **MAINT-112 :** l'en-tête de `v1/xlsx/ajouterLigne` et de `ecriture` est faux ; corriger l'en-tête, ou supprimer les deux modules avec l'accord de Tanguy.

Résidus de findings partiellement fermés :
- **MAINT-101 / ARCH-102 :** en-têtes des listes et de `controlerReception` encore en littéraux.
- **MAINT-104 :** 51 lignes jumelles entre `gesteStore` et `sortiesStore` ; `RAISON_BASE` recopié 6 fois ; `receptionStore.valider` hors de l'exécuteur commun.
- **MAINT-105 :** découpage de `creerReceptionStore` et 33 avertissements de complexité.

Info : FIAB-105, FIAB-107 (avec ARCH-108), FIAB-108, ARCH-107, SEC-109, TEST-111 à TEST-113, IA-107, MAINT-113.

Ajoutés après l'audit senior du cycle 2 (`.arthemis/reports/dev-senior-2-1.md`) :
- **DS2-03 :** Mineur, hypothèse. Aucune borne de longueur sur les textes écrits en cellule ; Excel limite une cellule à 32 767 caractères.
- **DS2-04 :** reste à faire une fois la phase 07.2 passée. La réception est hors de l'exécuteur commun, et l'en-tête de `enregistrerFiche.ts` empile les décisions de six phases.
- **DS-06 (999.3) :** l'audit senior le remonte en Majeur. C'est la carte d'architecture de `CLAUDE.md`.
- **Repris par la phase 07.3 (décision de Tanguy du 15/12/2026) :** DS2-04 reste, DS2-05, DS2-06, DS2-07.
- **DS2-04, reste (re-vérification `.arthemis/reports/dev-senior-2-2.md`) :** `lotEnregistreAbsent` (`enregistrerFiche.ts:199-208`) garde la règle de l'identifiant seul ; le faire passer par `ligneRelueConforme` en mode `completion`.
- **DS2-05 :** Mineur, démontré. Une fiche « enregistree » dont le lot a disparu après un retour de version peut rester « enregistree » si une autre fiche reprend son numéro avant le réexamen ; sa photo est remplacée. Même correctif que DS2-04.
- **DS2-06 :** Mineur, démontré. En mode `completion`, une fiche presque vide (espèce et date) peut être conclue sur le lot d'une autre fiche qui a pris son numéro dans un autre onglet. Piste : exiger vides les colonnes que la fiche pouvait écrire et qu'aucun geste n'écrit.
- **DS2-07 :** Mineur. `numerosReserves` ne nettoie pas le numéro saisi comme `numeroLotFiche.ts:28`, et ne réserve plus le numéro du journal quand un numéro est saisi.
- **DS2-08, DS2-09 :** Info. Une collision vue au démarrage ou au réexamen remet la fiche à valider sans message ; la garde de publication ne relie pas le bundle au manifeste (`--sans-build` sur un `dist/` périmé, spike v1 hors empreinte).

Ajoutés après la re-vérification senior de la phase 07.3 (`.arthemis/reports/dev-senior-2-3.md`, zéro bloquant) :
- **DS2-05, DS2-07 :** fermés par la phase 07.3. **DS2-04 (deux règles) et DS2-06 :** partiels, voir DS2-10 et DS2-11.
- **Repris par la phase 07.4 (décision de Tanguy du 15/12/2026) :** DS2-10, DS2-11.
- **DS2-10 :** Mineur, XS. `lotEnregistreAbsent` reste en mode `completion` (D-02 amendée) pour tolérer une retouche hors app qu'aucune voie ne permet ; le résidu de DS2-05 (fiche enregistrée presque vide, numéro repris) reste démontré. Piste : passer `lotEnregistreAbsent` en mode `'fiche'` et retirer le paramètre de mode.
- **DS2-11 :** Mineur, S. Le mode `'fiche'` ignore les colonnes `completable` même quand c'est une autre fiche (pas un geste) qui les a remplies : une fiche presque vide est encore conclue sur le lot d'une fiche qui ne diffère que par la masse triée. Piste : avant de conclure, lire `photos/<identifiant>` et traiter une autre fiche comme une collision.
- **DS2-12 :** Info, XS. Le numéro du journal reste réservé après correction du numéro saisi : une fiche dont le papier porte ce numéro est refusée comme « déjà pris ».

Ajoutés après la re-vérification senior de la phase 07.4 (`.arthemis/reports/dev-senior-2-4.md`, zéro bloquant) :
- **DS2-10 :** fermé par 07.4. **DS2-04 (deux règles) :** fermé pour le rapprochement de ligne. **DS2-11 et DS2-06 :** partiels (Y saisie à la main ; Y dont la photo n'est pas encore rattachée).
- **Repris par la phase 07.5 (décision de Tanguy du 15/12/2026) :** DS2-13.
- **DS2-13 :** Mineur, régression de 07.4, XS. Deux onglets, X presque vide en échec, Y (même valeurs plus des colonnes completable) prend son numéro mais le rattachement de sa photo échoue : X est conclue sur le lot de Y et y pose sa photo ; à la reprise Y voit « autre_fiche », revient « à valider » et sa revalidation l'écrit une seconde fois (doublon, contraire à 04.2 D-03). Piste : sur « autre_fiche », conclure quand même si la ligne porte exactement les valeurs de la fiche (`ligneRelueConforme` mode `'ajout'`).
- **DS2-14 :** Info. `journalEnCollision` et `lotEnregistreAbsent` restent sur la ligne seule (limite (b) de 07.4, pas de `MESSAGE_NUMERO_PRIS` pour une collision vue par la photo). Piste : un prédicat asynchrone unique écrit / absent / collision / panne, avec DS2-13 et DS2-08 ; la limite (a) se ferme en lisant le journal des autres fiches.

Ajoutés après la re-vérification senior de la phase 07.5 (`.arthemis/reports/dev-senior-2-5.md`, zéro bloquant, aucune régression) :
- **DS2-13 :** fermé par 07.5 (départage par la ligne).
- **DS2-15 :** Info, XS. La limite D-02 de 07.5 est décrite trop étroitement : un geste sur le lot de Y à n'importe quel moment entre l'écriture de ce lot et sa reprise (pas seulement après la pose à tort de la photo par X) fait retomber sur le doublon de DS2-13, sous le même déclencheur étroit. Corriger la docstring de `preuveParLaPhoto` ; la fermeture sur le fond passe par la preuve par le journal des autres fiches (voir DS2-14).
- **À décider par Tanguy :** la proposition 3 de DS2-01, qui revoit D-06 et D-03 du cycle 1 : après un échec certain, le journal passe en trace.

Toujours en attente de décision : TEN-101, règle `db` admin dans le manifeste.
**Requirements:** TBD
**Plans:** 0 plans

Plans:
- [ ] TBD (promote with /gsd:review-backlog when ready)

### Phase 999.5: Finitions de l'interface relevées en design review 2 (BACKLOG)

**Goal:** [Captured for future planning] Mineurs DR2-M1 à DR2-M14 et règles 6 et 7 (`.arthemis/reports/design-review-2-1.md`, `design-review-2-2.md`), puis DR2-M15 à DR2-M21 (`.arthemis/reports/design-review-2-3.md`) : une passe de libellés (« afficher davantage » unifié, paires de confirmation d'annulation, « Enregistrer le test » contre « Saisir un test », « Choisir… », compléter §15.9 du plan de design) et trois tests d'états manquants (aucun résultat de la recherche du Stock, chargement et erreur de l'écran Sorties, chargement et absence de db de PhotoLot). Audit du milestone v1.1 : afficher sur la fiche du lot les champs lus mais jamais montrés (nombre de sacs, second client, ancien numéro, motif et date de clôture, lot de fusion, remarques).
**Requirements:** TBD
**Plans:** 0 plans

Plans:
- [ ] TBD (promote with /gsd:review-backlog when ready)

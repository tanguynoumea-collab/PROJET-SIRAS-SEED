# Roadmap : SIRAS Seed

## Vue d'ensemble

Quatre phases, dans l'ordre de la valeur centrale : une fiche papier photographiée devient un lot juste dans la base Excel. La plateforme et le noyau xlsx sont prouvés d'abord (spike de publication réel, écriture chirurgicale testée sur le vrai classeur). Vient ensuite la base vivante (persistance, amorçage, consultation), puis la réception par photo, puis les sorties et la livraison.

Granularité : coarse. Le périmètre v1 compte 30 exigences. La phase 2 du projet (questions en français, tableau de bord, alertes) est en v2 et hors de cette feuille de route.

## Phases

- [x] **Phase 1: Plateforme et noyau classeur** - Spike de publication réel, noyau xlsx prouvé sur le vrai classeur, base préparée et règles métier (completed 2026-12-04)
- [x] **Phase 2: Base vivante et consultation** - Persistance sûre du classeur, amorçage sans import, recherche, fiche de lot et export (completed 2026-12-07)
- [x] **Phase 3: Réception par photo** - De la photo d'une fiche au lot validé écrit dans TabStock (completed 2026-12-07)
- [x] **Phase 4: Sorties et livraison** - Saisie des sorties, puis dépôt GitHub public sans données, republication et guide pour l'utilisatrice (completed 2026-12-07)

## Phase Details

### Phase 1: Plateforme et noyau classeur
**Goal**: Les fondations sont prouvées dans les conditions réelles : l'app s'ouvre sur claude.ai en disant ce que la plateforme permet, le noyau xlsx lit et écrit le vrai classeur sans rien abîmer, et la base préparée est livrée avec ses règles métier.
**Depends on**: Nothing (first phase)
**Requirements**: PLAT-01, PLAT-04, XLSX-01, XLSX-02, XLSX-03, XLSX-04, XLSX-05, BASE-01, BASE-02, METIER-01, METIER-02, METIER-03
**Ordre interne imposé**: le spike de publication réel passe en premier, avant tout écran : capacités claude.ai, upload `text/plain` en base64, pointeur `db`, publication multi-fichiers. Le noyau xlsx est ensuite testé hors plateforme sur le vrai classeur.
**Success Criteria** (what must be TRUE):
  1. Publiée sur claude.ai, l'app affiche pour chaque capacité (lecture par Claude, stockage, base, téléchargement) si elle est disponible ou non, avec un message en français quand l'une manque ; en développement local, l'adaptateur factice reproduit les refus réels, et en production l'absence de claude.ai affiche « ouvrez l'app dans Claude » sans jamais activer le factice.
  2. Le noyau lit le vrai classeur par nom d'en-tête (listes, 2 801 lots, 181 sorties), écrit une ligne dans la première ligne vide préformatée de `TabStock` ou de `TabSorties`, laisse toutes les autres parties du fichier identiques octet pour octet, refuse une cellule non vide ou une colonne à formule, prévient quand les lignes préformatées sont épuisées, et relit ce qu'il a écrit.
  3. Un classeur produit par le noyau s'ouvre dans Excel sans réparation, avec formules recalculées, tableaux, couleurs et listes déroulantes intacts.
  4. La base préparée est livrée avec tout l'historique, dans la même structure et avec au moins 1 000 lignes préformatées libres ; un rapport liste doublons, numéros hors format, années incohérentes, espèces hors liste et masses triées à 0, sans rien corriger en silence.
  5. Pour un lot, l'app propose un numéro `AASSII` cohérent aux changements d'année (rang = maximum de la semaine + 1), calcule elle-même le stock restant et le nombre de graines disponibles, et affiche « stock inconnu » pour une masse triée à 0 ou inconnue, jamais un stock nul.
**Plans**: 13 plans (7 vagues ; 3 plans bloquants en fin de phase)

Plans:
- [x] 01-01-PLAN.md — Socle Vite/TS/React, gate D-21 et contrats partagés (vague 1)
- [x] 01-02-PLAN.md — Mini-classeur synthétique et lecture par nom d'en-tête (XLSX-01)
- [x] 01-03-PLAN.md — Règles métier : numéro AASSII ISO, stock restant, stock inconnu (METIER-01 à 03)
- [x] 01-04-PLAN.md — Résolution des capacités, adaptateur factice et suite de contrat (PLAT-01, PLAT-04)
- [x] 01-05-PLAN.md — Écriture chirurgicale, intégrité et relecture (XLSX-02 à 04)
- [x] 01-06-PLAN.md — Shell PC, État de l'app, « Ouvrez l'app dans Claude », diagnostic (PLAT-01, PLAT-04)
- [x] 01-07-PLAN.md — Rapport d'anomalies de la base (BASE-02)
- [x] 01-08-PLAN.md — Base préparée par COM Excel (>= 1 000 lignes libres) et porte COM de la recette (BASE-01, XLSX-05)
- [x] 01-12-PLAN.md — Page jetable du spike S1 à S8 (replis S3b, S3c) et évaluateur D-05 (vague 2)
- [x] 01-13-PLAN.md — Gardes de build (factice, sourcemap, tokens) et manifeste de l'app (vague 4)
- [x] 01-09-PLAN.md — BLOQUANT : publication du spike et de l'app, S1 à S5, critère d'abandon D-05
- [x] 01-10-PLAN.md — BLOQUANT : recette Excel humaine (XLSX-05), S6, S7, S8
- [x] 01-11-PLAN.md — BLOQUANT : réinstallation S9 sur le second compte
**UI hint**: yes

### Phase 2: Base vivante et consultation
**Goal**: L'utilisatrice ouvre l'app et y retrouve sa base, qui s'amorce seule, ne peut jamais être perdue, se consulte et se télécharge.
**Depends on**: Phase 1
**Requirements**: PLAT-02, PLAT-03, PLAT-05, STOCK-01, STOCK-02, EXPORT-01
**Success Criteria** (what must be TRUE):
  1. Au premier lancement, l'app s'amorce seule avec la base préparée livrée dans le build, sans aucun import par l'utilisatrice, et la retrouve à chaque ouverture suivante.
  2. Un enregistrement du classeur (upload, pointeur, ménage, 3 versions gardées) ne laisse jamais l'app sans classeur valide, même interrompu en cours de route.
  3. L'utilisatrice recherche un lot par numéro, espèce (nom ou code), site, client ou année, puis ouvre sa fiche : données de réception, stock restant, historique des sorties, contrôles qualité, photo d'origine si elle existe.
  4. L'utilisatrice télécharge d'un clic le classeur Excel à jour.
  5. En secours de sinistre, un bouton discret des réglages restaure la base depuis un Excel exporté par l'app elle-même (empreinte vérifiée) et refuse tout autre fichier.
**Plans**: 9 plans (5 vagues ; 1 plan bloquant en fin de phase)

Plans:
- [x] 02-01-PLAN.md — Domaine base : base64, SHA-256, annexe, fullCalc promu, signature des exports et preuve COM (vague 1)
- [x] 02-02-PLAN.md — Domaine consultation : normalisation, index, recherche, fiche du lot, question des doublons (vague 1)
- [x] 02-03-PLAN.md — Plateforme : lireAssetTexte, factice à pannes injectées, bail borné, contrat C8 à C10 (vague 1)
- [x] 02-04-PLAN.md — Dépôt : enregistrement atomique prouvé par panne, chargement avec repli, amorçage unique, restauration, photo (vague 2)
- [x] 02-05-PLAN.md — Livraison de la base transmise à part : fichier signé, conversion PowerShell, INSTALLATION.md, annexe de dev, gardes (vague 2)
- [x] 02-06-PLAN.md — Store de la base, démarrage, état de la base dans le shell, écrans dédiés (vague 3)
- [x] 02-07-PLAN.md — Écran Stock : recherche, liste paginée, fiche du lot avec étiquette kraft et photo (vague 4)
- [x] 02-08-PLAN.md — Export d'un clic, versions gardées et Secours en deux temps (vague 4)
- [x] 02-09-PLAN.md — BLOQUANT : publication avec annexe et recette réelle sur claude.ai (vague 5)
**UI hint**: yes

### Phase 3: Réception par photo
**Goal**: L'utilisatrice photographie ses fiches de réception, Claude les lit, elle valide ou corrige, et chaque fiche validée devient un lot juste dans TabStock.
**Depends on**: Phase 2 (et Phase 1 : le noyau xlsx est prouvé avant toute lecture de photo)
**Requirements**: RECEP-01, RECEP-02, RECEP-03, RECEP-04, RECEP-05, RECEP-06, RECEP-07
**Note de calibrage**: les vraies fiches sont absentes (lien expiré, redemandées). La lecture se construit d'abord sur la fiche CANVA1 et l'adaptateur factice, puis se cale sur les vraies fiches dès leur réception ; le coût d'une fiche en quota Pro est à mesurer.
**Success Criteria** (what must be TRUE):
  1. L'utilisatrice ajoute une ou plusieurs photos (appareil photo ou fichiers) et, sur son clic, Claude lit chaque fiche l'une après l'autre ; la file peut être arrêtée et reprise, et chaque champ porte transcription brute, valeur interprétée et confiance (sûr, à vérifier, illisible), un champ illisible restant vide.
  2. L'app contrôle chaque fiche lue : code espèce vers nom latin avec candidats, format et cohérence du numéro de lot avec la date, doublon, rapprochement du site et du client, conversion kg vers g, masse triée inférieure ou égale à la masse brute, dates plausibles.
  3. Sur l'écran de validation, l'utilisatrice voit la photo (avec zoom) à côté des champs, les champs douteux ou en erreur sont en évidence, et rien n'est enregistré sans sa validation.
  4. Une fiche validée apparaît comme une nouvelle ligne de `TabStock` avec sa photo d'origine compressée rattachée au lot ; les fiches en cours (à valider, validées, rejetées) retrouvent leur statut après fermeture de l'app.
  5. Quota épuisé ou photo inutilisable : L'utilisatrice saisit la fiche à la main, avec les mêmes contrôles.
**Plans**: 9 plans (5 vagues ; 1 plan bloquant en fin de phase)

Plans:
- [x] 03-01-PLAN.md — Contrôles purs : rapprochement des listes, masses kg vers g, dates, numéro lu sinon proposé, controlerFiche (vague 1)
- [x] 03-02-PLAN.md — Fiche papier : gabarit CANVA1, plan de découpe, schéma zod, prompt, calcul d'image et faux moteur (vague 1)
- [x] 03-03-PLAN.md — Plateforme et dépôt : contrat 0.2.103, limites de sample, lireAssetBlob, factice de sample, C11, bail raccourci (vague 1)
- [x] 03-04-PLAN.md — Lecture : moteur canvas, archive et bandeaux, lireFiche et table des erreurs, pont vers la saisie (vague 2)
- [x] 03-05-PLAN.md — File persistante db et enregistrement fiche par fiche avec journal d'intention et reprise (vague 2)
- [x] 03-06-PLAN.md — Store de la réception, disponibilités, adresse d'une fiche, démarrage de la file (vague 3)
- [x] 03-07-PLAN.md — Écran Réception (file vide, file en cours, ajout de photos, états) branché dans le shell (vague 4)
- [x] 03-08-PLAN.md — Écran de validation (photo cadrée, champs ocre, candidats, refus précis) et réglage de lecture (vague 4)
- [x] 03-09-PLAN.md — BLOQUANT : publication et recette réelle sur claude.ai avec fiches d'essai photographiées (vague 5)
**UI hint**: yes

### Phase 4: Sorties et livraison
**Goal**: L'utilisatrice enregistre ses sorties, et peut réinstaller, mettre à jour et utiliser l'app seule grâce au dépôt GitHub public (sans données) et au guide.
**Depends on**: Phase 3
**Requirements**: SORT-01, SORT-02, LIVR-01, LIVR-02, LIVR-03
**Success Criteria** (what must be TRUE):
  1. L'utilisatrice saisit une sortie (lot, date, poids en g, destination de la liste, remarque) ; l'app distingue « stock insuffisant » de « stock inconnu », et une sortie validée devient une ligne de `TabSorties` visible dans l'historique du lot.
  2. En demandant à Claude de publier l'app depuis le dépôt GitHub public (sans données, base transmise à part) sur son compte, l'utilisatrice obtient l'app installée dont elle est propriétaire.
  3. Une mise à jour se republie sur la même URL d'artifact sans perdre la base ni les photos.
  4. Un guide en français, à étapes courtes, couvre l'installation et l'usage quotidien, et l'utilisatrice peut le suivre sans aide.
**Plans**: 8 plans (6 vagues ; aucun checkpoint, recette réelle en items différés 04-D1 à 04-D8)

Plans:
- [x] 04-01-PLAN.md — Domaine des sorties : poids, date du jour locale, controlerSortie (insuffisant ≠ inconnu, D-03, destination), rectification et annulations (vague 1)
- [x] 04-02-PLAN.md — Écran Aide et navigation (entrée Aide, #sorties/l<ligne>, ouvrirSortie) (vague 1)
- [x] 04-03-PLAN.md — GUIDE.md, INSTALLATION §6 (retrait de l'annexe après preuve du pointeur), « dépôt GitHub public sans données » partout, test de livraison (vague 1)
- [x] 04-04-PLAN.md — enregistrerSortie : sortie et annulation dans TabSorties par le dépôt, accusé perdu sans doublon (vague 2)
- [x] 04-05-PLAN.md — Verrou d'écriture commun de l'onglet et sortiesStore (vague 3)
- [x] 04-06-PLAN.md — Écran Sorties : formulaire, historique, annulation en deux temps (vague 4)
- [x] 04-07-PLAN.md — Fiche du lot reliée aux sorties et publication/ régénérée (vague 5)
- [x] 04-08-PLAN.md — Préparation de la recette réelle (contrôleur d'export, base synthétique, protocole) et items différés (vague 6)
**UI hint**: yes

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Plateforme et noyau classeur | 1/13 | Complete    | 2026-12-04 |
| 2. Base vivante et consultation | 9/9 | Complete    | 2026-12-07 |
| 3. Réception par photo | 9/9 | Complete    | 2026-12-07 |
| 4. Sorties et livraison | 0/8 | Complete    | 2026-12-07 |

## Backlog

### Phase 04.5: Dettes d'integration avant publication (C1 C2 C3 C4 C6 C7 C9) (INSERTED)

**Goal:** Plus aucun état affiché faux ni impasse qui oblige à recharger l'app : une file illisible ne se montre jamais vide, un retour de version réexamine la file, un lot écrit mais non relu n'est jamais dit disparu, l'export est accessible partout et honnête, les messages de chargement sont vrais, toute relecture réussie débloque les Sorties, et une restauration suivie d'une relecture ratée propose « Relire la base ». Corrige C1, C2, C3, C4, C6, C7, C9 de `.planning/v1.0-MILESTONE-AUDIT.md`.
**Requirements**: aucune exigence nouvelle (référence : RECEP-05, RECEP-06, STOCK-02, EXPORT-01, PLAT-04, PLAT-05, SORT-01, SORT-02)
**Depends on:** Phase 4
**Plans:** 4/4 plans complete

Plans:
- [x] 04.5-01-PLAN.md — Stores et dépôt : compteurs relectures / versionsRemplacees, Sorties débloquées par toute relecture réussie (C7), option depuisEnregistree et reexaminerFiches (fondations C2)
- [x] 04.5-02-PLAN.md — Réception : file illisible jamais vide et Réessayer (C1), messages vrais au chargement (C6), réexamen de la file après un retour de version (C2)
- [x] 04.5-03-PLAN.md — Écrans : lot introuvable honnête (C3), export depuis Réglages et averti (C4), Stock en erreur lisible (C6), relecture proposée après restauration (C9)
- [x] 04.5-04-PLAN.md — Validation à relire (C3), fiche remise à valider expliquée et compte avant retour (C2), gate, publication/ régénérée

### Phase 04.4: Garde d'anonymat locale (DS-07-N1) (INSERTED)

**Goal:** Plus aucune empreinte de la base dans le dépôt public : la garde d'anonymat des listes vit en local (donnees/garde/), tourne sur le poste de développement et se saute de façon visible ailleurs
**Requirements**: DS-07-N1
**Depends on:** Phase 4
**Plans:** 1/1 plans complete

Plans:
- [x] 04.4-01-PLAN.md — garde locale (module garde-locale, générateur et test), retrait de tests/empreintes-listes.json, .gitignore, doc, gate

### Phase 04.3: Corrections audit senior 1 : fiche deja enregistree reecrite depuis un second appareil (DS-01), champ omis par Claude classe sur et replie (DS-04), libelles reels des listes dans le depot public et garde automatique (DS-07) (INSERTED)

**Goal:** Aucune fiche enregistrée ne peut plus être réécrite depuis un second appareil ou onglet (plus de lot en double), un champ omis par Claude est toujours à vérifier, et le dépôt public ne porte plus aucune valeur réelle des listes, sous garde automatique par empreintes. Corrige, selon le triage de Tanguy du 2026-12-08 (`.arthemis/reports/dev-senior-1-1.md`) : DS-01, DS-04, DS-07.
**Requirements**: DS-01, DS-04, DS-07 (findings de l'audit senior, hors REQUIREMENTS.md)
**Depends on:** Phase 4
**Plans:** 4/4 plans complete

Plans:
- [x] 04.3-01-PLAN.md — Dépôt : garde « enregistree » de reception.ecrire, relecture hors cache avant le journal (deja_traitee), remise à valider conditionnée au journal, tests sur deux dépôts du même factice et scénario du rapport (DS-01)
- [x] 04.3-02-PLAN.md — Lecture : indice illisible sur tout champ absent de la réponse de Claude, visible hors du repli (DS-04)
- [x] 04.3-03-PLAN.md — Anonymat : libellés réels remplacés par des exemples fictifs, garde automatique par empreintes sha256 sur tous les fichiers suivis, contrôle des .md (DS-07)
- [x] 04.3-04-PLAN.md — Store et écran : fiche enregistrée ailleurs (message, base à relire), gate final, publication/ régénérée (DS-01, DS-04, DS-07)

### Phase 04.2: Corrections audit council 2 (INSERTED)

**Goal:** Aucune issue incertaine (fiche ou sortie) n'est tranchée sur une lecture non confirmée, et une fiche en cours d'enregistrement ne peut pas être modifiée ni rejetée : plus aucun chemin vers un lot ou une sortie écrits deux fois. Corrige, selon le triage de Tanguy du 2026-12-08 (`audits/saas-council-2026-12-08.md`, section re-vérification) : DATA-R01/FIAB-010, FIAB-009, FIAB-011, DATA-R02, DATA-R03.
**Requirements**: DATA-R01, FIAB-009, FIAB-011, DATA-R02, DATA-R03 (findings de l'audit, hors REQUIREMENTS.md)
**Depends on:** Phase 4
**Plans:** 4/4 plans complete

Plans:
- [x] 04.2-01-PLAN.md — Dépôt : lecture du pointeur fromCache/hasPendingWrites jamais confirmée (BaseChargee.confirmee), test direct de lireAssetTexteReel (DATA-R01, DATA-R02)
- [x] 04.2-02-PLAN.md — Fiches : reprise sur base confirmée, lot cherché avant toute écriture, reception.ecrire n'écrase plus un document « enregistrement » (DATA-R01, FIAB-009)
- [x] 04.2-03-PLAN.md — Sorties et restaurations incertaines : base à relire, bouton « Relire la base », limite des 3 versions dite (DATA-R01, FIAB-011, DATA-R03)
- [x] 04.2-04-PLAN.md — Réception : fiche verrouillée pendant l'enregistrement (store et écran), tests obligatoires, publication/ régénérée (FIAB-009, FIAB-011, DATA-R01)

### Phase 04.1: Corrections audit council 1 (INSERTED)

**Goal:** Aucune saisie validée ne peut plus disparaître de la base, et le dépôt public ne porte plus le nom de la cliente. Corrige, selon le triage de Tanguy du 2026-12-08 (`audits/saas-council-2026-12-08.md`) : DATA-001 (repli silencieux de charger sur panne passagère), FIAB-003 et angle mort A1 (fiche à l'issue incertaine revalidable, lot en double), DATA-003 et ARCH-001 et angle mort A2 (sérialiser et relire le pointeur : bail expiré, restauration concurrente), DATA-002 et angle mort A3 (revenir à une version gardée, ou message corrigé), IA-001 (masses, numéro de lot et champs libres toujours à vérifier), anonymisation du nom de la cliente dans les fichiers suivis.
**Requirements**: DATA-001, DATA-002, DATA-003, FIAB-003, IA-001, A4 (findings de l'audit, hors REQUIREMENTS.md)
**Depends on:** Phase 4
**Plans:** 7/7 plans complete

Plans:
- [x] 04.1-01-PLAN.md — Dépôt : charger sans repli sur panne passagère, file d'écriture, pointeur relu après le bail, restaurer/revenirA sous contrôle de seq (DATA-001, DATA-003, DATA-002)
- [x] 04.1-02-PLAN.md — Masses, numéro de lot et champs libres toujours à vérifier à la validation (IA-001)
- [x] 04.1-03-PLAN.md — baseStore : base en repli en lecture seule, base à relire, restaurations et retours de version sous verrou (DATA-001, DATA-002, DATA-003)
- [x] 04.1-04-PLAN.md — Fiche à l'issue incertaine jamais revalidée, journal conservé, « Vérifier dans la base » (FIAB-003, DATA-001)
- [x] 04.1-05-PLAN.md — Sorties : jamais depuis une base repliée, certain/incertain, relecture ratée (DATA-001)
- [x] 04.1-06-PLAN.md — Écrans : bandeau de repli, base à relire, revenir à une version, restauration verrouillée, vérifier dans la base (DATA-001, DATA-002, DATA-003, FIAB-003)
- [x] 04.1-07-PLAN.md — Anonymisation du dépôt public, test de garde, publication/ régénérée (A4)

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

# Roadmap : SIRAS Seed

## Milestones

- ✅ **v1.0 SIRAS Seed v1 : saisie par photo, sorties, consultation** — Phases 1 à 4 et 04.1 à 04.5 (shipped 2026-12-08, version produit 0.1.0)
- ✅ **v1.1 Amélioration du tableau** — Phases 5 à 7 et 07.1 à 07.5 (shipped 2026-12-15, version produit 0.2.0)
- 🚧 **v1.2 Visualisation du stock** — Phases 8 à 10 (en cours)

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

<details>
<summary>✅ v1.1 Amélioration du tableau (Phases 5 à 7, 07.1 à 07.5) — SHIPPED 2026-12-15</summary>

- [x] Phase 5: Format v2 et migration de la base (8/8 plans) — completed 2026-12-08
- [x] Phase 6: L'app sur le format v2 (15/15 plans) — completed 2026-12-14
- [x] Phase 7: Nouveaux gestes et publication de la version 0.2.0 (11/11 plans) — completed 2026-12-15
- [x] Phase 07.1: Corrections de l'audit du cycle 2 (21/21 plans) — completed 2026-12-14
- [x] Phase 07.2: Corrections de l'audit senior du cycle 2 (3/3 plans) — completed 2026-12-14
- [x] Phase 07.3: Règle unique de rapprochement de la réception (2/2 plans) — completed 2026-12-15
- [x] Phase 07.4: Rapprochement sans mode et preuve par la photo (2/2 plans) — completed 2026-12-15
- [x] Phase 07.5: Départage par la ligne (1/1 plan) — completed 2026-12-15

Détail complet : [milestones/v1.1-ROADMAP.md](milestones/v1.1-ROADMAP.md).

</details>

### 🚧 v1.2 Visualisation du stock (en cours)

- [x] **Phase 8: Calculs, tableau de bord et alertes** - Un écran Tableau de bord répond aux quatre questions de l'utilisatrice sur son stock, avec ses alertes, à partir d'un calcul pur testé (completed 2026-12-30)
- [x] **Phase 9: Fiche espèce éditable** - L'utilisatrice ouvre une espèce, renseigne ou corrige ses attributs dans TabEspeces, avec relecture (completed 2026-12-30)
- [ ] **Phase 10: Finitions, design, audits et publication de la version 0.3.0** - Fiche du lot complète, libellés et états unifiés, puis gate, revue de design, audits et publication

## Phase Details

### Phase 8: Calculs, tableau de bord et alertes
**Goal**: L'utilisatrice ouvre un Tableau de bord qui répond aux quatre questions (stock par espèce, ce qui vieillit, espèces sous le seuil, lots jamais comptés ou testés) et lui montre ses alertes, chaque visuel menant au Stock filtré.
**Depends on**: Phase 7 (format v2, v0.2.0 en production)
**Requirements:** CALC-01, TDB-01, TDB-02, TDB-03, TDB-04, ALR-01, ALR-02, ALR-03
**Success Criteria** (what must be TRUE):
  1. L'utilisatrice ouvre « Tableau de bord » depuis le menu ; chaque visuel, au clic, ouvre le Stock filtré sur les lots concernés.
  2. Pour chaque espèce, elle lit le stock trié et brut restant, le nombre de lots et le nombre de plants possibles, ou « non calculable » quand graines par gramme ou taux de germination manquent.
  3. Elle voit les lots qui vieillissent, du plus urgent au moins urgent, rapportés à la durée de conservation de l'espèce ; sans durée renseignée, l'espèce affiche « non renseigné » et n'est pas classée.
  4. Elle voit trois listes d'alertes : espèces sous leur seuil minimal, lots disponibles jamais comptés ou jamais testés, lots dont le dernier test a plus de 12 mois.
  5. Un stock inconnu et un attribut non renseigné ont chacun leur rendu, jamais un zéro ni un trou ; les chiffres affichés sont ceux du calcul de référence sur la base de recette.
**Plans:** 12/12 plans complete

Plans:
- [x] 08-01-PLAN.md — Export signé par la v0.2.0 figé en fixture, empreinte principale gelée (vague 1)
- [x] 08-02-PLAN.md — Lecture des sept attributs d'espèce, trois états (vague 1)
- [x] 08-03-PLAN.md — Empreinte séparée des espèces, perte annoncée au Secours et aux versions (vague 2)
- [x] 08-04-PLAN.md — Prédicat unique du Stock filtré, mois calendaires, briques partagées (vague 2)
- [x] 08-05-PLAN.md — Synthèse pure du stock, nombre du visuel égal à la liste (vague 3)
- [x] 08-06-PLAN.md — Stock filtré : conditions cumulées et puces effaçables (vague 3)
- [x] 08-07-PLAN.md — Calcul de référence indépendant et recette sur la base réelle (vague 4)
- [x] 08-08-PLAN.md — Carte « Stock par espèce » et planche de sachets (vague 4)
- [x] 08-09-PLAN.md — Cartes « Sous le seuil », « Ce qui vieillit », « À compléter » (vague 4)
- [x] 08-10-PLAN.md — Synthèse mémoïsée et bandeau d'alertes (vague 4)
- [x] 08-11-PLAN.md — Écran Tableau de bord, navigation, parcours vers le Stock et gate (vague 5)
- [x] 08-12-PLAN.md — Écarts relevés à l’écran : histogramme, arrondi des plants, compteur (vague 6)
**UI hint**: yes

### Phase 9: Fiche espèce éditable
**Goal**: L'utilisatrice ouvre la fiche d'une espèce et renseigne ou corrige ses attributs, sans qu'aucune autre table ne soit jamais réécrite.
**Depends on**: Phase 8
**Requirements:** ESP-01, ESP-02, ESP-03, TDB-04
**Success Criteria** (what must be TRUE):
  1. Depuis le tableau de bord, une alerte ou la fiche d'un lot, elle ouvre la fiche de l'espèce : attributs, stock et lots de l'espèce.
  2. Elle renseigne un attribut vide (famille, port, endémisme, milieu, type de graine, durée de conservation, seuil minimal) et le retrouve après relecture de la base.
  3. Elle corrige un attribut déjà renseigné : l'ancienne valeur est affichée avant validation, et la nouvelle est relue après écriture.
  4. Renseigner une durée de conservation ou un seuil fait apparaître l'espèce dans le tableau de bord et les alertes avec ces nouvelles valeurs.
  5. Les lots, mouvements et tests restent intacts après toute modification d'espèce (un test le prouve).
  6. Les espèces en stock sans durée de conservation se retrouvent une par une depuis le tableau de bord, marquées « non renseigné ».
**Plans:** 15/15 plans complete

Plans:
- [x] 09-01-PLAN.md — Lecture de TabEspeces cellule par cellule et contrat de modification (vague 1)
- [x] 09-02-PLAN.md — Colonnes modifiables et fin d’écriture partagée (vague 1)
- [x] 09-03-PLAN.md — Calculs d’une espèce partagés, vue de la fiche, espèces sans durée (vague 1)
- [x] 09-04-PLAN.md — Opération `modifierEspece` : renseigner, corriger, vider, refus et propriétés (vague 2)
- [x] 09-05-PLAN.md — Contrôle de la saisie, récapitulatif et textes des attributs (vague 2)
- [x] 09-06-PLAN.md — Écarts du tableau de bord : illisibles, durée dépassée, reprise des cartes (vague 2)
- [x] 09-07-PLAN.md — Enregistrement par le dépôt, conflits et accusé perdu (vague 3)
- [x] 09-08-PLAN.md — Export, classeur fictif pour Excel et parité étendue (vague 3)
- [x] 09-09-PLAN.md — Adresse et fiche espèce en lecture (vague 3)
- [x] 09-10-PLAN.md — Store de la fiche espèce, permission et verrou (vague 4)
- [x] 09-11-PLAN.md — Panneau de modification et espèce suivante (vague 5)
- [x] 09-12-PLAN.md — Liens du tableau de bord vers la fiche et espèces sans durée une par une (vague 6)
- [x] 09-13-PLAN.md — Parcours complet et gate (vague 7)
- [x] 09-14-PLAN.md — Styles de la planche et de la jauge, histogramme à 24 px (vague 2)
- [x] 09-15-PLAN.md — « Voir l’espèce » depuis la fiche du lot (vague 4)
**UI hint**: yes

### Phase 10: Finitions, design, audits et publication de la version 0.3.0
**Goal**: La fiche du lot montre tout ce qui est enregistré, les libellés et états non nominaux sont unifiés, et le cycle passe gate, revue de design, audits et publication.
**Depends on**: Phase 9
**Requirements:** FIN-01, FIN-02, FIN-03, SOC-01, SOC-02, SOC-03, UX-01, UX-02, UX-03, AUD-01, AUD-02, AUD-03, PUB-01, PUB-02, PUB-03, PUB-04, PUB-05
**Note**: promeut le backlog 999.5 (finitions de la design review 2), laissé au backlog marqué « promu en phase 10 ». Cette phase porte le gate, la revue de design, les audits et la publication du milestone.
**Success Criteria** (what must be TRUE):
  1. La fiche d'un lot montre nombre de sacs, second client, ancien numéro, motif et date de clôture, lot de fusion et remarques quand ils existent.
  2. Les libellés sont les mêmes partout (« afficher davantage », paires de confirmation, « Saisir un test ») et suivent le vocabulaire du plan de design.
  3. Une recherche du Stock sans résultat, le chargement et l'erreur de l'écran Sorties, le chargement et l'absence de base de la photo d'un lot affichent chacun un état propre.
  4. Le gate passe vert, tous les tests sont verts, la revue de design et les audits ne laissent aucun bloquant ni critique ouvert.
  5. La version 0.3.0 est publiée chez l'utilisatrice : tag posé, vérification en production passée, plan de retour arrière écrit avant le go.
**Plans:** 8/8 plans executed (code des finitions ; gate, revue, audits et publication sont menés ensuite par ARTHEMIS)

Plans:
- [x] 10-01-PLAN.md — Domaine : renseignements du lot, mention « dernier » juste, avertissement de même date, export signé figé (vague 1)
- [x] 10-02-PLAN.md — En-tête, bandeaux et Réception : focus, pastille, doublons, formats de nombres (vague 1)
- [x] 10-03-PLAN.md — Sorties : erreur et chargement, « Confirmer l'annulation » ; tests de la photo du lot (vague 1)
- [x] 10-04-PLAN.md — Panneaux de geste au clavier et libellés des listes (vague 2)
- [x] 10-05-PLAN.md — Défilement entre les écrans, réglé en un seul endroit (vague 2)
- [x] 10-06-PLAN.md — Fiche du lot : bloc Renseignements, geste sous l'étiquette, contour de focus (vague 3)
- [x] 10-07-PLAN.md — Mémoire des écrans, « Afficher plus », recherche sans résultat (vague 3)
- [x] 10-08-PLAN.md — Aide, vocabulaire et contrôle final du code (vague 4)

**UI hint**: yes

### Phase 10.1: Corrections de l'audit du cycle 3 (INSERTED)
**Goal**: Aucun refus d'écriture ne passe inaperçu, aucune frappe n'est coupée, et les régressions relevées par l'audit du cycle 3 sont tenues par des tests.
**Depends on**: Phase 10
**Requirements:** AUD-01
**Note**: phase insérée après l'audit du 30/12 (`audits/saas-council-2026-12-30.md`). Le triage de Tanguy est différé : seuls les vrais défauts sont corrigés ici.
**Success Criteria** (what must be TRUE):
  1. Un enregistrement d'espèce ou de geste refusé se voit depuis n'importe quel écran, et la saisie est toujours là au retour.
  2. Après le refus d'un geste, le focus est sur le message, prouvé avec le vrai store.
  3. La fin d'une annulation ne déplace jamais le focus d'un champ en cours de frappe.
  4. Le contenu du fichier exporté depuis l'écran est vérifié par un test de bout en bout.
  5. `donnees/` est ignoré en entier, et aucun nom de fichier suivi ne porte le prénom de l'utilisatrice.
**Plans:** 5/5 plans complete

Plans:
- [x] 10.1-01-PLAN.md — stores : refus et saisie gardés, garde d'ouverture, relecture qui dit le sort de la modification, pièces communes (vague 1)
- [x] 10.1-02-PLAN.md — dépôt public (données ignorées, fichier renommé) et tests des mutants survivants, export de bout en bout (vague 1)
- [x] 10.1-03-PLAN.md — bandeau des refus dans le Shell, écran espèce et tableau de bord (vague 2)
- [x] 10.1-04-PLAN.md — fiche du lot, panneau de geste et formulaire de sortie : focus, gestes désactivés, relecture (vague 2)
- [x] 10.1-05-PLAN.md — annulation d'un mouvement : contrôle du mouvement affiché avant d'écrire (vague 3)

### Phase 10.1.1: Une sortie refusée ne change plus de lot (INSERTED)
**Goal**: Une masse saisie pour un lot ne part jamais sur un autre, et une sortie refusée reste visible jusqu'à une décision.
**Depends on**: Phase 10.1
**Requirements:** AUD-01, AUD-02
**Note**: phase insérée après l'audit senior du 30/12 (`.arthemis/reports/dev-senior-3-1.md`, DS3-01 majeur et DS3-06).
**Success Criteria** (what must be TRUE):
  1. Après le refus d'une sortie du lot A, aucun parcours ne présente la masse de A dans le formulaire du lot B.
  2. Une sortie refusée pendant qu'elle est sur un autre écran se voit partout, nomme son lot, et la saisie est là au retour.
  3. Rien de ce qu'elle tape pendant l'enregistrement d'une sortie n'est effacé au succès : les champs attendent.
**Plans:** 2/2 plans complete

Plans:
- [x] 10.1.1-01-PLAN.md — sortie refusée en attente, préremplissage gardé, bandeau, champs figés pendant l'écriture (vague 1)
- [x] 10.1.1-02-PLAN.md — fiches espèce défaites annoncées avant une restauration, bandeau sans ancien lot (vague 2)

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 8. Calculs, tableau de bord et alertes | 12/12 | Complete   | 2026-12-30 |
| 9. Fiche espèce éditable | 15/15 | Complete   | 2026-12-30 |
| 10. Finitions, design, audits et publication | 8/8 | In progress | - |
| 10.1. Corrections de l'audit du cycle 3 | 5/5 | Complete   | 2026-12-30 |
| 10.1.1. Une sortie refusée ne change plus de lot | 2/2 | Complete   | 2026-12-30 |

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

> **Promu en phase 10** (milestone v1.2 « Visualisation du stock », décision de Tanguy du 15/12/2026, retour roadmap du cycle 2). Entrée conservée ici jusqu'à la clôture de la phase.

**Goal:** [Captured for future planning] Mineurs DR2-M1 à DR2-M14 et règles 6 et 7 (`.arthemis/reports/design-review-2-1.md`, `design-review-2-2.md`), puis DR2-M15 à DR2-M21 (`.arthemis/reports/design-review-2-3.md`) : une passe de libellés (« afficher davantage » unifié, paires de confirmation d'annulation, « Enregistrer le test » contre « Saisir un test », « Choisir… », compléter §15.9 du plan de design) et trois tests d'états manquants (aucun résultat de la recherche du Stock, chargement et erreur de l'écran Sorties, chargement et absence de db de PhotoLot). Audit du milestone v1.1 : afficher sur la fiche du lot les champs lus mais jamais montrés (nombre de sacs, second client, ancien numéro, motif et date de clôture, lot de fusion, remarques).
**Requirements:** TBD
**Plans:** 0 plans

Plans:
- [ ] TBD (promote with /gsd:review-backlog when ready)

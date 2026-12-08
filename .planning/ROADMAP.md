# Roadmap : SIRAS Seed

## Milestones

- ✅ **v1.0 SIRAS Seed v1 : saisie par photo, sorties, consultation** — Phases 1 à 4 et 04.1 à 04.5 (shipped 2026-12-08, version produit 0.1.0)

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

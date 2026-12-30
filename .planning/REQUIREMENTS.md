# Requirements: SIRAS Seed

**Defined:** 2026-12-16
**Core Value:** Une fiche papier photographiée devient un lot juste dans la base Excel, sans ressaisie et sans quitter Claude.
**Source :** `.arthemis/reports/cadrage-3.md` (validé par Tanguy le 16/12/2026).

## v1 Requirements

Exigences du milestone v1.2 « Visualisation du stock ».

### Tableau de bord (TDB)

- [x] **TDB-01**: L'utilisatrice ouvre un écran « Tableau de bord » depuis le menu ; chaque visuel ouvre le Stock filtré sur les lots concernés.
- [x] **TDB-02**: Pour chaque espèce, elle voit le stock trié et brut restant, le nombre de lots et le nombre de plants possibles quand graines par gramme et taux de germination sont connus.
- [x] **TDB-03**: Elle voit les lots qui vieillissent : âge depuis la réception rapporté à la durée de conservation de l'espèce, du plus urgent au moins urgent.
- [x] **TDB-04**: Un stock inconnu et un attribut d'espèce non renseigné ont chacun leur rendu propre, jamais un zéro ni un trou.

### Alertes (ALR)

- [x] **ALR-01**: Elle voit la liste des espèces dont le stock trié restant est sous leur seuil minimal.
- [x] **ALR-02**: Elle voit la liste des lots disponibles jamais comptés ou jamais testés.
- [x] **ALR-03**: Elle voit la liste des lots dont le dernier test de germination a plus de 12 mois.

### Espèces (ESP)

- [x] **ESP-01**: Elle ouvre la fiche d'une espèce depuis le tableau de bord, une alerte ou la fiche d'un lot : attributs, stock et lots de l'espèce.
- [x] **ESP-02**: Elle renseigne un attribut vide d'une espèce (famille, port, endémisme, milieu, type de graine, durée de conservation, seuil minimal) ; l'écriture est chirurgicale dans `TabEspeces`.
- [x] **ESP-03**: Elle corrige un attribut déjà renseigné : seule exception à la règle « jamais d'écriture dans une cellule remplie », bornée aux colonnes d'attributs de `TabEspeces`, avec l'ancienne valeur affichée et relecture ; aucune autre table n'est jamais réécrite.

### Calculs (CALC)

- [x] **CALC-01**: Stock par espèce, plants possibles, âge relatif et alertes sont calculés dans un module pur du domaine, testé, en parité avec un calcul de référence sur la base de recette.

### Finitions (FIN, backlog 999.5)

- [x] **FIN-01**: La fiche du lot montre les champs enregistrés : nombre de sacs, second client, ancien numéro, motif et date de clôture, lot de fusion, remarques.
- [x] **FIN-02**: Les libellés relevés en design review 2 sont unifiés (DR2-M1 à DR2-M18, dont « afficher davantage », paires de confirmation, « Saisir un test ») et le vocabulaire §15.9 du plan de design est complété.
- [x] **FIN-03**: Les états non nominaux sans test en ont un (aucun résultat de la recherche du Stock, chargement et erreur de l'écran Sorties, chargement et absence de base de la photo d'un lot : DR2-M19 à DR2-M21).

### Socle

- [x] **SOC-01**: Le gate du profil (`profil.gate[]`) passe vert sur toutes les cibles, journal dans `.arthemis/reports/gate-<date>.log` [tous profils]
- [x] **SOC-02**: Les tests sont 100 % verts ; aucun test retiré ni ignoré sans décision datée dans `.arthemis/events.jsonl` [tous profils]
- [x] **SOC-03**: Chaque finding critique du cycle est corrigé et re-vérifié ; aucun item `corrige_non_certifie` dans `items_ouverts[]` [tous profils]

### Design

- [x] **UX-01**: Le plan de design est validé : `checkpoints.plan_design` daté, commit cité, mode CREATION / EVOLUTION / REFONTE inscrit dans `cycle.mode_design` [tous profils, si impact UI]
- [x] **UX-02**: La DESIGN_REVIEW ne laisse aucun écart bloquant ; rapport et captures dans `.arthemis/reports/` et `docs/ui-baseline/` [tous profils, si impact UI]
- [x] **UX-03**: Aucune valeur visuelle en dur hors tokens ; chaînes visibles au vocabulaire du plan de design ; états non nominaux implémentés sur tout nouvel écran porteur de données [tous profils, si impact UI]

### Audit

- [ ] **AUD-01**: Le council du profil a tourné (saas-team-council) ; rapport dans `profil.dir_audits` ; triage daté dans `checkpoints.triage` [tous profils]
- [ ] **AUD-02**: Les findings reportés sont au backlog GSD (`/gsd:add-backlog`) ou dans `items_ouverts[]` ; aucun finding bloquant ni critique ouvert [tous profils]
- [x] **AUD-03**: dev-senior a relu le projet ; rapport dans `.arthemis/reports/dev-senior-<cycle>-<n>.md` ; zéro bloquant [tous profils]

### Publication

- [ ] **PUB-01**: La version est bumpée dans chaque fichier de `profil.fichiers_version[]` ; CHANGELOG généré depuis les SUMMARY du milestone, pas de mémoire [tous profils]
- [ ] **PUB-02**: Le go publication est daté et commité dans `checkpoints.go_publication` ; aucun item `uat` ou `action_humaine` qui retient la publication n'est ouvert [tous profils]
- [ ] **PUB-03**: Le tag à trois segments `vA.B.C` est posé sur le commit livré, poussé, inscrit dans `livraisons[]` et dans la ligne `**Version produit :**` de MILESTONES.md [tous profils]
- [ ] **PUB-04**: Vérification 11a passée en production : service répond, parcours critique passe, erreurs stables, migrations constatées, retour arrière encore possible ; `exploitation.verification_11a` renseigné [web_saas]
- [x] **PUB-05**: Plan de retour arrière écrit dans `exploitation.plan_retour_arriere` avant le go : annulation du code, code d'avant compatible avec la base d'après, sort des données écrites, signal de déclenchement [web_saas]

## v2 Requirements

Reportés, suivis mais hors de cette feuille de route.

- **EXPL-01**: Questions en français sur les données, Claude répondant à partir du classeur.
- **EXPL-04**: Sortie par besoin de chantier (section 3 de `docs/roadmap/ROADMAP_V2.md`).
- **FICHE-V2**: Fiche papier optimisée pour la photo (section 1), après SEED-001.
- **SIG-01**: Outil SIG des zones de récolte (section 4).
- **ESP-04**: Seuil par espèce en nombre de plants plutôt qu'en grammes (question ouverte du cadrage).

## Out of Scope

| Feature | Reason |
|---------|--------|
| Préparation des attributs d'espèces depuis une flore | Décision de Tanguy du 15/12 : l'utilisatrice les renseigne au fil de l'eau |
| Réécriture des lots, mouvements et tests | L'exception d'écriture est bornée à `TabEspeces` (décision 6 du cadrage) |
| Bibliothèque de graphiques chargée depuis un CDN | La page n'a pas de réseau ; graphiques dessinés par l'app |
| SOC-04 (migration rejouable) | Aucune migration du format dans ce cycle (hypothèse H4 du cadrage) |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| TDB-01 | Phase 8 | Complete |
| TDB-02 | Phase 8 | Complete |
| TDB-03 | Phase 8 | Complete |
| TDB-04 | Phase 9 | Complete |
| ALR-01 | Phase 8 | Complete |
| ALR-02 | Phase 8 | Complete |
| ALR-03 | Phase 8 | Complete |
| CALC-01 | Phase 8 | Complete |
| ESP-01 | Phase 9 | Complete |
| ESP-02 | Phase 9 | Complete |
| ESP-03 | Phase 9 | Complete |
| FIN-01 | Phase 10 | Complete |
| FIN-02 | Phase 10 | Complete |
| FIN-03 | Phase 10 | Complete |
| SOC-01 | Phase 10 | Complete |
| SOC-02 | Phase 10 | Complete |
| SOC-03 | Phase 10 | Complete |
| UX-01 | Phase 10 | Complete |
| UX-02 | Phase 10 | Complete |
| UX-03 | Phase 10 | Complete |
| AUD-01 | Phase 10 | Pending |
| AUD-02 | Phase 10 | Pending |
| AUD-03 | Phase 10 | Complete |
| PUB-01 | Phase 10 | Pending |
| PUB-02 | Phase 10 | Pending |
| PUB-03 | Phase 10 | Pending |
| PUB-04 | Phase 10 | Pending |
| PUB-05 | Phase 10 | Complete |

**Coverage:**
- v1 requirements: 28 total
- Mapped to phases: 28
- Unmapped: 0

---
*Requirements defined: 2026-12-16*
*Last updated: 2026-12-16 after roadmap creation (traceability)*

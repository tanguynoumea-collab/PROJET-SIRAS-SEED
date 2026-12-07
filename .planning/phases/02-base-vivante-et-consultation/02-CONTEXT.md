# Phase 2 : Base vivante et consultation - Context

**Gathered:** 2026-12-04
**Status:** Ready for planning

<domain>
## Phase Boundary

L'utilisatrice ouvre l'app et retrouve sa base. La base s'amorce seule au premier lancement, ne peut jamais être perdue (enregistrement atomique, 3 versions gardées), se consulte (recherche, fiche du lot) et se télécharge d'un clic. Un bouton de secours restaure depuis un Excel exporté par l'app. Exigences : PLAT-02, PLAT-03, PLAT-05, STOCK-01, STOCK-02, EXPORT-01.

Hors périmètre : réception par photo (phase 3), saisie des sorties (phase 4 ; le bouton « Enregistrer une sortie » de la fiche du lot reste un emplacement annoncé).

</domain>

<decisions>
## Implementation Decisions

### Livraison de la base préparée (seule zone discutée, choix de Tanguy le 04/12)
- **D-01 :** le dépôt GitHub est PUBLIC (décision de Tanguy). La base préparée de l'utilisatrice n'entre JAMAIS dans le dépôt, ni dans `publication/`, ni dans un commit. `donnees/` reste exclu par `.gitignore`.
- **D-02 :** la base est **transmise à part** : Tanguy envoie le classeur préparé à l'utilisatrice (mail ou clé). Elle le laisse dans Téléchargements ou le pose dans le dossier de travail de l'installation.
- **D-03 :** c'est le Claude installateur (INSTALLATION.md) qui l'embarque : il cherche le classeur préparé (nom attendu à fixer par le planner, par ex. `SIRAS_base_*.xlsx`, dans le dossier de travail puis dans Téléchargements), le convertit en fichier texte base64 (un `.xlsx` brut est refusé par la publication et par `assets`), et le publie comme fichier annexe de l'artifact `app`, sans jamais le committer ni le copier dans le dossier du dépôt téléchargé. Sans fichier trouvé, il demande à l'utilisatrice où elle l'a mis ; il ne publie jamais une app sans base lors d'une première installation.
- **D-04 :** au premier lancement, l'app s'amorce une seule fois depuis ce fichier annexe : contrôle de l'empreinte SHA-256 (attendue fournie avec le fichier, par ex. dans un petit manifeste écrit par l'installateur ou par le script de préparation de la base), validation par le noyau xlsx, puis rangement en asset texte base64 et pointeur dans `db` (PLAT-02). Une fois amorcée, la base rangée fait foi : une republication (mise à jour de l'app) ne réamorce jamais et n'écrase jamais la base vivante, même si le fichier annexe est encore présent.
- **D-05 :** le critère 1 de la phase (« base préparée livrée dans le build ») se lit désormais « base préparée livrée avec la publication, transmise à part ». L'utilisatrice n'importe toujours rien elle-même dans l'app.
- **D-06 :** côté développeur, un script prépare le fichier à transmettre (classeur préparé + empreinte), à partir de `donnees/prepare/`, hors git.

### Repris des phases précédentes (verrouillés)
- **D-07 :** écrans, navigation et états non nominaux : ceux du plan de design validé (`docs/design/DESIGN_PLAN.md` §5 « Stock, fiche d'un lot », §6 carte de navigation, §7 états). Recherche par une seule zone de saisie (numéro, espèce nom ou code, site, client, année ; ex. « agathis 2019 »), bouton « Effacer les filtres » si aucun résultat ; fiche du lot avec étiquette kraft, stock restant (ou « Stock inconnu »), graines disponibles, sorties, qualité, photo d'origine ou « Pas de photo pour ce lot (saisi avant l'app) ».
- **D-08 :** règles métier de la phase 1 : stock restant et graines disponibles recalculés par `src/domaine/stock` (jamais le cache des formules) ; règle D-17 masse triée 0 (« Stock inconnu ») ; numéro de lot D-15. Ce câblage lève l'écart A2 de la vérification de la phase 1.
- **D-09 :** enregistrement : asset texte base64 + empreinte SHA-256, pointeur de version courante dans `db`, ordre upload → pointeur → ménage, 3 versions gardées ; une interruption ne laisse jamais l'app sans classeur valide (PLAT-02, prouvé par S3/S3c/S4a/S4b du spike).
- **D-10 :** au chargement d'un classeur (amorçage et restauration), vérifier ou poser `fullCalcOnLoad` (écart A1 de la vérification de la phase 1).
- **D-11 :** export : `downloads.save` depuis un clic, nom `Stock_graines_AAAA-MM-JJ.xlsx`, `fullCalcOnLoad` forcé (EXPORT-01).
- **D-12 :** restauration de secours (PLAT-05) : bouton discret dans Plus › Secours, confirmation en deux temps, n'accepte qu'un Excel exporté par l'app (empreinte vérifiée), refuse tout autre fichier.
- **D-13 :** absence d'une capacité : la fonction est désactivée avec sa raison, jamais l'état le plus permissif.

### Claude's Discretion
- Format exact du fichier annexe et de son manifeste d'empreinte, nom attendu du classeur, emplacement de recherche.
- Ordre et contenu des résultats de recherche, tri, pagination ou virtualisation de la liste (2 801 lots).
- Contenu précis du bloc « Qualité » de la fiche (date de comptage, graines/g, mise en germination, taux de germination).
- Moyen de signer un export pour que la restauration le reconnaisse (empreinte enregistrée dans `db`, propriété personnalisée du classeur, etc.).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Projet et exigences
- `.planning/ROADMAP.md` §Phase 2 : objectif et critères de succès
- `.planning/REQUIREMENTS.md` : PLAT-02, PLAT-03, PLAT-05, STOCK-01, STOCK-02, EXPORT-01
- `CLAUDE.md` : décisions structurantes, écriture chirurgicale, pièges des données, stack

### Design
- `docs/design/DESIGN_PLAN.md` : §5 wireframe « Stock, fiche d'un lot », §6 carte de navigation, §7 états non nominaux, tokens §3
- `docs/design/maquette.html` : maquette v0.2

### Plateforme et preuves
- `.arthemis/reports/spike-1.md` : S1 à S9 (assets, db, verrou, persistance, installation en un lien)
- `spike/resultats/contrat-reel.json` : contrat réel des capacités (C1 à C7)
- `src/types/claude/` : types du contrat runtime artifact
- `.planning/phases/01-plateforme-et-noyau-classeur/01-CONTEXT.md` : décisions D-01 à D-21 de la phase 1
- `.planning/phases/01-plateforme-et-noyau-classeur/01-VERIFICATION.md` : écarts A1 (fullCalcOnLoad) et A2 (métier non câblé)

### Installation
- `INSTALLATION.md` : procédure de l'agent installateur, à étendre pour la base transmise à part (D-03)
- `README.md`, `docs/PUBLICATION_BROUILLON.md`
- `scripts/publication.mjs`, `publication/A_PUBLIER.json` : bundle versionné (aucune donnée de l'utilisatrice)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/domaine/xlsx/` : lecture par nom d'en-tête, `ajouterLigne`, patchs chirurgicaux, contrôle « seule la feuille cible change »
- `src/domaine/stock/` : `calculerStock`, `libelleStock` (règle D-17)
- `src/domaine/lot/` : `proposerNumeroLot` (D-15)
- `src/domaine/modele/`, `src/domaine/dates/`, `src/domaine/anomalies/`
- `src/plateforme/` : `resoudrePlateforme`, contrat des capacités, adaptateur factice (dev seulement)
- `src/ui/shell/` (Shell, Rail), `src/ui/reglages/` (État de l'app), `src/ui/theme/` (tokens)
- `src/store/` : Zustand

### Established Patterns
- Logique métier pure dans `src/domaine/`, testée en environnement node ; toute donnée entrante validée par zod
- Factice chargé seulement sous `DEV`, absent du build (garde `verifier-dist`)
- Couleurs par variables CSS des deux thèmes (garde `verifier-tokens`)

### Integration Points
- Les emplacements métier vides du shell (Stock, Plus › Télécharger, Plus › Secours) annoncés en D-18 de la phase 1
- `scripts/publication.mjs` et `INSTALLATION.md` pour le fichier annexe de la base

</code_context>

<specifics>
## Specific Ideas

- L'installation doit rester « je colle le lien, tout s'installe » : la base transmise à part ajoute seulement « garde le fichier reçu par mail dans Téléchargements ».
- Tanguy ne maîtrise pas le contenu métier du classeur : ne pas lui poser de question métier ; les questions métier vont dans `QUESTIONS_UTILISATRICE.md`.

</specifics>

<deferred>
## Deferred Ideas

### Reviewed Todos (not folded)
- Confirmer le support de prise de photo : phase 3 (réception par photo).
- Confirmer qui remplit la fiche de réception : phase 3, réponse de l'utilisatrice attendue.
- Intégrer les réponses de l'utilisatrice aux questions 10 à 20 : en attente du mail à l'utilisatrice.
- Trancher le cas des 2 031 lots à masse triée 0 : règle provisoire D-17 déjà appliquée (« Stock inconnu »), réponse de l'utilisatrice attendue.
- Valider la règle du numéro de lot AASSII : règle D-15 provisoire, réponse de l'utilisatrice attendue (sert en phase 3).
- Caler la lecture sur les vraies fiches : phase 3.

</deferred>

---

*Phase: 02-base-vivante-et-consultation*
*Context gathered: 2026-12-04*

# Phase 4 : Sorties et livraison - Context

**Gathered:** 2026-12-07
**Status:** Ready for planning

<domain>
## Phase Boundary

La phase livre deux choses.

1. **Sorties (SORT-01, SORT-02).** l'utilisatrice saisit une sortie de graines : lot, date, poids en grammes, destination prise dans la liste, remarque. L'app contrôle le stock, distingue « stock insuffisant » de « stock inconnu », écrit la sortie validée comme une ligne de `TabSorties`, et la montre dans l'historique du lot.
2. **Livraison (LIVR-01 à LIVR-03).**
   - Le dépôt GitHub suffit pour que l'utilisatrice installe l'app sur son compte en demandant à Claude Code de la construire et de la publier : elle en devient propriétaire.
   - Une mise à jour se republie sur la même URL sans perdre la base ni les photos.
   - Un guide en français, à étapes courtes, couvre l'installation et l'usage quotidien.

Hors périmètre :
- l'exploitation (questions à Claude, tableau de bord, alertes : v2, EXPL-01 à 04) ;
- l'extension des lignes préformatées du classeur ;
- la renumérotation des lots en double, qui attend la réponse de l'utilisatrice (question 22) ;
- la saisie de la qualité (comptage, germination).

</domain>

<decisions>
## Implementation Decisions

### Décisions reprises des phases précédentes (non rediscutées)
- **Écrans** : ceux du plan de design validé (`docs/design/DESIGN_PLAN.md` §6 et §7).
  - Écran **Sorties** : formulaire « Nouvelle sortie » (lot, date, poids en g, destination, remarque) et historique récent.
  - Fiche du lot : « Enregistrer une sortie », préremplie avec le lot.
  - État vide : « Aucune sortie enregistrée », avec un bouton « Nouvelle sortie ».
  - Lot introuvable : « Aucun lot 26xxxx. Vérifier le numéro ? ».
- **Contrôle du stock** (plan de design §7) :
  - un stock insuffisant **bloque** la sortie ;
  - un stock inconnu donne un **avertissement** (« masse d'origine connue, stock non suivi »), sans bloquer.
- **Calcul du stock** : stock restant = masse triée − somme des sorties du lot, rectifications négatives comprises (phase 1, D-16 ; `src/domaine/stock/stock.ts`).
- **Écriture dans le classeur**, la même que pour le Stock (phase 1, D-06 à D-08) :
  - écriture chirurgicale dans `sheet5.xml`, sur la première ligne vide de `TabSorties` ;
  - colonnes de saisie A à E seulement, jamais F (formule) ni G ;
  - numéro de lot écrit en texte (`inlineStr`), pour que la correspondance exacte de `Sorties!F` et de la colonne K du Stock fonctionne.
- **Enregistrement** : il passe par le dépôt de la base (bail, contrôle de seq, 3 versions gardées), comme `enregistrerFiche` en phase 3.
- **Masses** : toujours stockées en grammes.

### Correction d'une sortie
- **D-01 :** une sortie mal saisie se corrige par une **ligne de rectification**.
  - Chaque sortie de l'historique a un bouton « Annuler cette sortie ».
  - L'app ajoute alors une nouvelle ligne avec le même lot et le poids opposé (négatif), à la date du jour, et la remarque « Annule la sortie du JJ/MM/AAAA ».
  - L'app ne modifie ni ne supprime jamais une ligne existante.
  - Pour corriger un poids ou un lot, l'utilisatrice annule la sortie, puis saisit la bonne.
- **D-02 :** la rectification n'est jamais bloquée par le contrôle de stock, puisqu'elle remet du stock.
  - Une sortie déjà annulée ne propose plus le bouton.
  - Le planner choisit comment l'app reconnaît une sortie déjà annulée (remarque, champ de suivi dans db ou autre).

### Lots en double
- **D-03 :** une sortie sur un numéro de lot porté par plusieurs lots est **bloquée**.
  - Message : « Ce numéro est porté par plusieurs lots : la sortie ne peut pas être rattachée. »
  - Raison : la correspondance exacte du classeur compterait la sortie pour chacun de ces lots.
  - Le blocage dure jusqu'à la réponse de l'utilisatrice (question 22) et la renumérotation dans la base préparée.

### Guide
- **D-04 :** le guide a deux supports.
  - **Dans l'app** : un écran « Aide » pour l'usage quotidien (réception par photo, validation, sorties, recherche, export, secours). L'utilisatrice ne quitte pas Claude.
  - **Dans le dépôt** : un `GUIDE.md` pour l'installation et la mise à jour, lisible par l'utilisatrice et par le Claude installateur.
- **D-05 :** le style est en français simple, à étapes courtes et numérotées, sans jargon technique. Les phrases à coller dans Claude sont données mot pour mot.

### Dépôt et livraison
- **D-06 :** le dépôt reste **PUBLIC**, sans aucune donnée de l'utilisatrice (décision de Tanguy du 04/12, confirmée le 07/12).
  - La base arrive à part et l'installateur l'embarque (phase 2, D-02 et D-03).
  - L'utilisatrice installe en collant un seul lien, sans compte GitHub.
  - LIVR-01 et PROJECT.md doivent être mis à jour : « dépôt GitHub » au lieu de « dépôt GitHub privé ».
- **D-07 :** une mise à jour retire l'annexe `base/SIRAS_base.json` des fichiers publiés quand l'app a déjà une base (réserve R1 de la phase 2, `02-VERIFICATION.md`).
  - Avant de retirer l'annexe, il faut prouver que `base/pointeur` existe.
  - Une mise à jour ne touche jamais `base/*` ni `photos/*` dans db.
- **D-08 :** la preuve de LIVR-01 et LIVR-02 se fait sur le **second compte Claude de Tanguy**, par une installation à blanc, comme le spike S9.
  - L'installation réelle chez l'utilisatrice est une action humaine, à faire après le GATE.

### Claude's Discretion
- Le planner choisit la mise en page exacte de l'écran Sorties et de l'écran Aide, dans le respect du plan de design.
- Il choisit aussi la saisie de la date (aujourd'hui par défaut), l'ordre de l'historique récent et le nombre de lignes affichées.
- Si `TabSorties` n'a plus de ligne libre, l'app refuse proprement la sortie, comme pour le Stock.
- Le planner choisit enfin la recherche du lot dans le formulaire : il peut réutiliser `src/domaine/recherche/`.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Périmètre et exigences
- `.planning/ROADMAP.md` « Phase 4 » : objectif et 4 critères de succès
- `.planning/REQUIREMENTS.md` : SORT-01, SORT-02, LIVR-01 à LIVR-03 (LIVR-01 à reformuler selon D-06)
- `.planning/PROJECT.md` : contraintes (utilisatrice non développeuse, écriture chirurgicale, confidentialité)

### Design
- `docs/design/DESIGN_PLAN.md` §6 « Carte de navigation » et §7 « États non-nominaux » : écran Sorties, cas d'erreur
- `docs/design/DESIGN_PLAN.md` §5 « Stock, fiche d'un lot » : bouton « Enregistrer une sortie », historique des sorties
- `docs/design/maquette.html` : maquette validée

### Écriture et base
- `.planning/phases/01-plateforme-et-noyau-classeur/01-CONTEXT.md` : D-06 à D-08 (écriture), D-16 (stock)
- `.planning/phases/02-base-vivante-et-consultation/02-CONTEXT.md` : livraison de la base transmise à part (D-01 à D-06)
- `.planning/phases/02-base-vivante-et-consultation/02-VERIFICATION.md` : réserve R1 (annexe toujours servie)
- `.planning/phases/03-reception-par-photo/03-CONTEXT.md` : enregistrement par le dépôt, journal, réservations

### Livraison
- `INSTALLATION.md` : procédure du Claude installateur, première installation et mise à jour
- `README.md` : régénération de `publication/`
- `scripts/publication.mjs`, `publication/A_PUBLIER.json` : bundle publié
- `.arthemis/reports/spike-1.md` : S9, installation en un lien sur un second compte
- `QUESTIONS_UTILISATRICE.md` : question 22 (lots en double)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/domaine/xlsx/ajouterLigne.ts` et `ecriture.ts` : ajout d'une ligne chirurgicale, déjà générique sur `NomTable` (`TabStock` | `TabSorties`)
- `src/domaine/modele/colonnes.ts` : `ENTETES_SORTIES`, `COLONNES_SAISIE_SORTIES` (A à E), `COLONNES_FORMULE_SORTIES` (F), liste `destinations`
- `src/domaine/stock/stock.ts` : `stockRestant` (types `inconnu` et ses motifs), `indexerSortiesParLot`
- `src/base/enregistrerFiche.ts` : modèle d'enregistrement par le dépôt, avec journal et seq
- `src/domaine/recherche/` : recherche de lot par numéro, espèce ou site
- `src/domaine/controles/rapprocher.ts` : rapprochement avec une liste (destination)
- `src/ui/stock/FicheLotVue.tsx` : historique des sorties du lot, emplacement du bouton
- `src/ui/shell/EmplacementAVenir.tsx` et `Rail.tsx` : l'entrée Sorties est encore annoncée et doit être câblée
- `src/ui/theme/base.css` : `.btn`, `.btn-secondaire`, variables des deux thèmes

### Established Patterns
- Le domaine est pur et testé en `node`. L'UI est testée en jsdom ; un test vérifie qu'aucun bouton n'est rendu sans classe (phase 3).
- Zustand : un store par écran (`receptionStore`), et `baseStore` pour la base.
- Le factice de `window.claude` couvre le développement local ; db y est en mémoire.
- `publication/` est versionné et doit être régénéré après chaque changement (`tests/publication.test.ts`).

### Integration Points
- Le rail et les onglets mobiles portent l'entrée Sorties, et l'entrée Aide va dans Plus ou dans Réglages.
- `baseStore` doit relire la base après une sortie enregistrée, pour mettre à jour le stock affiché.
- `INSTALLATION.md` gère la mise à jour : retrait de l'annexe (D-07).

</code_context>

<specifics>
## Specific Ideas

- La remarque d'une rectification suit ce format : « Annule la sortie du JJ/MM/AAAA ».
- Le message des lots en double est donné en D-03.
- La phrase de mise à jour reste « Mets à jour SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED ».
- Pendant la recette de la phase 4, il faut :
  - rejouer les deux onglets ouverts en même temps, en réel (étape sautée en 03-09) ;
  - relever le quota consommé par la lecture d'une fiche.

</specifics>

<deferred>
## Deferred Ideas

- Renumérotation des lots en double : elle attend la réponse de l'utilisatrice à la question 22.

### Reviewed Todos (not folded)
Ces todos ont été revus et laissés hors de la phase 4 : ce sont des questions de cadrage ou de lecture de la phase 3, qui attendent les réponses ou les fiches de l'utilisatrice.
- Confirmer le support de prise de photo
- Caler la lecture sur les vraies fiches (03-D1)
- Confirmer qui remplit la fiche de réception
- Intégrer les réponses de l'utilisatrice aux questions 10 à 20
- Trancher le cas des 2 031 lots à masse triée 0 (question 9)
- Valider la règle du numéro de lot AASSII

</deferred>

---

*Phase: 04-sorties-et-livraison*
*Context gathered: 2026-12-07*

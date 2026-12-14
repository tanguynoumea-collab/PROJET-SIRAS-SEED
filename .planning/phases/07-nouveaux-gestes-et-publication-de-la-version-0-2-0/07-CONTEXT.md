# Phase 7: Nouveaux gestes et publication de la version 0.2.0 - Context

**Gathered:** 2026-12-14
**Status:** Ready for planning

<domain>
## Phase Boundary

**Plans GSD de la phase :** les gestes de vie du lot qui complètent une ligne existante ou ajoutent une ligne liée
(enregistrer le tri, enregistrer la masse triée, clôturer, annuler une clôture, fusionner, saisir un test), l'export, la
restauration de secours et l'installation sur base v2 (APP-03, APP-04, APP-05, APP-09), puis la **migration rejouée sur
l'inventaire à jour** transmis par Tanguy, qui produit la base livrée.

**Hors plans GSD (étapes ARTHEMIS de fin de cycle, exigences de socle de la phase 7) :** gate (SOC-01, SOC-02, SOC-04),
DESIGN_REVIEW (UX-01 à UX-03), audits council et dev-senior (AUD-01 à AUD-03, SOC-03), clôture du milestone, go et
publication (PUB-01 à PUB-05). Les plans ne contiennent aucune tâche `checkpoint:` pour ces points.

</domain>

<decisions>
## Implementation Decisions

### Repris du cycle (validés par Tanguy)
- **D-01:** Excel reste la base ; écriture chirurgicale ; jamais une cellule non vide réécrite ; jamais une colonne calculée.
- **D-02:** Nouvelle opération `completerLigne` (council, `.arthemis/reports/llm-council-2.md` §4) : ligne retrouvée par
  l'**identifiant en colonne de saisie** (une seule correspondance), liste figée de colonnes complétables (Masse triée,
  Date de tri, Clôture, Motif de clôture, Fusionné dans, Date de clôture, Clôture annulée), cellule existante et vide,
  précondition métier `attendu` revérifiée sur les octets, toutes les cellules d'un geste dans un seul jeu de patchs, même
  contrôle d'intégrité, relecture des cellules écrites et du reste de la ligne. Noyau commun avec `ecrireLignesV2`.
- **D-03:** Gestes et textes : `docs/design/DESIGN_PLAN.md` §15.5 (panneau de geste dans la fiche, une action principale
  selon le statut, menu « Autres actions »), vocabulaire §15.9 mot pour mot, états §15.7.
- **D-04:** Enregistrer le tri (lot À trier) et Enregistrer la masse triée (lot Masse inconnue) : Masse triée (g)
  obligatoire et strictement positive, Date de tri (aujourd'hui par défaut) ; le tampon tombe, le statut passe Disponible.
- **D-05:** Clôturer : Éliminé (motif de liste), Fusionné (lot de destination), Introuvable. **Fusion** = clôture
  « Fusionné » + « Fusionné dans » sur le lot source, et deux mouvements : « fusion sortie » du restant sur le source et
  « fusion entrée » (masse négative, qui ajoute) sur le destinataire, **en une seule opération atomique**. Récapitulatif
  avant le bouton (« 342 g seront ajoutés au lot … »).
- **D-06:** Annuler une clôture : date dans « Clôture annulée » (ajout seul), confirmation en deux temps ; la clôture n'est
  plus prise en compte dans le statut. Limite assumée : une seule annulation par lot depuis l'app (la cellule Clôture ne se
  réécrit pas) ; une nouvelle clôture après annulation se fait dans Excel.
- **D-07:** Saisir un test : une ligne de TabTests (Comptage avec graines par gramme, ou Germination avec taux en %, date).
- **D-08:** Corriger la masse = mouvement « ajustement d'inventaire » (phase 6, inchangé).
- **D-09:** Conventions confirmées le 14/12 : motif en tête des Remarques du mouvement ; annulation « Annule le mouvement
  du jj/mm/aaaa ».
- **D-10:** Le menu « Autres actions » reçoit en phase 7 tous les gestes de §15.5 (il n'avait en phase 6 que « Corriger
  la masse »).

### Livraison (APP-09)
- **D-11:** Export Excel, restauration de secours (n'accepte qu'un export v2 signé « 2 » par l'app) et installation
  fonctionnent sur la base v2 ; textes du secours et résumé d'export parlent de « mouvements » (renommage
  `ResumeExport.sorties` → `mouvements` reporté ici depuis la phase 6).
- **D-12:** Scripts de livraison et de recette (`scripts/recette/produire-base-livraison.ts`, `preparer-transmission.ts`,
  preuve COM de la signature v2, etc.) passent au v2 ; `INSTALLATION.md` et `GUIDE.md` décrivent la base v2 et les gestes ;
  `publication/` précompilé est régénéré.
- **D-13:** **Doublons d'identifiant :** suffixes -B/-C gardés à l'installation, signalés au rapport d'anomalies,
  renommables plus tard dans Excel (Tanguy, 14/12 ; 05-D1 fermé).
- **D-14:** **Base installée :** migration rejouée sur l'**inventaire à jour transmis par Tanguy**, juste avant le go
  (Tanguy, 14/12). C'est une intervention B1 (valeur consommée : le fichier d'inventaire) : plan bloquant en dernière
  vague, préparé de façon idempotente (contrôle, rapports, parité, empreinte), qui attend le chemin du fichier.

### Claude's Discretion
- Découpage en plans et vagues (gestes avant livraison, plan bloquant de l'inventaire en dernier).
- Accélération de `lireClasseurV2` (≈ 1 s sur la vraie base, suite de tests à ~5 min) : seulement si un geste la rend
  gênante ; sinon backlog.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `docs/design/DESIGN_PLAN.md` §15 (contrat UI validé, D-22/D-23 compris) et `docs/design/maquette-cycle2.html`
- `.arthemis/reports/llm-council-2.md` §4 (`completerLigne`) et `.arthemis/reports/cadrage-2.md`
- `.planning/REQUIREMENTS.md` — APP-03, APP-04, APP-05, APP-09
- `.planning/phases/06-l-app-sur-le-format-v2/06-CONTEXT.md`, `06-RESEARCH.md` et les SUMMARY 06-01 à 06-15
- `.planning/phases/05-format-v2-et-migration-de-la-base/05-07-SUMMARY.md` et `05-08-SUMMARY.md` (chaîne `migrer.ts`,
  fichier de décisions, contrôle, porte COM, rejeu)
- `src/domaine/xlsx/ecritureV2.ts`, `ajouterLignes.ts`, `cellules.ts` ; `src/domaine/stock/statut.ts` ;
  `src/domaine/mouvements/` ; `src/base/enregistrerMouvement.ts`, `enregistrerFiche.ts`, `depot.ts` ;
  `src/domaine/base/signature.ts` ; `src/ui/stock/` ; `src/ui/reglages/` ; `scripts/recette/`, `scripts/installation/`
- `INSTALLATION.md`, `GUIDE.md`, `CLAUDE.md`

</canonical_refs>

<code_context>
## Existing Code Insights

- `ajouterLignes` (multi-tables, atomique) et `ecrireLignesV2` : base de la fusion (ajout de deux mouvements) combinée à
  `completerLigne` (clôture du source) dans une seule écriture.
- `vueLots` et `statut.ts` : le statut tient compte de « Clôture annulée » (à vérifier, sinon à ajouter dans la règle et
  dans la formule Excel — la parité doit rester à zéro écart).
- Fiche du lot (`FicheLotVue`, blocs, menu) : prête à recevoir le panneau de geste.
- Tests réels sur ce poste (`tests/reel/`), garde d'anonymat, garde d'isolation v1, `donnees/recette/` ignoré.

</code_context>

<specifics>
## Specific Ideas

- Le « aha » du cycle : taper une masse triée et voir le tampon `À TRIER` quitter l'étiquette (§15.3).

</specifics>

<deferred>
## Deferred Ideas

- Graphiques : cycle de visualisation.
- Accélération de la lecture v2 et de la suite de tests : backlog si non nécessaire ici.

</deferred>

---

*Phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0*
*Context gathered: 2026-12-14*

## Addendum après la recherche (14/12/2026, choix de l'orchestrateur dans la logique du plan de design validé)

- **D-15:** Clôture d'un lot qui a encore du stock (restant trié > 0), dans la même opération atomique que la clôture :
  Éliminé → mouvement « élimination » du restant (motif de la clôture en tête des Remarques) ; Introuvable → mouvement
  « ajustement d'inventaire » du restant, motif « introuvable » ; Fusionné → mouvements de fusion (D-05). Un lot clôturé
  n'affiche donc plus de restant (conforme à §15.5 « 342 g restants partiront avec la clôture » ; règle le point relevé à
  l'écran en phase 6). Le récapitulatif avant le bouton annonce la masse concernée.
- **D-16:** Annuler la clôture d'un lot Fusionné ou Éliminé est permis, avec un avertissement dans la confirmation : les
  mouvements écrits restent ; une correction de masse passe par un ajustement.
- **D-17:** Textes des mouvements de fusion : « Fusion dans <identifiant destination> » sur le lot source, « Fusion depuis
  <identifiant source> » sur le lot destinataire.
- **D-18:** Après une annulation de clôture, la fiche ne propose plus « Clôturer le lot… » (la cellule Clôture reste
  remplie, D-06) ; un texte l'explique.
- **D-19:** La migration de l'inventaire à jour écrit dans des sous-dossiers `donnees/migration/inventaire/` sans écraser
  la base du 15 octobre (référence des tests réels), par un orchestrateur idempotent avec préflight (préparation par
  `preparer-base.ps1`, migration, porte COM `verifier-v2-com.ps1`, contrôle, rejeu identique, `preparer-transmission`).
- **D-20:** L'artifact de test v0.1.0 de Tanguy porte une base v1 : il sera réinstallé à neuf avec la base v2 à la
  publication (étape ARTHEMIS, pas un plan GSD).

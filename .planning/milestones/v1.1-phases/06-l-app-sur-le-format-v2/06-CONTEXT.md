# Phase 6: L'app sur le format v2 - Context

**Gathered:** 2026-12-14
**Status:** Ready for planning

<domain>
## Phase Boundary

L'app lit et écrit la base au **format v2** produit par la phase 5 : lecture par nom d'en-tête des tableaux v2, écriture
chirurgicale d'une réception (TabStock) et d'un mouvement typé (TabMouvements), stock et statut calculés depuis la masse
triée et les mouvements, réception enrichie, formulaire « Nouveau mouvement », fiche du lot enrichie (statut, masses,
mouvements typés, historique des tests), statut et filtre par statut dans le Stock.

Exigences : APP-01, APP-02, APP-06, APP-07, APP-08, MVT-01, MVT-03, GERM-02.

**Hors phase (phase 7) :** les gestes qui complètent une ligne existante (enregistrer le tri, clôturer, annuler une
clôture, saisir un test), l'export, la restauration de secours et l'installation sur base v2, puis le socle (gate,
DESIGN_REVIEW, audits, publication).

</domain>

<decisions>
## Implementation Decisions

### Repris du cycle (cadrage, council, phase 5, plan de design : validés par Tanguy)
- **D-01:** Excel reste la base ; l'app écrit ligne par ligne de façon chirurgicale (JSZip), jamais de réécriture complète ;
  aucune écriture dans une cellule non vide ni dans une colonne calculée ; `fullCalcOnLoad` forcé.
- **D-02:** Source de vérité du format : `src/domaine/modele/colonnesV2.ts` (SPEC_V2). La lecture s'appuie sur le lecteur
  générique `lireTables` / `lireSchemasTables` (phase 5) ; le nom défini `SIRAS_FORMAT="2"` identifie une base v2.
- **D-03:** Règles de stock partagées : `src/domaine/stock/statut.ts` et `identifiant.ts` (phase 5), avec `arrondir3`
  (jamais `Math.round` naïf), table de vérité `verite.json`. L'app ne croit jamais les valeurs en cache des formules.
- **D-04:** Statuts : Disponible, À trier, Masse inconnue, Épuisé (calculés) ; Épuisé (historique), Éliminé, Fusionné,
  Introuvable (clôtures). Libellés exacts des listes du classeur v2.
- **D-05:** Identifiant du lot = colonne de saisie figée, écrite par l'app à la réception (code espèce + numéro, sans
  caractère interprété par SUMIFS), utilisé par toute référence ; les mouvements référencent l'identifiant, plus jamais le
  seul numéro (MVT-03).
- **D-06:** Mouvements typés : sortie chantier, semis pépinière, vente, élimination, ajustement d'inventaire (fusion
  sortie et fusion entrée naissent de la clôture « Fusionné », phase 7). Colonne « Porte sur » : trié par défaut ; brut
  seulement en exception explicite, sur un lot À trier (H1 révisée : un mouvement « porte sur brut », la cellule de masse
  brute n'est jamais réécrite). Une masse négative ajoute au stock (ajustement en plus).
- **D-07:** Correction d'une masse triée = mouvement « Ajustement d'inventaire » (sens en plus ou en moins, motif
  obligatoire).
- **D-08:** Dernier comptage et dernier test : colonnes calculées par Excel ; l'app calcule les mêmes valeurs de son côté
  depuis TabTests (`dernierTest` de `statut.ts`). Excel écrit `AGGREGATE` sous la forme `_xlfn.AGGREGATE` dans le
  fichier : la lecture des formules doit l'accepter.
- **D-09:** Base au format 1 : détectée (absence de `SIRAS_FORMAT`), message « Cette base est à l'ancien format :
  demandez à Tanguy la base format 2 », aucune écriture possible.

### Interface (DESIGN_PLAN.md section 15, v0.3 validée le 14/12/2026)
- **D-10:** Aucun nouveau token, police ni élément signature. Un seul composant nouveau : la **pastille de statut** (mot +
  icône Lucide + couleur de token existant : `--ok`, `--a-verifier`, `--erreur`, `--texte-doux`).
- **D-11:** **Tampon de statut statique sur l'étiquette** de la fiche du lot pour À trier, Masse inconnue, Épuisé, Éliminé,
  Fusionné, Introuvable ; aucun tampon pour Disponible.
- **D-12:** Stock : liste à quatre colonnes quand le panneau de fiche est ouvert (Lot, Espèce avec le site en dessous,
  Restant, Statut), numéro de lot jamais coupé ; puce « Statut : tous ▾ » à côté de la recherche ; panneau de fiche à
  440 px au-delà de 1 100 px.
- **D-13:** Fiche du lot : étiquette (+ tampon), Stock (restant trié en grand, masse brute et masse triée en secondaire,
  graines estimées), une action principale selon le statut, menu « Autres actions » (ses entrées des gestes de phase 7
  apparaissent désactivées ou absentes tant que la phase 7 n'est pas livrée : à trancher au plan, jamais un bouton mort
  sans raison), bloc « Mouvements » (trois dernières lignes puis « Voir tout »), bloc « Tests » (dernier en tête),
  Contrôles, Fiche d'origine.
- **D-14:** Sorties : le formulaire devient « Nouveau mouvement », champ Type en premier (Sortie chantier par défaut), qui
  commande les autres (Destination pour chantier, semis et vente ; Sens et Motif pour ajustement ; Motif pour
  élimination). Sous le champ Lot : pastille de statut et restant du lot (traite DR1-M2 du backlog 999.1). Case
  « Sortie de brut (exception) » visible seulement pour un lot À trier. Refus parlant par statut, jamais un bouton
  désactivé muet. Historique : « Derniers mouvements ». Le rail garde « Sorties ».
- **D-15:** Validation d'une fiche : groupe Collecte avec Commune et Site séparés, Nombre de sacs, Lieu de stockage ;
  nouveau groupe Masses (Masse brute ; Masse triée facultative, aide « Laissez vide si le lot n'est pas encore trié : il
  sera À trier ») ; comptage et germination de la fiche deviennent le premier test du lot (ligne de TabTests) ;
  l'étiquette en construction montre le tampon À TRIER tant que la masse triée est vide.
- **D-16:** Première ouverture d'une base v2 : statut « Votre base est au format 2 : N lots », avec les liens « N lots à
  trier » et « N lots à masse inconnue » qui filtrent le Stock.
- **D-17:** Vocabulaire de la section 15.9 du plan de design, mot pour mot.

### Claude's Discretion
- Remplacement du lecteur v1 (`lecture.ts`, `lireClasseur`) par un lecteur v2 bâti sur `lireTables`, ou adaptation : au
  choix du planner, sans régression des garanties (relecture après écriture, intégrité, verrou d'écriture, repli).
- Migration des tests et fixtures v1 vers la fixture v2 (`tests/fixtures/v2/mini-v2.xlsx`, construite par Excel en
  phase 5) ; les tests v1 qui n'ont plus d'objet sont retirés avec une ligne de justification dans le SUMMARY.
- Correspondance des champs lus sur la fiche CANVA1 (commune, site, sacs, lieu de stockage, masses) vers les colonnes v2,
  dans le gabarit et le prompt de lecture existants.
- Découpage en plans et vagues.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Cycle et design
- `docs/design/DESIGN_PLAN.md` §15 — delta d'interface du cycle 2 (validé), et `docs/design/maquette-cycle2.html`
- `.arthemis/reports/cadrage-2.md` (avec sa révision après le council) et `.arthemis/reports/llm-council-2.md`
- `docs/roadmap/AMELIORATION_TABLEAU.md` — modèle de données v2 et statuts
- `.planning/REQUIREMENTS.md` — APP-01, APP-02, APP-06, APP-07, APP-08, MVT-01, MVT-03, GERM-02

### Phase 5 (format v2)
- `.planning/phases/05-format-v2-et-migration-de-la-base/05-CONTEXT.md` et les SUMMARY 05-01 à 05-08 (décisions du spike,
  formats, noms de liste en plage INDEX/COUNTA, colonne calculée de format texte sans format)
- `src/domaine/modele/colonnesV2.ts`, `src/domaine/xlsx/tables.ts`, `src/domaine/xlsx/schema.ts` (`lireSchemasTables`)
- `src/domaine/stock/statut.ts`, `identifiant.ts`, `valeursV2.ts`, `verite.json`
- `tests/fixtures/v2/mini-v2.xlsx` et `tests/migration/ecriture-fixture.test.ts` (écriture chirurgicale prouvée sur v2)

### App existante
- `src/domaine/xlsx/` (`lecture.ts`, `ecriture.ts`, `ajouterLigne.ts`, `integrite.ts`), `src/base/depot.ts`
- `src/store/baseStore.ts`, `receptionStore.ts`, `sortiesStore.ts`
- `src/domaine/fiche/construireFiche.ts`, `src/domaine/sorties/`, `src/domaine/fiche-papier/`
- `src/ui/stock/`, `src/ui/sorties/`, `src/ui/reception/`
- `CLAUDE.md` et `C:\Users\Tanguy\.claude\skills\arthemis-orchestrator\references\socle-technique.md` §2

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- Écriture chirurgicale (`ecrireLigne`, `ajouterLigne`) : prouvée sur une cellule vide stylée de la fixture v2.
- Lecteur générique `lireTables` (N tableaux, colonnes calculées repérées) : base du lecteur v2.
- Règles `statut.ts` (restant, statut, dernier test, graines disponibles) : partagées avec la migration, testées contre Excel.
- Composants UI : étiquette kraft (`EtiquetteLot.tsx`), tampon, champ de fiche (`ChampFiche.tsx`), champ Lot (`ChampLot.tsx`).

### Established Patterns
- `lireClasseur` est câblé v1 (TabStock et TabSorties, en-têtes v1, lettres de colonnes figées) : il ne lit pas le v2.
- `ecrireLigne` vérifie l'accord des colonnes avec des lettres v1 (A C K Q R) : à généraliser par la spécification v2.
- Stores Zustand testables sans écran ; verrou d'écriture commun ; relecture après écriture ; base repliée en lecture seule.
- Tokens CSS seuls autorisés (garde `verifier-tokens`) ; garde d'anonymat des listes.

### Integration Points
- `baseStore` charge la base : détection du format (D-09) et construction du modèle de lots v2.
- `receptionStore` et `sortiesStore` : écriture TabStock et TabMouvements v2.
- Stock et fiche du lot : nouveau modèle (statut, masses, mouvements typés, tests).

</code_context>

<specifics>
## Specific Ideas

- La fiche du lot et le Stock se règlent sur la maquette `docs/design/maquette-cycle2.html` (écrans 1 à 3) ; la
  validation enrichie sur l'écran 4.
- Le bandeau de première ouverture (D-16) s'affiche une fois par base v2.

</specifics>

<deferred>
## Deferred Ideas

- Graphiques (évolution du stock, tests dans le temps) : cycle de visualisation, re-briefé plus tard.
- Écriture de l'app dans les listes (ajout d'une espèce ou d'un site) : hors cycle.

</deferred>

---

*Phase: 06-l-app-sur-le-format-v2*
*Context gathered: 2026-12-14*

## Addendum après la recherche (14/12/2026, recommandations retenues par l'orchestrateur)

- **D-18:** Une ligne de Stock sans identifiant fait refuser la base entière, avec le numéro de ligne (comme en v1).
- **D-19:** L'annulation d'une sortie du cycle 1 (masse négative) est gardée, depuis « Derniers mouvements » seulement.
- **D-20:** À la réception, la date de tri reste vide même si une masse triée est saisie (rien d'inventé).
- **D-21:** Plafond d'une sortie de brut = masse brute moins les mouvements « porte sur brut » déjà inscrits ; le restant
  trié ignore les mouvements « brut ».
- **D-22:** En phase 6, le menu « Autres actions » omet les gestes de la phase 7 (tri, test, clôture) au lieu de les
  désactiver ; ils apparaissent avec la phase 7. Seul « Corriger la masse (ajustement) » y figure en phase 6.
- **D-23:** « Corriger la masse (ajustement) » est proposé sur un lot Disponible **et** sur un lot Épuisé (un restant nul
  ou négatif doit pouvoir se corriger) ; `DESIGN_PLAN.md` §15.5 est mis à jour en conséquence.
- **D-24:** À la réception, une masse triée à 0 est une erreur bloquante (en v2 elle donnerait « Épuisé ») ; une masse
  brute vide est un avertissement.
- **D-25:** Code d'erreur `format_ancien` distinct de la corruption dans `depot.ts` : une base v1 affiche le message D-09,
  jamais un repli sur les versions précédentes.

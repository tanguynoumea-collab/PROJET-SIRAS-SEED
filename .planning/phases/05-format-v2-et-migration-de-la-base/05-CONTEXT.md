# Phase 5: Format v2 et migration de la base - Context

**Gathered:** 2026-12-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Livrer le **format v2 du classeur** et le **script de migration** qui transforme une base au format v1 en base v2, avec ses
rapports de contrôle et d'anomalies, rejouable sur l'inventaire à jour à venir. La phase s'arrête au classeur v2 produit,
contrôlé et recetté dans Excel (MIGR-04). L'app ne lit ni n'écrit encore le v2 : c'est la phase 6.

Exigences : MIGR-01 à MIGR-04, LOT-01 à LOT-06, MVT-02, GERM-01, LIST-01, LIST-02, CLAS-01.

</domain>

<decisions>
## Implementation Decisions

### Cadre fixé avant la phase (cadrage cycle 2 et council, validés par Tanguy le 08/12/2026)
- **D-01:** Excel reste la base ; le format peut évoluer quand cela améliore la gestion du stock. La restructuration est faite une
  fois par notre script de migration, jamais par l'app.
- **D-02:** Architecture du council (`.arthemis/reports/llm-council-2.md`) : transformation en **TypeScript pur** qui produit un
  **plan de migration JSON** hors dépôt ; **construction du classeur v2 par COM Excel** (script PowerShell, Excel seul auteur du
  fichier livré, bâti par code et de zéro, aucun gabarit dessiné à la main) ; injection des données par `Range.Value2` en
  tableaux 2D, `CalculateFull`, enregistrement ; **contrôle en TypeScript** par relecture avec `lireClasseur`.
- **D-03:** **Spike d'abord** (premier plan de la phase, sur ce PC où Excel est installé) : mini-classeur v2 par COM (tableau de
  mouvements, SUMIFS en références structurées, liste en tableau, nom défini, validation, cellules de saisie stylées, 5 000 et
  10 000 lignes), injection de données synthétiques. Critères : aucune réparation ni `#VALEUR!` dans un Excel français ; cellules
  vides `<c r s/>` présentes ; `ajouterLigne` passe sur le fichier ; parité TS/Excel sur une table de vérité ; temps d'ouverture
  avec `fullCalcOnLoad` ; poids du fichier et temps de `lireClasseur`. Si l'injection COM échoue, repli sur un gabarit COM rempli
  par une écriture en masse TS (option (c) du council).
- **D-04:** Une source de vérité des colonnes : `src/domaine/modele/colonnesV2.ts` émet la spécification (en-têtes, types,
  colonnes de saisie, colonnes calculées et leurs formules) lue par le script PowerShell ; un **test de contrat de structure**
  vérifie le fichier produit.
- **D-05:** Chaque cellule de saisie des lignes préformatées porte un **style explicite**, pour qu'Excel écrive `<c r s/>`.
- **D-06:** Logique de transformation en fonctions pures dans `src/domaine/migration/` (exclue du bundle, vérifié par
  `verifier-dist`) ; règles de statut et de restant partagées dans `src/domaine/stock/` (module existant, à étendre). Motifs de
  Remarques écrits en `[0-9]`, jamais `\d`.
- **D-07:** **Fichier de décisions** hors dépôt (sous `donnees/`), appliqué à chaque rejeu : doublons tranchés, réponse à la
  question 24, lots sans masse, classements de sorties corrigés, date d'inventaire. Le script refuse de tourner sans lui.
- **D-08:** **Parité par oracle Excel :** le contrôle compare le restant et le statut calculés en TS aux valeurs recalculées par
  Excel dans le fichier livré, sur une table de vérité JSON et sur tous les lots réels ; zéro écart exigé. Arrondi explicite des
  deux côtés (`ROUND(…;3)`). Formules sûres en Excel français : SUMIFS, IF, ISBLANK, INDEX/EQUIV, AGREGAT ; jamais `TEXT` ni
  `VALUE` ; fonctions disponibles dès Excel 2010.
- **D-09:** Déterminisme : le plan JSON est identique à l'octet d'une exécution à l'autre ; le classeur se compare sur son contenu
  (valeurs et formules de chaque cellule sérialisées dans un ordre fixe), pas sur ses octets.

### Modèle de données v2 (cadrage et council)
- **D-10:** Masse brute (réception) et masse triée (après tri, masse finale) dans deux colonnes. Masse triée reprise de la remarque
  « Masse triée d'origine (fiche de réception) : X g » ; quand la masse actuelle dépasse l'origine (166 lots), la masse actuelle
  est gardée sans ajustement.
- **D-11:** **Identifiant du lot en colonne de saisie figée** (plus une formule), valeur initiale = code espèce + numéro ; aucun
  caractère interprété par SUMIFS (`* ? ~ < > =`) ; doublons résolus par le fichier de décisions (suffixe déterministe dans
  l'ordre des lignes tant qu'ils ne sont pas tranchés, et signalés).
- **D-12:** Statut calculé (À trier, Disponible, Épuisé, Masse inconnue) ou clôture saisie (Éliminé avec motif de liste,
  Fusionné avec « Fusionné dans », Introuvable, Épuisé (historique)) ; colonne « Clôture annulée » en ajout seul. « Masse
  inconnue » = ni masse brute ni masse triée ; jamais « À trier » en silence pour l'historique.
- **D-13:** Mouvements typés : sortie chantier, semis pépinière, vente, élimination, ajustement d'inventaire, fusion sortie,
  fusion entrée ; colonne « Porte sur » (trié par défaut, brut en exception) ; référence par l'identifiant du lot.
- **D-14:** Reprise historique : un ajustement d'inventaire par lot dont la masse triée dépasse le restant v1, égal à la
  différence, daté de la date d'inventaire du fichier de décisions (15/10/2026 pour la première base), libellé « reprise historique ».
- **D-15:** Lieu de collecte coupé en Commune et Site, référentiel des sites prêt pour des attributs SIG ; colonnes Nombre de sacs,
  Lieu de stockage, Ancien numéro (autre organisme), Second client ou programme.
- **D-16:** Listes en tableaux (espèces, sites, clients, collecteurs, motifs, types de mouvement…), un nom défini par colonne qui
  coupe les lignes vides (`=Listes!$A$2:INDEX(Listes!$A:$A; NBVAL(…)+1)`), validations `=NomListe`. L'app n'écrit pas dans les
  listes ce cycle. Tableau des espèces avec colonnes d'attributs vides (famille, port, endémisme, milieu, type de graine, durée
  de conservation, seuil d'alerte). Attention : `Validation.Add` interprète la formule dans la langue de l'interface.
- **D-17:** Onglet « Assistant N° de lot » retiré ; « Instructions » réécrit ; au moins 5 000 lignes de lots et 10 000 de
  mouvements préformatées.

### Choix de la discussion de phase (Tanguy, 08/12/2026)
- **D-18:** **Onglet « Reprise v1 »** : pour chaque lot, la remarque d'origine intacte (et son identifiant). Les Remarques du
  Stock ne gardent que le texte libre restant après extraction.
- **D-19:** **Type des 181 sorties v1 déduit du libellé de destination** (vente, semis, correction de stock → ajustement
  d'inventaire, sinon sortie chantier). Chaque classement figure au rapport ; le fichier de décisions permet d'en corriger un.
- **D-20:** **Colonne « Pépinière / Ventes » retirée** (remplacée par statut et restant).
- **D-21:** **Comptages et tests :** les colonnes v1 (date de comptage, graines/g, date de mise en germination, taux) deviennent
  des lignes de l'onglet des tests ; le Stock garde « dernier comptage », « graines/g », « dernier test », « taux », **calculées
  par Excel** depuis l'onglet des tests. Les tests antérieurs noyés dans les Remarques y sont repris.

### Claude's Discretion
- Noms exacts des onglets, tableaux, colonnes et noms définis (en français, cohérents avec le v1), ordre des colonnes.
- Découpage des plans et ordre interne, après le spike.
- Format des rapports (Markdown et CSV sous `donnees/`, comme `RAPPORT_ANOMALIES.md`).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Cadrage et architecture du cycle
- `docs/roadmap/AMELIORATION_TABLEAU.md` — audit de la base, changements validés, statuts, réponses de Tanguy (§ 0)
- `.arthemis/reports/cadrage-2.md` — décisions, hypothèses H1-H7 et révision après le council
- `.arthemis/reports/llm-council-2.md` — architecture retenue, alternatives écartées, risques, spike
- `.planning/REQUIREMENTS.md` — exigences MIGR, LOT, MVT, GERM, LIST, CLAS
- `CLAUDE.md` — stack, écriture chirurgicale, pièges du classeur, garde d'anonymat

### Code et scripts existants
- `scripts/base/preparer-base.ps1` — modèle de script COM Excel (copie, recalcul, journal, libération des objets COM)
- `scripts/fixtures/generer-mini-classeur.mjs` et `scripts/fixtures/verifier-mini-com.ps1` — classeur synthétique et vérification COM
- `scripts/base/rapport-anomalies.ts` et `src/domaine/anomalies/` — détection et rapport d'anomalies v1
- `src/domaine/xlsx/` — `lecture.ts`, `schema.ts`, `ecriture.ts`, `ajouterLigne.ts`, `integrite.ts`, `fullCalc.ts`
- `src/domaine/modele/colonnes.ts` — en-têtes v1 (modèle pour `colonnesV2.ts`)
- `src/domaine/stock/stock.ts` — calcul actuel du restant (à étendre en règle partagée)
- `C:\Users\Tanguy\.claude\skills\arthemis-orchestrator\references\socle-technique.md` §2 — sept invariants d'architecture

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `lireClasseur` (lecture par nom d'en-tête, SheetJS en lecture seule) : lecture de la v1 et relecture de contrôle de la v2.
- `preparer-base.ps1` : squelette COM éprouvé (Excel quitté et objets libérés même en erreur, JSON sans BOM).
- `generer-mini-classeur.mjs` : générateur de classeur synthétique à étendre en générateur v1 couvrant les cas de l'audit.
- `detecterAnomalies` et `formats` : formats de numéro de lot, doublons, base du rapport d'anomalies v2.
- Garde d'anonymat (`tests/anonymat-listes.test.ts`, empreintes dans `donnees/garde/`) : aucune valeur réelle dans le dépôt.

### Established Patterns
- `ajouterLigne` régénère le zip et relit tout le classeur à chaque ligne : inadapté à l'écriture en masse (d'où D-02).
- `localiserCellule` exige une cellule `<c r s/>` existante : impose D-05.
- Les valeurs en cache des formules ne sont jamais crues par l'app (règle D-09 de `lecture.ts`).
- Données réelles uniquement sous `donnees/` (ignoré par git) ; scripts réels lancés sur le poste de Tanguy.

### Integration Points
- `colonnesV2.ts` est lu par le script PowerShell et, en phase 6, par la lecture et l'écriture de l'app.
- La fixture v2 produite par le constructeur COM sur un plan synthétique sert aux tests de la phase 6.

</code_context>

<specifics>
## Specific Ideas

- Le rapport de contrôle annonce, par catégorie de l'audit (1 470, 355, 166, 4, 220, 561, 25 lots), ce que la migration a fait.
- Script local de couverture des Remarques qui réduit chaque remarque à sa forme (lettres → a, chiffres → 9) pour compter les
  formes non reconnues sans exposer de contenu.
- La migration se rejoue sur l'inventaire à jour que Tanguy transmettra : la date d'inventaire est un paramètre du fichier de décisions.

</specifics>

<deferred>
## Deferred Ideas

- Écriture de l'app dans les listes (ajout d'une espèce ou d'un site depuis l'app) : hors cycle.
- Menu Site filtré par Commune : écarté (trop fragile).
- Extension automatique des tableaux au-delà des lignes préformatées (AMEL-04) : backlog.

</deferred>

---

*Phase: 05-format-v2-et-migration-de-la-base*
*Context gathered: 2026-12-08*

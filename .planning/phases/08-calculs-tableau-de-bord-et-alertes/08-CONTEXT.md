# Phase 8: Calculs, tableau de bord et alertes - Context

**Gathered:** 2026-12-30
**Status:** Ready for planning
**Source:** cadrage 3, conseil d'approche 3 et plan de design section 16, tous validés par Tanguy (dernier accord : 30/12/2026)

<domain>
## Phase Boundary

L'app lit les attributs de `TabEspeces`, calcule une synthèse pure du stock et la montre dans un nouvel écran « Tableau de
bord » : stock par espèce, sous le seuil, ce qui vieillit, à compléter, bandeau d'alertes. Chaque visuel ouvre le Stock filtré.

Exigences : CALC-01, TDB-01, TDB-02, TDB-03, TDB-04, ALR-01, ALR-02, ALR-03.

**Hors phase :** la fiche espèce (`#espece/l<ligne>`), toute écriture dans `TabEspeces`, le lien « Voir l'espèce » de la fiche
du lot (phase 9) ; les finitions DR2 et les champs FIN-01 (phase 10). Aucune écriture nouvelle dans la base en phase 8.

</domain>

<decisions>
## Implementation Decisions

### Lecture et signature (à faire en premier)
- **D-01:** `listes.especes` reste `{code, espece}`, inchangé. Une collection séparée `ClasseurV2.attributsEspeces` porte, par
  ligne de `TabEspeces` : la ligne, le code, le nom et les sept attributs (famille, port, endemisme, milieu, typeGraine,
  dureeConservation entier en mois, seuilMinimal décimal en g). SPEC_V2 (`colonnesV2.ts`) reste la source de vérité.
- **D-02:** Chaque attribut a trois états : renseigné, non renseigné, illisible (avec le texte lu). Un attribut mal typé,
  négatif ou nul pour la durée et le seuil est « illisible » : il n'empêche jamais la base de s'ouvrir.
- **D-03:** `SIRAS_EMPREINTE` ne change pas, à l'octet près, attributs vides ou remplis. Les attributs sont signés à part dans
  `SIRAS_EMPREINTE_ESPECES` : absente, l'export est accepté ; présente et fausse, il est refusé.
- **D-04:** Test décisif : un export signé par le code de la v0.2.0, produit depuis le mini-classeur fictif et **figé en
  fixture**, reste accepté. Il se génère depuis le tag `v0.2.0` (worktree temporaire hors du dépôt), pas depuis le code courant.
- **D-05:** Secours et « Revenir à cette version » comparent aussi le nombre d'espèces renseignées et annoncent une perte.

### Calcul
- **D-06:** Module pur `src/domaine/stock/syntheseStock.ts` : `calculerSynthese(vue, attributs, aujourdhui)`. Hors de
  `calculerVue`. Aucun `Date.now()` ni `new Date()` sans argument dans le domaine. Mémoïsation à une entrée, clé (vue, jour local).
- **D-07:** « Encore en stock » = Disponible, À trier ou Masse inconnue. Trié : lots Disponible seulement. Brut : lots À
  trier, masse brute moins le brut sorti. Jamais additionnés. Masse inconnue : un nombre de lots, jamais des grammes.
  `arrondir3` partout, statuts de `statut.ts`.
- **D-08:** Plants d'une espèce = somme sur ses lots Disponible comptés et testés de restant trié × graines par gramme × taux
  (fraction de 0 à 1 dans `typesV2.ts`, donc **sans** diviser par 100), arrondie **une seule fois** sur la somme, avec sa couverture (n lots calculés sur m disponibles) et la date du plus
  ancien test utilisé, affichée. Aucun lot calculable : « non calculable », jamais 0. Un taux de 0 % est connu : il donne 0 plant.
- **D-09:** Sous le seuil : trié strictement inférieur au seuil, espèces à 0 g ou sans lot comprises. Tri : du plus petit
  rapport stock/seuil au plus grand. Drapeau « à vérifier » si l'espèce a aussi des lots À trier ou de Masse inconnue.
- **D-10:** Ce qui vieillit : lots encore en stock, date de réception connue, espèce avec durée. Âge et durée en mois ; un lot
  figure dans la liste quand sa durée est **dépassée** (réception + durée en mois calendaires < aujourd'hui). Tri par rapport
  âge/durée décroissant. Le calcul expose aussi le rapport des lots non dépassés, pour le critère du Stock.
- **D-11:** Histogramme : lots encore en stock par année de réception, années sans lot comprises entre la première et la
  dernière, colonne « sans date » à part. Date future : comptée dans son année, jamais une erreur.
- **D-12:** À compléter porte sur les lots Disponible seulement : jamais comptés, jamais testés, dernier test de plus de 12
  mois calendaires (12 mois pile = récent), test sans date (catégorie à part). Plus : fiches espèce renseignées, c'est-à-dire
  au moins un attribut renseigné, sur le nombre d'espèces qui ont des lots encore en stock.
- **D-13:** Rapprochement lot → espèce par le nom normalisé déjà utilisé dans l'app. Les lots dont l'espèce n'est pas dans la
  liste forment un groupe visible, sans fiche.
- **D-14:** Parité (CALC-01) : la synthèse est égale à un calcul de référence **écrit à part**, qui part des cellules brutes et
  n'importe ni `vueLots.ts` ni `syntheseStock.ts`. Test sur une base fictive versionnée, plus un script de recette sur la base
  réelle sous `donnees/`, qui n'affiche que des comptes et « égal / différent », et se saute proprement si le fichier manque.
- **D-15:** Une carte dont le calcul échoue n'emporte pas les autres (16.8).

### Filtre du Stock
- **D-16:** `filtreStatut` devient `FiltreStock { statut?, espece?, enStock?, critere? }`, conditions cumulées. Critères :
  `jamais_compte`, `jamais_teste`, `test_ancien`, `test_sans_date`, `duree_depassee`, `annee` (avec sa valeur, « sans date »
  comprise), `hors_liste`. `enStock` est un champ à part, qui se cumule avec un critère : c'est une puce à part. On stocke le critère, jamais des lignes.
- **D-17:** Un **seul prédicat** du domaine sert au compte du visuel et à la liste. Test : pour chaque visuel cliquable, son
  nombre est égal à la longueur de la liste ouverte.
- **D-18:** Puces effaçables, « Effacer les filtres » dès deux filtres, compte « 2 lots sur 2 801 ». Arriver par un visuel efface
  la recherche et la pagination locales. Pas de filtre dans l'adresse ; Précédent ramène au tableau de bord.
- **D-19:** `duree_depassee` impose l'ordre du plus dépassé au moins dépassé ; les autres gardent l'ordre actuel du Stock.

### Écran (plan de design 16.2 à 16.9, contractuel)
- **D-20:** Écran `tableau` (`#tableau`), rail après Stock, icône `chart-column`, cinquième onglet « Tableau » sur téléphone. La
  Réception reste l'écran d'arrivée. Sachets, cartes, bandeau, états et accessibilité : section 16 à la lettre.
- **D-21:** SVG maison, décoratif (`aria-hidden`) ; textes et boutons en HTML. Aucune dépendance, aucun nouveau token de couleur,
  aucune valeur visuelle en dur (`scripts/verifier-tokens.mjs`). La maquette sert de référence visuelle, pas de source de code.
- **D-22:** Milliers séparés, « ≈ » et « estimation haute » sur les plants, grammes en chiffres.

### Liens vers la fiche espèce, avant la phase 9
- **D-23:** **Aucun bouton mort en phase 8.** Le nom d'une espèce est du texte. L'invitation « Pas encore d'alerte possible »
  donne sa raison et nomme l'espèce qui a le plus de lots, sans bouton « Renseigner ». Une ligne de « Sous le seuil » ouvre le
  Stock filtré sur l'espèce encore en stock, et n'est pas cliquable si elle n'a aucun lot. La phase 9 branchera ces liens ; les
  composants reçoivent un `ouvrirEspece?` optionnel seulement si cela évite une réécriture. « Trouver une espèce » cherche
  dans les 591 espèces ; une espèce sans lot s'affiche avec « Aucun lot en stock ».

### Confidentialité
- **D-24:** Fixtures fictives uniquement (noms du type « Exemplum fictum »). Rien de `donnees/` n'est lu par un agent, cité ou
  committé ; les scripts de recette n'impriment que des comptes. `tests/anonymat-listes.test.ts` reste vert.

### Claude's Discretion
- Découpage des composants sous `src/ui/tableau/`, nom des types, organisation des tests, découpage en plans.
- Emplacement de la mémoïsation et du « jour local » côté store.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Contrats du cycle
- `.arthemis/reports/llm-council-3.md` — architecture retenue, pièges, tests décisifs
- `.arthemis/reports/cadrage-3.md` — périmètre, décisions 1 à 7, hypothèses H1 à H6
- `docs/design/DESIGN_PLAN.md` section 16 (et 15.5, 15.7, 15.9) — contrat d'interface
- `docs/design/maquette-cycle3.html` — référence visuelle

### Code
- `src/domaine/modele/colonnesV2.ts` — SPEC_V2, `TabEspeces` (vers la ligne 580)
- `src/domaine/xlsx/lectureV2.ts`, `src/domaine/modele/typesV2.ts` — lecture et type `ClasseurV2`
- `src/domaine/base/signature.ts` (vers la ligne 110) — empreinte des exports
- `src/domaine/stock/vueLots.ts`, `statut.ts`, `verite.json` — stock et statuts
- `src/store/uiStore.ts`, `src/ui/shell/Rail.tsx`, `src/ui/shell/Shell.tsx`, `src/ui/stock/EcranStock.tsx` — navigation et filtre
- `src/ui/reglages/` — Secours et versions de la base

### Règles
- `.claude/skills/gsd-file-manuelle/SKILL.md` — classement des interventions humaines

</canonical_refs>

<specifics>
## Specific Ideas

- Ordre conseillé : signature et lecture ; synthèse et référence ; filtre du Stock ; écran.
- Ordres de grandeur (comptes) : 2 801 lots, 591 espèces, 157 avec lots encore en stock, 157 lots au maximum pour une espèce,
  médiane 2, 25 lots hors liste, `calculerVue` en 46 ms. La synthèse doit rester imperceptible.
- Premier jour : aucun attribut renseigné. C'est l'état que l'utilisatrice verra d'abord ; il a ses tests.

</specifics>

<deferred>
## Deferred Ideas

- Fiche espèce et ses liens : phase 9. Champs de la fiche du lot et libellés DR2 : phase 10.
- Seuil en nombre de plants (ESP-04), questions en français (EXPL-01) : hors milestone.

</deferred>

---

*Phase: 08-calculs-tableau-de-bord-et-alertes*
*Context gathered: 2026-12-30*

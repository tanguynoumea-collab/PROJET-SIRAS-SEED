# Council d'approche : cycle 2 « Amélioration du tableau » : 2026-12-08

**Question :** comment implémenter le cycle 2 (le quoi est figé par `.arthemis/reports/cadrage-2.md`).
**Méthode :** `llm-council`, cinq membres indépendants (pragmatique, red-teamer, rigoriste du domaine, premiers principes,
généraliste), relecture et classement à l'aveugle par cinq relecteurs, synthèse du Président.
**Classement agrégé (position moyenne) :** red-teamer 1,2 ; premiers principes 2,6 ; pragmatique 2,8 ; rigoriste 3,6 ; généraliste 4,8.
**Faits vérifiés dans le code par les relecteurs :** `ajouterLigne` régénère le zip, compare toutes les parties et relit tout le
classeur à chaque ligne ; `ecrireLigne` parcourt la feuille (`derniereLigneSaisie`, `localiserCellule`), écrit en `inlineStr` et
échoue en `cellule_introuvable` si la cellule vide `<c r s/>` n'existe pas déjà.

## Architecture retenue

### 1. Construction du classeur v2 : variante (d), « Excel seul auteur du fichier livré »

1. **Transformation en TypeScript pur** (`src/domaine/migration/`) : lit la v1 avec le lecteur existant, produit un **plan de
   migration** (lots, mouvements, tests, listes, anomalies) en JSON, écrit hors dépôt sous `donnees/`.
2. **Construction par COM Excel** (`scripts/migration/construire-v2.ps1`, sur le modèle de `preparer-base.ps1`) :
   - bâtit le classeur v2 **par code, de zéro** (pas de gabarit dessiné à la main, pas de reprise des 631 blocs de mise en forme
     par ligne de la v1) : onglets, tableaux, colonnes calculées, noms définis, validations, mises en forme, lignes préformatées ;
   - **chaque cellule de saisie des lignes préformatées porte un style explicite**, pour qu'Excel écrive `<c r s/>` et que
     l'écriture chirurgicale de l'app la trouve ;
   - injecte les données du plan colonne par colonne (`Range.Value2` = tableau 2D), `CalculateFull`, enregistre.
3. **Contrôle en TypeScript** (`scripts/migration/controler-v2.ts`) : relit le fichier produit avec `lireClasseur` et le compare au
   plan **et** aux valeurs recalculées par Excel (voir § 3). Produit les rapports de contrôle et d'anomalies.
4. **Une source de vérité des colonnes :** `src/domaine/modele/colonnesV2.ts` émet la spécification (en-têtes, types, colonnes de
   saisie, colonnes calculées et leurs formules) que lit le script PowerShell. Un **test de contrat de structure** vérifie le
   fichier produit (en-têtes, `calculatedColumnFormula`, `ref` des tableaux, noms définis, validations).
5. **Fixture de test :** le même constructeur, nourri d'un plan synthétique, produit la fixture v2 versionnée (sans aucune donnée
   réelle, listes comprises) sur laquelle tournent les tests de l'app sans Excel.
6. **Rejouable :** le déterminisme se juge sur le contenu (valeurs et formules de chaque cellule, sérialisées dans un ordre fixe),
   pas sur les octets (Excel horodate). Le plan JSON, lui, est identique à l'octet d'une exécution à l'autre.

### 2. Logique de transformation et tests sans données réelles

- `src/domaine/migration/` : fonctions pures (lecture des Remarques par table de motifs nommés écrits en `[0-9]`, jamais `\d` ;
  chaque fragment extrait est retiré avec sa provenance ; clôtures, ajustements, identifiants). Importé seulement par les scripts,
  absence du bundle vérifiée par `verifier-dist`.
- Règles **partagées** avec l'app (statut, restant, identifiant) dans un seul module, `src/domaine/stock/`.
- **Fichier de décisions hors dépôt**, appliqué à chaque rejeu : doublons tranchés, réponse à la question 24, lots sans masse,
  date d'inventaire (H4). Sans lui, rejouer sur l'inventaire à jour reperdrait les arbitrages.
- Tests : générateur de classeurs v1 synthétiques couvrant chaque cas de l'audit ; propriétés (restant v2 = restant v1 lot par
  lot ; somme des ajustements = somme de masse triée moins restant ; conservation des Remarques : fragments extraits + reste =
  texte d'origine) ; deux exécutions donnent le même condensat du plan.
- **Couverture sur la vraie base, en local seulement :** un script réduit chaque remarque à sa forme (lettres → a, chiffres → 9)
  et compte les formes non reconnues, sans exposer de contenu.

### 3. Une règle, deux implémentations : la parité par oracle Excel

- La référence est TS (`calculerStatut`, `calculerRestant`) sous forme de table de décision, plus un fichier de cas JSON.
- Formule Excel minimale et sûre en Excel français : `ROUND(Masse triée − SUMIFS(mouvements « trié » de l'identifiant); 3)` ;
  statut = clôture si renseignée, sinon cascade de `IF` (Masse inconnue, À trier, Épuisé, Disponible). Aucune conversion texte
  vers nombre (`TEXT`, `VALUE`, cause probable de F2). **Arrondi explicite des deux côtés** (en JS, 10 − 3,3 − 6,7 ≠ 0).
- Colonne « Porte sur » (trié ou brut) dans les mouvements, pour que la sortie de brut (H1) n'entre pas dans le restant trié.
- L'identifiant n'admet aucun caractère que SUMIFS interprète (`* ? ~ < > =`) et garde son préfixe espèce.
- **Le contrôle « restants identiques » n'est pas circulaire :** il compare le calcul TS aux valeurs qu'Excel a recalculées
  dans le fichier livré (oracle indépendant), sur les cas JSON et sur les 2 801 lots réels. Zéro écart exigé.
- À l'exécution, l'app signale tout écart entre son calcul et la valeur en cache d'une ligne qu'elle n'a pas écrite.

### 4. Nouvelle écriture : compléter une cellule vide d'une ligne existante

- Extraire de `ecrireLigne` un noyau `ecrireCellules(xml, schema, ligne, valeurs)` partagé par `ajouterLigne` et par la nouvelle
  opération `completerLigne(bytes, table, identifiant, valeurs, attendu)`.
- Gardes : ligne retrouvée par l'identifiant **en colonne de saisie** (voir point de cadrage n° 1), une seule correspondance ;
  liste figée de colonnes complétables (masse triée, date de tri, clôture, motif, « Fusionné dans ») ; cellule existante et vide ;
  précondition métier `attendu` revérifiée sur les octets ; toutes les cellules d'une clôture dans un seul jeu de patchs ; même
  contrôle d'intégrité ; la relecture vérifie les cellules écrites et que le reste de la ligne n'a pas bougé.

### 5. Listes et menus déroulants

- Une table par liste (espèces, sites, clients, collecteurs, motifs, types de mouvement), un nom défini par colonne, une
  validation `=NomListe` posée par COM. Le nom coupe les lignes vides : `=Listes!$A$2:INDEX(Listes!$A:$A; NBVAL(...)+1)`
  (non volatil), listes remplies sans trou.
- Ce cycle, l'app n'écrit pas dans les listes : elles s'éditent dans Excel. Pas de menu Site filtré par Commune.
- Piège COM : `Validation.Add` interprète la formule dans la langue de l'interface (séparateur `;` en français), à vérifier au spike.

### 6. Ordre de construction

1. **Spike (une demi-journée à un jour, sur le PC de Tanguy)** : mini-classeur v2 par COM (tableau de mouvements, SUMIFS en
   références structurées, liste en tableau, nom défini, validation, cellules de saisie stylées, 5 000 et 10 000 lignes),
   injection `Value2` de données synthétiques. Critères : ouverture sans réparation ni `#VALEUR!` dans un Excel français ;
   cellules vides présentes ; `ajouterLigne` et un prototype de `completerLigne` passent ; parité sur la table de vérité ; temps
   d'ouverture avec `fullCalcOnLoad` ; poids du fichier et temps de `lireClasseur` dans le navigateur.
2. Règles pures et table de vérité (`src/domaine/stock/`).
3. Transformation pure, fichier de décisions, rapports, sur données synthétiques.
4. Constructeur COM complet, spécification des colonnes, test de contrat de structure, fixture v2.
5. Passage sur la vraie base (poste de Tanguy), contrôle de parité, rapports, recette humaine MIGR-04.
6. Phase 6 (app sur le v2), puis phase 7.

## Alternatives écartées

| Alternative | Pourquoi écartée |
|---|---|
| (a) Tout par COM, logique comprise | La logique des Remarques et des statuts doit exister en TS pour l'app et être testée par Vitest ; en PowerShell elle serait doublée et hors des tests. |
| (b) Tout par génération XML en TS | Générer de zéro tableaux, x14, styles et mises en forme est la surface du « fichier à réparer », sans oracle. |
| (c) Gabarit Excel rempli en masse par l'écriture chirurgicale | `ajouterLigne` est quadratique à cette échelle : il faudrait une primitive en masse à usage unique, des milliers de `inlineStr`, et un fichier livré jamais enregistré par Excel avant la recette. Défendue par trois membres sur cinq (avec la primitive en masse) ; repli possible si l'injection COM échoue au spike. |
| Gabarit dessiné à la main | Binaire non relisable, non rejouable quand le format bouge. |

## Désaccord tranché

Trois membres défendaient (c) avec une primitive d'écriture en masse ; deux défendaient (d). Le Président retient (d). Excel
écrit lui-même le fichier livré, ce qui est la condition de sa recette. On évite une primitive à usage unique. Et l'oracle Excel
casse la circularité du contrôle. L'argument fort de (c), éprouver le chemin d'écriture de l'app à grande échelle, est repris
autrement : la fixture v2 vient du même constructeur, et le spike fait passer `ajouterLigne` et `completerLigne` sur un fichier
écrit par Excel. Si le spike montre que l'injection COM pose problème (types, performances), on bascule sur (c).

## Points du cadrage contestés par le council (remontés à Tanguy, non tranchés)

1. **H5, identifiant :** trois membres sur cinq. L'identifiant ne doit pas rester une formule : sa valeur en cache est fausse pour
   toute ligne écrite par l'app avant un recalcul, une formule ne porte pas de suffixe, et renommer un code espèce rendrait les
   mouvements orphelins. Proposition : identifiant en **colonne de saisie figée**, écrit par l'app à la réception et par la
   migration. Les doublons doivent être tranchés avec l'utilisatrice **avant** la migration finale, car un suffixe deviendra définitif.
2. **GERM-02, dernier comptage et dernier test « tenus à jour par l'app » :** quatre membres. Cela obligerait à écraser une cellule
   non vide. Proposition : colonnes **calculées** dans Excel à partir de l'onglet des tests (fonctions compatibles avec Excel 2010
   et plus, par exemple `AGREGAT` et `INDEX/EQUIV`, tant que la version d'Excel de l'utilisatrice n'est pas connue) ; l'app
   recalcule de son côté.
3. **Correction d'une erreur de saisie :** quatre membres. Sans réécriture, une masse triée ou une clôture saisie par erreur ne se
   corrige pas en place. Options : correction par mouvement d'ajustement (masse) et colonne d'annulation de clôture en ajout seul ;
   ou correction dans Excel par Tanguy ou l'utilisatrice.
4. **Fusion :** un membre. Aucun type de mouvement n'est une entrée : la masse d'un lot fusionné ne sait pas où aller. Options : un
   couple de mouvements « fusion (sortie) » sur le lot source et « fusion (entrée) » sur le lot de destination ; ou la fusion reste
   une clôture sans transfert de masse (comme aujourd'hui dans les Remarques).
5. **H1, sortie de brut :** précision plutôt que contestation. Elle ne réduit pas la cellule « masse brute » ; c'est un mouvement
   « porte sur : brut ».

## Risques par gravité

1. Divergence entre formules Excel et calcul TS (locale, arrondi) : parité par oracle, au gate local.
2. Cellules vides absentes du XML si le préformatage n'est pas stylé cellule par cellule : critère du spike.
3. Performances : recalcul `fullCalcOnLoad` de 5 000 × 10 000 SUMIFS, poids de la feuille et lecture dans le navigateur : mesurés au spike.
4. Chaîne nom défini + validation + tableau en Excel français : spike.
5. Rejeu sans fichier de décisions : fichier obligatoire, vérifié par le script.
6. COM hors intégration continue : la parité et le contrôle ne tournent que sur le poste de Tanguy, comme la garde d'anonymat ; inscrit au gate local.

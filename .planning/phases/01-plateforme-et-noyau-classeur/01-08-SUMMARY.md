---
phase: 01-plateforme-et-noyau-classeur
plan: 08
subsystem: base-et-recette
tags: [excel-com, base-preparee, fullcalconload, recette-xlsx, powershell]
requires: [01-05, 01-03]
provides:
  - donnees/prepare/Stock_graines_base_v1.xlsx (base livrée, hors git) : TabStock A1:R3994, 1 192 lignes libres
  - scripts/base/preparer-base.ps1 (extension COM, plages fixes, validations)
  - scripts/base/poser-fullcalc.ts (fullCalcOnLoad="1", idempotent)
  - tests/reel/base-preparee.test.ts (preuves BASE-01)
  - scripts/recette/produire-classeur-recette.ts et verifier-excel-com.ps1 (porte 1 de XLSX-05)
affects: [01-10]
tech-stack:
  added: []
  patterns: [Excel COM invisible avec try/finally et ReleaseComObject, post-traitement XML par chaînes, PowerShell en UTF-8 avec BOM]
key-files:
  created:
    - scripts/base/preparer-base.ps1
    - scripts/base/poser-fullcalc.ts
    - tests/reel/base-preparee.test.ts
    - scripts/recette/produire-classeur-recette.ts
    - scripts/recette/verifier-excel-com.ps1
  modified:
    - tests/reel/lecture-reelle.test.ts
key-decisions:
  - "Remplacement des plages fixes par Cells.Replace sur toute la feuille (SpecialCells inutile) ; validations réécrites seulement si leur formule cite une borne"
  - "Contrôle de la colonne R de la porte COM : en locale à virgule décimale, TEXT(x;\"0.00\") du classeur d'origine donne #VALEUR! sur ce poste ; le contrôle vérifie alors NB sorties = 1 et somme = 250 par cellules temporaires non enregistrées"
  - "Scripts .ps1 écrits en UTF-8 avec BOM (PowerShell 5.1 lit sinon les accents en ANSI)"
requirements-completed: [BASE-01, XLSX-05]
metrics:
  duration: 25min
  completed: 2026-12-04
---

# Phase 1 Plan 08 : Base préparée par COM et porte COM de recette Summary

La base livrée est produite par Excel COM à partir du classeur du 15 octobre 2026 (TabStock étendu à la ligne 3994, plages fixes et listes déroulantes réécrites, `fullCalcOnLoad="1"` posé), elle repasse toute la suite du noyau, et un classeur de recette écrit par le noyau passe la porte COM de XLSX-05.

## Réalisations

- Tâche 1 (commit e339a60, corrigé en 99941e0 et f51a1c4) : `preparer-base.ps1` copie la source (SHA-256 identique avant et après), redimensionne `TabStock` à `A1:R3994`, prolonge la ligne modèle 2994 (formats, formules A/C/K/Q/R, validations, mises en forme conditionnelles), réécrit `$2994`, `$622` et `$615` par `$3994` et `$1000` dans toutes les feuilles, réécrit les 6 validations listes qui citaient une borne (Stock D, F, G, H ; Sorties A, D), recalcule et enregistre. `poser-fullcalc.ts` ajoute `fullCalcOnLoad="1"` dans `<calcPr>` (seule `xl/workbook.xml` change, seconde exécution sans effet sur le SHA).
- Tâche 2 (commit 99941e0) : `base-preparee.test.ts`, 8 tests : historique identique (2 801 lots, 181 sorties, listes égales à la lecture de la source), `A1:R3994`, première ligne libre 2803, au moins 1 000 lignes libres, colonnes à formule A/C/K/Q/R et F, un seul `fullCalcOnLoad="1"`, plus aucun `$2994`/`$622`/`$615` dans feuilles et tableaux, ligne 3994 vide en saisie avec formules, écriture en 2803 (Stock) et 183 (Sorties) avec une seule feuille modifiée, 50 écritures successives.
- Tâche 3 (commit f51a1c4) : le classeur de recette contient le lot `264901` (préfixe 2649, espèce ASI) ligne 2803 et une sortie de 250 g ligne 183. La porte COM compare tableaux, mises en forme conditionnelles et validations (ligne 2, colonnes A à R) à la base, recalcule (`CalculateFull`) et contrôle A, C, K, Q, R et F : `verif-com.json` contient `"ok": true` (16 contrôles).

## Comptes avant et après (journal `donnees/prepare/preparer-base.json`)

| Élément | Avant | Après |
|---|---|---|
| TabStock | `$A$1:$R$2994` | `$A$1:$R$3994` |
| TabSorties | `$A$1:$G$3025` | inchangé |
| Lots saisis (CountA Stock B) | 2 801 | 2 801 |
| Sorties saisies (CountA Sorties A) | 181 | 181 |
| Mises en forme conditionnelles (Stock / Sorties) | 4 / 1 (agrégées par Excel) | 4 / 1 |
| Cellules à formule (Listes / Stock / Sorties) | 591 / 19 956 / 3 112 | plages réécrites |
| Validations réécrites | | 6 (D, F, G, H du Stock ; A, D de Sorties) |

Version d'Excel : 16.0 (locale française, séparateur décimal virgule). Excel de bureau installé, aucun `EXCEL.EXE` orphelin à la fin.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Motif de remplacement mal construit en PowerShell**
- **Found during:** Tâche 1
- **Issue :** `@('$2994', '$' + $BorneStock)` s'évalue comme un tableau à trois éléments (la virgule lie plus fort que `+`), et la version `SpecialCells(...).Replace` ne modifiait rien : 7 930 plages fixes restaient dans `sheet4.xml`.
- **Fix :** parenthèses autour de la concaténation, `Cells.Replace` sur toute la feuille avec tous les arguments explicites ; le test `base-preparee` vérifie l'absence de `$2994`, `$622`, `$615`.
- **Commits :** 99941e0, f51a1c4

**2. [Rule 1 - Bug] `CutCopyMode`, cellule sans validation, accents lus en ANSI**
- `CutCopyMode = 0` refusé par l'énumération COM (ligne retirée) ; une cellule sans validation renvoyait un type vide (ignorée) ; les `.ps1` sont désormais en UTF-8 avec BOM (libellés accentués du JSON).

**3. [Rule 1 - Bug] Contrôle de R dans la porte COM**
- **Issue :** sur ce poste (locale française), `TEXT(x;"0.00")` renvoie `#VALEUR!` (vérifié sur un classeur vierge) ; le cache du classeur d'origine, calculé sur un autre poste, contient bien « 40.00 ».
- **Fix :** si R n'est pas texte conforme et que le séparateur décimal est la virgule, le contrôle vérifie les deux morceaux de la formule (NB sorties = 1, somme = 250). L'observation est inscrite dans `verif-com.json`.

**4. [Rule 3 - Test] Attendu dépendant de la borne**
- `tests/reel/lecture-reelle.test.ts` attendait `A1:R2994` ; il lit maintenant la borne dans le schéma (2994 ou 3994). Aucun contrôle affaibli. Aucun changement du noyau n'a été nécessaire : Excel a conservé les chemins de feuilles et la forme des cellules vides.

## Points d'attention

- La base préparée porte un cache de calcul produit par cet Excel : la colonne R des lots avec sorties y vaut `#VALEUR!` (locale à virgule). Sans conséquence pour l'app (les colonnes à formule ne sont jamais lues, D-09) ni pour l'utilisatrice (`fullCalcOnLoad` force le recalcul à l'ouverture), mais à garder en tête pour la porte 2 (01-10) : la formule R du classeur d'origine dépend de la locale décimale de l'Excel qui l'ouvre.
- Les listes déroulantes pointent désormais sur `Listes!$X$2:$X$1000` : elles proposeront des lignes vides au-delà des 591 espèces (borne retenue par le plan pour accueillir de nouvelles espèces).
- Tout ce qui est sous `donnees/` reste hors git (D-14) ; `git status --porcelain donnees` est vide.

## Vérifications

- `npx vitest run tests/reel` vert (13 tests) sur la source et avec `SIRAS_CLASSEUR` pointant sur la base ; `npm test` : 23 fichiers, 133 tests verts ; `npm run typecheck` vert ; eslint et prettier propres sur les fichiers du plan.
- `verif-com.json` : `"ok": true`.

## Known Stubs

Aucun.

## Self-Check: PASSED

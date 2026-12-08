---
phase: 05-format-v2-et-migration-de-la-base
plan: 01
subsystem: migration
tags: [excel-com, powershell, jszip, sheetjs, spike, format-v2]

requires:
  - phase: 04
    provides: base v1, lecture et écriture chirurgicale JSZip
provides:
  - Verdict du spike : variante (d) confirmée sur ce poste
  - Chaînes de format, lecteur JSON, repli des noms de liste, mesures d'échelle
  - donnees/migration/ ignoré par git, prouvé par test
affects: [05-03, 05-06, 05-08]

tech-stack:
  added: []
  patterns:
    - "COM Excel : Value2 toujours posé par tableau 2D (voir Décisions)"
    - "Noms de liste en plage dynamique INDEX/COUNTA via Formula puis FormulaLocal puis RefersToLocal"

key-files:
  created:
    - tests/migration/gitignore-migration.test.ts
    - scripts/migration/spike/generer-plan-spike.ts
    - scripts/migration/spike/spike-v2.ps1
    - scripts/migration/spike/verifier-spike.ts
    - scripts/migration/spike/ouvrir-spike.ps1
  modified:
    - .gitignore

key-decisions:
  - "Variante (d) confirmée : le repli (c) n'est pas nécessaire"
  - "Lecteur JSON : JavaScriptSerializer (107 ms) ; ConvertFrom-Json (169 ms) reste utilisable à 6 Mo"
  - "Noms de liste : Names.Add refuse toute référence structurée TabX[Col] ; repli INDEX/COUNTA (D-16) retenu"
  - "Value2 toujours posé via un tableau 2D (adaptateur PowerShell)"

requirements-completed: [LIST-01, CLAS-01, LOT-06]

duration: 25min
completed: 2026-12-08
---

# Phase 5 Plan 01 : Spike COM Excel Summary

**Variante (d) confirmée à l'échelle réelle (5 000 / 10 000 / 5 000 lignes) : zéro écart de parité TS/Excel sur 2 801 lots, zéro erreur, zéro formule partagée dans les tableaux, ouverture complète en 2 s.**

## Verdict

Aucun critère bloquant n'a échoué. Plafonds : ouverture avec recalcul complet 2 046 ms (plafond 30 s) ; lecture SheetJS 480 ms (plafond 5 s). Un seul écart au plan, sur les noms de liste (voir Écarts).

## Décisions retenues

- **Verdict : variante (d) confirmée.** Le repli (c) n'est pas nécessaire.
- **Lecteur JSON pour PowerShell 5.1 :** `JavaScriptSerializer` (`Add-Type -AssemblyName System.Web.Extensions`, `MaxJsonLength = [int]::MaxValue`) : 107 ms pour 6 072 846 octets ; `ConvertFrom-Json` : 169 ms (lecture du fichier comprise), sans erreur de longueur. Les deux conviennent ; JavaScriptSerializer est retenu (rend des `Dictionary`/`ArrayList`, accès `$p['lots']['Identifiant']`, sans déroulage des tableaux d'un seul élément). Types .NET reçus : décimal `System.Decimal` (les deux lecteurs), entier `System.Int32`. Convertir en `[double]` avant injection.
- **Types injectés :** `Double`, `Decimal` et `Int32` sont acceptés par `Value2` et relus `System.Double`. Injecter des `[double]` pour tous les nombres, `[string]` pour les textes, `$null` pour vide.
- **Chaînes de format (poste fr, `International(3)` = `,`, `(5)` = `;`, `(19/20/21)` = `a/m/j`), toutes acceptées et relues à l'identique :**
  - texte : `@`
  - entier : `0`
  - décimal : `'0' + International(3) + '0##'` = `0,0##`
  - date : `(International(21) * 2) + '/' + (International(20) * 2) + '/' + (International(19) * 4)` = `jj/mm/aaaa` (le repli `NumberFormatLocal` n'a pas servi)
  - pourcentage : `'0' + International(3) + '0%'` = `0,0%`
- **Noms de liste :** `Names.Add` refuse toute référence structurée à une colonne de tableau (`=TabX[Col]`, `=TabX[[#Data],[Col]]`, via `RefersTo`, `RefersToLocal`, ou affectation de `.RefersTo`) ; seul `=TabX` seul passe. Repli retenu, conforme à D-16 : plage dynamique `Listes!$A$2:INDEX(Listes!$A:$A,COUNTA(Listes!$A:$A))`, formule écrite en anglais dans une cellule jetable via `.Formula`, relue par `.FormulaLocal`, passée en 8e argument (`RefersToLocal`, `RefersTo` à `[Type]::Missing`). Stocké `COUNTA` (zéro `_xludf`), `Evaluate('ROWS(Liste_X)')` = 7 / 2 / 4 (les listes du spike), validations `=Liste_X` acceptées.
- **`Value2` :** l'adaptateur PowerShell fige le type de la propriété au premier appel : une chaîne posée d'abord en `Value2` fait ensuite refuser les tableaux (`InvalidCastException Object[,] -> String`). Règle : toujours poser `Value2` par un `object[,]` (1x1 pour une cellule). `InvokeMember` ne convient pas (0x800A03EC).
- **Collisions de variables PowerShell (insensibles à la casse) :** `$L`/`$l`, `$nL`/`$nl`, `$nM`/`$nm` se sont écrasés. Éviter les noms d'une seule lettre.
- **Arrondis (`ROUND(x,3)` Excel contre `arrondi` TS) :** 8 cas limites, zéro écart. `Math.round(x * 1000) / 1000` naïf diverge sur `-0.0005` (donne 0, Excel donne -0,001) : garder l'arrondi `signe * Math.round(Number((|x| * 10^n).toPrecision(15))) / 10^n`, `-0` ramené à 0.
- **Durées :** injection `Value2` 2 801 x 6 : 179 ms ; 2 000 x 5 : 97 ms ; 300 x 5 : 26 ms ; `ListObjects.Add` 15 à 26 ms ; formules des 5 colonnes calculées du Stock (5 000 lignes, calcul manuel) : 7 962 ms ; `CalculateFull` 701 ms ; `SaveAs` 515 ms ; ouverture avec `fullCalcOnLoad` 2 046 ms ; lecture SheetJS dense 480 ms.
- **Poids :** 838 678 octets (plan JSON de 6 072 846 octets).
- **Cellules vides stylées :** `<c r s/>` présentes pour toutes les colonnes de saisie des lignes préformatées (0 manquante sur 16 colonnes), à condition d'un format explicite non défaut.
- **XML :** 0 `t="e"`, 0 `t="shared"` dans les tableaux, 0 `_xludf`, `calcPr` sans `calcMode` manuel (`calcId` seul) ; une seule `dataValidation` par colonne validée (Stock D2:D5001 ; Mouvements C2:C10001 et D2:D10001) ; `fullCalcOnLoad="1"` posé par `poserFullCalc`.
- **Prototype d'écriture JSZip :** une cellule texte (Stock A2803) et une cellule date (Mouvements B2002) remplies par remplacement ciblé de `<c r s/>` ; une seule partie modifiée à chaque fois, valeurs relues par SheetJS (`SPK-PROTO`, `46000`).
- **Sondes de texte :** `0123`, `=1+1`, `260203`, `1E3`, `-5 sacs`, `+3`, `@x`, `TRUE`, `12:30`, retour à la ligne et espaces de bord relus à l'identique (colonne `@` posée avant l'injection).
- **Ouverture COM du fichier avec `fullCalcOnLoad` :** 6 tableaux, 4 noms, 3 validations de liste, 4 règles de mise en forme conditionnelle, 0 cellule d'erreur, soit les comptes de la construction (aucune réparation silencieuse détectable ; la recette visuelle humaine reste MIGR-04, plan 05-08).
- **Instance Excel :** instance propre, jamais attachée ; l'EXCEL.EXE préexistant (PID 153128) n'a pas été touché (il s'est terminé de lui-même pendant la session) ; chaque exécution a laissé un EXCEL.EXE de sortie transitoire qui disparaît seul.

## Deviations from Plan

**1. [Rule 3 - Blocage] Noms de liste : `=TabX[Col]` refusé par COM**
- **Trouvé pendant :** tâche 1 (`Names.Add`, « La syntaxe de ce nom est incorrecte »).
- **Fix :** repli INDEX/COUNTA du Pattern 3 (conforme à D-16), documenté ci-dessus. Le plan 05-03 doit utiliser ce repli. La phase 6 (ajout de lignes dans les listes) reste compatible : la plage suit le nombre de valeurs de la colonne.
- **Fichiers :** `scripts/migration/spike/spike-v2.ps1`. **Commit :** 3ccf16d.

**2. [Rule 1 - Bug] Poser `Value2` par tableau 2D uniquement ; collisions de noms de variables**
- **Trouvé pendant :** tâche 1 (InvalidCast, puis conversion de paramètre). Corrigé dans `spike-v2.ps1`. **Commit :** 3ccf16d.

**3. [Rule 1 - Ajustement du contrôle] Formules `t="shared"` limitées aux feuilles à tableaux**
- La feuille jetable `Arrondis` (formule posée par plage, hors tableau) contient 8 formules partagées. Le contrôle `formulesPartagees` ne porte que sur les feuilles v2 (tableaux), la valeur hors tableau est journalisée à part (`partageesFeuilleHorsTableau` = 8). Constat utile : seules les colonnes calculées de tableaux évitent les formules partagées. **Commit :** 8d1e53c.

## Known Stubs

Aucun. Données 100 % synthétiques ; rien sous `donnees/` n'a été suivi par git (`donnees/migration/` ignoré).

## Commits

- 03d4517 : chore(05-01) ignorer donnees/migration
- 3ccf16d : test(05-01) spike COM du classeur v2 à l'échelle
- 8d1e53c : test(05-01) contrôles et mesures du spike v2

## Self-Check: PASSED

Fichiers présents : `.gitignore`, `tests/migration/gitignore-migration.test.ts`, `scripts/migration/spike/{generer-plan-spike.ts,spike-v2.ps1,verifier-spike.ts,ouvrir-spike.ps1}` ; journaux `donnees/migration/spike/{journal-spike,verification-spike,ouverture-spike}.json` présents ; commits 03d4517, 3ccf16d, 8d1e53c présents ; typecheck, eslint et prettier verts.

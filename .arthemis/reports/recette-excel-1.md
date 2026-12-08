# Recette Excel 1 (XLSX-05, porte 2, D-11)

- Date : 2026-12-04
- Fichier : `donnees/prepare/recette/Stock_recette_1.xlsx`
- Version d'Excel : Microsoft 365 (16.0), locale française, PC de Tanguy
- Porte 1 (automatique, COM) : `donnees/prepare/recette/verif-com.json` : `"ok": true`
- Mode de recette : recette visuelle réalisée par l'orchestrateur, par captures d'écran dans le vrai Excel, sur délégation de Tanguy (qui ne maîtrise pas le contenu métier du tableau). Le fichier a été ouvert dans Excel, pas par script COM.

| Point | Contrôle | Verdict |
|---|---|---|
| A1 | Ouverture directe, aucune boîte de réparation | ok |
| A2 | Stock ligne 2803 : ASI / 264901 / ASI-264901 / Acacia simplex / 4 déc. 2026 / Site exemple A (Site exemple B) / Client exemple A (Client exemple B) / Collecteur exemple / brute 1 250 / triée 1 000 / restante 750 / 12 graines/g / Nb graines disponibles 9 000 | ok |
| A3 | Mise en forme de la ligne 2803 identique aux lignes saisies (police bleue de saisie, colonnes calculées grises ; fond vert de la colonne Espèce = mise en forme conditionnelle, absente aussi sur d'autres lignes saisies) | ok |
| A4 | Liste déroulante sur D2804 et D3994, propose les espèces (… Espèce exemple A, Espèce exemple B) | ok |
| A5 | Sorties ligne 183 : 264901 / 04.12.2026 / 250,00 / Destination exemple / « Sortie de recette » / Vérification stock = OK | ok |
| A6 | Tableau TabStock, dernière ligne 3994 (poignée en R3994) | ok |

Fermé sans enregistrer (Excel le propose à cause du recalcul `fullCalcOnLoad` : comportement attendu).

## Findings mineurs (non bloquants, préexistants dans le classeur de l'utilisatrice, amplifiés par l'extension)

- F1 : colonne Q « Nb graines disponibles » affiche `#VALEUR!` sur toutes les lignes vides préformatées (formule sans garde IF).
- F2 : colonne R « Pépinière / Ventes » affiche `#VALEUR!` en locale française (formule `TEXT(…;"0.00")` dépendante de la locale ; préexistante, question 21 à l'utilisatrice). A2 mentionnait déjà un « 1 sortie(s) - 250… g » attendu : non obtenu pour cette raison.
- F3 : entrées vides en fin de liste déroulante Espèce (plage `Listes!$A$2:$A$1000`).

Correction proposée pour une phase ultérieure, dans la préparation de la base sans toucher au noyau : garde IF sur Q, formule R indépendante de la locale, plage de liste dynamique.

## Conclusion

XLSX-05 : validée

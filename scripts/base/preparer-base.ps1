# Prépare la base livrée (BASE-01) par automatisation COM d'Excel (D-12) :
#  - copie la source vers la cible (la source n'est jamais ouverte en écriture) ;
#  - étend TabStock jusqu'à la ligne BorneStock en prolongeant la ligne modèle libre ;
#  - réécrit les plages fixes ($2994, $622, $615) dans les formules et les validations ;
#  - recalcule et enregistre, puis journalise comptes avant/après (JSON sans BOM).
# Excel est toujours quitté et les objets COM libérés, même en cas d'erreur.
param(
    [string]$Source = 'donnees\source\Stock_graines_15 oct 2026.xlsx',
    [string]$Cible = 'donnees\prepare\Stock_graines_base_v1.xlsx',
    [int]$BorneStock = 3994,
    [int]$BorneListes = 1000,
    [string]$Journal = 'donnees\prepare\preparer-base.json'
)
$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
function Resoudre([string]$p) { if ([System.IO.Path]::IsPathRooted($p)) { $p } else { Join-Path $racine $p } }
$Source = Resoudre $Source
$Cible = Resoudre $Cible
if (-not $PSBoundParameters.ContainsKey('Cible') -and (Test-Path -LiteralPath $Cible)) { Write-Error "La cible par défaut existe déjà ($Cible) : passez -Cible explicitement pour l'écraser."; exit 2 }
$Journal = Resoudre $Journal
$BorneSorties = 3025
$ancienStock = 2994
$manquant = [Type]::Missing

$jr = [ordered]@{ source = $Source; cible = $Cible; borneStock = $BorneStock; borneListes = $BorneListes }
$erreurs = New-Object System.Collections.Generic.List[string]
$xl = $null
$wb = $null
$code = 0

function Comptes($wb, $xl) {
    $res = [ordered]@{}
    foreach ($f in $wb.Worksheets) {
        $lo = @()
        foreach ($l in $f.ListObjects) { $lo += [ordered]@{ nom = $l.Name; adresse = $l.Range.Address() } }
        $res[$f.Name] = [ordered]@{ formatConditions = $f.Cells.FormatConditions.Count; tableaux = $lo }
    }
    $res['CountA_Stock_B'] = $xl.WorksheetFunction.CountA($wb.Worksheets.Item('Stock').Range("B2:B$ancienStock"))
    $res['CountA_Sorties_A'] = $xl.WorksheetFunction.CountA($wb.Worksheets.Item('Sorties').Range("A2:A$BorneSorties"))
    return $res
}

function Remplacer([string]$s) {
    if ($null -eq $s) { return $s }
    $s = $s.Replace('$2994', '$' + $BorneStock)
    $s = $s.Replace('$622', '$' + $BorneListes)
    $s = $s.Replace('$615', '$' + $BorneListes)
    return $s
}

try {
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Cible) | Out-Null
    $shaAvant = (Get-FileHash -Algorithm SHA256 -LiteralPath $Source).Hash
    if (Test-Path -LiteralPath $Cible) { Remove-Item -LiteralPath $Cible -Force }
    Copy-Item -LiteralPath $Source -Destination $Cible
    $jr['shaSourceAvant'] = $shaAvant

    $xl = New-Object -ComObject Excel.Application
    $xl.Visible = $false
    $xl.DisplayAlerts = $false
    $xl.AutomationSecurity = 3
    $wb = $xl.Workbooks.Open($Cible)
    $jr['versionExcel'] = $xl.Version
    $jr['avant'] = Comptes $wb $xl

    $noms = @()
    foreach ($n in $wb.Names) { $noms += [ordered]@{ nom = $n.Name; refersTo = $n.RefersTo } }
    $jr['nomsDefinis'] = $noms

    # d. Redimensionner le tableau
    $ws = $wb.Worksheets.Item('Stock')
    $ws.ListObjects.Item('TabStock').Resize($ws.Range("A1:R$BorneStock"))

    # e. Prolonger la ligne modèle libre 2994
    $ws.Range("A${ancienStock}:R${ancienStock}").Copy($ws.Range("A$($ancienStock + 1):R$BorneStock")) | Out-Null
    $saisie = @('B', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'L', 'M', 'N', 'O', 'P')
    foreach ($c in $saisie) {
        $n = $xl.WorksheetFunction.CountA($ws.Range("${c}$($ancienStock + 1):${c}$BorneStock"))
        if ($n -ne 0) { $erreurs.Add("Colonne de saisie $c non vide dans les lignes ajoutées ($n)"); $code = 1 }
    }

    # f. Plages fixes dans les formules
    $remplacements = [ordered]@{}
    foreach ($f in $wb.Worksheets) {
        $avantF = 0
        try { $sc = $f.UsedRange.SpecialCells(-4123) } catch { $sc = $null }
        if ($sc) { $avantF = $sc.Count }
        # Toute la feuille : les formules ne contiennent ces motifs que dans les plages fixes à réécrire.
        foreach ($motif in @(@('$2994', ('$' + $BorneStock)), @('$622', ('$' + $BorneListes)), @('$615', ('$' + $BorneListes)))) {
            [void]$f.Cells.Replace($motif[0], $motif[1], 2, 1, $true, $manquant, $manquant, $manquant)
        }
        $remplacements[$f.Name] = $avantF
    }
    $jr['cellulesAvecFormulesParFeuille'] = $remplacements
    $jr['echantillonFormules'] = [ordered]@{ A2 = $ws.Range('A2').Formula; A3994 = $ws.Range('A3994').Formula; A2994 = $ws.Range('A2994').Formula }

    # g. Validations : seules celles dont la formule cite une borne à réécrire
    $valid = @()
    foreach ($nomF in @('Stock', 'Sorties')) {
        $f = $wb.Worksheets.Item($nomF)
        $derniere = if ($nomF -eq 'Stock') { $BorneStock } else { $BorneSorties }
        $nbCol = if ($nomF -eq 'Stock') { 18 } else { 7 }
        $f.Activate()
        for ($i = 1; $i -le $nbCol; $i++) {
            $lettre = ($f.Cells.Item(1, $i).Address($false, $false)) -replace '[0-9]', ''
            $cellule = $f.Range("${lettre}2")
            $v = $null
            try { $t = $cellule.Validation.Type; $v = $cellule.Validation } catch { continue }
            if (($null -eq $v) -or ($null -eq $t)) { continue }
            $info = [ordered]@{ feuille = $nomF; colonne = $lettre; type = $t }
            $f1 = $null; $f2 = $null
            try { $f1 = $v.Formula1 } catch { }
            try { $f2 = $v.Formula2 } catch { }
            $info['avant1'] = $f1; $info['avant2'] = $f2
            $n1 = Remplacer $f1
            $n2 = Remplacer $f2
            $info['apres1'] = $n1; $info['apres2'] = $n2
            if (($n1 -ne $f1) -or ($n2 -ne $f2)) {
                $alerte = $v.AlertStyle; $op = $null
                try { $op = $v.Operator } catch { }
                $ib = $v.IgnoreBlank; $dd = $v.InCellDropdown; $se = $v.ShowError; $si = $v.ShowInput
                $et = $v.ErrorTitle; $em = $v.ErrorMessage; $it = $v.InputTitle; $im = $v.InputMessage
                $plage = $f.Range("${lettre}2:${lettre}$derniere")
                $f.Range("${lettre}2").Select() | Out-Null
                $plage.Validation.Delete()
                if ($null -ne $op -and $t -ne 3 -and $t -ne 7) {
                    $plage.Validation.Add($t, $alerte, $op, $n1, $(if ($n2) { $n2 } else { $manquant })) | Out-Null
                } else {
                    $plage.Validation.Add($t, $alerte, 1, $n1, $manquant) | Out-Null
                }
                $nv = $plage.Validation
                $nv.IgnoreBlank = $ib; $nv.InCellDropdown = $dd; $nv.ShowError = $se; $nv.ShowInput = $si
                $nv.ErrorTitle = $et; $nv.ErrorMessage = $em; $nv.InputTitle = $it; $nv.InputMessage = $im
                $info['reecrite'] = $true
            } else {
                $info['reecrite'] = $false
            }
            $valid += $info
        }
    }
    $jr['validations'] = $valid

    # h. Calcul complet et enregistrement
    $xl.CalculateFull()
    $wb.Save()

    # i. Comptes après et contrôles de la dernière ligne
    $ws = $wb.Worksheets.Item('Stock')
    $ctl = [ordered]@{}
    foreach ($c in @('A', 'C', 'K', 'Q', 'R')) { $ctl["HasFormula_$c"] = [bool]$ws.Range("${c}$BorneStock").HasFormula }
    $ctl['ValidationD_Type'] = $ws.Range("D$BorneStock").Validation.Type
    $ctl['FormatConditionsLigne'] = $ws.Range("A${BorneStock}:R$BorneStock").FormatConditions.Count
    $jr['controles'] = $ctl
    foreach ($c in @('A', 'C', 'K', 'Q', 'R')) { if (-not $ctl["HasFormula_$c"]) { $erreurs.Add("Pas de formule en $c$BorneStock"); $code = 1 } }
    if ($ctl['ValidationD_Type'] -ne 3) { $erreurs.Add('Validation de D incorrecte sur la dernière ligne'); $code = 1 }
    if ($ctl['FormatConditionsLigne'] -lt 1) { $erreurs.Add('Aucune mise en forme conditionnelle sur la dernière ligne'); $code = 1 }
    $apres = Comptes $wb $xl
    $jr['apres'] = $apres
}
catch {
    $erreurs.Add("EXCEPTION : $($_.Exception.Message) @ $($_.InvocationInfo.ScriptLineNumber)")
    $code = 1
}
finally {
    if ($wb -ne $null) {
        try { $wb.Close($false) } catch { }
        [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($wb)
    }
    if ($xl -ne $null) {
        try { $xl.Quit() } catch { }
        [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($xl)
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
    try {
        $shaApres = (Get-FileHash -Algorithm SHA256 -LiteralPath $Source).Hash
        $jr['shaSourceApres'] = $shaApres
        if ($shaApres -ne $jr['shaSourceAvant']) { $erreurs.Add('La source a changé'); $code = 1 }
    } catch { }
    $jr['erreurs'] = $erreurs
    $jr['code'] = $code
    $json = $jr | ConvertTo-Json -Depth 8
    [System.IO.File]::WriteAllText($Journal, $json, (New-Object System.Text.UTF8Encoding $false))
}
exit $code

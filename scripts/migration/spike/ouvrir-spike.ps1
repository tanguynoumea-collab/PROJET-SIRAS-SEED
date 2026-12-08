# Spike 05-01 : ouvre spike-v2-fullcalc.xlsx (fullCalcOnLoad) dans une instance Excel propre, chronometre l'ouverture
# avec recalcul complet et releve les comptes (tableaux, noms, validations, CF, erreurs). Aucune sauvegarde.
# Fichier a enregistrer en UTF-8 avec BOM. Plafond bloquant : ouverture < 30 s (code 1 sinon).
param(
    [string]$Classeur = 'donnees\migration\spike\spike-v2-fullcalc.xlsx',
    [string]$Journal = 'donnees\migration\spike\ouverture-spike.json',
    [int]$PlafondMs = 30000
)
$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))
function Resoudre([string]$p) { if ([System.IO.Path]::IsPathRooted($p)) { $p } else { Join-Path $racine $p } }
$Classeur = Resoudre $Classeur
$Journal = Resoudre $Journal

function Liberer($o) {
    if ($null -ne $o) { try { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($o) } catch { } }
}

$jr = [ordered]@{ classeur = $Classeur }
$erreurs = New-Object System.Collections.Generic.List[string]
$xl = $null
$wb = $null
$code = 0

try {
    $jr['pidExcelAvant'] = @(Get-Process -Name EXCEL -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $xl = New-Object -ComObject Excel.Application
    $xl.Visible = $false
    $xl.DisplayAlerts = $false
    $xl.AutomationSecurity = 3
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $wb = $xl.Workbooks.Open($Classeur)
    $sw.Stop()
    $jr['dureeOuvertureMs'] = [int]$sw.ElapsedMilliseconds
    $jr['calculation'] = $xl.Calculation
    $jr['calculationState'] = $xl.CalculationState

    # Tableaux
    $tabs = [ordered]@{}
    $nbTab = 0
    foreach ($f in $wb.Worksheets) {
        foreach ($lo in $f.ListObjects) { $tabs[$lo.Name] = $lo.Range.Address($false, $false); $nbTab++ }
    }
    $jr['tableaux'] = $tabs
    $jr['nbTableaux'] = $nbTab

    # Noms (hors noms internes)
    $nbNoms = 0
    $noms = @()
    foreach ($n in $wb.Names) { if ($n.Name -notlike '_xl*') { $nbNoms++; $noms += $n.Name } }
    $jr['noms'] = $noms
    $jr['nbNoms'] = $nbNoms

    # Validations par colonne validee
    $nbValid = 0
    $valids = [ordered]@{}
    $cibles = @(@('Mouvements', 'TabMouvements', 'Type de mouvement'), @('Mouvements', 'TabMouvements', 'Porte sur'), @('Stock', 'TabStock', 'Clôture'))
    foreach ($c in $cibles) {
        $lo = $wb.Worksheets.Item($c[0]).ListObjects.Item($c[1])
        $rg = $lo.ListColumns.Item($c[2]).DataBodyRange
        try { $t = $rg.Validation.Type; $valids[$c[2]] = @{ type = $t; formule = $rg.Validation.Formula1 }; if ($t -eq 3) { $nbValid++ } } catch { $valids[$c[2]] = 'aucune' }
        Liberer $rg; Liberer $lo
    }
    $jr['validations'] = $valids
    $jr['nbValidations'] = $nbValid

    # CF sur Statut
    $loS = $wb.Worksheets.Item('Stock').ListObjects.Item('TabStock')
    $rgSt = $loS.ListColumns.Item('Statut').DataBodyRange
    $jr['nbFormatConditionsStatut'] = $rgSt.FormatConditions.Count
    Liberer $rgSt

    # Erreurs dans les colonnes calculees
    $nbErr = 0
    foreach ($nom in @('Restant trié (g)', 'Statut', 'Dernier comptage', 'Graines par gramme', 'Graines disponibles')) {
        $rg = $loS.ListColumns.Item($nom).DataBodyRange
        try { $err = $rg.SpecialCells(-4123, 16); $nbErr += $err.Count; Liberer $err } catch { }
        Liberer $rg
    }
    $jr['nbCellulesErreur'] = $nbErr
    $jr['plafondMs'] = $PlafondMs
    if ($jr['dureeOuvertureMs'] -gt $PlafondMs) { $erreurs.Add("Ouverture $($jr['dureeOuvertureMs']) ms > plafond $PlafondMs ms"); $code = 1 }
    Liberer $loS
} catch {
    $erreurs.Add($_.Exception.Message + ' | ' + $_.InvocationInfo.PositionMessage)
    $code = 1
} finally {
    if ($null -ne $wb) { try { $wb.Close($false) } catch { } }
    if ($null -ne $xl) { try { $xl.Quit() } catch { } }
    Liberer $wb; Liberer $xl
    [GC]::Collect(); [GC]::WaitForPendingFinalizers(); [GC]::Collect()
    $jr['pidExcelApres'] = @(Get-Process -Name EXCEL -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $jr['erreurs'] = $erreurs
    $txt = $jr | ConvertTo-Json -Depth 6
    [IO.File]::WriteAllText($Journal, $txt, (New-Object Text.UTF8Encoding $false))
}
exit $code

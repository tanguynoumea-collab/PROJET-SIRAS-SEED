# Ouvre le mini-classeur en lecture seule par COM Excel et journalise les tableaux (ListObjects).
# Sortie : tests\fixtures\verifier-mini-com.log ; code 1 si TabStock ou TabSorties manque.
$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$classeur = Join-Path $racine 'tests\fixtures\mini-classeur.xlsx'
$journal = Join-Path $racine 'tests\fixtures\verifier-mini-com.log'

$lignes = New-Object System.Collections.Generic.List[string]
$trouves = @{}
$excel = $null
$wb = $null
$code = 0
try {
    $excel = New-Object -ComObject Excel.Application
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $wb = $excel.Workbooks.Open($classeur, 0, $true)
    foreach ($feuille in $wb.Worksheets) {
        $nb = $feuille.ListObjects.Count
        $lignes.Add("Feuille '$($feuille.Name)' : $nb ListObject(s)")
        foreach ($lo in $feuille.ListObjects) {
            $adresse = $lo.Range.Address($false, $false)
            $lignes.Add("  - $($lo.Name) : $adresse")
            $trouves[$lo.Name] = $adresse
        }
    }
    foreach ($attendu in @('TabStock', 'TabSorties')) {
        if (-not $trouves.ContainsKey($attendu)) {
            $lignes.Add("ERREUR : tableau $attendu absent")
            $code = 1
        }
    }
}
catch {
    $lignes.Add("ERREUR : $($_.Exception.Message)")
    $code = 1
}
finally {
    if ($wb -ne $null) {
        try { $wb.Close($false) } catch { }
        [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($wb)
    }
    if ($excel -ne $null) {
        try { $excel.Quit() } catch { }
        [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel)
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
    [System.IO.File]::WriteAllText($journal, ($lignes -join "`r`n") + "`r`n", (New-Object System.Text.UTF8Encoding $false))
}
exit $code

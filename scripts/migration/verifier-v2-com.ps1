# Porte COM du classeur v2 (plan 05-07) : structure intacte apres reouverture par Excel, aucune erreur apres recalcul.
# Proxy automatique de "aucune reparation" : la recette visuelle reste humaine (MIGR-04, plan 05-08).
# Instance Excel propre au script, jamais attachee a une instance existante. Fichier en UTF-8 avec BOM.
# Codes de sortie : 0 aucun ecart, 1 au moins un ecart ou exception.
param(
    [Parameter(Mandatory = $true)][string]$Classeur,
    [Parameter(Mandatory = $true)][string]$Plan,
    [Parameter(Mandatory = $true)][string]$Journal
)
$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
function Resoudre([string]$chemin) { if ([System.IO.Path]::IsPathRooted($chemin)) { $chemin } else { Join-Path $racine $chemin } }
. (Join-Path $PSScriptRoot 'localisation.ps1')
$Classeur = Resoudre $Classeur
$Plan = Resoudre $Plan
$Journal = Resoudre $Journal

$ecarts = New-Object System.Collections.ArrayList
$controles = 0
$jr = [ordered]@{}
$excel = $null
$wb = $null
$code = 0
$manquant = [Type]::Missing

function Ecart([string]$message) { [void]$script:ecarts.Add($message) }
function Liberer($objet) {
    if ($null -ne $objet) { try { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($objet) } catch { } }
}
function Normaliser([string]$formule) { return ($formule -replace "[' ]", '') }

try {
    $donnees = Lire-Plan $Plan
    $spec = $donnees['spec']
    $tablesPlan = $donnees['tables']
    $jr['classeur'] = $Classeur
    $jr['pidExcelAvant'] = @(Get-Process -Name EXCEL -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })

    $excel = New-Object -ComObject Excel.Application
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $excel.AutomationSecurity = 3
    $jr['versionExcel'] = $excel.Version

    $chrono = [Diagnostics.Stopwatch]::StartNew()
    $wb = $excel.Workbooks.Open($Classeur, 0, $true)
    $jr['dureeOuvertureMs'] = [int]$chrono.ElapsedMilliseconds

    # --- Tableaux, plages, listes de validation, mises en forme conditionnelles ---
    $tableaux = @{}
    foreach ($tableSpec in $spec['tables']) {
        $nomTable = [string]$tableSpec['nom']
        $nomFeuille = [string]$tableSpec['feuille']
        $controles++
        $ws = $null
        try { $ws = $wb.Worksheets.Item($nomFeuille) } catch { Ecart ('feuille ' + $nomFeuille + ' absente') ; continue }
        $lo = $null
        try { $lo = $ws.ListObjects.Item($nomTable) } catch { Ecart ('tableau ' + $nomTable + ' absent de la feuille ' + $nomFeuille); continue }
        $tableaux[$nomTable] = $lo

        $colonnes = @($tableSpec['colonnes'])
        $ancre = $ws.Range([string]$tableSpec['ancre'])
        $colDepart = [int]$ancre.Column
        $ligneEntete = [int]$ancre.Row
        $derniere = $ligneEntete + [int]$tablesPlan[$nomTable]['preformatees']
        $attendue = $ws.Range($ws.Cells.Item($ligneEntete, $colDepart), $ws.Cells.Item($derniere, $colDepart + $colonnes.Count - 1)).Address($false, $false)
        $obtenue = $lo.Range.Address($false, $false)
        $controles++
        if ($attendue -ne $obtenue) { Ecart ($nomTable + ' : plage ' + $obtenue + ' au lieu de ' + $attendue) }

        foreach ($colonne in $colonnes) {
            if (-not $colonne.ContainsKey('liste')) { continue }
            $controles++
            $formule = $null
            try { $formule = [string]$lo.ListColumns.Item([string]$colonne['entete']).DataBodyRange.Validation.Formula1 } catch { $formule = $null }
            $attendueV = '=' + [string]$colonne['liste']
            if ($formule -ne $attendueV) { Ecart ($nomTable + '[' + $colonne['entete'] + '] : validation « ' + $formule + ' » au lieu de « ' + $attendueV + ' »') }
        }

        $regles = @($tableSpec['couleurs'])
        if ($regles.Count -gt 0) {
            $entetesCouleur = @($regles | ForEach-Object { [string]$_['entete'] } | Select-Object -Unique)
            foreach ($e in $entetesCouleur) {
                $controles++
                $attendu = @($regles | Where-Object { [string]$_['entete'] -eq $e }).Count
                $nb = [int]$lo.ListColumns.Item($e).DataBodyRange.FormatConditions.Count
                if ($nb -lt $attendu) { Ecart ($nomTable + '[' + $e + '] : ' + $nb + ' mise(s) en forme conditionnelle(s), ' + $attendu + ' attendue(s)') }
            }
        }
    }

    # --- Noms definis ---
    foreach ($nomSpec in $spec['noms']) {
        $controles++
        $nom = [string]$nomSpec['nom']
        $refersTo = $null
        try { $refersTo = [string]$wb.Names.Item($nom).RefersTo } catch { Ecart ('nom ' + $nom + ' absent'); continue }
        if ((Normaliser $refersTo) -ne (Normaliser ([string]$nomSpec['refersTo']))) {
            Ecart ('nom ' + $nom + ' : ' + $refersTo + ' au lieu de ' + [string]$nomSpec['refersTo'])
        }
    }

    # --- Recalcul complet puis cellules en erreur dans les colonnes calculees ---
    $chrono.Restart()
    $excel.CalculateFull()
    $jr['dureeCalculMs'] = [int]$chrono.ElapsedMilliseconds
    $erreursCalcul = 0
    foreach ($tableSpec in $spec['tables']) {
        $nomTable = [string]$tableSpec['nom']
        if (-not $tableaux.ContainsKey($nomTable)) { continue }
        foreach ($colonne in $tableSpec['colonnes']) {
            if ($colonne['role'] -ne 'calculee') { continue }
            $controles++
            $nbErreurs = 0
            try {
                $plage = $tableaux[$nomTable].ListColumns.Item([string]$colonne['entete']).DataBodyRange
                $erreurs = $plage.SpecialCells(-4123, 16)
                $nbErreurs = [int]$erreurs.Count
            } catch { $nbErreurs = 0 }
            if ($nbErreurs -gt 0) {
                $erreursCalcul += $nbErreurs
                Ecart ($nomTable + '[' + $colonne['entete'] + '] : ' + $nbErreurs + ' cellule(s) en erreur apres recalcul')
            }
        }
    }
    $jr['cellulesEnErreur'] = $erreursCalcul
} catch {
    Ecart ('exception : ' + $_.Exception.Message)
    $code = 1
} finally {
    if ($null -ne $wb) { try { $wb.Close($false) } catch { } }
    if ($null -ne $excel) { try { $excel.Quit() } catch { } }
    Liberer $wb
    Liberer $excel
    [GC]::Collect(); [GC]::WaitForPendingFinalizers(); [GC]::Collect()
    if ($ecarts.Count -gt 0) { $code = 1 }
    $jr['pidExcelApres'] = @(Get-Process -Name EXCEL -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $jr['controles'] = $controles
    $jr['ecarts'] = $ecarts
    $jr['codeSortie'] = $code
    Ecrire-Journal $jr $Journal
}
foreach ($e in $ecarts) { [Console]::Error.WriteLine('Ecart : ' + $e) }
Write-Output ('Porte COM : ' + $controles + ' controles, ' + $ecarts.Count + ' ecart(s).')
exit $code

# Constructeur COM du classeur v2 (plan 05-06) : tout vient du plan JSON (specification + donnees).
# Instance Excel propre au script (jamais attachee a une instance existante). Fichier en UTF-8 avec BOM.
# Codes de sortie : 0 succes, 1 exception, 2 refus (message en francais).
param(
    [Parameter(Mandatory = $true)][string]$Plan,
    [Parameter(Mandatory = $true)][string]$Sortie,
    [Parameter(Mandatory = $true)][string]$Journal,
    [switch]$Ecraser
)
$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
function Resoudre([string]$chemin) { if ([System.IO.Path]::IsPathRooted($chemin)) { $chemin } else { Join-Path $racine $chemin } }
. (Join-Path $PSScriptRoot 'localisation.ps1')
$Plan = Resoudre $Plan
$Sortie = Resoudre $Sortie
$Journal = Resoudre $Journal
$manquant = [Type]::Missing

function Refuser([string]$message) {
    [Console]::Error.WriteLine('Refus : ' + $message)
    exit 2
}

if (-not (Test-Path -LiteralPath $Plan)) { Refuser ('plan introuvable : ' + $Plan) }
if ((Test-Path -LiteralPath $Sortie) -and (-not $Ecraser)) { Refuser ('le fichier de sortie existe deja (utiliser -Ecraser) : ' + $Sortie) }
$donnees = Lire-Plan $Plan
if ($donnees['format'] -ne 'siras-plan-v2') { Refuser 'le plan n''a pas le format siras-plan-v2.' }
$spec = $donnees['spec']
$tablesPlan = $donnees['tables']
foreach ($tableSpec in $spec['tables']) {
    $nomTable = $tableSpec['nom']
    if (-not $tablesPlan.ContainsKey($nomTable)) { Refuser ('le tableau ' + $nomTable + ' de la specification est absent du plan.') }
    $dt = $tablesPlan[$nomTable]
    if ([int]$dt['preformatees'] -lt [int]$dt['lignes']) { Refuser ('le tableau ' + $nomTable + ' a moins de lignes preformatees que de lignes.') }
}

$jr = [ordered]@{}
$durees = [ordered]@{}
$resumeTables = New-Object System.Collections.ArrayList
$erreurs = New-Object System.Collections.ArrayList
$liberables = New-Object System.Collections.ArrayList
$excel = $null
$classeur = $null
$code = 0

function Garder($objet) { [void]$script:liberables.Add($objet); return $objet }
function Liberer($objet) {
    if ($null -ne $objet) { try { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($objet) } catch { } }
}
# Value2 toujours par tableau 2D : l'adaptateur PowerShell fige le type de la propriete au premier appel.
function PoserValeur($plage, $valeur) {
    if ($valeur -is [System.Array] -and $valeur.Rank -eq 2) { $plage.Value2 = $valeur; return }
    $tab = New-Object 'object[,]' 1, 1
    $tab[0, 0] = $valeur
    $plage.Value2 = $tab
}
$chrono = [Diagnostics.Stopwatch]::StartNew()
function Marquer([string]$cle) {
    $script:durees[$cle] = [int]$script:chrono.ElapsedMilliseconds
    $script:chrono.Restart()
}

try {
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Sortie) | Out-Null
    $jr['pidExcelAvant'] = @(Get-Process -Name EXCEL -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $jr['plan'] = $Plan
    $jr['planSha256'] = (Get-FileHash -LiteralPath $Plan -Algorithm SHA256).Hash.ToLower()

    $excel = New-Object -ComObject Excel.Application
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $excel.ScreenUpdating = $false
    $excel.AutomationSecurity = 3
    $jr['versionExcel'] = $excel.Version
    $classeur = $excel.Workbooks.Add()
    $excel.Calculation = -4135

    # --- Feuilles ---
    $nomsFeuilles = @($spec['feuilles'] | ForEach-Object { [string]$_ })
    $feuilles = @{}
    $premiere = $classeur.Worksheets.Item(1)
    $premiere.Name = $nomsFeuilles[0]
    $feuilles[$nomsFeuilles[0]] = $premiere
    for ($i = 1; $i -lt $nomsFeuilles.Count; $i++) {
        $nouvelle = $classeur.Worksheets.Add($manquant, $classeur.Worksheets.Item($classeur.Worksheets.Count))
        $nouvelle.Name = $nomsFeuilles[$i]
        $feuilles[$nomsFeuilles[$i]] = $nouvelle
    }
    for ($i = $classeur.Worksheets.Count; $i -ge 1; $i--) {
        $feuille = $classeur.Worksheets.Item($i)
        if ($nomsFeuilles -notcontains $feuille.Name) { $feuille.Delete() }
    }
    Marquer 'feuilles'

    # --- Passe 1 : en-tetes, formats, donnees, tableaux ---
    $tableaux = @{}
    foreach ($tableSpec in $spec['tables']) {
        $nomTable = [string]$tableSpec['nom']
        $ws = $feuilles[[string]$tableSpec['feuille']]
        $dt = $tablesPlan[$nomTable]
        $nbLignes = [int]$dt['lignes']
        $nbPre = [int]$dt['preformatees']
        $colonnes = @($tableSpec['colonnes'])
        $nbCol = $colonnes.Count
        $ancre = $ws.Range([string]$tableSpec['ancre'])
        $colDepart = [int]$ancre.Column
        $ligneEntete = [int]$ancre.Row
        $premiereData = $ligneEntete + 1
        $derniereData = $ligneEntete + $nbPre

        $entetes = New-Object 'object[,]' 1, $nbCol
        for ($c = 0; $c -lt $nbCol; $c++) { $entetes[0, $c] = [string]$colonnes[$c]['entete'] }
        PoserValeur $ws.Range($ws.Cells.Item($ligneEntete, $colDepart), $ws.Cells.Item($ligneEntete, $colDepart + $nbCol - 1)) $entetes

        for ($c = 0; $c -lt $nbCol; $c++) {
            $plageCol = $ws.Range($ws.Cells.Item($premiereData, $colDepart + $c), $ws.Cells.Item($derniereData, $colDepart + $c))
            # Une colonne calculee de format texte reste en General : le format @ ferait stocker la formule comme du texte.
            if (($colonnes[$c]['role'] -eq 'calculee') -and ($colonnes[$c]['format'] -eq 'texte')) {
                # format General par defaut : rien a poser
            } else {
                $plageCol.NumberFormat = (Get-FormatExcel $excel ([string]$colonnes[$c]['format']))
            }
            $ws.Columns.Item($colDepart + $c).ColumnWidth = [double]$colonnes[$c]['largeur']
            Liberer $plageCol
        }

        if ($nbLignes -gt 0) {
            $saisie = @($colonnes | Where-Object { $_['role'] -eq 'saisie' })
            $nbSaisie = $saisie.Count
            for ($c = 0; $c -lt $nbSaisie; $c++) {
                if ($colonnes[$c]['role'] -ne 'saisie') { throw ('Colonnes de saisie non contigues en tete dans ' + $nomTable) }
            }
            $bloc = New-Object 'object[,]' $nbLignes, $nbSaisie
            for ($c = 0; $c -lt $nbSaisie; $c++) {
                $valeurs = $dt['colonnes'][[string]$saisie[$c]['entete']]
                $estTexte = ([string]$saisie[$c]['format'] -eq 'texte')
                for ($r = 0; $r -lt $nbLignes; $r++) {
                    $v = $valeurs[$r]
                    if ($null -eq $v) { continue }
                    if ($estTexte) { $bloc[$r, $c] = [string]$v } else { $bloc[$r, $c] = [double]$v }
                }
            }
            PoserValeur $ws.Range($ws.Cells.Item($premiereData, $colDepart), $ws.Cells.Item($derniereData - $nbPre + $nbLignes, $colDepart + $nbSaisie - 1)) $bloc
        }

        $plageTable = $ws.Range($ws.Cells.Item($ligneEntete, $colDepart), $ws.Cells.Item($derniereData, $colDepart + $nbCol - 1))
        $tableau = $ws.ListObjects.Add(1, $plageTable, $null, 1)
        $tableau.Name = $nomTable
        $tableaux[$nomTable] = $tableau
        Liberer $plageTable
        Liberer $ancre
    }
    Marquer 'passe1Tableaux'

    # --- Passe 2 : colonnes calculees ---
    foreach ($tableSpec in $spec['tables']) {
        $tableau = $tableaux[[string]$tableSpec['nom']]
        foreach ($colonne in $tableSpec['colonnes']) {
            if ($colonne['role'] -ne 'calculee') { continue }
            $tableau.ListColumns.Item([string]$colonne['entete']).DataBodyRange.Formula = [string]$colonne['formule']
        }
    }
    Marquer 'passe2Formules'

    # --- Passe 3 : noms definis ---
    $feuilleJetable = $classeur.Worksheets.Add($manquant, $classeur.Worksheets.Item($classeur.Worksheets.Count))
    $feuilleJetable.Name = 'Jetable_noms'
    $celluleJetable = $feuilleJetable.Range('A1')
    try { $classeur.Names.Item('_xlfn.SINGLE').Delete() } catch { }
    foreach ($nomSpec in $spec['noms']) {
        $nom = [string]$nomSpec['nom']
        $refersTo = [string]$nomSpec['refersTo']
        Assert-NomNeutre $refersTo
        if (Test-NomDynamique $refersTo) {
            $celluleJetable.Formula = $refersTo
            $local = $celluleJetable.FormulaLocal
            $celluleJetable.ClearContents() | Out-Null
            [void]$classeur.Names.Add($nom, $manquant, $true, $manquant, $manquant, $manquant, $manquant, $local)
        } else {
            [void]$classeur.Names.Add($nom, $refersTo)
        }
    }
    Liberer $celluleJetable
    $feuilleJetable.Delete()
    Liberer $feuilleJetable
    $nomsRelus = New-Object System.Collections.ArrayList
    foreach ($nm in $classeur.Names) { [void]$nomsRelus.Add([ordered]@{ nom = $nm.Name; refersTo = $nm.RefersTo }) }
    $jr['noms'] = $nomsRelus
    Marquer 'passe3Noms'

    # --- Passe 4 : validations sur la plage entiere de la colonne ---
    $nbValidations = 0
    foreach ($tableSpec in $spec['tables']) {
        $tableau = $tableaux[[string]$tableSpec['nom']]
        foreach ($colonne in $tableSpec['colonnes']) {
            if (-not $colonne.ContainsKey('liste')) { continue }
            $nomListe = [string]$colonne['liste']
            Assert-ListeNeutre $nomListe
            $styleAlerte = 3
            if ($colonne['alerte'] -eq 'arret') { $styleAlerte = 1 }
            $plageValid = $tableau.ListColumns.Item([string]$colonne['entete']).DataBodyRange
            $validation = $plageValid.Validation
            $validation.Delete()
            [void]$validation.Add(3, $styleAlerte, 1, ('=' + $nomListe))
            $validation.IgnoreBlank = $true
            $nbValidations++
            Liberer $validation
            Liberer $plageValid
        }
    }
    $jr['validationsPosees'] = $nbValidations
    Marquer 'passe4Validations'

    # --- Passe 5 : mises en forme conditionnelles ---
    $nbRegles = 0
    foreach ($tableSpec in $spec['tables']) {
        $tableau = $tableaux[[string]$tableSpec['nom']]
        foreach ($regle in $tableSpec['couleurs']) {
            Assert-ValeurNeutre ([string]$regle['egal'])
            $plageCf = $tableau.ListColumns.Item([string]$regle['entete']).DataBodyRange
            $condition = $plageCf.FormatConditions.Add(1, 3, ('="' + [string]$regle['egal'] + '"'))
            $condition.Interior.Color = [int]$regle['couleur']
            $nbRegles++
            Liberer $condition
            Liberer $plageCf
        }
    }
    $jr['reglesCouleur'] = $nbRegles
    Marquer 'passe5MisesEnForme'

    # --- Onglet Instructions ---
    $wsInstr = $feuilles[$nomsFeuilles[0]]
    $lignesInstr = @($donnees['instructions'])
    $nbInstr = $lignesInstr.Count
    $plageInstr = $wsInstr.Range($wsInstr.Cells.Item(1, 1), $wsInstr.Cells.Item($nbInstr, 1))
    $plageInstr.NumberFormat = (Get-FormatExcel $excel 'texte')
    $tabInstr = New-Object 'object[,]' $nbInstr, 1
    for ($i = 0; $i -lt $nbInstr; $i++) { $tabInstr[$i, 0] = [string]$lignesInstr[$i] }
    PoserValeur $plageInstr $tabInstr
    $wsInstr.Range('A1').Font.Bold = $true
    $wsInstr.Columns.Item(1).ColumnWidth = 110
    $plageInstr.WrapText = $true
    Liberer $plageInstr
    Marquer 'instructions'

    # --- Calcul, resume des tableaux, enregistrement ---
    $excel.Calculation = -4105
    $excel.CalculateFull()
    foreach ($tableSpec in $spec['tables']) {
        $nomTable = [string]$tableSpec['nom']
        $tableau = $tableaux[$nomTable]
        $dt = $tablesPlan[$nomTable]
        [void]$resumeTables.Add([ordered]@{ nom = $nomTable; lignes = [int]$dt['lignes']; preformatees = [int]$dt['preformatees']; ref = $tableau.Range.Address($false, $false) })
    }
    Marquer 'calcul'
    $premiere.Activate()
    if (Test-Path -LiteralPath $Sortie) { Remove-Item -LiteralPath $Sortie -Force }
    $classeur.SaveAs($Sortie, 51)
    $jr['calculationApresSave'] = $excel.Calculation
    Marquer 'enregistrement'
} catch {
    [void]$erreurs.Add($_.Exception.Message + ' | ' + $_.InvocationInfo.PositionMessage)
    $code = 1
} finally {
    if ($null -ne $classeur) { try { $classeur.Close($false) } catch { } }
    if ($null -ne $excel) { try { $excel.Quit() } catch { } }
    foreach ($tableau in $tableaux.Values) { Liberer $tableau }
    foreach ($feuille in $feuilles.Values) { Liberer $feuille }
    Liberer $classeur
    Liberer $excel
    [GC]::Collect(); [GC]::WaitForPendingFinalizers(); [GC]::Collect()
    if ($code -ne 0 -and (Test-Path -LiteralPath $Sortie)) { try { Remove-Item -LiteralPath $Sortie -Force } catch { } }
    if ($code -eq 0 -and (Test-Path -LiteralPath $Sortie)) { $jr['sortieSha256'] = (Get-FileHash -LiteralPath $Sortie -Algorithm SHA256).Hash.ToLower(); $jr['sortieOctets'] = (Get-Item -LiteralPath $Sortie).Length }
    $jr['pidExcelApres'] = @(Get-Process -Name EXCEL -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $jr['tables'] = $resumeTables
    $jr['durees'] = $durees
    $jr['erreurs'] = $erreurs
    $jr['codeSortie'] = $code
    Ecrire-Journal $jr $Journal
}
exit $code

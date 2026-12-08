# Spike 05-01 : construit par COM Excel un mini-classeur v2 synthetique a l'echelle et journalise les mesures.
# Instance Excel propre au script (jamais attachee a une instance existante). Donnees 100 % synthetiques.
# Fichier a enregistrer en UTF-8 avec BOM (accents dans les formules et les libelles).
param(
    [string]$Plan = 'donnees\migration\spike\plan-spike.json',
    [string]$Sortie = 'donnees\migration\spike\spike-v2.xlsx',
    [string]$Journal = 'donnees\migration\spike\journal-spike.json'
)
$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))
function Resoudre([string]$p) { if ([System.IO.Path]::IsPathRooted($p)) { $p } else { Join-Path $racine $p } }
$Plan = Resoudre $Plan
$Sortie = Resoudre $Sortie
$Journal = Resoudre $Journal
$manquant = [Type]::Missing

$jr = [ordered]@{}
$durees = [ordered]@{}
$formats = [ordered]@{}
$erreurs = New-Object System.Collections.Generic.List[string]
$xl = $null
$wb = $null
$code = 0

function Chrono([scriptblock]$bloc) {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    & $bloc | Out-Null
    $sw.Stop()
    return [int]$sw.ElapsedMilliseconds
}

# Value2 toujours par tableau 2D : l'adaptateur PowerShell fige le type de la propriete au premier appel
# (une chaine posee d'abord fait refuser les tableaux ensuite : InvalidCast Object[,] -> String)
function PoserValeur($rg, $v) {
    if ($v -is [System.Array] -and $v.Rank -eq 2) { $rg.Value2 = $v; return }
    $a = New-Object 'object[,]' 1, 1
    $a[0, 0] = $v
    $rg.Value2 = $a
}

function Liberer($o) {
    if ($null -ne $o) { try { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($o) } catch { } }
}

# Tableau 2D object[,] a partir de colonnes ; $genres : 't' texte, 'n' nombre
function VersTableau($colonnes, [string[]]$genres, [int]$n) {
    $k = $colonnes.Count
    $arr = New-Object 'object[,]' $n, $k
    for ($c = 0; $c -lt $k; $c++) {
        $col = $colonnes[$c]
        $g = $genres[$c]
        for ($i = 0; $i -lt $n; $i++) {
            $v = $col[$i]
            if ($null -eq $v) { continue }
            if ($g -eq 't') { $arr[$i, $c] = [string]$v } else { $arr[$i, $c] = [double]$v }
        }
    }
    return , $arr
}

function EntetesVers($ws, [string[]]$noms) {
    $arr = New-Object 'object[,]' 1, $noms.Count
    for ($c = 0; $c -lt $noms.Count; $c++) { $arr[0, $c] = $noms[$c] }
    try { PoserValeur $ws.Range('A1').Resize(1, $noms.Count) $arr }
    catch { throw ('EntetesVers ' + $ws.Name + ' : ' + $_.Exception.GetType().FullName + ' ' + $_.Exception.Message + ' / arr=' + $arr.GetType().FullName + ' / ws=' + $ws.GetType().FullName) }
}

try {
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Sortie) | Out-Null
    $pidAvant = @(Get-Process -Name EXCEL -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $jr['pidExcelAvant'] = $pidAvant

    # --- Lecture du plan JSON, deux lecteurs chronometres ---
    $jr['tailleOctetsPlan'] = (Get-Item -LiteralPath $Plan).Length
    $texteBrut = $null
    $durees['jsonConvertFromJson'] = Chrono { $script:texteBrut = Get-Content -LiteralPath $Plan -Raw -Encoding UTF8 }
    $dureeLecture = $durees['jsonConvertFromJson']
    $pj = $null
    try {
        $durees['jsonConvertFromJson'] = $dureeLecture + (Chrono { $script:pj = $script:texteBrut | ConvertFrom-Json })
        $jr['convertFromJsonNbLots'] = @($pj.lots.Identifiant).Count
        $jr['convertFromJsonTypeDecimal'] = $pj.lots.'Masse brute (g)'[0].GetType().FullName
    } catch {
        $durees['jsonConvertFromJson'] = -1
        $jr['convertFromJsonErreur'] = $_.Exception.Message
    }
    $pj = $null
    Add-Type -AssemblyName System.Web.Extensions
    $js = New-Object System.Web.Script.Serialization.JavaScriptSerializer
    $js.MaxJsonLength = [int]::MaxValue
    $js.RecursionLimit = 100
    $p = $null
    $durees['jsonJavaScriptSerializer'] = Chrono { $script:p = $script:js.DeserializeObject($script:texteBrut) }
    $texteBrut = $null
    $jr['jssTypeDecimal'] = ($p['lots']['Masse brute (g)'] | Where-Object { $_ -is [ValueType] -and $_ -isnot [int] } | Select-Object -First 1).GetType().FullName
    $jr['jssTypeEntier'] = ($p['mouvements']['Date'] | Select-Object -First 1).GetType().FullName
    $jr['jssTypeCle'] = $p['lots'].GetType().FullName
    $dLots = $p['lots']; $dMouv = $p['mouvements']; $dTests = $p['tests']
    $cntL = $dLots['Identifiant'].Count; $cntM = $dMouv['Identifiant'].Count; $cntT = $dTests['Identifiant'].Count
    $jr['nbLots'] = $cntL; $jr['nbMouvements'] = $cntM; $jr['nbTests'] = $cntT

    # --- Instance propre ---
    $xl = New-Object -ComObject Excel.Application
    $xl.Visible = $false
    $xl.DisplayAlerts = $false
    $xl.ScreenUpdating = $false
    $xl.AutomationSecurity = 3
    $jr['versionExcel'] = $xl.Version
    $jr['international'] = [ordered]@{
        langueUI = $xl.LanguageSettings.LanguageID(2)
        decimale = $xl.International(3)
        separateurListe = $xl.International(5)
        jour = $xl.International(21); mois = $xl.International(20); annee = $xl.International(19)
    }
    $wb = $xl.Workbooks.Add()
    $xl.Calculation = -4135

    # --- Formats construits par code, essayes sur une cellule temoin ---
    $dec = $xl.International(3)
    $fmt = [ordered]@{
        texte = '@'
        entier = '0'
        decimal = '0' + $dec + '0##'
        date = ($xl.International(21) * 2) + '/' + ($xl.International(20) * 2) + '/' + ($xl.International(19) * 4)
        pourcentage = '0' + $dec + '0%'
    }
    $wsF = $wb.Worksheets.Item(1)
    $wsF.Name = 'Formats'
    $i = 1
    foreach ($cle in @($fmt.Keys)) {
        $cel = $wsF.Cells.Item($i, 1)
        $res = [ordered]@{ chaine = $fmt[$cle] }
        try {
            $cel.NumberFormat = $fmt[$cle]
            $res['accepte'] = $true
            $res['relu'] = $cel.NumberFormat
            $res['relu2'] = $cel.NumberFormatLocal
        } catch {
            $res['accepte'] = $false
            $res['erreur'] = $_.Exception.Message
            if ($cle -eq 'date') {
                try { $cel.NumberFormatLocal = 'jj/mm/aaaa'; $res['repliLocal'] = $cel.NumberFormat } catch { $res['repliErreur'] = $_.Exception.Message }
            }
        }
        $formats[$cle] = $res
        Liberer $cel
        $i++
    }
    $fmtTexte = $fmt['texte']; $fmtDec = $fmt['decimal']; $fmtDate = $fmt['date']; $fmtPct = $fmt['pourcentage']
    if (-not $formats['date']['accepte']) { $fmtDate = $null }
    function PoserDate($plage) { if ($null -ne $fmtDate) { $plage.NumberFormat = $fmtDate } else { $plage.NumberFormatLocal = 'jj/mm/aaaa' } }

    function NouvelleFeuille([string]$nom) {
        $f = $wb.Worksheets.Add($manquant, $wb.Worksheets.Item($wb.Worksheets.Count))
        $f.Name = $nom
        return $f
    }

    # --- Listes (tableaux sur plage exacte) ---
    $wsL = NouvelleFeuille 'Listes'
    $listes = @(
        @{ col = 1; tab = 'TabTypesMouvement'; ent = 'Type de mouvement'; val = @('sortie chantier', 'semis pépinière', 'vente', 'élimination', "ajustement d'inventaire", 'fusion sortie', 'fusion entrée') },
        @{ col = 3; tab = 'TabPorteSur'; ent = 'Porte sur'; val = @('trié', 'brut') },
        @{ col = 5; tab = 'TabClotures'; ent = 'Clôture'; val = @('Éliminé', 'Fusionné', 'Introuvable', 'Épuisé (historique)') }
    )
    foreach ($l in $listes) {
        PoserValeur $wsL.Cells.Item(1, $l.col) ([string]$l.ent)
        $r = 2
        foreach ($v in $l.val) { PoserValeur $wsL.Cells.Item($r, $l.col) ([string]$v); $r++ }
        $plage = $wsL.Range($wsL.Cells.Item(1, $l.col), $wsL.Cells.Item($l.val.Count + 1, $l.col))
        $lo = $wsL.ListObjects.Add(1, $plage, $null, 1)
        $lo.Name = $l.tab
        Liberer $lo; Liberer $plage
    }
    # Essai 1 (mesure) : nom sur colonne de tableau. Constat poste : refuse par COM (Names.Add) en toute forme.
    $nomsStruct = [ordered]@{}
    foreach ($l in $listes) {
        $essai = [ordered]@{}
        foreach ($forme in @(('=' + $l.tab + '[' + $l.ent + ']'), ('=' + $l.tab + '[[#Data],[' + $l.ent + ']]'))) {
            try { $nmT = $wb.Names.Add('Test_Struct', $forme); $essai[$forme] = 'accepte : ' + $nmT.RefersTo; $nmT.Delete() } catch { $essai[$forme] = 'refuse' }
        }
        $nomsStruct[$l.tab] = $essai
    }
    $jr['nomsStructures'] = $nomsStruct
    # Repli retenu (D-16) : plage dynamique INDEX/COUNTA, formule ecrite en anglais dans une cellule jetable,
    # relue par FormulaLocal puis passee en RefersToLocal (8e argument).
    $tmp = $wsL.Range('Z1')
    $nomsListes = @(@('Liste_TypesMouvement', 'A'), @('Liste_PorteSur', 'C'), @('Liste_Clotures', 'E'))
    foreach ($nl in $nomsListes) {
        $c = $nl[1]
        $tmp.Formula = '=Listes!$' + $c + '$2:INDEX(Listes!$' + $c + ':$' + $c + ',COUNTA(Listes!$' + $c + ':$' + $c + '))'
        $loc = $tmp.FormulaLocal
        $tmp.ClearContents() | Out-Null
        $wb.Names.Add($nl[0], $manquant, $true, $manquant, $manquant, $manquant, $manquant, $loc) | Out-Null
    }
    Liberer $tmp
    try { $wb.Names.Item('_xlfn.SINGLE').Delete(); $jr['nomSingleSupprime'] = $true } catch { }
    $wb.Names.Add('SIRAS_FORMAT', '="2"') | Out-Null
    $noms = @()
    foreach ($nm in $wb.Names) { $noms += [ordered]@{ nom = $nm.Name; refersTo = $nm.RefersTo } }
    $jr['noms'] = $noms
    $jr['evaluateRowsTypes'] = $xl.Evaluate('ROWS(Liste_TypesMouvement)')
    $jr['evaluateRowsPorte'] = $xl.Evaluate('ROWS(Liste_PorteSur)')
    $jr['evaluateRowsClotures'] = $xl.Evaluate('ROWS(Liste_Clotures)')

    # --- Mouvements ---
    $wsM = NouvelleFeuille 'Mouvements'
    EntetesVers $wsM @('Identifiant', 'Date', 'Type de mouvement', 'Porte sur', 'Masse (g)')
    $wsM.Range('A2:A10001').NumberFormat = $fmtTexte
    PoserDate $wsM.Range('B2:B10001')
    $wsM.Range('C2:D10001').NumberFormat = $fmtTexte
    $wsM.Range('E2:E10001').NumberFormat = $fmtDec
    $arr = VersTableau @($dMouv['Identifiant'], $dMouv['Date'], $dMouv['Type de mouvement'], $dMouv['Porte sur'], $dMouv['Masse (g)']) @('t', 'n', 't', 't', 'n') $cntM
    $durees['injectionMouvements'] = Chrono { PoserValeur $script:wsM.Range('A2').Resize($script:cntM, 5) $script:arr }
    $durees['listObjectMouvements'] = Chrono { $script:loM = $script:wsM.ListObjects.Add(1, $script:wsM.Range('A1:E10001'), $null, 1) }
    $loM.Name = 'TabMouvements'

    # --- Tests ---
    $wsT = NouvelleFeuille 'Tests'
    EntetesVers $wsT @('Identifiant', 'Date', 'Type', 'Graines par gramme', 'Taux de germination')
    $wsT.Range('A2:A5001').NumberFormat = $fmtTexte
    PoserDate $wsT.Range('B2:B5001')
    $wsT.Range('C2:C5001').NumberFormat = $fmtTexte
    $wsT.Range('D2:D5001').NumberFormat = $fmtDec
    $wsT.Range('E2:E5001').NumberFormat = $fmtPct
    $arr = VersTableau @($dTests['Identifiant'], $dTests['Date'], $dTests['Type'], $dTests['Graines par gramme'], $dTests['Taux de germination']) @('t', 'n', 't', 'n', 'n') $cntT
    $durees['injectionTests'] = Chrono { PoserValeur $script:wsT.Range('A2').Resize($script:cntT, 5) $script:arr }
    $durees['listObjectTests'] = Chrono { $script:loT = $script:wsT.ListObjects.Add(1, $script:wsT.Range('A1:E5001'), $null, 1) }
    $loT.Name = 'TabTests'

    # --- Stock ---
    $wsS = NouvelleFeuille 'Stock'
    $entS = @('Identifiant', 'Masse brute (g)', 'Masse triée (g)', 'Clôture', 'Clôture annulée', 'Remarques', 'Restant trié (g)', 'Statut', 'Dernier comptage', 'Graines par gramme', 'Graines disponibles')
    EntetesVers $wsS $entS
    $wsS.Range('A2:A5001').NumberFormat = $fmtTexte
    $wsS.Range('B2:C5001').NumberFormat = $fmtDec
    $wsS.Range('D2:D5001').NumberFormat = $fmtTexte
    PoserDate $wsS.Range('E2:E5001')
    $wsS.Range('F2:F5001').NumberFormat = $fmtTexte
    PoserDate $wsS.Range('I2:I5001')
    $arr = VersTableau @($dLots['Identifiant'], $dLots['Masse brute (g)'], $dLots['Masse triée (g)'], $dLots['Clôture'], $dLots['Clôture annulée'], $dLots['Remarques']) @('t', 'n', 'n', 't', 'n', 't') $cntL
    $durees['injectionStock'] = Chrono { PoserValeur $script:wsS.Range('A2').Resize($script:cntL, 6) $script:arr }
    $arr = $null
    $durees['listObjectStock'] = Chrono { $script:loS = $script:wsS.ListObjects.Add(1, $script:wsS.Range('A1:K5001'), $null, 1) }
    $loS.Name = 'TabStock'

    $formules = [ordered]@{
        'Restant trié (g)' = '=IF([@[Identifiant]]="","",IF([@[Masse triée (g)]]="","",ROUND([@[Masse triée (g)]]-SUMIFS(TabMouvements[Masse (g)],TabMouvements[Identifiant],[@[Identifiant]],TabMouvements[Porte sur],"trié"),3)))'
        'Statut' = '=IF([@[Identifiant]]="","",IF(AND([@[Clôture]]<>"",[@[Clôture annulée]]=""),[@[Clôture]],IF(AND([@[Masse triée (g)]]="",[@[Masse brute (g)]]=""),"Masse inconnue",IF([@[Masse triée (g)]]="","À trier",IF([@[Restant trié (g)]]<=0,"Épuisé","Disponible")))))'
        'Dernier comptage' = '=IF([@[Identifiant]]="","",IFERROR(AGGREGATE(14,6,TabTests[Date]/((TabTests[Identifiant]=[@[Identifiant]])*(TabTests[Type]="comptage")*(TabTests[Date]<>"")*(TabTests[Graines par gramme]<>"")),1),""))'
        'Graines par gramme' = '=IF([@[Identifiant]]="","",IFERROR(INDEX(TabTests[Graines par gramme],MATCH(1,INDEX((TabTests[Identifiant]=[@[Identifiant]])*(TabTests[Type]="comptage")*(TabTests[Graines par gramme]<>"")*(((TabTests[Date]=[@[Dernier comptage]])+([@[Dernier comptage]]=""))>0),0),0)),""))'
        'Graines disponibles' = '=IF(OR([@[Restant trié (g)]]="",[@[Graines par gramme]]=""),"",ROUND(MAX(0,[@[Restant trié (g)]])*[@[Graines par gramme]],0))'
    }
    $durees['formulesStock'] = Chrono {
        foreach ($nom in $script:formules.Keys) {
            $script:loS.ListColumns.Item($nom).DataBodyRange.Formula = $script:formules[$nom]
        }
    }
    # Pas d'espace dans l'en-tete GPG : relire une formule pour la preuve
    $jr['formuleRestantRelue'] = $loS.ListColumns.Item('Restant trié (g)').DataBodyRange.Cells.Item(1, 1).FormulaLocal

    # --- Validations sur la plage entiere de la colonne ---
    $valids = @(
        @{ lo = $loM; col = 'Type de mouvement'; nom = '=Liste_TypesMouvement' },
        @{ lo = $loM; col = 'Porte sur'; nom = '=Liste_PorteSur' },
        @{ lo = $loS; col = 'Clôture'; nom = '=Liste_Clotures' }
    )
    $nbValid = 0
    foreach ($v in $valids) {
        $rg = $v.lo.ListColumns.Item($v.col).DataBodyRange
        $rg.Validation.Delete()
        $rg.Validation.Add(3, 1, 1, $v.nom) | Out-Null
        $rg.Validation.IgnoreBlank = $true
        $nbValid++
        Liberer $rg
    }
    $jr['validationsPosees'] = $nbValid

    # --- Mises en forme conditionnelles sur Statut ---
    $rgSt = $loS.ListColumns.Item('Statut').DataBodyRange
    $cfs = @(@('Disponible', 13561798), @('À trier', 10284031), @('Épuisé', 14277081), @('Masse inconnue', 13551615))
    $lenCf = $null
    foreach ($cf in $cfs) {
        $fc = $rgSt.FormatConditions.Add(1, 3, '="' + $cf[0] + '"')
        $fc.Interior.Color = [int]$cf[1]
        if ($cf[0] -eq 'Épuisé') { $lenCf = [ordered]@{ formule1 = $fc.Formula1; longueurLitteral = ([string]'Épuisé').Length; longueurFormule1 = $fc.Formula1.Length } }
    }
    $jr['cfEpuise'] = $lenCf
    $jr['nbFormatConditionsStatut'] = $rgSt.FormatConditions.Count
    Liberer $rgSt

    # --- Sondes de texte et de types .NET ---
    $wsX = NouvelleFeuille 'Sondes'
    $nSond = $p['sondes'].Count
    $wsX.Range("A1:A$nSond").NumberFormat = $fmtTexte
    $arrS = New-Object 'object[,]' $nSond, 1
    for ($i = 0; $i -lt $nSond; $i++) { $arrS[$i, 0] = [string]$p['sondes'][$i] }
    PoserValeur $wsX.Range('A1').Resize($nSond, 1) $arrS
    $types = [ordered]@{}
    $essais = @(@('Double', [double]12.5), @('Decimal', [decimal]12.5), @('Int32', [int]12))
    $r = 1
    foreach ($e in $essais) {
        try {
            PoserValeur $wsX.Cells.Item($r, 3) $e[1]
            $rel = $wsX.Cells.Item($r, 3).Value2
            $types[$e[0]] = [ordered]@{ accepte = $true; valeur = $rel; typeRelu = $rel.GetType().FullName }
        } catch { $types[$e[0]] = [ordered]@{ accepte = $false; erreur = $_.Exception.Message } }
        $r++
    }
    $jr['typesInjectes'] = $types

    # --- Arrondis ---
    $wsA = NouvelleFeuille 'Arrondis'
    $nA = $p['arrondis'].Count
    $arrA = New-Object 'object[,]' $nA, 1
    for ($i = 0; $i -lt $nA; $i++) { $arrA[$i, 0] = [double]$p['arrondis'][$i] }
    PoserValeur $wsA.Range('A2').Resize($nA, 1) $arrA
    $wsA.Range("B2:B$($nA + 1)").Formula = '=ROUND(A2,3)'

    # --- Calcul et enregistrement ---
    $xl.Calculation = -4105
    $durees['calculateFull'] = Chrono { $script:xl.CalculateFull() }
    if (Test-Path -LiteralPath $Sortie) { Remove-Item -LiteralPath $Sortie -Force }
    $durees['saveAs'] = Chrono { $script:wb.SaveAs($script:Sortie, 51) }
    $jr['calculationApresSave'] = $xl.Calculation
    $jr['tailleOctetsClasseur'] = (Get-Item -LiteralPath $Sortie).Length
} catch {
    $erreurs.Add($_.Exception.Message + ' | ' + $_.InvocationInfo.PositionMessage)
    $code = 1
} finally {
    if ($null -ne $wb) { try { $wb.Close($false) } catch { } }
    if ($null -ne $xl) { try { $xl.Quit() } catch { } }
    Liberer $loS; Liberer $loM; Liberer $loT
    Liberer $wsF; Liberer $wsL; Liberer $wsM; Liberer $wsT; Liberer $wsS; Liberer $wsX; Liberer $wsA
    Liberer $wb; Liberer $xl
    [GC]::Collect(); [GC]::WaitForPendingFinalizers(); [GC]::Collect()
    $jr['pidExcelApres'] = @(Get-Process -Name EXCEL -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $jr['formats'] = $formats
    $jr['durees'] = $durees
    $jr['erreurs'] = $erreurs
    $txt = $jr | ConvertTo-Json -Depth 8
    [IO.File]::WriteAllText($Journal, $txt, (New-Object Text.UTF8Encoding $false))
}
exit $code

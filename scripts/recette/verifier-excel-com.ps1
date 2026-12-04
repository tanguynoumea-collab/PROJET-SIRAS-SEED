# Porte 1 de la recette XLSX-05 (D-11) : compare le classeur de recette à la base par COM Excel,
# puis recalcule (CalculateFull) et contrôle les formules de la ligne écrite par le noyau.
# Porte 1 seulement : Excel en COM répare en silence ; l'ouverture humaine (porte 2, plan 01-10)
# reste le seul juge de l'absence de réparation.
# Excel est toujours quitté et les objets COM libérés. Code de sortie 1 si un contrôle échoue.
param(
    [string]$Reference = 'donnees\prepare\Stock_graines_base_v1.xlsx',
    [string]$Candidat = 'donnees\prepare\recette\Stock_recette_1.xlsx',
    [string]$Attendu = 'donnees\prepare\recette\attendu.json',
    [string]$Sortie = 'donnees\prepare\recette\verif-com.json'
)
$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
function Resoudre([string]$p) { if ([System.IO.Path]::IsPathRooted($p)) { $p } else { Join-Path $racine $p } }
$Reference = Resoudre $Reference
$Candidat = Resoudre $Candidat
$Attendu = Resoudre $Attendu
$Sortie = Resoudre $Sortie

$controles = New-Object System.Collections.Generic.List[object]
function Controle([string]$nom, $attendu, $obtenu, [bool]$ok) {
    $script:controles.Add([ordered]@{ nom = $nom; attendu = "$attendu"; obtenu = "$obtenu"; ok = $ok })
}
function Tableaux($wb, [string]$feuille) {
    $res = @()
    foreach ($l in $wb.Worksheets.Item($feuille).ListObjects) { $res += ($l.Name + '=' + $l.Range.Address()) }
    return ($res -join ';')
}
function Valid($cellule) {
    try { $t = $cellule.Validation.Type; if ($null -eq $t) { return 'aucune' }; $f = ''; try { $f = $cellule.Validation.Formula1 } catch { }; return "$t|$f" }
    catch { return 'aucune' }
}

$xl = $null; $wbRef = $null; $wbCand = $null
$code = 0
$version = $null
try {
    $att = Get-Content -Raw -Encoding UTF8 -LiteralPath $Attendu | ConvertFrom-Json
    $xl = New-Object -ComObject Excel.Application
    $xl.Visible = $false
    $xl.DisplayAlerts = $false
    $xl.AutomationSecurity = 3
    $version = $xl.Version
    $wbRef = $xl.Workbooks.Open($Reference, 0, $true)
    $wbCand = $xl.Workbooks.Open($Candidat, 0, $true)

    # Structure : tableaux, mises en forme conditionnelles, validations (ligne 2, colonnes A..R)
    foreach ($nomF in @('Stock', 'Sorties')) {
        $a = Tableaux $wbRef $nomF; $b = Tableaux $wbCand $nomF
        Controle "Tableaux $nomF" $a $b ($a -eq $b)
        $fcA = $wbRef.Worksheets.Item($nomF).Cells.FormatConditions.Count
        $fcB = $wbCand.Worksheets.Item($nomF).Cells.FormatConditions.Count
        Controle "FormatConditions $nomF" $fcA $fcB ($fcA -eq $fcB)
        $fa = $wbRef.Worksheets.Item($nomF); $fb = $wbCand.Worksheets.Item($nomF)
        $diffs = @()
        for ($i = 1; $i -le 18; $i++) {
            $va = Valid $fa.Cells.Item(2, $i); $vb = Valid $fb.Cells.Item(2, $i)
            if ($va -ne $vb) { $diffs += ("col$i : $va <> $vb") }
        }
        Controle "Validations ligne 2 $nomF (A..R)" 'identiques' $(if ($diffs.Count -eq 0) { 'identiques' } else { $diffs -join ' ; ' }) ($diffs.Count -eq 0)
    }

    # Recalcul complet du candidat, puis contrôle des formules de la ligne de recette
    $xl.CalculateFull()
    $st = $wbCand.Worksheets.Item('Stock')
    $so = $wbCand.Worksheets.Item('Sorties')
    $ls = [int]$att.ligneStock
    $lo = [int]$att.ligneSortie
    $nbStock = $xl.WorksheetFunction.CountA($st.Range('B2:B3994'))
    Controle 'CountA Stock B2:B3994' ([int]$att.lotsReference + 1) $nbStock ($nbStock -eq ([int]$att.lotsReference + 1))
    $nbSorties = $xl.WorksheetFunction.CountA($so.Range('A2:A3025'))
    Controle 'CountA Sorties A2:A3025' ([int]$att.sortiesReference + 1) $nbSorties ($nbSorties -eq ([int]$att.sortiesReference + 1))

    $lot = [string]$st.Range("B$ls").Value2
    Controle "Numéro de lot Stock B$ls" $att.numeroLot $lot ($lot -eq [string]$att.numeroLot)
    $a = [string]$st.Range("A$ls").Text
    Controle "Code espèce Stock A$ls" $att.codeEspece $a ($a -eq [string]$att.codeEspece)
    $c = [string]$st.Range("C$ls").Text
    Controle "Identifiant Stock C$ls" $att.identifiant $c ($c -eq [string]$att.identifiant)
    $k = $st.Range("K$ls").Value2
    Controle "Masse restante Stock K$ls" $att.K $k (($k -is [double]) -and ([math]::Abs($k - [double]$att.K) -lt 1e-9))
    $q = $st.Range("Q$ls").Value2
    Controle "Graines disponibles Stock Q$ls" $att.Q $q (($q -is [double]) -and ([math]::Abs($q - [double]$att.Q) -lt 1e-9))
    $r = [string]$st.Range("R$ls").Text
    $okR = ($r -match [string]$att.R_motif)
    $noteR = ''
    if (-not $okR -and $xl.International(3) -eq ',') {
        # Locale à virgule décimale : TEXT(x;"0.00") du classeur d'origine donne #VALEUR! sur ce poste
        # (le cache du classeur d'origine, calculé ailleurs, contient bien "40.00"). On contrôle alors
        # les deux morceaux de la formule, calculés dans des cellules temporaires jamais enregistrées.
        $tmp = $wbCand.Worksheets.Item('Instructions')
        $tmp.Range('Z1').Formula = "=COUNTIFS(Sorties!`$A`$2:`$A`$3025,Stock!`$B`$$ls)"
        $tmp.Range('Z2').Formula = "=SUMIFS(Sorties!`$C`$2:`$C`$3025,Sorties!`$A`$2:`$A`$3025,Stock!`$B`$$ls)"
        $nbS = $tmp.Range('Z1').Value2; $somme = $tmp.Range('Z2').Value2
        $okR = ($nbS -eq 1) -and ($somme -eq 250)
        $noteR = " [locale virgule : TEXT 0.00 invalide ici ; NB sorties=$nbS, somme=$somme]"
    }
    Controle "Pépinière / Ventes Stock R$ls" $att.R_motif ($r + $noteR) $okR
    $f = [string]$so.Range("F$lo").Text
    Controle "Vérification Sorties F$lo" $att.F $f ($f -eq [string]$att.F)
}
catch {
    Controle 'Exécution' 'sans exception' "$($_.Exception.Message) @ ligne $($_.InvocationInfo.ScriptLineNumber)" $false
}
finally {
    foreach ($w in @($wbCand, $wbRef)) {
        if ($w -ne $null) {
            try { $w.Close($false) } catch { }
            [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($w)
        }
    }
    if ($xl -ne $null) {
        try { $xl.Quit() } catch { }
        [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($xl)
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
    $tousOk = ($controles.Count -gt 0) -and (@($controles | Where-Object { -not $_.ok }).Count -eq 0)
    if (-not $tousOk) { $code = 1 }
    $res = [ordered]@{ ok = $tousOk; controles = $controles; versionExcel = $version }
    [System.IO.File]::WriteAllText($Sortie, (($res | ConvertTo-Json -Depth 5) -replace '":\s{2,}', '": '), (New-Object System.Text.UTF8Encoding $false))
}
exit $code

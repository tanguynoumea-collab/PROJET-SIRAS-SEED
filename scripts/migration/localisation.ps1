# Module dot-source par construire-v2.ps1 : formats localises, gardes des chaines neutres, lecture du plan, journal.
# Fichier a enregistrer en UTF-8 avec BOM. Aucun nom de feuille, de tableau, de colonne ni de formule ici.

# Chaine de format de cellule pour un format logique, construite avec les separateurs de la langue d'Excel
# (formats retenus au spike 05-01 : acceptes et relus a l'identique sur un poste francais).
function Get-FormatExcel($excel, [string]$format) {
    $decimale = $excel.International(3)
    switch ($format) {
        'texte' { return '@' }
        'entier' { return '0' }
        'decimal' { return ('0' + $decimale + '0##') }
        'date' { return (($excel.International(21) * 2) + '/' + ($excel.International(20) * 2) + '/' + ($excel.International(19) * 4)) }
        'pourcentage' { return ('0' + $decimale + '0%') }
        default { throw ('Format inconnu : ' + $format) }
    }
}

# Garde du Pattern 3 : Names.Add ne recoit que des references sans fonction localisee ni separateur de liste,
# sauf la plage dynamique INDEX/COUNTA ecrite par la specification (elle passe par une cellule jetable et RefersToLocal).
function Assert-NomNeutre([string]$refersTo) {
    $simple = '^=(Tab[A-Za-z0-9]+\[[^\]\[]+\]|"[^"]*")$'
    $dynamique = '^=''[^'']+''!\$[A-Z]+\$2:INDEX\(''[^'']+''!\$[A-Z]+:\$[A-Z]+,COUNTA\(''[^'']+''!\$[A-Z]+:\$[A-Z]+\)\)$'
    if (($refersTo -notmatch $simple) -and ($refersTo -notmatch $dynamique)) {
        throw ('Reference de nom non neutre refusee : ' + $refersTo)
    }
}

function Test-NomDynamique([string]$refersTo) {
    return ($refersTo -match '^=''[^'']+''!\$[A-Z]+\$2:INDEX\(')
}

function Assert-ListeNeutre([string]$nom) {
    if ($nom -notmatch '^Liste_[A-Za-z]+$') { throw ('Nom de liste non neutre refuse : ' + $nom) }
}

# La chaine de mise en forme conditionnelle est ="valeur" : la valeur ne peut pas contenir de guillemet.
function Assert-ValeurNeutre([string]$valeur) {
    if ($valeur.Contains('"')) { throw ('Valeur de mise en forme non neutre refusee : ' + $valeur) }
}

# Lecteur JSON retenu au spike : JavaScriptSerializer (Dictionary / ArrayList, nombres Int32 ou Decimal).
function Lire-Plan([string]$chemin) {
    Add-Type -AssemblyName System.Web.Extensions
    $serialiseur = New-Object System.Web.Script.Serialization.JavaScriptSerializer
    $serialiseur.MaxJsonLength = [int]::MaxValue
    $serialiseur.RecursionLimit = 100
    $texte = [IO.File]::ReadAllText($chemin, [Text.Encoding]::UTF8)
    return $serialiseur.DeserializeObject($texte)
}

# Journal JSON sans BOM.
function Ecrire-Journal($objet, [string]$chemin) {
    $dossier = Split-Path -Parent $chemin
    if ($dossier -ne '' -and -not (Test-Path -LiteralPath $dossier)) { New-Item -ItemType Directory -Force -Path $dossier | Out-Null }
    $texte = $objet | ConvertTo-Json -Depth 8
    [IO.File]::WriteAllText($chemin, $texte, (New-Object Text.UTF8Encoding $false))
}

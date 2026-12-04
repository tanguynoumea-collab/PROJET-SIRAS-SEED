# Preuve COM : la signature SIRAS survit à une ouverture et un réenregistrement par Excel.
# Excel est toujours quitté et les objets COM libérés. Code 1 si la propriété est absente.
param(
    [string]$Entree = 'donnees\prepare\recette-signature\export-signe.xlsx',
    [string]$Resauve = 'donnees\prepare\recette-signature\export-resauve-excel.xlsx',
    [string]$Sortie = 'donnees\prepare\recette-signature\verif-signature-com.json'
)
$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
function Resoudre([string]$p) { if ([System.IO.Path]::IsPathRooted($p)) { $p } else { Join-Path $racine $p } }
$Entree = Resoudre $Entree
$Resauve = Resoudre $Resauve
$Sortie = Resoudre $Sortie
if (Test-Path $Resauve) { Remove-Item $Resauve -Force }

$xl = $null; $wb = $null; $code = 0
try {
    $xl = New-Object -ComObject Excel.Application
    $xl.Visible = $false
    $xl.DisplayAlerts = $false
    $wb = $xl.Workbooks.Open($Entree)
    # CustomDocumentProperties est en liaison tardive (IDispatch) : l'accès passe par la réflexion.
    function LireCustom($classeur, [string]$nom) {
        try {
            $props = [System.__ComObject].InvokeMember('CustomDocumentProperties', [Reflection.BindingFlags]::GetProperty, $null, $classeur, $null)
            $item = [System.__ComObject].InvokeMember('Item', [Reflection.BindingFlags]::GetProperty, $null, $props, @($nom))
            return [string][System.__ComObject].InvokeMember('Value', [Reflection.BindingFlags]::GetProperty, $null, $item, $null)
        } catch { return $null }
    }
    $empreinte = LireCustom $wb 'SIRAS_EMPREINTE'
    $app = LireCustom $wb 'SIRAS_APP'
    $xl.CalculateFull()
    $wb.SaveAs($Resauve, 51)
    $wb.Close($false)
    $json = ([ordered]@{ empreinteLue = $empreinte; appLue = $app; resauve = $true } | ConvertTo-Json)
    [IO.File]::WriteAllText($Sortie, $json, (New-Object Text.UTF8Encoding $false))
    if (-not $empreinte) { Write-Error 'Propriété SIRAS_EMPREINTE absente.'; $code = 1 }
}
finally {
    if ($wb) { try { $wb.Close($false) } catch { }; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($wb) }
    if ($xl) { $xl.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($xl) }
    [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
exit $code

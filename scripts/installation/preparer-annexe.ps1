# Convertit le classeur reçu de Tanguy (SIRAS_base_*.xlsx) en annexe JSON publiable (PowerShell 5.1, sans Node).
# Écrit <Sortie>\base\SIRAS_base.json en UTF-8 sans BOM, hors du dossier du dépôt.
# Codes : 0 = ok, 2 = AUCUN_FICHIER, 3 = SORTIE_INTERDITE.
param(
    [string]$Source,
    [string]$Sortie = (Join-Path (Get-Location) 'SIRAS_ANNEXE')
)
$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)

if ([string]::IsNullOrEmpty($Source)) {
    $dossiers = @((Get-Location).Path, (Join-Path $env:USERPROFILE 'Downloads'))
    $candidats = @()
    foreach ($d in $dossiers) {
        if (Test-Path -LiteralPath $d) {
            $candidats += @(Get-ChildItem -LiteralPath $d -Filter 'SIRAS_base_*.xlsx' -File -ErrorAction SilentlyContinue)
        }
    }
    $candidats = @($candidats | Sort-Object LastWriteTime -Descending)
    Write-Output "CANDIDATS: $($candidats.Count)"
    if ($candidats.Count -eq 0) {
        Write-Output 'AUCUN_FICHIER'
        exit 2
    }
    $Source = $candidats[0].FullName
}
if (-not (Test-Path -LiteralPath $Source)) {
    Write-Output 'AUCUN_FICHIER'
    exit 2
}
$src = (Resolve-Path -LiteralPath $Source).Path

$sortieAbs = [System.IO.Path]::GetFullPath($Sortie)
$racineAbs = [System.IO.Path]::GetFullPath($racine).TrimEnd('\') + '\'
$donneesAbs = $racineAbs + 'donnees\'
$sortieSlash = $sortieAbs.TrimEnd('\') + '\'
if ($sortieSlash.StartsWith($racineAbs, [StringComparison]::OrdinalIgnoreCase) -and
    -not $sortieSlash.StartsWith($donneesAbs, [StringComparison]::OrdinalIgnoreCase)) {
    Write-Output 'SORTIE_INTERDITE'
    exit 3
}

$octets = [IO.File]::ReadAllBytes($src)
$sha = (Get-FileHash -LiteralPath $src -Algorithm SHA256).Hash.ToLower()
$b64 = [Convert]::ToBase64String($octets)
$objet = [ordered]@{
    format = 'siras-base-v1'
    nom    = (Split-Path $src -Leaf)
    octets = $octets.Length
    sha256 = $sha
    b64    = $b64
}
$json = $objet | ConvertTo-Json -Compress
$dossierBase = Join-Path $sortieAbs 'base'
New-Item -ItemType Directory -Force -Path $dossierBase | Out-Null
$chemin = Join-Path $dossierBase 'SIRAS_base.json'
[IO.File]::WriteAllText($chemin, $json, (New-Object Text.UTF8Encoding $false))
Write-Output "ANNEXE: $chemin"
Write-Output "SOURCE: $src"
Write-Output "OCTETS: $($octets.Length)"
exit 0

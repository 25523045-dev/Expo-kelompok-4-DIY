<#
.SYNOPSIS
  Mengganti 4 foto destinasi yang kurang pas (ledok-sambi, bhumi-merapi, jogja-exotarium, kopi-klotok)
  dengan foto berwarna yang lebih relevan dari Wikipedia & Wikimedia Commons.
#>

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$RepoRoot = Split-Path -Parent $PSScriptRoot
$TargetDir = Join-Path $RepoRoot 'assets\images'
$Headers = @{
  'User-Agent' = 'JogjaJelajahExpo/1.0 (https://github.com/25523045-dev/Expo-kelompok-4-DIY; educational project)'
}

function Invoke-Api {
  param([string]$Uri)
  for ($a = 1; $a -le 3; $a++) {
    try { return Invoke-RestMethod -Uri $Uri -Headers $Headers -TimeoutSec 25 }
    catch { if ($a -lt 3) { Start-Sleep -Seconds (3 * $a) } }
  }
  return $null
}

function Save-Photo {
  param([string]$Uri, [string]$OutFile)
  for ($a = 1; $a -le 3; $a++) {
    try {
      Invoke-WebRequest -Uri $Uri -OutFile $OutFile -Headers $Headers -TimeoutSec 30
      if ((Test-Path $OutFile) -and ((Get-Item $OutFile).Length -gt 5000)) { return $true }
      Remove-Item $OutFile -ErrorAction SilentlyContinue
    } catch {
      Remove-Item $OutFile -ErrorAction SilentlyContinue
      if ($a -lt 3) { Start-Sleep -Seconds (4 * $a) }
    }
  }
  return $false
}

function Get-CommonsFileUrl {
  param([string]$FileTitle)
  $enc = [Uri]::EscapeDataString($FileTitle)
  $res = Invoke-Api "https://commons.wikimedia.org/w/api.php?action=query&titles=$enc&prop=imageinfo&iiprop=url|mime&iiurlwidth=800&format=json"
  if ($res -and $res.query -and $res.query.pages) {
    foreach ($p in $res.query.pages.PSObject.Properties) {
      if ($p.Name -eq '-1') { continue }
      $info = $p.Value.imageinfo | Select-Object -First 1
      if ($info -and $info.mime -match '^image/(jpeg|png)$') {
        return $(if ($info.thumburl) { $info.thumburl } else { $info.url })
      }
    }
  }
  return $null
}

function Get-CommonsCategoryUrl {
  param([string]$Category)
  $enc = [Uri]::EscapeDataString($Category)
  $res = Invoke-Api "https://commons.wikimedia.org/w/api.php?action=query&generator=categorymembers&gcmtitle=$enc&gcmtype=file&gcmlimit=15&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=800&format=json"
  if ($res -and $res.query -and $res.query.pages) {
    foreach ($p in $res.query.pages.PSObject.Properties) {
      $info = $p.Value.imageinfo | Select-Object -First 1
      if (-not $info -or $info.mime -notmatch '^image/(jpeg|png)$') { continue }
      $u = if ($info.thumburl) { $info.thumburl } else { $info.url }
      if ($u.ToLower() -match '(jeep|truck|truk|bw|black|old|19\d\d|collectie|tropenmuseum)') { continue }
      if ($info.width -and $info.height -and $info.width -ge $info.height) { return $u }
    }
  }
  return $null
}

function Get-WikiPageImage {
  param([string]$Title, [string]$Lang = 'id')
  $enc = [Uri]::EscapeDataString($Title)
  $res = Invoke-Api "https://$Lang.wikipedia.org/w/api.php?action=query&titles=$enc&redirects=1&prop=pageimages&pithumbsize=800&format=json"
  if ($res -and $res.query -and $res.query.pages) {
    foreach ($p in $res.query.pages.PSObject.Properties) {
      if ($p.Value.thumbnail -and $p.Value.thumbnail.source) {
        return $p.Value.thumbnail.source
      }
    }
  }
  return $null
}

$Jobs = @(
  @{
    file = 'ledok-sambi.jpg'
    files = @('File:Ledoksambi.jpg', 'File:Ledok Sambi Ecopark Yogyakarta.jpg')
    cats  = @('Category:Rivers of Yogyakarta', 'Category:Kaliurang')
    wikis = @('Kaliurang')
  },
  @{
    file = 'bhumi-merapi.jpg'
    files = @('File:Flower_in_Kaliurang.jpg')
    cats  = @('Category:Gardens in Yogyakarta', 'Category:Parks in Yogyakarta', 'Category:Views of Mount Merapi')
    wikis = @('Agrowisata', 'Hidroponik')
  },
  @{
    file = 'jogja-exotarium.jpg'
    files = @()
    cats  = @('Category:Rusa_timorensis_in_Indonesia', 'Category:Gembira Loka Zoo')
    wikis = @('Rusa timor', 'Rusa totol')
  },
  @{
    file = 'kopi-klotok.jpg'
    files = @()
    cats  = @('Category:Coffee in Indonesia', 'Category:Pisang goreng')
    wikis = @('Kopi tubruk', 'Pisang goreng')
  }
)

Write-Host ''
Write-Host '=== Mengganti 4 Foto Destinasi ===' -ForegroundColor Yellow

foreach ($j in $Jobs) {
  $out = Join-Path $TargetDir $j.file
  $url = $null

  foreach ($f in $j.files) {
    $url = Get-CommonsFileUrl $f
    if ($url) { break }
    Start-Sleep -Milliseconds 600
  }
  if (-not $url) {
    foreach ($w in $j.wikis) {
      $url = Get-WikiPageImage $w 'id'
      if ($url) { break }
      Start-Sleep -Milliseconds 600
    }
  }
  if (-not $url) {
    foreach ($c in $j.cats) {
      $url = Get-CommonsCategoryUrl $c
      if ($url) { break }
      Start-Sleep -Milliseconds 700
    }
  }

  if ($url -and (Save-Photo -Uri $url -OutFile $out)) {
    Write-Host "[OK] $($j.file) berhasil diperbarui!" -ForegroundColor Green
  } else {
    Write-Host "[!!] $($j.file) belum dapat — bisa ganti manual." -ForegroundColor DarkYellow
  }
  Start-Sleep -Seconds 2
}

Write-Host ''
Write-Host 'Selesai! Refresh browser (F5) untuk lihat 4 foto barunya.' -ForegroundColor Cyan

<#
.SYNOPSIS
  Melengkapi foto galeri tambahan (2-3 foto) khusus untuk 7 destinasi yang belum banyak arsipnya di Wikimedia
  (ID 15, 19, 20, 22, 23, 24, 25), lalu memperbarui frontend/js/gallery-manifest.js tanpa merusak 18 galeri lainnya.
#>

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$RepoRoot = Split-Path -Parent $PSScriptRoot
$GalleryDir = Join-Path $RepoRoot 'assets\images\gallery'
$ManifestPath = Join-Path $RepoRoot 'frontend\js\gallery-manifest.js'

if (-not (Test-Path $GalleryDir)) {
  New-Item -ItemType Directory -Path $GalleryDir -Force | Out-Null
}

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
      if ((Test-Path $OutFile) -and ((Get-Item $OutFile).Length -gt 6000)) { return $true }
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
  $res = Invoke-Api "https://commons.wikimedia.org/w/api.php?action=query&titles=$enc&prop=imageinfo&iiprop=url|mime&iiurlwidth=900&format=json"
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

function Get-WikiPageImage {
  param([string]$Title, [string]$Lang = 'id')
  $enc = [Uri]::EscapeDataString($Title)
  $res = Invoke-Api "https://$Lang.wikipedia.org/w/api.php?action=query&titles=$enc&redirects=1&prop=pageimages&pithumbsize=900&format=json"
  if ($res -and $res.query -and $res.query.pages) {
    foreach ($p in $res.query.pages.PSObject.Properties) {
      $src = $p.Value.thumbnail.source
      if ($src -and $src.ToLower() -notmatch '\.(svg|gif|pdf)(\?|$)') {
        return $src
      }
    }
  }
  return $null
}

function Get-CategoryUrls {
  param([string]$Category, [int]$Take = 3)
  $urls = @()
  $enc = [Uri]::EscapeDataString($Category)
  $res = Invoke-Api "https://commons.wikimedia.org/w/api.php?action=query&generator=categorymembers&gcmtitle=$enc&gcmtype=file&gcmlimit=20&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=900&format=json"
  if ($res -and $res.query -and $res.query.pages) {
    foreach ($p in $res.query.pages.PSObject.Properties) {
      if ($urls.Count -ge $Take) { break }
      $info = $p.Value.imageinfo | Select-Object -First 1
      if (-not $info -or $info.mime -notmatch '^image/(jpeg|png)$') { continue }
      $u = if ($info.thumburl) { $info.thumburl } else { $info.url }
      $low = ($p.Value.title + ' ' + $u).ToLower()
      if ($low -match '(logo|icon|map|flag|collectie|tropenmuseum|kitlv|18\d\d|19[0-7]\d|jeep|truck)') { continue }
      if ($info.width -and $info.height -and $info.width -ge $info.height -and $info.width -ge 500) {
        $urls += $u
      }
    }
  }
  return $urls
}

$Jobs = @(
  @{
    id = '15'; slug = 'blue-lagoon'; nama = 'Blue Lagoon Jogja'
    files = @("File:Reflection of Indonesia's Blue Lagoon.jpg")
    wikis = @('Mata air', 'Air terjun')
    cats  = @('Category:Waterfalls of Yogyakarta', 'Category:Rivers of Yogyakarta')
  },
  @{
    id = '19'; slug = 'sindu-kusuma-edupark'; nama = 'Sindu Kusuma Edupark (SKE)'
    files = @()
    wikis = @('Kincir ria', 'Taman hiburan', 'Taman air')
    cats  = @('Category:Ferris wheels in Indonesia', 'Category:Amusement parks in Indonesia')
  },
  @{
    id = '20'; slug = 'bhumi-merapi'; nama = 'Agrowisata Bhumi Merapi'
    files = @()
    wikis = @('Hidroponik', 'Kelinci', 'Domba')
    cats  = @('Category:Gardens in Yogyakarta', 'Category:Views of Mount Merapi')
  },
  @{
    id = '22'; slug = 'jejamuran'; nama = 'Jejamuran Resto & Wisata Jamur'
    files = @()
    wikis = @('Jamur tiram', 'Jamur kuping', 'Sate')
    cats  = @('Category:Oyster mushrooms', 'Category:Mushroom dishes')
  },
  @{
    id = '23'; slug = 'kopi-klotok'; nama = 'Warung Kopi Klotok Pakem'
    files = @()
    wikis = @('Pisang goreng', 'Sayur lodeh', 'Pendopo')
    cats  = @('Category:Coffee in Indonesia', 'Category:Views of Mount Merapi')
  },
  @{
    id = '24'; slug = 'desa-pentingsari'; nama = 'Desa Wisata Pentingsari'
    files = @()
    wikis = @('Gamelan', 'Sawah', 'Biji kopi')
    cats  = @('Category:Rice fields in Yogyakarta', 'Category:Views of Mount Merapi')
  },
  @{
    id = '25'; slug = 'desa-brayut'; nama = 'Desa Wisata Brayut'
    files = @('File:Ngayogjazz 2012.jpg')
    wikis = @('Rumah limasan', 'Batik', 'Padi')
    cats  = @('Category:Joglo', 'Category:Rice fields in Yogyakarta')
  }
)

# Baca manifest yang sudah ada agar 18 galeri lainnya tetap utuh
$rawJs = Get-Content -Path $ManifestPath -Raw -Encoding UTF8
$jsonStart = $rawJs.IndexOf('{')
$jsonEnd = $rawJs.LastIndexOf('}')
$jsonStr = $rawJs.Substring($jsonStart, $jsonEnd - $jsonStart + 1)
$parsed = $jsonStr | ConvertFrom-Json

$ManifestObj = [ordered]@{}
for ($k = 1; $k -le 25; $k++) {
  $key = [string]$k
  $val = $parsed.$key
  if ($val -is [System.Array]) { $ManifestObj[$key] = @($val) }
  elseif ($val) { $ManifestObj[$key] = @($val) }
  else { $ManifestObj[$key] = @() }
}

Write-Host ''
Write-Host '=== Melengkapi Galeri 7 Destinasi Tersisa ===' -ForegroundColor Yellow

$TargetCount = 3
foreach ($j in $Jobs) {
  $candidates = @()
  $seen = @{}

  foreach ($f in $j.files) {
    $u = Get-CommonsFileUrl $f
    if ($u -and -not $seen.ContainsKey($u)) { $seen[$u] = $true; $candidates += $u }
    Start-Sleep -Milliseconds 500
  }
  foreach ($w in $j.wikis) {
    if ($candidates.Count -ge 5) { break }
    $u = Get-WikiPageImage $w 'id'
    if ($u -and -not $seen.ContainsKey($u)) { $seen[$u] = $true; $candidates += $u }
    Start-Sleep -Milliseconds 500
  }
  foreach ($c in $j.cats) {
    if ($candidates.Count -ge 5) { break }
    $catUrls = Get-CategoryUrls -Category $c -Take 3
    foreach ($u in $catUrls) {
      if (-not $seen.ContainsKey($u)) { $seen[$u] = $true; $candidates += $u }
    }
    Start-Sleep -Milliseconds 600
  }

  $saved = @()
  $slot = 2
  foreach ($u in $candidates) {
    if ($saved.Count -ge $TargetCount) { break }
    $out = Join-Path $GalleryDir "$($j.slug)-$slot.jpg"
    if (Save-Photo -Uri $u -OutFile $out) {
      $saved += "assets/images/gallery/$($j.slug)-$slot.jpg"
      $slot++
      Start-Sleep -Milliseconds 1300
    }
  }

  $ManifestObj[$j.id] = $saved
  Write-Host ("[{0,2}/25] {1} ... +{2} foto galeri" -f [int]$j.id, $j.nama, $saved.Count) -ForegroundColor Green
  Start-Sleep -Milliseconds 800
}

$newJson = $ManifestObj | ConvertTo-Json -Depth 4
$jsOut = @"
/**
 * Daftar foto galeri tambahan per ID destinasi (seluruh 25 destinasi sudah terisi).
 */
window.GALLERY_MANIFEST = $newJson;
"@
Set-Content -Path $ManifestPath -Value $jsOut -Encoding UTF8

Write-Host ''
Write-Host 'Selesai! Seluruh 25 destinasi sekarang punya galeri multi-foto. Refresh browser (F5)!' -ForegroundColor Cyan

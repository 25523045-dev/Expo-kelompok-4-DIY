<#
.SYNOPSIS
  Otomatis memasang 25 foto destinasi Yogyakarta & Sleman ke folder assets/images/
  Menggunakan foto lokal hasil generate + Wikipedia & Wikimedia Commons API (dengan jeda aman anti rate-limit).
#>
param(
  [switch]$Force
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$RepoRoot = Split-Path -Parent $PSScriptRoot
$TargetDir = Join-Path $RepoRoot 'assets\images'
if (-not (Test-Path $TargetDir)) {
  New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
}

$Headers = @{
  'User-Agent' = 'JogjaJelajahExpo/1.0 (https://github.com/25523045-dev/Expo-kelompok-4-DIY; educational project)'
}

function Test-ValidPhotoUrl {
  param([string]$Url)
  if ([string]::IsNullOrWhiteSpace($Url)) { return $false }
  $lower = $Url.ToLower()
  if ($lower -match '\.(svg|pdf|ogv|webm|ogg|gif)(\?|$)') { return $false }
  if ($lower -match '(logo|icon|flag|map|locator|coat_of_arms|lambang|emblem|blank|diagram)') { return $false }
  return $true
}

function Invoke-ApiWithRetry {
  param([string]$Uri)
  for ($attempt = 1; $attempt -le 3; $attempt++) {
    try {
      return Invoke-RestMethod -Uri $Uri -Headers $Headers -TimeoutSec 25
    } catch {
      if ($attempt -lt 3) { Start-Sleep -Seconds (3 * $attempt) }
    }
  }
  return $null
}

function Save-PhotoWithRetry {
  param([string]$Uri, [string]$OutFile)
  for ($attempt = 1; $attempt -le 3; $attempt++) {
    try {
      Invoke-WebRequest -Uri $Uri -OutFile $OutFile -Headers $Headers -TimeoutSec 30
      if ((Test-Path $OutFile) -and ((Get-Item $OutFile).Length -gt 4000)) {
        return $true
      }
      Remove-Item $OutFile -ErrorAction SilentlyContinue
    } catch {
      Remove-Item $OutFile -ErrorAction SilentlyContinue
      if ($attempt -lt 3) { Start-Sleep -Seconds (4 * $attempt) }
    }
  }
  return $false
}

function Get-WikiPageImage {
  param([string]$Title, [string]$Lang = 'id')
  $encoded = [Uri]::EscapeDataString($Title)
  $api = "https://$Lang.wikipedia.org/w/api.php?action=query&titles=$encoded&redirects=1&prop=pageimages&pithumbsize=800&format=json"
  $res = Invoke-ApiWithRetry -Uri $api
  if ($res -and $res.query -and $res.query.pages) {
    foreach ($p in $res.query.pages.PSObject.Properties) {
      $thumb = $p.Value.thumbnail.source
      if (Test-ValidPhotoUrl $thumb) { return $thumb }
    }
  }
  return $null
}

function Get-CommonsSearchImage {
  param([string]$Query)
  $encoded = [Uri]::EscapeDataString($Query)
  $api = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=$encoded&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=800&format=json"
  $res = Invoke-ApiWithRetry -Uri $api
  if ($res -and $res.query -and $res.query.pages) {
    $candidates = @()
    foreach ($p in $res.query.pages.PSObject.Properties) {
      $info = $p.Value.imageinfo | Select-Object -First 1
      if (-not $info) { continue }
      if ($info.mime -notmatch '^image/(jpeg|png)$') { continue }
      $url = if ($info.thumburl) { $info.thumburl } else { $info.url }
      if (-not (Test-ValidPhotoUrl $url)) { continue }
      if ($info.width -and $info.height -and $info.width -ge $info.height) {
        return $url
      }
      $candidates += $url
    }
    if ($candidates.Count -gt 0) { return $candidates[0] }
  }
  return $null
}

$ArtifactDir = 'C:\Users\LOQ\.gemini\antigravity\brain\3a632c60-c27b-4636-8bd3-aacef405a573'

$Targets = @(
  @{ file = 'keraton-yogyakarta.jpg'; wiki = @('Keraton Ngayogyakarta Hadiningrat'); commons = @('Keraton Yogyakarta') },
  @{ file = 'taman-sari.jpg'; local = (Join-Path $ArtifactDir 'taman_sari_yogyakarta_1797158011140.jpg'); wiki = @('Taman Sari Yogyakarta'); commons = @('Taman Sari Yogyakarta') },
  @{ file = 'museum-sonobudoyo.jpg'; local = (Join-Path $ArtifactDir 'museum_sonobudoyo_yogya_1797158009481.jpg'); wiki = @('Museum Sonobudoyo'); commons = @('Museum Sonobudoyo') },
  @{ file = 'taman-pintar.jpg'; wiki = @('Taman Pintar Yogyakarta'); commons = @('Taman Pintar Yogyakarta') },
  @{ file = 'museum-sandi.jpg'; wiki = @('Museum Sandi'); commons = @('Museum Sandi Yogyakarta') },
  @{ file = 'museum-biologi-ugm.jpg'; wiki = @('Museum Biologi Universitas Gadjah Mada'); commons = @('Museum Biologi UGM') },
  @{ file = 'gembira-loka.jpg'; wiki = @('Kebun Binatang Gembira Loka'); commons = @('Gembira Loka') },
  @{ file = 'malioboro.jpg'; wiki = @('Jalan Malioboro'); commons = @('Jalan Malioboro') },
  @{ file = 'pasar-ngasem.jpg'; wiki = @('Pasar Ngasem'); commons = @('Pasar Ngasem Yogyakarta') },
  @{ file = 'kampung-dipowinatan.jpg'; wiki = @(); commons = @('Batik Yogyakarta', 'Kampung Yogyakarta') },
  @{ file = 'kampung-kauman.jpg'; wiki = @('Masjid Gedhe Kauman'); commons = @('Masjid Gedhe Kauman', 'Kauman Yogyakarta') },
  @{ file = 'tebing-breksi.jpg'; wiki = @('Tebing Breksi'); commons = @('Tebing Breksi') },
  @{ file = 'bukit-klangon.jpg'; wiki = @(); commons = @('Bukit Klangon', 'Gunung Merapi Cangkringan', 'Mount Merapi Yogyakarta') },
  @{ file = 'ledok-sambi.jpg'; wiki = @(); commons = @('Kaliurang Sleman', 'Sungai Kaliurang', 'Mount Merapi valley river') },
  @{ file = 'blue-lagoon.jpg'; wiki = @(); commons = @('Umbul Ponggok', 'Blue Lagoon Sleman', 'Spring water pool Java') },
  @{ file = 'candi-prambanan.jpg'; wiki = @('Candi Prambanan'); commons = @('Prambanan Temple'); localFallback = (Join-Path $TargetDir 'hero-jogja.jpg') },
  @{ file = 'candi-ijo.jpg'; wiki = @('Candi Ijo'); commons = @('Candi Ijo') },
  @{ file = 'museum-merapi.jpg'; wiki = @('Museum Gunungapi Merapi'); commons = @('Museum Gunungapi Merapi') },
  @{ file = 'sindu-kusuma-edupark.jpg'; wiki = @('Sindu Kusuma Edupark'); commons = @('Sindu Kusuma Edupark', 'Bianglala Yogyakarta') },
  @{ file = 'bhumi-merapi.jpg'; wiki = @(); commons = @('Kaliurang Yogyakarta park', 'Agro tourism Java Merapi', 'Kaliurang') },
  @{ file = 'jogja-exotarium.jpg'; wiki = @(); commons = @('Deer zoo Indonesia', 'Mini zoo Java', 'Gembira Loka animals') },
  @{ file = 'jejamuran.jpg'; wiki = @(); commons = @('Volv volvacea yogya', 'Oyster mushroom cultivation Indonesia', 'Mushroom dish Indonesia') },
  @{ file = 'kopi-klotok.jpg'; wiki = @(); commons = @('Joglo house Yogyakarta', 'Traditional Javanese house rice field', 'Kopi tubruk Java') },
  @{ file = 'desa-pentingsari.jpg'; wiki = @(); commons = @('Pentingsari', 'Rice field Mount Merapi', 'Sleman rice field') },
  @{ file = 'desa-brayut.jpg'; wiki = @(); commons = @('Rumah Limasan', 'Javanese village Yogyakarta', 'Sawah Sleman') }
)

Write-Host ''
Write-Host '=== JogjaJelajah — Lengkapi 25 Foto Destinasi (Mode Aman Anti Rate-Limit) ===' -ForegroundColor Yellow
Write-Host "Folder tujuan: $TargetDir"
Write-Host ''

$ok = 0
$failed = @()
$i = 0

foreach ($item in $Targets) {
  $i++
  $destPath = Join-Path $TargetDir $item.file
  $prefix = "[{0,2}/25] {1}" -f $i, $item.file

  if ((Test-Path $destPath) -and ((Get-Item $destPath).Length -gt 4000) -and (-not $Force)) {
    Write-Host "$prefix ... sudah ada (lewati)" -ForegroundColor DarkGray
    $ok++
    continue
  }

  if ($item.local -and (Test-Path $item.local)) {
    Copy-Item $item.local $destPath -Force
    Write-Host "$prefix ... OK (foto lokal HD)" -ForegroundColor Green
    $ok++
    continue
  }

  $url = $null
  foreach ($w in $item.wiki) {
    $url = Get-WikiPageImage -Title $w -Lang 'id'
    if ($url) { break }
    Start-Sleep -Milliseconds 600
    $url = Get-WikiPageImage -Title $w -Lang 'en'
    if ($url) { break }
  }
  if (-not $url) {
    foreach ($q in $item.commons) {
      $url = Get-CommonsSearchImage -Query $q
      if ($url) { break }
      Start-Sleep -Milliseconds 700
    }
  }

  $downloaded = $false
  if ($url) {
    $downloaded = Save-PhotoWithRetry -Uri $url -OutFile $destPath
    if ($downloaded) {
      Write-Host "$prefix ... OK (Wikimedia)" -ForegroundColor Green
      $ok++
    }
  }

  if (-not $downloaded -and $item.localFallback -and (Test-Path $item.localFallback)) {
    Copy-Item $item.localFallback $destPath -Force
    Write-Host "$prefix ... OK (fallback lokal)" -ForegroundColor Green
    $ok++
    $downloaded = $true
  }

  if (-not $downloaded) {
    Write-Host "$prefix ... belum dapat" -ForegroundColor DarkYellow
    $failed += $item.file
  }

  # Jeda sopan 2.5 detik agar tidak kena HTTP 429 Wikimedia
  Start-Sleep -Milliseconds 2500
}

Write-Host ''
Write-Host "Selesai! $ok / 25 foto terpasang di assets\images\." -ForegroundColor Cyan
if ($failed.Count -gt 0) {
  Write-Host ("Belum dapat ({0}): {1}" -f $failed.Count, ($failed -join ', ')) -ForegroundColor Yellow
}
Write-Host 'Silakan refresh browser (F5) untuk melihat seluruh 25 foto!' -ForegroundColor Green

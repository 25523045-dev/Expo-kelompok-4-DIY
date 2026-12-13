<#
.SYNOPSIS
  Otomatis memasang 25 foto destinasi Yogyakarta & Sleman ke folder assets/images/
  Menggunakan foto lokal hasil generate + Wikipedia & Wikimedia Commons API (resmi & gratis).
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
  'User-Agent' = 'JogjaJelajahExpo/1.0 (Kelompok 4 Haswa Kost; educational web project)'
}

function Test-ValidPhotoUrl {
  param([string]$Url)
  if ([string]::IsNullOrWhiteSpace($Url)) { return $false }
  $lower = $Url.ToLower()
  if ($lower -match '\.(svg|pdf|ogv|webm|ogg|gif)(\?|$)') { return $false }
  if ($lower -match '(logo|icon|flag|map|locator|coat_of_arms|lambang|emblem|blank|diagram)') { return $false }
  return $true
}

function Get-WikiPageImage {
  param([string]$Title, [string]$Lang = 'id')
  try {
    $encoded = [Uri]::EscapeDataString($Title)
    $api = "https://$Lang.wikipedia.org/w/api.php?action=query&titles=$encoded&redirects=1&prop=pageimages&pithumbsize=1000&format=json"
    $res = Invoke-RestMethod -Uri $api -Headers $Headers -TimeoutSec 20
    foreach ($p in $res.query.pages.PSObject.Properties) {
      $thumb = $p.Value.thumbnail.source
      if (Test-ValidPhotoUrl $thumb) { return $thumb }
    }
  } catch {}
  return $null
}

function Get-CommonsSearchImage {
  param([string]$Query)
  try {
    $encoded = [Uri]::EscapeDataString($Query)
    $api = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=$encoded&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1000&format=json"
    $res = Invoke-RestMethod -Uri $api -Headers $Headers -TimeoutSec 20
    if ($res.query -and $res.query.pages) {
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
  } catch {}
  return $null
}

$ArtifactDir = 'C:\Users\LOQ\.gemini\antigravity\brain\3a632c60-c27b-4636-8bd3-aacef405a573'

$Targets = @(
  @{ file = 'keraton-yogyakarta.jpg'; wiki = @('Keraton Ngayogyakarta Hadiningrat'); commons = @('Keraton Yogyakarta pendopo', 'Kraton Yogyakarta') },
  @{ file = 'taman-sari.jpg'; local = (Join-Path $ArtifactDir 'taman_sari_yogyakarta_1797158011140.jpg'); wiki = @('Taman Sari Yogyakarta'); commons = @('Taman Sari Yogyakarta') },
  @{ file = 'museum-sonobudoyo.jpg'; local = (Join-Path $ArtifactDir 'museum_sonobudoyo_yogya_1797158009481.jpg'); wiki = @('Museum Sonobudoyo'); commons = @('Museum Sonobudoyo Yogyakarta') },
  @{ file = 'taman-pintar.jpg'; wiki = @('Taman Pintar Yogyakarta'); commons = @('Taman Pintar Yogyakarta', 'Yogyakarta city park') },
  @{ file = 'museum-sandi.jpg'; wiki = @('Museum Sandi'); commons = @('Museum Sandi Yogyakarta', 'Kotabaru Yogyakarta heritage building') },
  @{ file = 'museum-biologi-ugm.jpg'; wiki = @('Museum Biologi Universitas Gadjah Mada'); commons = @('Museum Biologi UGM', 'Universitas Gadjah Mada Yogyakarta') },
  @{ file = 'gembira-loka.jpg'; wiki = @('Kebun Binatang Gembira Loka'); commons = @('Gembira Loka Zoo Yogyakarta', 'Gembira Loka') },
  @{ file = 'malioboro.jpg'; wiki = @('Jalan Malioboro'); commons = @('Jalan Malioboro Yogyakarta', 'Malioboro street') },
  @{ file = 'pasar-ngasem.jpg'; wiki = @('Pasar Ngasem'); commons = @('Pasar Ngasem Yogyakarta', 'Jajanan pasar Yogyakarta') },
  @{ file = 'kampung-dipowinatan.jpg'; wiki = @(); commons = @('Kampung Dipowinatan', 'Batik tulis Yogyakarta', 'Kampung wisata Yogyakarta') },
  @{ file = 'kampung-kauman.jpg'; wiki = @('Masjid Gedhe Kauman', 'Kauman, Gondomanan, Yogyakarta'); commons = @('Masjid Gedhe Kauman Yogyakarta', 'Kauman Yogyakarta') },
  @{ file = 'tebing-breksi.jpg'; wiki = @('Tebing Breksi'); commons = @('Tebing Breksi', 'Tebing Breksi Sleman') },
  @{ file = 'bukit-klangon.jpg'; wiki = @(); commons = @('Bukit Klangon', 'The peak of Merapi seen from Klangon', 'Gunung Merapi Sleman') },
  @{ file = 'ledok-sambi.jpg'; wiki = @(); commons = @('Ledok Sambi', 'Kaliurang Sleman river', 'Kaliurang Yogyakarta') },
  @{ file = 'blue-lagoon.jpg'; wiki = @(); commons = @('Blue Lagoon Yogyakarta', 'Umbul spring water Java', 'Waterfall Sleman Yogyakarta') },
  @{ file = 'candi-prambanan.jpg'; wiki = @('Candi Prambanan'); commons = @('Prambanan Temple Yogyakarta'); localFallback = (Join-Path $TargetDir 'hero-jogja.jpg') },
  @{ file = 'candi-ijo.jpg'; wiki = @('Candi Ijo'); commons = @('Candi Ijo', 'Candi Ijo Sleman') },
  @{ file = 'museum-merapi.jpg'; wiki = @('Museum Gunungapi Merapi'); commons = @('Museum Gunungapi Merapi', 'Mount Merapi Kaliurang') },
  @{ file = 'sindu-kusuma-edupark.jpg'; wiki = @('Sindu Kusuma Edupark'); commons = @('Sindu Kusuma Edupark', 'Ferris wheel Yogyakarta') },
  @{ file = 'bhumi-merapi.jpg'; wiki = @(); commons = @('Bhumi Merapi', 'Kaliurang Sleman park', 'Mount Merapi farm Sleman') },
  @{ file = 'jogja-exotarium.jpg'; wiki = @(); commons = @('Jogja Exotarium', 'Gembira Loka deer', 'Zoo Indonesia animals') },
  @{ file = 'jejamuran.jpg'; wiki = @(); commons = @('Jejamuran Sleman', 'Volv volvacea yogya', 'Indonesian mushroom satay food') },
  @{ file = 'kopi-klotok.jpg'; wiki = @(); commons = @('Kopi Klotok', 'Joglo rice field Yogyakarta', 'Traditional Javanese coffee house') },
  @{ file = 'desa-pentingsari.jpg'; wiki = @(); commons = @('Desa Wisata Pentingsari', 'Pentingsari', 'Rice field Mount Merapi Sleman') },
  @{ file = 'desa-brayut.jpg'; wiki = @(); commons = @('Desa Wisata Brayut', 'Rumah Limasan Yogyakarta', 'Traditional village Sleman Yogyakarta') }
)

Write-Host ''
Write-Host '=== JogjaJelajah — Pemasang Otomatis 25 Foto Destinasi ===' -ForegroundColor Yellow
Write-Host "Folder tujuan: $TargetDir"
Write-Host ''

$ok = 0
$failed = @()
$i = 0

foreach ($item in $Targets) {
  $i++
  $destPath = Join-Path $TargetDir $item.file
  $prefix = "[{0,2}/25] {1}" -f $i, $item.file

  if ((Test-Path $destPath) -and (-not $Force)) {
    Write-Host "$prefix ... sudah ada (lewati)" -ForegroundColor DarkGray
    $ok++
    continue
  }

  # 1. Pakai foto lokal hasil generate jika tersedia
  if ($item.local -and (Test-Path $item.local)) {
    Copy-Item $item.local $destPath -Force
    Write-Host "$prefix ... OK (foto lokal HD)" -ForegroundColor Green
    $ok++
    continue
  }

  # 2. Cari foto asli di Wikipedia Indonesia -> English -> Wikimedia Commons
  $url = $null
  foreach ($w in $item.wiki) {
    $url = Get-WikiPageImage -Title $w -Lang 'id'
    if ($url) { break }
    $url = Get-WikiPageImage -Title $w -Lang 'en'
    if ($url) { break }
  }
  if (-not $url) {
    foreach ($q in $item.commons) {
      $url = Get-CommonsSearchImage -Query $q
      if ($url) { break }
    }
  }

  $downloaded = $false
  if ($url) {
    try {
      Invoke-WebRequest -Uri $url -OutFile $destPath -Headers $Headers -TimeoutSec 25
      if ((Test-Path $destPath) -and ((Get-Item $destPath).Length -gt 4000)) {
        Write-Host "$prefix ... OK (Wikimedia)" -ForegroundColor Green
        $ok++
        $downloaded = $true
      } else {
        Remove-Item $destPath -ErrorAction SilentlyContinue
      }
    } catch {
      Remove-Item $destPath -ErrorAction SilentlyContinue
    }
  }

  if (-not $downloaded -and $item.localFallback -and (Test-Path $item.localFallback)) {
    Copy-Item $item.localFallback $destPath -Force
    Write-Host "$prefix ... OK (fallback lokal)" -ForegroundColor Green
    $ok++
    $downloaded = $true
  }

  if (-not $downloaded) {
    Write-Host "$prefix ... belum ditemukan (pakai tampilan pengganti)" -ForegroundColor DarkYellow
    $failed += $item.file
  }

  Start-Sleep -Milliseconds 350
}

Write-Host ''
Write-Host "Selesai! $ok / 25 foto terpasang di assets\images\." -ForegroundColor Cyan
if ($failed.Count -gt 0) {
  Write-Host ("Belum dapat otomatis ({0}): {1}" -f $failed.Count, ($failed -join ', ')) -ForegroundColor Yellow
}
Write-Host 'Silakan refresh browser (F5) untuk melihat semua foto langsung tampil!' -ForegroundColor Green

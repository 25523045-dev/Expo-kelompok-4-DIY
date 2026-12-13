<#
.SYNOPSIS
  Mengunduh 3-4 foto sudut pandang berbeda untuk MASING-MASING destinasi (100% tempat yang sama)
  dari kategori & pencarian ketat intitle: Wikimedia Commons, lalu otomatis mengisi frontend/js/gallery-manifest.js.
#>
param(
  [switch]$Force
)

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

function Test-GoodGalleryFile {
  param([string]$Title, [string]$Url, [object]$Info)
  if (-not $Info -or $Info.mime -notmatch '^image/(jpeg|png)$') { return $false }
  $t = ($Title + ' ' + $Url).ToLower()
  if ($t -match '(logo|icon|flag|map|locator|plan|diagram|stamp|collectie|tropenmuseum|kitlv|18\d\d|19[0-7]\d|drawing|sketch|signage|ticket|tiket|brosur|poster)') {
    return $false
  }
  if ($Info.width -and $Info.height) {
    if ($Info.width -lt 500 -or $Info.height -lt 320) { return $false }
    if ($Info.width -lt $Info.height) { return $false } # utamakan foto landscape agar pas di kotak galeri
  }
  return $true
}

function Collect-FromCategory {
  param([string]$Category, [int]$Limit = 25)
  $out = @()
  $enc = [Uri]::EscapeDataString($Category)
  $res = Invoke-Api "https://commons.wikimedia.org/w/api.php?action=query&generator=categorymembers&gcmtitle=$enc&gcmtype=file&gcmlimit=$Limit&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=900&format=json"
  if ($res -and $res.query -and $res.query.pages) {
    foreach ($p in $res.query.pages.PSObject.Properties) {
      $info = $p.Value.imageinfo | Select-Object -First 1
      $u = if ($info.thumburl) { $info.thumburl } else { $info.url }
      if (Test-GoodGalleryFile -Title $p.Value.title -Url $u -Info $info) {
        $out += @{ title = $p.Value.title; url = $u }
      }
    }
  }
  return $out
}

function Collect-StrictSearch {
  param([string]$Query, [int]$Limit = 18)
  $out = @()
  $enc = [Uri]::EscapeDataString($Query)
  $res = Invoke-Api "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=$Limit&gsrsearch=$enc&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=900&format=json"
  if ($res -and $res.query -and $res.query.pages) {
    foreach ($p in $res.query.pages.PSObject.Properties) {
      $info = $p.Value.imageinfo | Select-Object -First 1
      $u = if ($info.thumburl) { $info.thumburl } else { $info.url }
      if (Test-GoodGalleryFile -Title $p.Value.title -Url $u -Info $info) {
        $out += @{ title = $p.Value.title; url = $u }
      }
    }
  }
  return $out
}

# Daftar 25 destinasi: HANYA kategori & pencarian ketat intitle untuk tempat itu sendiri (TIDAK campur tempat lain)
$Places = @(
  @{ id = 1;  slug = 'keraton-yogyakarta';   nama = 'Keraton Ngayogyakarta Hadiningrat'; cats = @('Category:Kraton of Yogyakarta'); queries = @('intitle:"Kraton Yogyakarta"', 'intitle:"Keraton Yogyakarta"') },
  @{ id = 2;  slug = 'taman-sari';           nama = 'Taman Sari Yogyakarta';             cats = @('Category:Taman Sari (Yogyakarta)'); queries = @('intitle:"Taman Sari" Yogyakarta') },
  @{ id = 3;  slug = 'museum-sonobudoyo';    nama = 'Museum Sonobudoyo';                 cats = @('Category:Sonobudoyo Museum'); queries = @('intitle:"Sonobudoyo"') },
  @{ id = 4;  slug = 'taman-pintar';         nama = 'Taman Pintar Yogyakarta';           cats = @(); queries = @('intitle:"Taman Pintar"') },
  @{ id = 5;  slug = 'museum-sandi';         nama = 'Museum Sandi';                      cats = @(); queries = @('intitle:"Museum Sandi"') },
  @{ id = 6;  slug = 'museum-biologi-ugm';   nama = 'Museum Biologi UGM';                cats = @(); queries = @('intitle:"Museum Biologi" Yogyakarta') },
  @{ id = 7;  slug = 'gembira-loka';         nama = 'Kebun Binatang Gembira Loka';       cats = @('Category:Gembira Loka Zoo'); queries = @('intitle:"Gembira Loka"') },
  @{ id = 8;  slug = 'malioboro';            nama = 'Kawasan Malioboro & Teras Malioboro'; cats = @('Category:Jalan Malioboro'); queries = @('intitle:"Malioboro"') },
  @{ id = 9;  slug = 'pasar-ngasem';         nama = 'Pasar Ngasem';                      cats = @(); queries = @('intitle:"Pasar Ngasem"', 'intitle:"Ngasem" Yogyakarta') },
  @{ id = 10; slug = 'kampung-dipowinatan';  nama = 'Kampung Wisata Dipowinatan';        cats = @(); queries = @('intitle:"Dipowinatan"') },
  @{ id = 11; slug = 'kampung-kauman';       nama = 'Kampung Wisata Kauman';             cats = @('Category:Kauman Great Mosque'); queries = @('intitle:"Masjid Gedhe Kauman"', 'intitle:"Kauman" Yogyakarta') },
  @{ id = 12; slug = 'tebing-breksi';        nama = 'Tebing Breksi';                     cats = @('Category:Tebing Breksi'); queries = @('intitle:"Tebing Breksi"', 'intitle:"Breksi"') },
  @{ id = 13; slug = 'bukit-klangon';        nama = 'Bukit Klangon';                     cats = @(); queries = @('intitle:"Klangon"') },
  @{ id = 14; slug = 'ledok-sambi';          nama = 'Ledok Sambi Ecopark';               cats = @(); queries = @('intitle:"Ledok Sambi"', 'intitle:"Ledoksambi"') },
  @{ id = 15; slug = 'blue-lagoon';          nama = 'Blue Lagoon Jogja';                 cats = @(); queries = @('intitle:"Blue Lagoon" Yogyakarta', 'intitle:"Blue Lagoon" Sleman') },
  @{ id = 16; slug = 'candi-prambanan';      nama = 'Candi Prambanan';                   cats = @('Category:Prambanan'); queries = @('intitle:"Prambanan"') },
  @{ id = 17; slug = 'candi-ijo';            nama = 'Candi Ijo';                         cats = @('Category:Candi Ijo'); queries = @('intitle:"Candi Ijo"') },
  @{ id = 18; slug = 'museum-merapi';        nama = 'Museum Gunungapi Merapi';           cats = @('Category:Merapi Volcano Museum'); queries = @('intitle:"Museum Gunungapi Merapi"', 'intitle:"Merapi Volcano Museum"') },
  @{ id = 19; slug = 'sindu-kusuma-edupark'; nama = 'Sindu Kusuma Edupark (SKE)';        cats = @(); queries = @('intitle:"Sindu Kusuma"') },
  @{ id = 20; slug = 'bhumi-merapi';         nama = 'Agrowisata Bhumi Merapi';           cats = @(); queries = @('intitle:"Bhumi Merapi"') },
  @{ id = 21; slug = 'jogja-exotarium';      nama = 'Jogja Exotarium Mini Zoo';          cats = @(); queries = @('intitle:"Jogja Exotarium"', 'intitle:"Exotarium"') },
  @{ id = 22; slug = 'jejamuran';            nama = 'Jejamuran Resto & Wisata Jamur';    cats = @(); queries = @('intitle:"Jejamuran"') },
  @{ id = 23; slug = 'kopi-klotok';          nama = 'Warung Kopi Klotok Pakem';          cats = @(); queries = @('intitle:"Kopi Klotok"') },
  @{ id = 24; slug = 'desa-pentingsari';     nama = 'Desa Wisata Pentingsari';           cats = @(); queries = @('intitle:"Pentingsari"') },
  @{ id = 25; slug = 'desa-brayut';          nama = 'Desa Wisata Brayut';                cats = @(); queries = @('intitle:"Brayut"') }
)

Write-Host ''
Write-Host '=== JogjaJelajah — Unduh Galeri Multi-Sudut (100% Foto Tempat yang Sama) ===' -ForegroundColor Yellow
Write-Host "Folder galeri: $GalleryDir"
Write-Host ''

$MaxExtra = 4 # Hingga 4 foto tambahan per tempat (total 5 foto termasuk foto utama)
$ManifestObj = [ordered]@{}

foreach ($place in $Places) {
  $slug = $place.slug
  $existing = @()
  for ($n = 2; $n -le ($MaxExtra + 1); $n++) {
    $f = Join-Path $GalleryDir "$slug-$n.jpg"
    if ((Test-Path $f) -and ((Get-Item $f).Length -gt 6000) -and (-not $Force)) {
      $existing += "assets/images/gallery/$slug-$n.jpg"
    }
  }

  if ($existing.Count -ge $MaxExtra) {
    Write-Host ("[{0,2}/25] {1} ... sudah punya {2} foto galeri" -f $place.id, $place.nama, $existing.Count) -ForegroundColor DarkGray
    $ManifestObj[[string]$place.id] = $existing
    continue
  }

  $pool = @()
  $seenUrls = @{}

  foreach ($cat in $place.cats) {
    $items = Collect-FromCategory -Category $cat
    foreach ($it in $items) {
      if (-not $seenUrls.ContainsKey($it.url)) {
        $seenUrls[$it.url] = $true
        $pool += $it
      }
    }
    if ($pool.Count -ge 8) { break }
    Start-Sleep -Milliseconds 500
  }

  if ($pool.Count -lt $MaxExtra) {
    foreach ($q in $place.queries) {
      $items = Collect-StrictSearch -Query $q
      foreach ($it in $items) {
        if (-not $seenUrls.ContainsKey($it.url)) {
          $seenUrls[$it.url] = $true
          $pool += $it
        }
      }
      if ($pool.Count -ge 8) { break }
      Start-Sleep -Milliseconds 500
    }
  }

  # Lewati foto pertama kalau sama persis dengan kemungkinan thumbnail utama Wikipedia, ambil sudut pandang unik lainnya
  $savedPaths = @($existing)
  $slot = $savedPaths.Count + 2
  $poolIdx = 0

  foreach ($cand in $pool) {
    if ($savedPaths.Count -ge $MaxExtra) { break }
    $poolIdx++
    # Jika jumlah kandidat cukup banyak (>5), lewati item ke-1 agar lebih bervariasi dengan foto utama
    if ($pool.Count -gt 5 -and $poolIdx -eq 1) { continue }

    $outFile = Join-Path $GalleryDir "$slug-$slot.jpg"
    if (Save-Photo -Uri $cand.url -OutFile $outFile) {
      $savedPaths += "assets/images/gallery/$slug-$slot.jpg"
      $slot++
      Start-Sleep -Milliseconds 1400
    }
  }

  $ManifestObj[[string]$place.id] = $savedPaths
  $color = if ($savedPaths.Count -gt 0) { 'Green' } else { 'DarkGray' }
  Write-Host ("[{0,2}/25] {1} ... +{2} foto sudut pandang tambahan" -f $place.id, $place.nama, $savedPaths.Count) -ForegroundColor $color
  Start-Sleep -Milliseconds 900
}

# Tulis frontend/js/gallery-manifest.js otomatis
$json = $ManifestObj | ConvertTo-Json -Depth 4
$jsContent = @"
/**
 * Daftar foto galeri tambahan per ID destinasi (100% foto asli dari tempat yang sama).
 * Dihasilkan otomatis oleh scripts/pasang-galeri.ps1
 */
window.GALLERY_MANIFEST = $json;
"@
Set-Content -Path $ManifestPath -Value $jsContent -Encoding UTF8

Write-Host ''
Write-Host "Selesai! Manifest galeri ditulis ke: frontend\js\gallery-manifest.js" -ForegroundColor Cyan
Write-Host 'Tips: Kamu juga bisa taruh foto tambahan manual (misal candi-prambanan-2.jpg) ke assets\images\gallery\ lalu jalankan ulang script ini!' -ForegroundColor Gray
Write-Host 'Sekarang refresh browser (F5) dan klik Candi Prambanan, Keraton, Taman Sari, Malioboro, Tebing Breksi, dll!' -ForegroundColor Green

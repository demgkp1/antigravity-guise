$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

# Check Node.js >= 22
$nodeCmd = Get-Command node -CommandType Application -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  Write-Host "[agy-guise] Node.js not found. Please install Node.js >= 22 from https://nodejs.org/ and retry." -ForegroundColor Red
  exit 1
}

$nodeVersionRaw = (& $nodeCmd.Source -p "process.versions.node" 2>$null | Out-String).Trim()
$nodeMajor = 0
if ($nodeVersionRaw -match '^(\d+)\.') {
  $nodeMajor = [int]$Matches[1]
}
if ($nodeMajor -lt 22) {
  Write-Host "[agy-guise] Node.js >= 22 is required (detected v$nodeVersionRaw). Please upgrade at https://nodejs.org/." -ForegroundColor Red
  exit 1
}

$repo = 'demgkp1/antigravity-guise'
$version = if ($env:AGY_GUISE_VERSION) { $env:AGY_GUISE_VERSION.Trim() } else { 'latest' }

if ([string]::IsNullOrWhiteSpace($version) -or $version -eq 'latest') {
  $baseUrl = "https://github.com/$repo/releases/latest/download"
} else {
  if ($version -notmatch '^v') {
    $version = "v$version"
  }
  $baseUrl = "https://github.com/$repo/releases/download/$version"
}

$downloadUrl = "$baseUrl/agy-guise.zip"
$checksumsUrl = "$baseUrl/SHA256SUMS.txt"

$tmpDir = Join-Path ([System.IO.Path]::GetTempPath()) ("agy-guise-install-" + [System.Guid]::NewGuid().ToString('N'))
$zipPath = Join-Path $tmpDir 'agy-guise.zip'
$sumsPath = Join-Path $tmpDir 'SHA256SUMS.txt'
$extractDir = Join-Path $tmpDir 'extract'

try {
  New-Item -ItemType Directory -Path $extractDir -Force | Out-Null

  Write-Host "[agy-guise] Downloading $downloadUrl ..." -ForegroundColor Cyan
  Invoke-WebRequest -Uri $downloadUrl -OutFile $zipPath -UseBasicParsing

  if ($env:AGY_GUISE_SKIP_VERIFY -eq '1') {
    Write-Host "[agy-guise] Skipping SHA256 verification (AGY_GUISE_SKIP_VERIFY=1)." -ForegroundColor Yellow
  } else {
    Write-Host "[agy-guise] Verifying SHA256 checksum..." -ForegroundColor Cyan
    Invoke-WebRequest -Uri $checksumsUrl -OutFile $sumsPath -UseBasicParsing

    $expectedHash = $null
    foreach ($line in @(Get-Content -LiteralPath $sumsPath)) {
      if ($line -match '^\s*([0-9a-fA-F]{64})\s+\*?(?:\./)?agy-guise\.zip\s*$') {
        $expectedHash = $Matches[1].ToLowerInvariant()
        break
      }
    }
    if (-not $expectedHash) {
      throw "Could not find SHA256 checksum for agy-guise.zip in SHA256SUMS.txt"
    }

    $actualHash = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualHash -ne $expectedHash) {
      throw "SHA256 checksum mismatch for agy-guise.zip. Expected: $expectedHash, Actual: $actualHash"
    }
    Write-Host "[agy-guise] SHA256 checksum verified." -ForegroundColor Green
  }

  Write-Host "[agy-guise] Extracting archive..." -ForegroundColor Cyan
  Expand-Archive -LiteralPath $zipPath -DestinationPath $extractDir -Force

  $pkgDir = Join-Path $extractDir 'agy-guise'
  if (-not (Test-Path -LiteralPath (Join-Path $pkgDir 'bin\agy-guise.mjs'))) {
    $pkgDir = $extractDir
  }
  $cliPath = Join-Path $pkgDir 'bin\agy-guise.mjs'
  if (-not (Test-Path -LiteralPath $cliPath)) {
    throw "Extracted archive does not contain bin/agy-guise.mjs"
  }

  Write-Host "[agy-guise] Installing AGY Guise plugin..." -ForegroundColor Cyan
  & $nodeCmd.Source $cliPath install-plugin
  if ($LASTEXITCODE -ne 0) {
    throw "agy-guise install-plugin failed with exit code $LASTEXITCODE"
  }

  # Silently apply once if Antigravity is currently running; ignore if not running
  try {
    & $nodeCmd.Source $cliPath once *> $null
  } catch {}
  $global:LASTEXITCODE = 0

  Write-Host "[agy-guise] Installation complete! AGY Guise is registered in ~/.gemini/config/config.json." -ForegroundColor Green

  $cdpOverride = if ($env:AG_CDP_PORT) { $env:AG_CDP_PORT.Trim() } else { '' }
  $cdpDetected = $false
  $cdpPortFile = ''
  if ($cdpOverride) {
    if ($cdpOverride -match '^\d+$') {
      $cdpDetected = $true
    } else {
      $cdpPortFile = $cdpOverride
      $cdpDetected = Test-Path -LiteralPath $cdpPortFile
    }
  } else {
    $appDataDir = if ($env:APPDATA) { $env:APPDATA } else { Join-Path $HOME 'AppData\Roaming' }
    $cdpPortFile = Join-Path $appDataDir 'Antigravity\DevToolsActivePort'
    $cdpDetected = Test-Path -LiteralPath $cdpPortFile
  }

  $installedCli = Join-Path $HOME '.gemini\config\plugins\agy-guise\bin\agy-guise.mjs'
  if (-not $cdpDetected) {
    Write-Host ""
    Write-Host "[agy-guise] NOTE: Antigravity CDP port file was not detected at:" -ForegroundColor Yellow
    Write-Host "  $cdpPortFile" -ForegroundColor Yellow
    Write-Host "[agy-guise] To enable live appearance injection on Windows:" -ForegroundColor Yellow
    Write-Host "  1. Right-click your Antigravity shortcut -> Properties -> Shortcut tab."
    Write-Host "  2. In the Target field, append a space and --remote-debugging-port=9222 after the closing quote."
    Write-Host '     Example: "C:\Path\To\Antigravity.exe" --remote-debugging-port=9222'
    Write-Host "  3. Click OK, fully close Antigravity (including tray/background processes), and relaunch via that shortcut."
    Write-Host ""
    Write-Host "[agy-guise] Check connection status anytime with:" -ForegroundColor Cyan
    Write-Host "  node `"$installedCli`" status"
  } else {
    Write-Host "[agy-guise] Check status anytime with: node `"$installedCli`" status" -ForegroundColor Cyan
  }
} finally {
  if (Test-Path -LiteralPath $tmpDir) {
    Remove-Item -LiteralPath $tmpDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}

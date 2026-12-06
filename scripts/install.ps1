$ErrorActionPreference = 'Stop'

# Check Node.js >= 22
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  Write-Host "[agy-guise] 未检测到 Node.js（需要 Node.js >= 22）。请先安装后重试：https://nodejs.org/" -ForegroundColor Red
  Write-Host "[agy-guise] Node.js not found. Please install Node.js >= 22 from https://nodejs.org/ and retry." -ForegroundColor Red
  exit 1
}

$nodeVersionRaw = (& $nodeCmd.Source -p "process.versions.node" 2>$null)
if ($null -eq $nodeVersionRaw) {
  $nodeVersionRaw = ''
}
$nodeVersionRaw = $nodeVersionRaw.Trim()
$nodeMajor = 0
if ($nodeVersionRaw -match '^(\d+)\.') {
  $nodeMajor = [int]$Matches[1]
}
if ($nodeMajor -lt 22) {
  Write-Host "[agy-guise] 当前 Node.js 版本过低 (v$nodeVersionRaw)，需要 Node.js >= 22。请升级后重试：https://nodejs.org/" -ForegroundColor Red
  Write-Host "[agy-guise] Node.js >= 22 is required (detected v$nodeVersionRaw). Please upgrade at https://nodejs.org/." -ForegroundColor Red
  exit 1
}

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$repo = 'demgkp1/antigravity-guise'
$version = if ($env:AGY_GUISE_VERSION) { $env:AGY_GUISE_VERSION.Trim() } else { 'latest' }

if ([string]::IsNullOrWhiteSpace($version) -or $version -eq 'latest') {
  $downloadUrl = "https://github.com/$repo/releases/latest/download/agy-guise.zip"
} else {
  if ($version -notmatch '^v') {
    $version = "v$version"
  }
  $downloadUrl = "https://github.com/$repo/releases/download/$version/agy-guise.zip"
}

$tmpDir = Join-Path ([System.IO.Path]::GetTempPath()) ("agy-guise-install-" + [System.Guid]::NewGuid().ToString('N'))
$zipPath = Join-Path $tmpDir 'agy-guise.zip'
$extractDir = Join-Path $tmpDir 'extract'

try {
  New-Item -ItemType Directory -Path $extractDir -Force | Out-Null

  Write-Host "[agy-guise] Downloading $downloadUrl ..." -ForegroundColor Cyan
  Invoke-WebRequest -Uri $downloadUrl -OutFile $zipPath -UseBasicParsing

  Write-Host "[agy-guise] Extracting archive..." -ForegroundColor Cyan
  Expand-Archive -LiteralPath $zipPath -DestinationPath $extractDir -Force

  $pkgDir = Join-Path $extractDir 'agy-guise'
  if (-not (Test-Path (Join-Path $pkgDir 'bin\agy-guise.mjs'))) {
    $pkgDir = $extractDir
  }
  $cliPath = Join-Path $pkgDir 'bin\agy-guise.mjs'
  if (-not (Test-Path $cliPath)) {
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
} finally {
  if (Test-Path $tmpDir) {
    Remove-Item -LiteralPath $tmpDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}

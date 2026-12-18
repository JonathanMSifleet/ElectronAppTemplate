$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Remove-PathWithRetries {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Path,
    [int]$MaxAttempts = 5,
    [int]$DelayMilliseconds = 750
  )

  for ($attempt = 1; $attempt -le $MaxAttempts; $attempt++) {
    try {
      if (Test-Path -LiteralPath $Path -PathType Container) {
        # Windows PowerShell 5.1 Remove-Item recurses one path segment at a
        # time and is orders of magnitude slower on Electron's node_modules
        # tree; cmd's rd is the native recursive delete.
        & cmd.exe /d /c "rd /s /q `"$Path`"" 2>$null | Out-Null
        if (Test-Path -LiteralPath $Path) {
          throw "Directory still exists after native recursive delete"
        }
      } else {
        Remove-Item -LiteralPath $Path -Force -ErrorAction Stop
      }
      return
    } catch {
      if ($attempt -eq $MaxAttempts) {
        throw "Failed to remove '$Path' after $MaxAttempts attempts. Close any running app or file explorer window using dist, then retry. Error: $($_.Exception.Message)"
      }

      Write-Host "dist cleanup is locked (attempt $attempt/$MaxAttempts). Retrying..."
      Start-Sleep -Milliseconds $DelayMilliseconds
    }
  }
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$distRoot = Join-Path $repoRoot 'dist'
Set-Location $repoRoot

if (-not (Get-Command yarn -ErrorAction SilentlyContinue)) {
  throw 'yarn is required but was not found in PATH.'
}

if (-not (Test-Path (Join-Path $repoRoot 'node_modules'))) {
  Write-Host 'Installing dependencies with yarn install --frozen-lockfile...'
  yarn install --frozen-lockfile
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
}

if (Test-Path $distRoot) {
  Write-Host 'Removing previous packaging artifacts...'

  $staleArtifacts = @(
    (Join-Path $distRoot 'win-unpacked'),
    (Join-Path $distRoot 'builder-debug.yml'),
    (Join-Path $distRoot 'builder-effective-config.yaml'),
    (Join-Path $distRoot '.icon-ico')
  )

  $staleArtifacts += @(
    Get-ChildItem -Path $distRoot -File -Force -ErrorAction SilentlyContinue |
      Where-Object { $_.Extension -in @('.exe', '.blockmap') -or $_.Name -like 'latest*.yml' } |
      Select-Object -ExpandProperty FullName
  )

  foreach ($staleArtifact in $staleArtifacts) {
    if (Test-Path $staleArtifact) {
      Remove-PathWithRetries -Path $staleArtifact
    }
  }
}

Write-Host 'Building application bundles...'
yarn build
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

Write-Host 'Packaging Windows installer...'
$env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
$package = Get-Content -Path (Join-Path $repoRoot 'package.json') -Raw | ConvertFrom-Json
$artifactName = "$($package.name)-`${version}-setup.`${ext}"

# signExecutable (not signAndEditExecutable): skip code signing but still stamp the
# app icon, version info and manifest into the exe, otherwise shortcuts and the
# taskbar show the default Electron icon.
$builderArgs = @(
  'electron-builder',
  '--config', 'config/electron-builder.yml',
  '--config.directories.output=dist',
  "--config.artifactName=$artifactName",
  '--config.win.signExecutable=false',
  '--win', 'nsis',
  '--x64',
  '--publish', 'never'
)
& yarn @builderArgs
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

$exeArtifacts = @()

if (Test-Path $distRoot) {
  # Only the top-level artifacts are deliverables; win-unpacked holds a second exe.
  $exeArtifacts = @(Get-ChildItem -Path $distRoot -Filter '*.exe' -File | Sort-Object FullName)
}

# electron-builder leaves debug/config dumps, an icon cache and the unpacked app in the
# output directory. They are not deliverables, so remove them all.
$intermediatePaths = @(
  (Join-Path $distRoot 'builder-debug.yml'),
  (Join-Path $distRoot 'builder-effective-config.yaml'),
  (Join-Path $distRoot '.icon-ico'),
  (Join-Path $distRoot 'win-unpacked')
)

foreach ($intermediatePath in $intermediatePaths) {
  if (Test-Path $intermediatePath) {
    Remove-PathWithRetries -Path $intermediatePath
  }
}

Write-Host ''
Write-Host 'Build complete.'

if ($exeArtifacts.Count -gt 0) {
  Write-Host 'Generated .exe artifacts:'
  foreach ($artifact in $exeArtifacts) {
    Write-Host " - $($artifact.FullName)"
  }
} else {
  Write-Warning 'No .exe artifacts were found under dist.'
}

Write-Host 'Removed intermediate packaging output (win-unpacked, builder-*.yml, .icon-ico).'

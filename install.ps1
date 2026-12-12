# Installs, updates, or uninstalls "opencode-fuel" for OpenCode Desktop (Electron) and OpenCode (Rune).
# Safe to re-run: creates backups, validates JSONC, and never overwrites user settings.
param(
    [switch]$Uninstall,
    [switch]$CleanLegacy,
    [ValidateSet("auto", "desktop", "rune", "all")]
    [string]$Target = "auto",
    [string]$ConfigDir = (Join-Path $env:USERPROFILE ".config\opencode"),
    [string]$RuneDir = (Join-Path $env:APPDATA "rune-opencode")
)

$ErrorActionPreference = "Stop"

$here       = Split-Path -Parent $MyInvocation.MyCommand.Path
$configFile = Join-Path $ConfigDir "opencode.jsonc"
$pluginDir  = Join-Path $ConfigDir "plugins\opencode-fuel"
$targetFile = Join-Path $pluginDir "gui-experimental.cjs"
$runePluginDir = Join-Path $RuneDir "plugins\opencode-fuel"
$stamp      = Get-Date -Format "yyyyMMdd-HHmmss"
$entry      = '"./plugins/opencode-fuel"'

function Read-Text([string]$path) { [System.IO.File]::ReadAllText($path) }
function Write-Text([string]$path, [string]$text) {
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($path, $text, $utf8)
}

function Strip-Jsonc([string]$raw) {
    $pattern = '"(?:[^"\\]|\\.)*"|//[^\r\n]*|/\*[\s\S]*?\*/'
    $kept = [regex]::Replace($raw, $pattern, {
        param($m)
        if ($m.Value.StartsWith('"')) { $m.Value } else { '' }
    })
    return [regex]::Replace($kept, ',(\s*[}\]])', '$1')
}

function Update-PluginsArray([string]$text, [string[]]$addEntries, [string[]]$removeEntries) {
    $nl = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
    $m = [regex]::Match($text, '"plugins"\s*:\s*\[')
    if ($m.Success) {
        $start = $m.Index + $m.Length
        $close = $text.IndexOf(']', $start)
        if ($close -lt 0) { throw "Could not parse the plugins array in $configFile" }

        $inner = $text.Substring($start, $close - $start)
        $innerClean = [regex]::Replace($inner, '"(?:[^"\\]|\\.)*"|//[^\r\n]*|/\*[\s\S]*?\*/', {
            param($mm)
            if ($mm.Value.StartsWith('"')) { $mm.Value } else { '' }
        })
        $items = @([regex]::Matches($innerClean, '"(?:[^"\\]|\\.)*"') | ForEach-Object { $_.Value })

        if ($removeEntries.Count -gt 0) {
            $items = @($items | Where-Object { $removeEntries -notcontains $_ })
        }
        foreach ($add in $addEntries) {
            if ($items -notcontains $add) { $items += $add }
        }

        if ($items.Count -eq 0) {
            return $text.Substring(0, $start) + $text.Substring($close)
        }
        $body = ($items | ForEach-Object { "    $_" }) -join ("," + $nl)
        return $text.Substring(0, $start) + $nl + $body + $nl + '  ' + $text.Substring($close)
    }

    if ($addEntries.Count -eq 0) { return $text }
    $i = $text.IndexOf('{')
    if ($i -lt 0) { throw "Could not parse $configFile" }
    $rest = $text.Substring($i + 1).TrimStart()
    $comma = if ($rest.StartsWith('}')) { '' } else { ',' }
    $body = ($addEntries | ForEach-Object { "    $_" }) -join ("," + $nl)
    $insert = $nl + '  "plugins": [' + $nl + $body + $nl + '  ]' + $comma
    return $text.Insert($i + 1, $insert)
}

$doDesktop = ($Target -eq "desktop" -or $Target -eq "all" -or ($Target -eq "auto" -and (Test-Path -LiteralPath $configFile)))
$doRune    = ($Target -eq "rune"    -or $Target -eq "all" -or ($Target -eq "auto" -and (Test-Path -LiteralPath $RuneDir)))

Write-Host ""
Write-Host "opencode-fuel installer (target: $Target)"
Write-Host "  Desktop (Electron): $doDesktop ($ConfigDir)"
Write-Host "  OpenCode (Rune):    $doRune ($RuneDir)"
Write-Host ""

if (-not $doDesktop -and -not $doRune) {
    throw "Neither OpenCode Desktop ($configFile) nor OpenCode Rune ($RuneDir) was found."
}

if ($Uninstall) {
    if ($doDesktop -and (Test-Path -LiteralPath $configFile)) {
        $text = Read-Text $configFile
        $backup = "$configFile.bak-$stamp"
        Copy-Item -LiteralPath $configFile -Destination $backup -Force
        Write-Host "[Desktop] backup -> $backup"

        $originalParses = $true
        try { $null = Strip-Jsonc $text | ConvertFrom-Json } catch { $originalParses = $false }

        $next = Update-PluginsArray -text $text -addEntries @() -removeEntries @($entry)
        if ($originalParses) {
            try { $null = Strip-Jsonc $next | ConvertFrom-Json }
            catch {
                Copy-Item -LiteralPath $backup -Destination $configFile -Force
                throw "Resulting opencode.jsonc did not parse; original restored."
            }
        }
        Write-Text $configFile $next
        if (Test-Path -LiteralPath $pluginDir) {
            Remove-Item -LiteralPath $pluginDir -Recurse -Force
        }
        Write-Host "[Desktop] uninstalled opencode-fuel (opencode-fuel.json preserved)"
    }
    if ($doRune -and (Test-Path -LiteralPath $runePluginDir)) {
        Remove-Item -LiteralPath $runePluginDir -Recurse -Force
        Write-Host "[Rune]    uninstalled opencode-fuel"
    }
    Write-Host ""
    Write-Host "Done. Restart OpenCode."
    exit 0
}

if ($doDesktop) {
    $sourceBundle = Join-Path $here "gui-experimental.cjs"
    if (-not (Test-Path -LiteralPath $sourceBundle)) {
        $sourceBundle = Join-Path $here "dist\gui-experimental.cjs"
    }
    if (-not (Test-Path -LiteralPath $sourceBundle)) {
        throw "Cannot find gui-experimental.cjs next to install.ps1 or in dist\gui-experimental.cjs"
    }

    if (-not (Test-Path -LiteralPath $configFile)) {
        throw "Config file not found: $configFile"
    }

    New-Item -ItemType Directory -Force -Path $pluginDir | Out-Null
    Copy-Item -LiteralPath $sourceBundle -Destination $targetFile -Force
    Write-Host "[Desktop] copied -> $targetFile"

    $text = Read-Text $configFile
    $backup = "$configFile.bak-$stamp"
    Copy-Item -LiteralPath $configFile -Destination $backup -Force
    Write-Host "[Desktop] backup -> $backup"

    $originalParses = $true
    try { $null = Strip-Jsonc $text | ConvertFrom-Json } catch { $originalParses = $false }

    $removeList = @()
    if ($CleanLegacy) {
        $removeList = @('"./plugins/opencode-go-rings"', '"@slkiser/opencode-quota"')
    }

    $next = Update-PluginsArray -text $text -addEntries @($entry) -removeEntries $removeList
    if ($originalParses) {
        try { $null = Strip-Jsonc $next | ConvertFrom-Json }
        catch {
            Copy-Item -LiteralPath $backup -Destination $configFile -Force
            throw "Resulting opencode.jsonc did not parse; original restored. $($_.Exception.Message)"
        }
    }

    Write-Text $configFile $next
    Write-Host "[Desktop] registered $entry in opencode.jsonc"

    if ($CleanLegacy) {
        $oldRings = Join-Path $ConfigDir "plugins\opencode-go-rings"
        if (Test-Path -LiteralPath $oldRings) {
            $archiveDir = Join-Path $ConfigDir "legacy-backup"
            $archiveTarget = Join-Path $archiveDir "opencode-go-rings-$stamp"
            New-Item -ItemType Directory -Force -Path $archiveDir | Out-Null
            Move-Item -LiteralPath $oldRings -Destination $archiveTarget -Force
            Write-Host "[Desktop] archived legacy plugin -> $archiveTarget"
        }
    }
}

if ($doRune) {
    $runeSrc = Join-Path $here "rune\opencode-fuel"
    if (-not (Test-Path -LiteralPath $runeSrc)) {
        $runeSrc = Join-Path $here "dist\rune\opencode-fuel"
    }
    if (-not (Test-Path -LiteralPath $runeSrc)) {
        throw "Cannot find Rune plugin folder rune\opencode-fuel or dist\rune\opencode-fuel"
    }

    New-Item -ItemType Directory -Force -Path $runePluginDir | Out-Null
    Copy-Item -Path (Join-Path $runeSrc "*") -Destination $runePluginDir -Recurse -Force
    Write-Host "[Rune]    copied -> $runePluginDir"
    Write-Host "[Rune]    on next launch, approve opencode-fuel in the trust prompt (or Settings -> Plugins)"
}

Write-Host ""
Write-Host "Done. Restart OpenCode Desktop / Rune to load opencode-fuel."
Write-Host ""

param(
    [switch]$Offline,
    [switch]$NoBrowser,
    [switch]$Repair,
    [string]$PythonPath
)
# HSR Team Organizer 11.0 Free - Windows portable Python bootstrap.
# Runtime URL and SHA-256 come from the official Python install-manager manifest.
# Never execute unverified downloads. No administrator, global install or PATH edits.
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$indexUrl = 'https://www.python.org/ftp/python/index-windows.json'
$releaseManifestUrl = 'https://www.python.org/ftp/python/3.14.11/windows-3.14.11.json'
$archValue = $env:PROCESSOR_ARCHITEW6432
if ([string]::IsNullOrWhiteSpace($archValue)) { $archValue = $env:PROCESSOR_ARCHITECTURE }
switch ($archValue) {
    'AMD64' { $arch = 'amd64' }
    'ARM64' { $arch = 'arm64' }
    'X86' { $arch = 'win32' }
    default { Write-Host "[BLAD] Nieobslugiwana architektura Windows: $archValue" -ForegroundColor Red; exit 1 }
}
$engineName = "python-portable-v2-$arch"
$runtimeRoot = Join-Path $env:LOCALAPPDATA 'HSRTeamOrganizer\runtime'
$runtime = Join-Path $runtimeRoot $engineName
$python = Join-Path $runtime 'python.exe'
$marker = Join-Path $runtime 'installed.json'
$probe = 'import sys, ssl, json, http.server, urllib.request, getpass; assert sys.version_info >= (3, 10); print(*sys.version_info[:3], sep=chr(46))'
$headers = @{'Cache-Control'='no-cache'; 'Pragma'='no-cache'}

function Test-Python([string]$path, [string]$requiredVersion = '') {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) {
        Write-Host '[TEST] Brak python.exe po rozpakowaniu.' -ForegroundColor Yellow
        return $false
    }
    # Windows PowerShell 5.1 can strip nested double quotes from native -c arguments.
    # Pass a single, explicitly quoted, quote-free Python expression directly to CreateProcess.
    # Never use cmd.exe, Invoke-Expression or a shell for this test.
    $process = $null
    try {
        $info = New-Object System.Diagnostics.ProcessStartInfo
        $info.FileName = $path
        $info.WorkingDirectory = [System.IO.Path]::GetDirectoryName($path)
        $info.Arguments = '-I -c "' + $probe + '"'
        $info.UseShellExecute = $false
        $info.CreateNoWindow = $true
        $info.RedirectStandardOutput = $true
        $info.RedirectStandardError = $true
        $process = New-Object System.Diagnostics.Process
        $process.StartInfo = $info
        if (!$process.Start()) { throw 'Nie udalo sie uruchomic python.exe.' }
        $stdoutTask = $process.StandardOutput.ReadToEndAsync()
        $stderrTask = $process.StandardError.ReadToEndAsync()
        if (!$process.WaitForExit(20000)) {
            try { $process.Kill(); $process.WaitForExit() } catch {}
            throw 'Test python.exe przekroczyl 20 sekund.'
        }
        $output = $stdoutTask.GetAwaiter().GetResult().Trim()
        $err = $stderrTask.GetAwaiter().GetResult().Trim()
        $code = $process.ExitCode
        if ($code -ne 0) {
            Write-Host "[TEST] python.exe zakonczyl sie kodem $code (0x$($code.ToString('X8')))." -ForegroundColor Red
            if ($err) { Write-Host "[TEST] Python stderr: $err" -ForegroundColor Yellow }
            if ($output) { Write-Host "[TEST] Python stdout: $output" -ForegroundColor Yellow }
            return $false
        }
        if ($output -notmatch '^[0-9]+\.[0-9]+\.[0-9]+$') {
            Write-Host "[TEST] Nieoczekiwana odpowiedz Pythona: $output" -ForegroundColor Yellow
            if ($err) { Write-Host "[TEST] Python stderr: $err" -ForegroundColor Yellow }
            return $false
        }
        if ($requiredVersion -and $output -ne $requiredVersion) {
            Write-Host "[TEST] Oczekiwana wersja $requiredVersion, wykryto $output." -ForegroundColor Yellow
            return $false
        }
        Write-Host "[TEST] Python $output i biblioteki SSL/HTTP dzialaja." -ForegroundColor Green
        return $true
    } catch {
        Write-Host "[TEST] $($_.Exception.Message)" -ForegroundColor Red
        return $false
    } finally {
        if ($process) { $process.Dispose() }
    }
}
function Test-CachedRuntime {
    if (!(Test-Path -LiteralPath $marker -PathType Leaf)) { return $false }
    try {
        $saved = Get-Content -LiteralPath $marker -Raw | ConvertFrom-Json
        if ($saved.version -notmatch '^3\.(13|14)\.[0-9]+$' -or $saved.sha256 -notmatch '^[0-9a-f]{64}$' -or $saved.arch -ne $arch) { return $false }
        return (Test-Python $python $saved.version)
    } catch { return $false }
}
function Read-PythonManifest([string]$manifestUrl) {
    # Official HTTPS origin only; redirects are not accepted and TLS validation stays enabled.
    $manifest = Invoke-RestMethod -UseBasicParsing -Uri $manifestUrl -Headers $headers -MaximumRedirection 0 -TimeoutSec 60
    if ($manifest -is [string]) { $manifest = $manifest | ConvertFrom-Json }
    if (!$manifest -or !$manifest.versions) { throw 'Manifest nie zawiera listy wersji.' }
    $candidates = @(
        foreach ($entry in $manifest.versions) {
            $v = [string]$entry.'sort-version'
            # Accept stable CPython 3.13/3.14 only, no free-threaded or preview builds.
            if ($v -notmatch '^3\.(13|14)\.[0-9]+$') { continue }
            $expectedUrl = "https://www.python.org/ftp/python/$v/python-$v-embeddable-$arch.zip"
            if ([string]$entry.url -cne $expectedUrl) { continue }
            $hash = ([string]$entry.hash.sha256).ToLowerInvariant()
            if ($hash -notmatch '^[0-9a-f]{64}$') { continue }
            [PSCustomObject]@{Version=$v; Url=$expectedUrl; Sha256=$hash; Manifest=$manifestUrl}
        }
    )
    if ($candidates.Count -eq 0) { throw "Brak zgodnego przenosnego Pythona ($arch) w manifescie." }
    return ($candidates | Sort-Object -Property @{Expression={[version]$_.Version};Descending=$true} | Select-Object -First 1)
}
function Get-PythonPackage {
    foreach ($manifestUrl in @($indexUrl, $releaseManifestUrl)) {
        try { return (Read-PythonManifest $manifestUrl) }
        catch { Write-Host "Nie odczytano manifestu $manifestUrl : $($_.Exception.Message)" -ForegroundColor Yellow }
    }
    throw 'Nie udalo sie pobrac oficjalnego manifestu Pythona. Nie pobrano ani nie uruchomiono runtime.'
}

$mutex = $null
$locked = $false
$stage = $null
$archive = $null
try {
    Set-Location -LiteralPath $root
    foreach ($required in @('server.py', 'index.html', 'app.js', 'data.js', 'styles.css')) {
        if (!(Test-Path -LiteralPath (Join-Path $root $required) -PathType Leaf)) { throw "Brak $required. Rozpakuj caly ZIP do jednego folderu." }
    }
    if ($PythonPath) {
        # Explicit escape hatch for a functioning Python installed by the user.
        $python = (Resolve-Path -LiteralPath $PythonPath).ProviderPath
        if (!(Test-Python $python)) { throw 'Podany interpreter nie przeszedl testu. Potrzebny jest Python 3.10+.' }
    } else {
        New-Item -ItemType Directory -Path $runtimeRoot -Force | Out-Null
        $mutex = [System.Threading.Mutex]::new($false, "Local\HSRTeamOrganizer-$engineName")
        try { $locked = $mutex.WaitOne([TimeSpan]::FromMinutes(5)) }
        catch [System.Threading.AbandonedMutexException] { $locked = $true }
        if (!$locked) { throw 'Inna instalacja runtime nadal trwa. Sprobuj ponownie.' }
        if ($Repair -or !(Test-CachedRuntime)) {
            [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
            Write-Host 'Sprawdzam oficjalny manifest instalacyjny Python.org...'
            $package = Get-PythonPackage
            Write-Host "Pobieram Python $($package.Version) ($arch). Nie potrzeba instalacji systemowej ani administratora."
            Write-Host "Zrodlo: $($package.Url)"
            $id = [Guid]::NewGuid().ToString('N')
            $archive = Join-Path $runtimeRoot "$engineName-$id.zip"
            $stage = Join-Path $runtimeRoot "$engineName-$id.tmp"
            $oldProgress = $ProgressPreference
            try {
                $ProgressPreference = 'SilentlyContinue'
                # Retry once on a bad archive (e.g. stale/truncated proxy response).
                for ($attempt=1; $attempt -le 2; $attempt++) {
                    Invoke-WebRequest -UseBasicParsing -Uri $package.Url -Headers $headers -MaximumRedirection 0 -OutFile $archive -TimeoutSec 180
                    $actual = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant()
                    if ($actual -ceq $package.Sha256) { break }
                    $size = (Get-Item -LiteralPath $archive).Length
                    Write-Host "SHA-256 oczekiwana: $($package.Sha256)" -ForegroundColor Yellow
                    Write-Host "SHA-256 pobrana:    $actual ($size bajtow)" -ForegroundColor Yellow
                    if ($attempt -eq 2) { throw 'Suma SHA-256 nie zgadza sie z manifestem. Plik nie zostanie rozpakowany ani uruchomiony.' }
                    Remove-Item -LiteralPath $archive -Force
                    Write-Host 'Ponawiam pobranie z oficjalnego adresu...'
                }
            } finally { $ProgressPreference = $oldProgress }
            Write-Host 'SHA-256 zgodna z manifestem. Rozpakowuje runtime...'
            Expand-Archive -LiteralPath $archive -DestinationPath $stage
            $stagedPython = Join-Path $stage 'python.exe'
            if (!(Test-Python $stagedPython $package.Version)) { throw 'Runtime nie przeszedl testu. Szczegoly znajduja sie w komunikacie [TEST] powyzej.' }
            @{version=$package.Version; sha256=$package.Sha256; arch=$arch; source=$package.Url; manifest=$package.Manifest} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stage 'installed.json') -Encoding ASCII
            if (Test-Path -LiteralPath $runtime) { Remove-Item -LiteralPath $runtime -Force -Recurse }
            Move-Item -LiteralPath $stage -Destination $runtime
            $stage = $null
            Write-Host 'Gotowe. Kolejne uruchomienia nie beda pobierac Pythona.' -ForegroundColor Green
        } else { Write-Host 'Znaleziono sprawdzony Python portable.' -ForegroundColor Green }
    }
} catch {
    Write-Host "[BLAD] $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Jesli pobieranie jest blokowane, sprawdz polaczenie z python.org lub zainstaluj oficjalny Python z https://www.python.org/downloads/windows/.'
    Write-Host 'Po instalacji mozesz uzyc py -3 server.py lub START_WINDOWS.bat -PythonPath "C:\sciezka\python.exe".'
    exit 1
} finally {
    if ($archive -and (Test-Path -LiteralPath $archive)) { Remove-Item -LiteralPath $archive -Force -ErrorAction SilentlyContinue }
    if ($stage -and (Test-Path -LiteralPath $stage)) { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
    if ($locked -and $mutex) { $mutex.ReleaseMutex() }
    if ($mutex) { $mutex.Dispose() }
}

$serverArgs = @((Join-Path $root 'server.py'))
if ($Offline) { $serverArgs += '--offline' }
if ($NoBrowser) { $serverArgs += '--no-browser' }
Write-Host 'Uruchamiam HSR Team Organizer...'
& $python @serverArgs
exit $LASTEXITCODE

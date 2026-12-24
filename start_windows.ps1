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
    default { Write-Host "[ERROR] Unsupported Windows architecture: $archValue" -ForegroundColor Red; exit 1 }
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
        Write-Host '[TEST] python.exe missing after extraction.' -ForegroundColor Yellow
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
        if (!$process.Start()) { throw 'Could not start python.exe.' }
        $stdoutTask = $process.StandardOutput.ReadToEndAsync()
        $stderrTask = $process.StandardError.ReadToEndAsync()
        if (!$process.WaitForExit(20000)) {
            try { $process.Kill(); $process.WaitForExit() } catch {}
            throw 'python.exe test timed out after 20 seconds.'
        }
        $output = $stdoutTask.GetAwaiter().GetResult().Trim()
        $err = $stderrTask.GetAwaiter().GetResult().Trim()
        $code = $process.ExitCode
        if ($code -ne 0) {
            Write-Host "[TEST] python.exe exited with code $code (0x$($code.ToString('X8')))." -ForegroundColor Red
            if ($err) { Write-Host "[TEST] Python stderr: $err" -ForegroundColor Yellow }
            if ($output) { Write-Host "[TEST] Python stdout: $output" -ForegroundColor Yellow }
            return $false
        }
        if ($output -notmatch '^[0-9]+\.[0-9]+\.[0-9]+$') {
            Write-Host "[TEST] Unexpected Python response: $output" -ForegroundColor Yellow
            if ($err) { Write-Host "[TEST] Python stderr: $err" -ForegroundColor Yellow }
            return $false
        }
        if ($requiredVersion -and $output -ne $requiredVersion) {
            Write-Host "[TEST] Expected version $requiredVersion, detected $output." -ForegroundColor Yellow
            return $false
        }
        Write-Host "[TEST] Python $output and SSL/HTTP libraries are working." -ForegroundColor Green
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
    if (!$manifest -or !$manifest.versions) { throw 'Manifest contains no version list.' }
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
    if ($candidates.Count -eq 0) { throw "No compatible portable Python ($arch) in the manifest." }
    return ($candidates | Sort-Object -Property @{Expression={[version]$_.Version};Descending=$true} | Select-Object -First 1)
}
function Get-PythonPackage {
    foreach ($manifestUrl in @($indexUrl, $releaseManifestUrl)) {
        try { return (Read-PythonManifest $manifestUrl) }
        catch { Write-Host "Could not read manifest $manifestUrl : $($_.Exception.Message)" -ForegroundColor Yellow }
    }
    throw 'Could not download the official Python manifest. Runtime was not downloaded or launched.'
}

$mutex = $null
$locked = $false
$stage = $null
$archive = $null
try {
    Set-Location -LiteralPath $root
    foreach ($required in @('server.py', 'index.html', 'app.js', 'data.js', 'styles.css')) {
        if (!(Test-Path -LiteralPath (Join-Path $root $required) -PathType Leaf)) { throw "Missing $required. Extract the entire ZIP into one folder." }
    }
    if ($PythonPath) {
        # Explicit escape hatch for a functioning Python installed by the user.
        $python = (Resolve-Path -LiteralPath $PythonPath).ProviderPath
        if (!(Test-Python $python)) { throw 'The specified interpreter failed the test. Python 3.10+ is required.' }
    } else {
        New-Item -ItemType Directory -Path $runtimeRoot -Force | Out-Null
        $mutex = [System.Threading.Mutex]::new($false, "Local\HSRTeamOrganizer-$engineName")
        try { $locked = $mutex.WaitOne([TimeSpan]::FromMinutes(5)) }
        catch [System.Threading.AbandonedMutexException] { $locked = $true }
        if (!$locked) { throw 'Another runtime installation is in progress. Try again.' }
        if ($Repair -or !(Test-CachedRuntime)) {
            [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
            Write-Host 'Checking the official Python.org installation manifest...'
            $package = Get-PythonPackage
            Write-Host "Downloading Python $($package.Version) ($arch). No system installation or administrator privileges required."
            Write-Host "Source: $($package.Url)"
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
                    Write-Host "Expected SHA-256: $($package.Sha256)" -ForegroundColor Yellow
                    Write-Host "Downloaded SHA-256:    $actual ($size bytes)" -ForegroundColor Yellow
                    if ($attempt -eq 2) { throw 'SHA-256 does not match the manifest. The file will not be extracted or launched.' }
                    Remove-Item -LiteralPath $archive -Force
                    Write-Host 'Retrying download from the official URL...'
                }
            } finally { $ProgressPreference = $oldProgress }
            Write-Host 'SHA-256 matches the manifest. Extracting runtime...'
            Expand-Archive -LiteralPath $archive -DestinationPath $stage
            $stagedPython = Join-Path $stage 'python.exe'
            if (!(Test-Python $stagedPython $package.Version)) { throw 'Runtime failed the test. See the [TEST] message above.' }
            @{version=$package.Version; sha256=$package.Sha256; arch=$arch; source=$package.Url; manifest=$package.Manifest} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stage 'installed.json') -Encoding ASCII
            if (Test-Path -LiteralPath $runtime) { Remove-Item -LiteralPath $runtime -Force -Recurse }
            Move-Item -LiteralPath $stage -Destination $runtime
            $stage = $null
            Write-Host 'Done. Future launches will reuse Python.' -ForegroundColor Green
        } else { Write-Host 'Verified portable Python found.' -ForegroundColor Green }
    }
} catch {
    Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'If the download is blocked, check your connection to python.org or install official Python from https://www.python.org/downloads/windows/.'
    Write-Host 'After installation you can use py -3 server.py or START_WINDOWS.bat -PythonPath "C:\path\python.exe".'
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
Write-Host 'Starting HSR Team Organizer...'
& $python @serverArgs
exit $LASTEXITCODE

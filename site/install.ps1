# markdown-fixer installer for Windows
#
#   irm https://markdown-fixer.gh.miniasp.com/install.ps1 | iex
#
# To pin a version or choose the install directory, set an environment variable first:
#
#   $env:MARKDOWN_FIXER_VERSION = '0.2.0'; irm https://markdown-fixer.gh.miniasp.com/install.ps1 | iex
#
# Downloads the prebuilt binary from GitHub Releases, verifies it against its .sha256,
# copies it into the install directory and adds that directory to the user PATH.
# Uses only what ships with Windows PowerShell 5.1 or later; nothing else to install.
#
# This file must stay pure ASCII: Windows PowerShell 5.1 decodes `irm` responses without a
# charset as Latin-1, which would garble any non-ASCII text in the script.
#
# Environment variables:
#   MARKDOWN_FIXER_VERSION         version to install (default: latest)
#   MARKDOWN_FIXER_INSTALL_DIR     install directory (default: %LOCALAPPDATA%\Programs\markdown-fixer\bin)
#   MARKDOWN_FIXER_TARGET          release target, e.g. x86_64-pc-windows-msvc
#   MARKDOWN_FIXER_NO_MODIFY_PATH  set to 1 to leave the user PATH unchanged

# Everything runs inside a script block so that `irm | iex` leaves nothing behind in the
# caller's session: no variables, functions or $ErrorActionPreference changes.
& {
    $Version = $env:MARKDOWN_FIXER_VERSION
    $InstallDir = $env:MARKDOWN_FIXER_INSTALL_DIR
    $Target = $env:MARKDOWN_FIXER_TARGET
    $NoModifyPath = $env:MARKDOWN_FIXER_NO_MODIFY_PATH -eq '1'

    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'  # the progress bar slows downloads a lot on Windows PowerShell 5.1

    $Repo = 'doggy8088/markdown-fixer'
    $Bin = 'markdown-fixer'

    function Write-Step([string]$Message) {
        Write-Host "markdown-fixer: $Message"
    }

    function Stop-Install([string]$Message) {
        # throw, not exit: under `irm | iex`, exit would close the user's PowerShell window.
        throw "markdown-fixer: error: $Message"
    }

    # Windows PowerShell 5.1 may not enable TLS 1.2 by default; GitHub requires it.
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    } catch {
        # Not needed on PowerShell 7.
    }

    # ---------- target ----------

    if (-not $Target) {
        $arch = $null
        try {
            $arch = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString()
        } catch {
            # Older .NET Framework has no RuntimeInformation; fall back to the environment.
            $arch = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
        }
        switch -Regex ($arch) {
            '^(X64|AMD64)$' { $Target = 'x86_64-pc-windows-msvc' }
            '^(Arm64|ARM64)$' { $Target = 'aarch64-pc-windows-msvc' }
            default { Stop-Install "unsupported CPU architecture: $arch (build from source: cargo install markdown-fixer-cli --locked)" }
        }
    }

    if (-not $InstallDir) {
        if (-not $env:LOCALAPPDATA) {
            Stop-Install 'LOCALAPPDATA is not set; set MARKDOWN_FIXER_INSTALL_DIR'
        }
        $InstallDir = Join-Path $env:LOCALAPPDATA 'Programs\markdown-fixer\bin'
    }

    # ---------- version ----------

    if (-not $Version) {
        # Read the /releases/latest redirect instead of the GitHub API, which rate-limits anonymous calls.
        $request = [System.Net.HttpWebRequest]::Create("https://github.com/$Repo/releases/latest")
        $request.AllowAutoRedirect = $false
        $request.Method = 'HEAD'
        $request.UserAgent = 'markdown-fixer-installer'
        try {
            $response = $request.GetResponse()
            $location = $response.Headers['Location']
            $response.Close()
        } catch {
            Stop-Install "cannot reach GitHub to find the latest release: $($_.Exception.Message)"
        }
        if ($location -notmatch '/tag/v([^/]+)$') {
            Stop-Install "cannot determine the latest version (got: $location)"
        }
        $Version = $Matches[1]
    }
    $Version = $Version.TrimStart('v')

    # ---------- download and verify ----------

    $name = "$Bin-$Version-$Target"
    $archive = "$name.zip"
    $base = "https://github.com/$Repo/releases/download/v$Version"

    $tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("markdown-fixer-" + [System.Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $tmp -Force | Out-Null

    try {
        $archivePath = Join-Path $tmp $archive
        $sumPath = "$archivePath.sha256"

        Write-Step "downloading $archive"
        try {
            Invoke-WebRequest -UseBasicParsing -Uri "$base/$archive" -OutFile $archivePath
            Invoke-WebRequest -UseBasicParsing -Uri "$base/$archive.sha256" -OutFile $sumPath
        } catch {
            Stop-Install "download failed: $base/$archive ($($_.Exception.Message))"
        }

        $expected = ((Get-Content -Raw $sumPath).Trim() -split '\s+')[0].ToLowerInvariant()
        if ($expected -notmatch '^[0-9a-f]{64}$') {
            Stop-Install "invalid checksum file: $archive.sha256"
        }
        $actual = (Get-FileHash -Algorithm SHA256 -Path $archivePath).Hash.ToLowerInvariant()
        if ($actual -ne $expected) {
            Stop-Install "checksum mismatch for $archive (expected $expected, got $actual)"
        }
        Write-Step 'checksum verified'

        Expand-Archive -Path $archivePath -DestinationPath $tmp -Force
        $exe = Join-Path $tmp "$name\$Bin.exe"
        if (-not (Test-Path -LiteralPath $exe)) {
            Stop-Install "$archive does not contain $name\$Bin.exe"
        }

        # ---------- install ----------

        New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
        $dest = Join-Path $InstallDir "$Bin.exe"
        try {
            Copy-Item -LiteralPath $exe -Destination $dest -Force
        } catch {
            Stop-Install "cannot write $dest; close any running markdown-fixer and try again ($($_.Exception.Message))"
        }
    } finally {
        Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
    }

    $installed = & $dest --version 2>$null
    if (-not $installed) {
        Stop-Install "installed $dest but it does not run on this system"
    }
    Write-Step "installed $installed to $dest"

    # ---------- PATH ----------

    $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
    $entries = @($userPath -split ';' | Where-Object { $_ })
    $onPath = $entries | Where-Object { $_.TrimEnd('\') -ieq $InstallDir.TrimEnd('\') }

    if (-not $onPath) {
        if ($NoModifyPath) {
            Write-Step "$InstallDir is not on your PATH; add it to run markdown-fixer from any directory"
        } else {
            $newPath = (@($entries) + $InstallDir) -join ';'
            [Environment]::SetEnvironmentVariable('Path', $newPath, 'User')
            $env:Path = "$env:Path;$InstallDir"
            Write-Step "added $InstallDir to your user PATH; open a new terminal to use markdown-fixer"
        }
    }
}

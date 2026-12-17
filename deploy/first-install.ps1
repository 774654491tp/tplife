# Run in an interactive PowerShell terminal. Passwords go directly to Windows OpenSSH.
param(
    [Parameter(Mandatory)] [ipaddress] $Server,
    [Parameter(Mandatory)] [string] $Backup,
    [ValidateRange(1,65535)] [int] $Port = 22
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$status = Join-Path $root 'outputs/installation-status.txt'
$stage = 'life-stage-' + [guid]::NewGuid().ToString('N')
$dir = Join-Path $root "data/$stage"
$dest = "root@$Server"
$remote = "/root/$stage"
$ssh = Join-Path $env:SystemRoot 'System32/OpenSSH/ssh.exe'
$scp = Join-Path $env:SystemRoot 'System32/OpenSSH/scp.exe'
$options = @('-o','HostKeyAlgorithms=ssh-ed25519','-o','ConnectTimeout=15',
             '-o','ServerAliveInterval=30','-o','ServerAliveCountMax=3')
function Write-DeployStatus([string] $Message) {
    Add-Content -LiteralPath $status -Value $Message -Encoding utf8
    Write-Host $Message -ForegroundColor Cyan
}
try {
    New-Item -ItemType Directory -Force -Path (Join-Path $root 'outputs') | Out-Null
    Set-Content -LiteralPath $status -Value "Stage: $stage" -Encoding utf8
    if ((Get-FileHash -LiteralPath $Backup).Hash -ne (Get-FileHash -LiteralPath (Join-Path $root 'data/life.mv.db')).Hash) {
        throw 'Local database changed. Create a fresh offline backup first.'
    }
    New-Item -ItemType Directory -Path $dir | Out-Null
    Copy-Item -LiteralPath (Join-Path $root 'target/life.jar') -Destination $dir
    Copy-Item -LiteralPath $Backup -Destination (Join-Path $dir 'life.mv.db')
    foreach ($file in 'install.sh','shangan-life.service') {
        $source = [IO.File]::ReadAllText((Join-Path $PSScriptRoot $file))
        [IO.File]::WriteAllText((Join-Path $dir $file),$source.Replace("`r`n","`n"),[Text.UTF8Encoding]::new($false))
    }
    $checks = foreach ($file in 'life.jar','life.mv.db','shangan-life.service','install.sh') {
        (Get-FileHash -LiteralPath (Join-Path $dir $file)).Hash.ToLowerInvariant() + '  ' + $file
    }
    [IO.File]::WriteAllText((Join-Path $dir 'SHA256SUMS'), ($checks -join "`n")+"`n", [Text.Encoding]::ASCII)
    Write-DeployStatus "1/2 Upload to $dest. Verify the ED25519 host fingerprint before accepting. Type password in this window only."
    & $scp @options -o StrictHostKeyChecking=ask -P $Port -r $dir "${dest}:$remote"
    if ($LASTEXITCODE -ne 0) {throw 'Upload failed.'}
    Write-DeployStatus '2/2 Sign in again to install the service and keep the local SSH tunnel open.'
    $command = "set -e; cd $remote; chmod 700 .; sha256sum -c SHA256SUMS; bash ./install.sh; unlink life.mv.db; unlink life.jar; unlink shangan-life.service; unlink install.sh; unlink SHA256SUMS; cd /root; rmdir $remote; echo TUNNEL_READY; exec sleep infinity"
    & $ssh @options -o StrictHostKeyChecking=yes -o ExitOnForwardFailure=yes -T -p $Port -L 127.0.0.1:18080:127.0.0.1:18080 $dest $command |
        ForEach-Object {
            Write-Host $_
            if ($_ -match '^(OS: |SHANGAN_READY|TUNNEL_READY|active$|Existing installation|Port 18080|Requires Java|Startup failed)') {
                Add-Content -LiteralPath $status -Value $_ -Encoding utf8
            }
            if ($_ -eq 'TUNNEL_READY') {
                $url = 'http://127.0.0.1:18080'
                $plan = Invoke-RestMethod "$url/api/plan" -TimeoutSec 12
                $jobs = Invoke-RestMethod "$url/api/recruitment" -TimeoutSec 12
                $homepage = Invoke-WebRequest "$url/" -UseBasicParsing -TimeoutSec 12
                Write-DeployStatus "Verified HTTP $($homepage.StatusCode), revision $($plan.rev), logs $($plan.data.logs.Count), saved jobs $($plan.data.jobs.Count), listings $($jobs.jobs.Count)"
                Write-DeployStatus "Visit $url/ - Leave this window open. Ctrl+C stops only the tunnel."
            }
        }
    if ($LASTEXITCODE -ne 0) {throw "SSH ended with code $LASTEXITCODE."}
} catch {
    Write-DeployStatus ("Stopped: " + $_.Exception.Message)
    Read-Host 'Press Enter to close'
    exit 1
} finally {
    if ((Test-Path -LiteralPath $dir) -and ((Resolve-Path -LiteralPath $dir).Path -eq (Join-Path $root "data/$stage"))) {
        foreach ($file in 'life.jar','life.mv.db','shangan-life.service','install.sh','SHA256SUMS') {
            $path = Join-Path $dir $file
            if (Test-Path -LiteralPath $path) { [IO.File]::Delete($path) }
        }
        [IO.Directory]::Delete($dir,$false)
    }
}

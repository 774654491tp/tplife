param(
    [Parameter(Mandatory)] [string] $Destination,
    [ValidateRange(1,65535)] [int] $Port = 22,
    [ValidateRange(1,65535)] [int] $LocalPort = 18080,
    [string] $IdentityFile
)
$ErrorActionPreference = 'Stop'
if ($Destination -notmatch '^[a-zA-Z0-9_][a-zA-Z0-9_.-]*@[a-zA-Z0-9][a-zA-Z0-9.-]*$') {
    throw 'Use username@server as Destination'
}
$options = @('-N','-T','-o','ExitOnForwardFailure=yes','-o','ServerAliveInterval=30',
    '-o','ServerAliveCountMax=3','-o','StrictHostKeyChecking=yes',
    '-p',"$Port",'-L',"127.0.0.1:${LocalPort}:127.0.0.1:18080")
if ($IdentityFile) {
    $options += @('-o','IdentitiesOnly=yes','-i',(Resolve-Path -LiteralPath $IdentityFile).Path)
}
Write-Host "Opening SSH tunnel to $Destination. Keep this window open, then visit http://127.0.0.1:$LocalPort/"
& ssh.exe @options $Destination
exit $LASTEXITCODE

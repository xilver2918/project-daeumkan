param(
    [Parameter(Mandatory = $true)][ValidatePattern('^[a-zA-Z0-9.-]+$')][string]$Server,
    [Parameter(Mandatory = $true)][ValidateRange(1, 65535)][int]$SshPort,
    [Parameter(Mandatory = $true)][string]$IdentityFile,
    [ValidatePattern('^[a-z_][a-z0-9_-]*$')][string]$UserName = 'ubuntu',
    [ValidateRange(1, 65535)][int]$HttpPort = 80
)

$ErrorActionPreference = 'Stop'
$projectDirectory = Split-Path -Parent $PSScriptRoot
$keyPath = (Resolve-Path -LiteralPath $IdentityFile).Path
$remoteStage = '/tmp/daeumkan-' + [guid]::NewGuid().ToString('N')
$archivePath = Join-Path ([IO.Path]::GetTempPath()) ('daeumkan-' + [guid]::NewGuid().ToString('N') + '.tgz')
$destination = "$UserName@$Server"
$sshOptions = @('-i', $keyPath, '-p', "$SshPort", '-o', 'ConnectTimeout=15', '-o', 'StrictHostKeyChecking=accept-new')

Push-Location -LiteralPath $projectDirectory
try {
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
    $revision = (& git rev-parse HEAD).Trim()
    if ($LASTEXITCODE -ne 0) { throw 'Cannot read the deployment revision.' }
    [IO.File]::WriteAllText((Join-Path $projectDirectory 'dist/deploy-revision.txt'), $revision + "`n", [Text.UTF8Encoding]::new($false))
    & tar.exe -czf $archivePath -C $projectDirectory dist deploy/nginx-daeumkan.conf scripts/install-jcloud.sh
    if ($LASTEXITCODE -ne 0) { throw 'Cannot create the deployment archive.' }

    & ssh.exe @sshOptions $destination "mkdir -p '$remoteStage'"
    if ($LASTEXITCODE -ne 0) { throw 'SSH connection failed. No deployment was performed.' }
    & scp.exe -i $keyPath -P "$SshPort" -o 'ConnectTimeout=15' -o 'StrictHostKeyChecking=accept-new' $archivePath "${destination}:$remoteStage/upload.tgz"
    if ($LASTEXITCODE -ne 0) { throw 'Upload failed.' }
    & ssh.exe @sshOptions $destination "tar -xzf '$remoteStage/upload.tgz' -C '$remoteStage' && bash '$remoteStage/scripts/install-jcloud.sh' '$remoteStage' '$HttpPort'"
    if ($LASTEXITCODE -ne 0) { throw "Server deployment stopped. Uploaded files remain in $remoteStage for inspection." }
    Write-Host "Deployment finished: $revision. Verify the JCloud external HTTP address next."
} finally {
    Pop-Location
    if (Test-Path -LiteralPath $archivePath -PathType Leaf) { Remove-Item -LiteralPath $archivePath }
}

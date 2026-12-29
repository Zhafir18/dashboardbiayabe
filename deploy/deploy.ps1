<#
  Build image di laptop, kirim ke server, lalu muat di Docker server.
  Contoh:
    .\deploy\deploy.ps1 -Target backend -Server user@IP-SERVER -Key C:\path\kunci.pem
    .\deploy\deploy.ps1 -Target frontend -FrontendPath ..\dashboardbiaya -Server ... -Key ...
    .\deploy\deploy.ps1 -DryRun
  Server dan Key bisa juga lewat variabel lingkungan BIAYA_SERVER dan BIAYA_SSH_KEY.
#>
param(
    [ValidateSet('all', 'frontend', 'backend')][string]$Target = 'all',
    [string]$Version = (Get-Date -Format 'yyyyMMdd-HHmm'),
    [string]$Server = $env:BIAYA_SERVER,
    [string]$Key = $env:BIAYA_SSH_KEY,
    [string]$FrontendPath = '..\dashboardbiaya',
    [switch]$DryRun
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

function Run([string]$label, [scriptblock]$cmd) {
    Write-Host "`n==> $label" -ForegroundColor Cyan
    if ($DryRun) { Write-Host "    [dry-run] $cmd" -ForegroundColor DarkGray; return }
    & $cmd
    if ($LASTEXITCODE -ne 0) { throw "Gagal pada langkah: $label (exit code $LASTEXITCODE)" }
}

if (-not $DryRun -and (-not $Server -or -not $Key)) { throw 'Isi -Server dan -Key (atau BIAYA_SERVER / BIAYA_SSH_KEY).' }

$images = @()
if ($Target -ne 'frontend') {
    $images += "dashboard-biaya-be:$Version"
    Run "Build backend" { docker build -t "dashboard-biaya-be:$Version" $root }
}
if ($Target -ne 'backend') {
    $images += "dashboard-biaya-fe:$Version"
    Run "Build frontend" { docker build -t "dashboard-biaya-fe:$Version" -f "$root\deploy\web.Dockerfile" --build-context "conf=$root\deploy" $FrontendPath }
}

$tar = Join-Path $env:TEMP "biaya-$Version.tar"
$remote = "biaya-$Version.tar"
Run "Simpan image" { docker save @images -o $tar }
Run "Kirim ke server" { scp -i $Key $tar "${Server}:~/$remote" }
Run "Muat image di server" { ssh -t -i $Key $Server "sudo docker load -i ~/$remote && rm ~/$remote" }
if (-not $DryRun -and (Test-Path $tar)) { Remove-Item $tar -Force }

Write-Host "`nSelesai. Di Portainer, stack 'biaya', isi BE_TAG / FE_TAG = $Version lalu 'Update the stack' (Re-pull image: mati)." -ForegroundColor Green

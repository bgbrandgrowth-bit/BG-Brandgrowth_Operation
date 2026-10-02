param(
  [Parameter(Position=0)]
  [ValidateSet('install', 'uninstall', 'start', 'stop', 'restart', 'status')]
  [string]$Action = 'status'
)

$ErrorActionPreference = 'Stop'

$ScriptDir     = Split-Path -Parent $MyInvocation.MyCommand.Path
$WorkspaceRoot = (Resolve-Path "$ScriptDir\..\..").Path
$LogsDir       = Join-Path $WorkspaceRoot 'logs'

$BackendExe    = Join-Path $ScriptDir 'bg-operation-backend.exe'
$ReverbExe     = Join-Path $ScriptDir 'bg-operation-reverb.exe'
$FrontendExe   = Join-Path $ScriptDir 'bg-operation-frontend.exe'

function Require-Admin {
  $identity  = [Security.Principal.WindowsIdentity]::GetCurrent()
  $principal = New-Object Security.Principal.WindowsPrincipal($identity)
  if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw "Administrator privileges required. Please run this command from an elevated prompt."
  }
}

function Free-ServicePorts {
  Write-Host "Checking for port conflicts (5000, 7000, 8080)..." -ForegroundColor Yellow
  Get-NetTCPConnection -LocalPort 5000, 7000, 8080 -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
    $procId = $_.OwningProcess
    try {
      $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
      if ($proc -and $proc.ProcessName -notmatch 'bg-operation') {
        Write-Host "Freeing port $($_.LocalPort) from process $($proc.ProcessName) (PID: $procId)..." -ForegroundColor Yellow
        Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
      }
    } catch {}
  }
}

function Sync-ServiceConfigPaths {
  Write-Host "Auto-configuring service XMLs for current workspace: $WorkspaceRoot" -ForegroundColor Yellow
  
  # Resolve PHP executable dynamically
  $phpExe = (Get-Command php -ErrorAction SilentlyContinue).Source
  if (-not $phpExe -or -not (Test-Path $phpExe)) {
    if (Test-Path "C:\php\php.exe") { $phpExe = "C:\php\php.exe" }
    elseif (Test-Path "F:\xampp\php\php.exe") { $phpExe = "F:\xampp\php\php.exe" }
    elseif (Test-Path "C:\xampp\php\php.exe") { $phpExe = "C:\xampp\php\php.exe" }
    else { $phpExe = "C:\php\php.exe" }
  }

  $backendXml = Join-Path $ScriptDir 'bg-operation-backend.xml'
  if (Test-Path $backendXml) {
    $c = Get-Content $backendXml -Raw
    $c = [regex]::Replace($c, '<executable>.*?</executable>', "<executable>$phpExe</executable>")
    $c = [regex]::Replace($c, '<workingdirectory>.*?</workingdirectory>', "<workingdirectory>$WorkspaceRoot\backend</workingdirectory>")
    $c = [regex]::Replace($c, '<logpath>.*?</logpath>', "<logpath>$LogsDir</logpath>")
    Set-Content $backendXml -Value $c -Encoding UTF8
  }

  $reverbXml = Join-Path $ScriptDir 'bg-operation-reverb.xml'
  if (Test-Path $reverbXml) {
    $c = Get-Content $reverbXml -Raw
    $c = [regex]::Replace($c, '<executable>.*?</executable>', "<executable>$phpExe</executable>")
    $c = [regex]::Replace($c, '<workingdirectory>.*?</workingdirectory>', "<workingdirectory>$WorkspaceRoot\backend</workingdirectory>")
    $c = [regex]::Replace($c, '<logpath>.*?</logpath>', "<logpath>$LogsDir</logpath>")
    Set-Content $reverbXml -Value $c -Encoding UTF8
  }

  $frontendXml = Join-Path $ScriptDir 'bg-operation-frontend.xml'
  if (Test-Path $frontendXml) {
    $startFrontend = Join-Path $WorkspaceRoot 'start-frontend.bat'
    $c = Get-Content $frontendXml -Raw
    $c = [regex]::Replace($c, '<arguments>.*?</arguments>', "<arguments>/c `"$startFrontend`"</arguments>")
    $c = [regex]::Replace($c, '<workingdirectory>.*?</workingdirectory>', "<workingdirectory>$WorkspaceRoot</workingdirectory>")
    $c = [regex]::Replace($c, '<logpath>.*?</logpath>', "<logpath>$LogsDir</logpath>")
    Set-Content $frontendXml -Value $c -Encoding UTF8
  }
}

function Install-Services {
  Require-Admin
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host "  Installing BG Operation Windows Services                  " -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor Cyan

  if (-not (Test-Path $LogsDir)) {
    New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null
  }

  Sync-ServiceConfigPaths
  Free-ServicePorts

  # 1. Install Backend Service
  Write-Host "`n[1/6] Registering BG Operation Backend Service..." -ForegroundColor Yellow
  & $BackendExe install
  if ($LASTEXITCODE -ne 0) {
    Write-Host "Backend service reported code $LASTEXITCODE (it may already be registered)." -ForegroundColor Gray
  }

  # 2. Install WebSocket Service
  Write-Host "`n[2/6] Registering BG Operation WebSocket Service..." -ForegroundColor Yellow
  & $ReverbExe install
  if ($LASTEXITCODE -ne 0) {
    Write-Host "WebSocket service reported code $LASTEXITCODE (it may already be registered)." -ForegroundColor Gray
  }

  # 3. Install Frontend Service
  Write-Host "`n[3/6] Registering BG Operation Frontend Service..." -ForegroundColor Yellow
  & $FrontendExe install
  if ($LASTEXITCODE -ne 0) {
    Write-Host "Frontend service reported code $LASTEXITCODE (it may already be registered)." -ForegroundColor Gray
  }

  # 4. Start Backend Service
  Write-Host "`n[4/6] Starting BG Operation Backend Service..." -ForegroundColor Yellow
  & $BackendExe start
  Start-Sleep -Seconds 2

  # 5. Start WebSocket Service
  Write-Host "`n[5/6] Starting BG Operation WebSocket Service..." -ForegroundColor Yellow
  & $ReverbExe start
  Start-Sleep -Seconds 1

  # 6. Start Frontend Service
  Write-Host "`n[6/6] Starting BG Operation Frontend Service..." -ForegroundColor Yellow
  & $FrontendExe start
  Start-Sleep -Seconds 3

  Show-Status
}

function Uninstall-Services {
  Require-Admin
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host "  Uninstalling BG Operation Windows Services                " -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor Cyan

  Write-Host "`n[1/3] Stopping and removing Frontend Service..." -ForegroundColor Yellow
  & $FrontendExe stopwait 2>$null
  & $FrontendExe uninstall 2>$null

  Write-Host "`n[2/3] Stopping and removing WebSocket Service..." -ForegroundColor Yellow
  & $ReverbExe stopwait 2>$null
  & $ReverbExe uninstall 2>$null

  Write-Host "`n[3/3] Stopping and removing Backend Service..." -ForegroundColor Yellow
  & $BackendExe stopwait 2>$null
  & $BackendExe uninstall 2>$null

  Write-Host "`nAll 3 services successfully uninstalled from Windows Service Controller." -ForegroundColor Green
}

function Start-Services {
  Require-Admin
  Free-ServicePorts
  Write-Host "Starting BG Operation Backend Service..." -ForegroundColor Yellow
  & $BackendExe start
  Start-Sleep -Seconds 2

  Write-Host "Starting BG Operation WebSocket Service..." -ForegroundColor Yellow
  & $ReverbExe start
  Start-Sleep -Seconds 1

  Write-Host "Starting BG Operation Frontend Service..." -ForegroundColor Yellow
  & $FrontendExe start
  Start-Sleep -Seconds 2

  Show-Status
}

function Stop-Services {
  Require-Admin
  Write-Host "Stopping BG Operation Frontend Service..." -ForegroundColor Yellow
  & $FrontendExe stopwait

  Write-Host "Stopping BG Operation WebSocket Service..." -ForegroundColor Yellow
  & $ReverbExe stopwait

  Write-Host "Stopping BG Operation Backend Service..." -ForegroundColor Yellow
  & $BackendExe stopwait

  Show-Status
}

function Restart-Services {
  Require-Admin
  Write-Host "Restarting BG Operation Windows Services..." -ForegroundColor Yellow
  Stop-Services
  Start-Sleep -Seconds 2
  Start-Services
}

function Show-Status {
  Write-Host "`n============================================================" -ForegroundColor Cyan
  Write-Host "         BG Operation Services Health & Port Status         " -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor Cyan

  $services = @('MySQL267', 'BGOperationBackend', 'BGOperationReverb', 'BGOperationFrontend')
  foreach ($sName in $services) {
    $svc = Get-Service -Name $sName -ErrorAction SilentlyContinue
    if ($svc) {
      $color = if ($svc.Status -eq 'Running') { 'Green' } else { 'Yellow' }
      Write-Host ("{0,-25}: {1,-10} ({2})" -f $sName, $svc.Status, $svc.DisplayName) -ForegroundColor $color
    } else {
      Write-Host ("{0,-25}: NOT INSTALLED" -f $sName) -ForegroundColor DarkGray
    }
  }

  Write-Host "`nActive Service Ports:" -ForegroundColor Cyan
  $ports = @(
    @{ Name = 'Frontend (Next.js)'; Port = 5000 },
    @{ Name = 'Backend (Laravel)';  Port = 7000 },
    @{ Name = 'WebSocket (Reverb)'; Port = 8080 },
    @{ Name = 'MySQL Server';       Port = 3306 }
  )

  foreach ($p in $ports) {
    $isOpen = $false
    try {
      $tcpClient = New-Object System.Net.Sockets.TcpClient
      $async = $tcpClient.BeginConnect('127.0.0.1', $p.Port, $null, $null)
      $wait = $async.AsyncWaitHandle.WaitOne(400, $false)
      if ($wait) {
        $tcpClient.EndConnect($async)
        $isOpen = $true
      }
      $tcpClient.Close()
    } catch {}

    $statusStr = if ($isOpen) { "LISTENING" } else { "OFFLINE" }
    $color = if ($isOpen) { 'Green' } else { 'DarkGray' }
    Write-Host ("  Port {0,-5} ({1,-20}): {2}" -f $p.Port, $p.Name, $statusStr) -ForegroundColor $color
  }

  $lanIp = (Get-NetIPAddress -AddressFamily IPv4 -PrefixOrigin Dhcp -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '169.254*' } | Select-Object -First 1 -ExpandProperty IPAddress)
  if (-not $lanIp) {
    $lanIp = (Get-NetIPAddress -AddressFamily IPv4 -PrefixOrigin Manual -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '169.254*' } | Select-Object -First 1 -ExpandProperty IPAddress)
  }

  Write-Host "`nAccess URLs:" -ForegroundColor Cyan
  Write-Host "  Frontend:    http://localhost:5000" -ForegroundColor White
  Write-Host "  Backend API: http://localhost:7000/api" -ForegroundColor White
  Write-Host "  WebSocket:   ws://localhost:8080" -ForegroundColor White
  if ($lanIp) {
    Write-Host "  LAN Frontend: http://${lanIp}:5000" -ForegroundColor Green
    Write-Host "  LAN Backend:  http://${lanIp}:7000/api" -ForegroundColor Green
  }
  Write-Host "`nLog Files Directory: $LogsDir" -ForegroundColor Gray
  Write-Host "============================================================`n" -ForegroundColor Cyan
}

switch ($Action) {
  'install'   { Install-Services }
  'uninstall' { Uninstall-Services }
  'start'     { Start-Services }
  'stop'      { Stop-Services }
  'restart'   { Restart-Services }
  'status'    { Show-Status }
}

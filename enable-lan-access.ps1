# enable-lan-access.ps1
# Configures Windows Network Profile to Private and adds Windows Defender Firewall Inbound Rules for Ports 5000, 7000, and 8080.

$currentPrincipal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $currentPrincipal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host "Requesting Administrator privileges..." -ForegroundColor Cyan
    Start-Process powershell.exe -Verb RunAs -ArgumentList "-ExecutionPolicy Bypass -File `"$PSCommandPath`""
    exit
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  BG Agency - Configuring LAN Access & Firewall" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Set active network profiles to Private so Windows allows LAN communication
Write-Host "[1/3] Setting Network Connection Profile to Private..." -ForegroundColor Yellow
try {
    Get-NetConnectionProfile | ForEach-Object {
        Write-Host "  Updating network: $($_.Name) ($($_.InterfaceAlias)) -> Private" -ForegroundColor Gray
        Set-NetConnectionProfile -InterfaceIndex $_.InterfaceIndex -NetworkCategory Private -ErrorAction Stop
    }
    Write-Host "  Network profile set to Private successfully." -ForegroundColor Green
} catch {
    Write-Host "  Note on network profile: $_" -ForegroundColor Yellow
}

# 2. Add Windows Firewall inbound rules for Ports 5000, 7000, and 8080
Write-Host ""
Write-Host "[2/3] Adding Windows Firewall Inbound Allow Rules..." -ForegroundColor Yellow
$ports = @(
    @{ Name = "BG Agency Frontend (5000)"; Port = 5000 },
    @{ Name = "BG Agency Backend (7000)";  Port = 7000 },
    @{ Name = "BG Agency WebSocket (8080)"; Port = 8080 }
)

foreach ($p in $ports) {
    netsh advfirewall firewall delete rule name="$($p.Name)" | Out-Null
    $res = netsh advfirewall firewall add rule name="$($p.Name)" dir=in action=allow protocol=TCP localport=$($p.Port) profile=any
    Write-Host "  Port $($p.Port) ($($p.Name)): $res" -ForegroundColor Green
}

# 3. Detect LAN IP and display URL
Write-Host ""
Write-Host "[3/3] Detecting LAN IP Address..." -ForegroundColor Yellow
$lanIp = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254*' } | Select-Object -First 1 -ExpandProperty IPAddress)

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "  LAN Access is now fully enabled!" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
if ($lanIp) {
    Write-Host "  Your PC's IP address on LAN is: $lanIp" -ForegroundColor White
    Write-Host ""
    Write-Host "  Share this URL with your team on the same Wi-Fi / network:" -ForegroundColor Cyan
    Write-Host "  --> http://$($lanIp):5000" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "  Backend API URL:" -ForegroundColor Gray
    Write-Host "  --> http://$($lanIp):7000/api" -ForegroundColor Gray
} else {
    Write-Host "  Could not auto-detect LAN IP. Check ipconfig for your IPv4 address." -ForegroundColor Yellow
}
Write-Host "==========================================================" -ForegroundColor Green
Write-Host ""
Write-Host "Press any key to close..." -ForegroundColor Gray
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

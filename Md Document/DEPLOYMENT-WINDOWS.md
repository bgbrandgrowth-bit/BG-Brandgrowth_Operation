# Brand Growth - Windows Server Deployment Guide

**Quick deployment guide specifically for Windows Server environments**

---

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Software Installation](#software-installation)
3. [Project Setup](#project-setup)
4. [Configuration](#configuration)
5. [Running the Application](#running-the-application)
6. [IIS Deployment (Production)](#iis-deployment-production)
7. [Troubleshooting](#troubleshooting)

---

## Prerequisites

### System Requirements
- Windows Server 2019 or later / Windows 10/11 Pro
- 4 GB RAM minimum (8 GB recommended)
- 20 GB free disk space
- Administrator access

### Required Software
- PHP 8.1+
- Composer
- Node.js 18+
- MySQL 8.0+ or MariaDB
- Git (optional)

---

## Software Installation

### 1. Install PHP

**Option A: Using Chocolatey (Recommended)**
```powershell
# Run PowerShell as Administrator

# Install Chocolatey if not installed
Set-ExecutionPolicy Bypass -Scope Process -Force
[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# Install PHP
choco install php -y

# Verify installation
php -v
```

**Option B: Manual Installation**
1. Download PHP from https://windows.php.net/download/
2. Choose "VS16 x64 Thread Safe" version
3. Extract to `C:\php`
4. Add `C:\php` to System PATH:
   ```powershell
   [Environment]::SetEnvironmentVariable("Path", $env:Path + ";C:\php", [EnvironmentVariableTarget]::Machine)
   ```
5. Copy `php.ini-development` to `php.ini`
6. Edit `php.ini` and enable extensions:
   ```ini
   extension=curl
   extension=fileinfo
   extension=gd
   extension=mbstring
   extension=mysqli
   extension=openssl
   extension=pdo_mysql
   extension=zip
   ```

### 2. Install Composer

```powershell
# Download and run installer
Invoke-WebRequest -Uri https://getcomposer.org/Composer-Setup.exe -OutFile composer-setup.exe
.\composer-setup.exe

# Or use Chocolatey
choco install composer -y

# Verify installation
composer --version
```

### 3. Install Node.js

```powershell
# Using Chocolatey
choco install nodejs-lts -y

# Or download installer from https://nodejs.org/
# Install the LTS version

# Verify installation
node -v
npm -v
```

### 4. Install MySQL

**Option A: Using Chocolatey**
```powershell
choco install mysql -y
```

**Option B: Manual Installation**
1. Download MySQL Installer from https://dev.mysql.com/downloads/installer/
2. Run installer and choose "Developer Default"
3. Set root password during installation
4. Complete installation wizard

**Configure MySQL:**
```powershell
# Start MySQL service
net start MySQL80

# Or using Services GUI
services.msc
# Find "MySQL80", right-click > Start

# Secure installation (run in Command Prompt)
cd "C:\Program Files\MySQL\MySQL Server 8.0\bin"
mysql_secure_installation.exe
```

### 5. Install Git (Optional)

```powershell
choco install git -y

# Verify
git --version
```

---

## Project Setup

### Step 1: Prepare Project Directory

```powershell
# Create application directory
New-Item -ItemType Directory -Path "C:\inetpub\brandgrowth" -Force
cd "C:\inetpub\brandgrowth"

# If transferring files, extract here
Expand-Archive -Path "C:\path\to\bg-system.zip" -DestinationPath .
```

### Step 2: Install Backend Dependencies

```powershell
cd backend

# Install Composer packages
composer install

# For production
composer install --no-dev --optimize-autoloader
```

### Step 3: Install Frontend Dependencies

```powershell
cd ..

# Install npm packages
npm install

# Or for cleaner production install
npm ci --production
```

---

## Configuration

### Step 1: Backend Configuration

```powershell
cd backend

# Copy environment file
Copy-Item .env.example .env

# Edit configuration
notepad .env
```

**Edit `.env` file:**
```env
APP_NAME="Brand Growth"
APP_ENV=production
APP_KEY=
APP_DEBUG=false
APP_URL=http://YOUR_SERVER_IP:7000

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=brandgrowth_db
DB_USERNAME=bg_user
DB_PASSWORD=YourSecurePassword123!

SESSION_DRIVER=file
SESSION_LIFETIME=120

SANCTUM_STATEFUL_DOMAINS=YOUR_SERVER_IP:5000
FRONTEND_URL=http://YOUR_SERVER_IP:5000
```

**Generate application key:**
```powershell
php artisan key:generate
```

**Create storage directories:**
```powershell
New-Item -ItemType Directory -Path "storage\app\public\avatars" -Force
New-Item -ItemType Directory -Path "storage\framework\cache\data" -Force
New-Item -ItemType Directory -Path "storage\framework\sessions" -Force
New-Item -ItemType Directory -Path "storage\framework\views" -Force
New-Item -ItemType Directory -Path "storage\logs" -Force

# Create symbolic link (run PowerShell as Administrator)
php artisan storage:link

# Verify
dir public\storage
```

**Set permissions:**
```powershell
# Grant IIS_IUSRS and your user full control
icacls storage /grant "IIS_IUSRS:(OI)(CI)F" /T
icacls bootstrap\cache /grant "IIS_IUSRS:(OI)(CI)F" /T
icacls storage /grant "${env:USERNAME}:(OI)(CI)F" /T
icacls bootstrap\cache /grant "${env:USERNAME}:(OI)(CI)F" /T
```

**Update CORS configuration:**

Edit `config/cors.php`:
```php
'allowed_origins' => [
    'http://localhost:5000',
    'http://127.0.0.1:5000',
    'http://YOUR_SERVER_IP:5000',
],
```

### Step 2: Frontend Configuration

```powershell
cd ..

# Create environment file
New-Item -ItemType File -Path ".env.local" -Force
notepad .env.local
```

**Add to `.env.local`:**
```env
NEXT_PUBLIC_API_URL=http://YOUR_SERVER_IP:7000
```

### Step 3: Database Setup

```powershell
# Open MySQL command line
cd "C:\Program Files\MySQL\MySQL Server 8.0\bin"
.\mysql.exe -u root -p
```

**Create database and user:**
```sql
CREATE DATABASE brandgrowth_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER 'bg_user'@'localhost' IDENTIFIED BY 'YourSecurePassword123!';

GRANT ALL PRIVILEGES ON brandgrowth_db.* TO 'bg_user'@'localhost';

FLUSH PRIVILEGES;

EXIT;
```

**Run migrations:**
```powershell
cd "C:\inetpub\brandgrowth\backend"
php artisan migrate

# Verify migrations
php artisan migrate:status
```

---

## Running the Application

### Development Mode

**Option 1: Using Separate PowerShell Windows**

**Terminal 1 - Backend:**
```powershell
cd "C:\inetpub\brandgrowth\backend"
php artisan serve --host=0.0.0.0 --port=7000
```

**Terminal 2 - Frontend:**
```powershell
cd "C:\inetpub\brandgrowth"
npm run dev
```

**Option 2: Using Start-Job (Background)**

Create `start-dev.ps1`:
```powershell
# Start backend
$backend = Start-Job -ScriptBlock {
    Set-Location "C:\inetpub\brandgrowth\backend"
    php artisan serve --host=0.0.0.0 --port=7000
}

# Start frontend
$frontend = Start-Job -ScriptBlock {
    Set-Location "C:\inetpub\brandgrowth"
    npm run dev
}

Write-Host "Backend Job ID: $($backend.Id)"
Write-Host "Frontend Job ID: $($frontend.Id)"
Write-Host ""
Write-Host "Backend: http://localhost:7000"
Write-Host "Frontend: http://localhost:5000"
Write-Host ""
Write-Host "To view logs:"
Write-Host "  Receive-Job -Id $($backend.Id) -Keep"
Write-Host "  Receive-Job -Id $($frontend.Id) -Keep"
Write-Host ""
Write-Host "To stop:"
Write-Host "  Stop-Job -Id $($backend.Id)"
Write-Host "  Stop-Job -Id $($frontend.Id)"
```

Run script:
```powershell
.\start-dev.ps1
```

**Access Application:**
- Frontend: http://YOUR_SERVER_IP:5000
- Backend: http://YOUR_SERVER_IP:7000

### Stopping Development Servers

```powershell
# Find Node.js processes
Get-Process | Where-Object {$_.ProcessName -eq "node"} | Format-Table

# Stop all Node.js processes
Get-Process | Where-Object {$_.ProcessName -eq "node"} | Stop-Process -Force

# Find PHP processes
Get-Process | Where-Object {$_.ProcessName -eq "php"} | Format-Table

# Stop all PHP processes
Get-Process | Where-Object {$_.ProcessName -eq "php"} | Stop-Process -Force

# Or stop specific job
Stop-Job -Id JOB_ID
Remove-Job -Id JOB_ID
```

---

## IIS Deployment (Production)

### Step 1: Install IIS

```powershell
# Install IIS with required features
Install-WindowsFeature -name Web-Server -IncludeManagementTools

# Install additional features
Install-WindowsFeature Web-CGI
Install-WindowsFeature Web-ISAPI-Ext
Install-WindowsFeature Web-ISAPI-Filter
```

### Step 2: Configure PHP for IIS

```powershell
# Download and install PHP Manager for IIS
# https://www.iis.net/downloads/community/2018/05/php-manager-150-for-iis-10

# Or use Web Platform Installer
# https://www.microsoft.com/web/downloads/platform.aspx
```

**Register PHP with IIS:**
```powershell
# Open IIS Manager
inetmgr

# Select server node
# Double-click "Handler Mappings"
# Click "Add Module Mapping"
# Request path: *.php
# Module: FastCgiModule
# Executable: C:\php\php-cgi.exe
# Name: PHP_via_FastCGI
```

### Step 3: Create Backend Site in IIS

```powershell
# Import IIS module
Import-Module WebAdministration

# Create application pool
New-WebAppPool -Name "BrandGrowthBackend"
Set-ItemProperty -Path "IIS:\AppPools\BrandGrowthBackend" -Name "managedRuntimeVersion" -Value ""

# Create website
New-WebSite -Name "BG-Backend" `
  -Port 7000 `
  -PhysicalPath "C:\inetpub\brandgrowth\backend\public" `
  -ApplicationPool "BrandGrowthBackend"

# Set permissions
icacls "C:\inetpub\brandgrowth\backend\storage" /grant "IIS_IUSRS:(OI)(CI)F" /T
icacls "C:\inetpub\brandgrowth\backend\bootstrap\cache" /grant "IIS_IUSRS:(OI)(CI)F" /T
```

**Configure web.config** in `backend/public/web.config`:
```xml
<?xml version="1.0" encoding="UTF-8"?>
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <rule name="Imported Rule 1" stopProcessing="true">
          <match url="^(.*)/$" ignoreCase="false" />
          <conditions>
            <add input="{REQUEST_FILENAME}" matchType="IsDirectory" ignoreCase="false" negate="true" />
          </conditions>
          <action type="Redirect" redirectType="Permanent" url="/{R:1}" />
        </rule>
        <rule name="Imported Rule 2" stopProcessing="true">
          <match url="^" ignoreCase="false" />
          <conditions>
            <add input="{REQUEST_FILENAME}" matchType="IsDirectory" ignoreCase="false" negate="true" />
            <add input="{REQUEST_FILENAME}" matchType="IsFile" ignoreCase="false" negate="true" />
          </conditions>
          <action type="Rewrite" url="index.php" />
        </rule>
      </rules>
    </rewrite>
    <handlers>
      <remove name="PHP_via_FastCGI" />
      <add name="PHP_via_FastCGI" path="*.php" verb="*" modules="FastCgiModule" scriptProcessor="C:\php\php-cgi.exe" resourceType="Either" requireAccess="Script" />
    </handlers>
  </system.webServer>
</configuration>
```

### Step 4: Setup Frontend with PM2

```powershell
# Install PM2 globally
npm install -g pm2
npm install -g pm2-windows-startup

# Configure PM2 for Windows startup
pm2-startup install

# Build frontend
cd "C:\inetpub\brandgrowth"
npm run build

# Create PM2 ecosystem file
New-Item -ItemType File -Path "ecosystem.config.js" -Force
```

**Edit `ecosystem.config.js`:**
```javascript
module.exports = {
  apps: [{
    name: 'bg-frontend',
    script: 'npm',
    args: 'start',
    cwd: 'C:\\inetpub\\brandgrowth',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '500M',
    env: {
      NODE_ENV: 'production',
      PORT: 5000
    },
    error_file: 'C:\\inetpub\\brandgrowth\\logs\\frontend-error.log',
    out_file: 'C:\\inetpub\\brandgrowth\\logs\\frontend-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
  }]
};
```

**Start with PM2:**
```powershell
# Create logs directory
New-Item -ItemType Directory -Path "logs" -Force

# Start application
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# View status
pm2 list

# View logs
pm2 logs bg-frontend
```

### Step 5: Configure Windows Firewall

```powershell
# Allow inbound connections on port 5000 (Frontend)
New-NetFirewallRule -DisplayName "Brand Growth Frontend" `
  -Direction Inbound `
  -Protocol TCP `
  -LocalPort 5000 `
  -Action Allow

# Allow inbound connections on port 7000 (Backend)
New-NetFirewallRule -DisplayName "Brand Growth Backend" `
  -Direction Inbound `
  -Protocol TCP `
  -LocalPort 7000 `
  -Action Allow

# View firewall rules
Get-NetFirewallRule -DisplayName "Brand Growth*"
```

---

## Troubleshooting

### Issue 1: PHP Not Found

```powershell
# Verify PHP in PATH
$env:Path

# Add PHP to PATH if missing
[Environment]::SetEnvironmentVariable(
  "Path",
  $env:Path + ";C:\php",
  [EnvironmentVariableTarget]::Machine
)

# Restart PowerShell
```

### Issue 2: Storage Permission Denied

```powershell
# Run as Administrator
cd "C:\inetpub\brandgrowth\backend"

# Reset permissions
icacls storage /reset /T
icacls bootstrap\cache /reset /T

# Grant full control
icacls storage /grant "IIS_IUSRS:(OI)(CI)F" /T
icacls bootstrap\cache /grant "IIS_IUSRS:(OI)(CI)F" /T
icacls storage /grant "${env:USERNAME}:(OI)(CI)F" /T
```

### Issue 3: Port Already in Use

```powershell
# Find process using port 7000
netstat -ano | findstr :7000

# Kill process by PID
taskkill /PID <PID> /F

# Or use specific executable
taskkill /IM php.exe /F
taskkill /IM node.exe /F
```

### Issue 4: MySQL Connection Failed

```powershell
# Check MySQL service status
Get-Service -Name MySQL80

# Start MySQL service if stopped
Start-Service -Name MySQL80

# Or using net command
net start MySQL80

# Test connection
cd "C:\Program Files\MySQL\MySQL Server 8.0\bin"
.\mysql.exe -u bg_user -p brandgrowth_db
```

### Issue 5: Composer Install Fails

```powershell
# Clear Composer cache
composer clear-cache

# Update Composer
composer self-update

# Install with verbose output
composer install -vvv

# Disable memory limit
php -d memory_limit=-1 C:\ProgramData\ComposerSetup\bin\composer.phar install
```

### Issue 6: npm Install Hangs

```powershell
# Clear npm cache
npm cache clean --force

# Remove node_modules
Remove-Item -Recurse -Force node_modules
Remove-Item package-lock.json

# Reinstall
npm install

# Or use different registry
npm install --registry=https://registry.npmjs.org/
```

### Issue 7: Storage Link Failed

```powershell
# Delete existing link
Remove-Item backend\public\storage -Force

# Recreate link (run as Administrator)
cd backend
php artisan storage:link

# Verify
Test-Path public\storage
```

### Issue 8: IIS 500 Error

```powershell
# Enable detailed errors in web.config
# Add inside <system.webServer>:
<httpErrors errorMode="Detailed" />
<asp scriptErrorSentToBrowser="true"/>

# Check IIS logs
Get-Content "C:\inetpub\logs\LogFiles\W3SVC*\*.log" -Tail 50

# Check PHP error log
Get-Content "C:\php\php_errors.log" -Tail 50

# Check Laravel log
Get-Content "C:\inetpub\brandgrowth\backend\storage\logs\laravel.log" -Tail 50
```

### Issue 9: Frontend Build Fails

```powershell
# Clear Next.js cache
Remove-Item -Recurse -Force .next

# Check Node.js version
node -v  # Should be 18+

# Build with debug
$env:DEBUG="*"
npm run build

# Increase Node memory
$env:NODE_OPTIONS="--max-old-space-size=4096"
npm run build
```

### Issue 10: PM2 Not Starting on Boot

```powershell
# Reinstall PM2 startup
pm2 unstartup
pm2-startup install

# Save current configuration
pm2 save

# Verify Windows Task Scheduler
taskschd.msc
# Look for "PM2" task
```

---

## Useful Commands

### PowerShell Commands

```powershell
# Navigate directories
cd "C:\inetpub\brandgrowth"
cd backend
cd ..

# List files
Get-ChildItem
Get-ChildItem -Recurse

# View file content
Get-Content .env
Get-Content storage\logs\laravel.log -Tail 50

# Create directory
New-Item -ItemType Directory -Path "storage\app\public\avatars" -Force

# Copy file
Copy-Item .env.example .env

# Find process
Get-Process | Where-Object {$_.ProcessName -eq "php"}
Get-Process | Where-Object {$_.ProcessName -eq "node"}

# Kill process
Stop-Process -Name php -Force
Stop-Process -Name node -Force
Stop-Process -Id 1234 -Force

# Check port usage
netstat -ano | findstr :7000
netstat -ano | findstr :5000

# Check services
Get-Service -Name MySQL80
Get-Service -Name W3SVC  # IIS

# Start/Stop services
Start-Service -Name MySQL80
Stop-Service -Name MySQL80
Restart-Service -Name W3SVC
```

### Laravel Artisan Commands

```powershell
# Navigate to backend
cd "C:\inetpub\brandgrowth\backend"

# Run migrations
php artisan migrate
php artisan migrate:status
php artisan migrate:rollback

# Clear caches
php artisan cache:clear
php artisan config:clear
php artisan route:clear
php artisan view:clear

# Optimize for production
php artisan config:cache
php artisan route:cache
php artisan view:cache

# Generate key
php artisan key:generate

# Create storage link
php artisan storage:link

# Database operations
php artisan db:seed
php artisan tinker

# View routes
php artisan route:list

# Maintenance mode
php artisan down
php artisan up
```

### NPM Commands

```powershell
# Navigate to frontend
cd "C:\inetpub\brandgrowth"

# Install packages
npm install
npm ci  # Clean install

# Development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Check for updates
npm outdated

# Update packages
npm update

# Clear cache
npm cache clean --force
```

### PM2 Commands

```powershell
# Start application
pm2 start ecosystem.config.js
pm2 start npm --name "bg-frontend" -- start

# View status
pm2 list
pm2 status

# View logs
pm2 logs
pm2 logs bg-frontend
pm2 logs bg-frontend --lines 100

# Restart
pm2 restart bg-frontend
pm2 restart all

# Stop
pm2 stop bg-frontend
pm2 stop all

# Delete
pm2 delete bg-frontend
pm2 delete all

# Monitor
pm2 monit

# Save configuration
pm2 save

# Startup configuration
pm2 startup
pm2-startup install
pm2-startup uninstall
```

---

## Quick Start Script

Create `quick-start.ps1` in project root:

```powershell
# Brand Growth - Quick Start Script
# Run as Administrator

param(
    [Parameter(Mandatory=$false)]
    [string]$ServerIP = "localhost"
)

Write-Host "===================================" -ForegroundColor Cyan
Write-Host "Brand Growth - Quick Start" -ForegroundColor Cyan
Write-Host "===================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Check prerequisites
Write-Host "[1/8] Checking prerequisites..." -ForegroundColor Yellow
$php = Get-Command php -ErrorAction SilentlyContinue
$composer = Get-Command composer -ErrorAction SilentlyContinue
$node = Get-Command node -ErrorAction SilentlyContinue
$mysql = Get-Service MySQL80 -ErrorAction SilentlyContinue

if (-not $php) { Write-Host "  ✗ PHP not found" -ForegroundColor Red; exit 1 }
if (-not $composer) { Write-Host "  ✗ Composer not found" -ForegroundColor Red; exit 1 }
if (-not $node) { Write-Host "  ✗ Node.js not found" -ForegroundColor Red; exit 1 }
if (-not $mysql) { Write-Host "  ✗ MySQL not found" -ForegroundColor Red; exit 1 }

Write-Host "  ✓ All prerequisites installed" -ForegroundColor Green

# Step 2: Start MySQL
Write-Host "[2/8] Starting MySQL..." -ForegroundColor Yellow
if ($mysql.Status -ne "Running") {
    Start-Service MySQL80
    Write-Host "  ✓ MySQL started" -ForegroundColor Green
} else {
    Write-Host "  ✓ MySQL already running" -ForegroundColor Green
}

# Step 3: Install backend dependencies
Write-Host "[3/8] Installing backend dependencies..." -ForegroundColor Yellow
Set-Location backend
composer install --quiet
Write-Host "  ✓ Backend dependencies installed" -ForegroundColor Green

# Step 4: Configure backend
Write-Host "[4/8] Configuring backend..." -ForegroundColor Yellow
if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
    php artisan key:generate
    Write-Host "  ✓ Backend configured" -ForegroundColor Green
} else {
    Write-Host "  ✓ Backend already configured" -ForegroundColor Green
}

# Step 5: Setup storage
Write-Host "[5/8] Setting up storage..." -ForegroundColor Yellow
if (-not (Test-Path public\storage)) {
    php artisan storage:link
    Write-Host "  ✓ Storage link created" -ForegroundColor Green
} else {
    Write-Host "  ✓ Storage link exists" -ForegroundColor Green
}

# Step 6: Install frontend dependencies
Write-Host "[6/8] Installing frontend dependencies..." -ForegroundColor Yellow
Set-Location ..
npm install --silent
Write-Host "  ✓ Frontend dependencies installed" -ForegroundColor Green

# Step 7: Configure frontend
Write-Host "[7/8] Configuring frontend..." -ForegroundColor Yellow
if (-not (Test-Path .env.local)) {
    "NEXT_PUBLIC_API_URL=http://${ServerIP}:7000" | Out-File -FilePath .env.local -Encoding utf8
    Write-Host "  ✓ Frontend configured" -ForegroundColor Green
} else {
    Write-Host "  ✓ Frontend already configured" -ForegroundColor Green
}

# Step 8: Start servers
Write-Host "[8/8] Starting servers..." -ForegroundColor Yellow

$backend = Start-Job -ScriptBlock {
    Set-Location $using:PWD\backend
    php artisan serve --host=0.0.0.0 --port=7000
}

Start-Sleep -Seconds 2

$frontend = Start-Job -ScriptBlock {
    Set-Location $using:PWD
    npm run dev
}

Start-Sleep -Seconds 3

Write-Host "  ✓ Servers started" -ForegroundColor Green
Write-Host ""
Write-Host "===================================" -ForegroundColor Cyan
Write-Host "Application is running!" -ForegroundColor Green
Write-Host "===================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Frontend: http://${ServerIP}:5000" -ForegroundColor Cyan
Write-Host "Backend:  http://${ServerIP}:7000" -ForegroundColor Cyan
Write-Host ""
Write-Host "Backend Job ID:  $($backend.Id)" -ForegroundColor Gray
Write-Host "Frontend Job ID: $($frontend.Id)" -ForegroundColor Gray
Write-Host ""
Write-Host "To stop servers:" -ForegroundColor Yellow
Write-Host "  Stop-Job -Id $($backend.Id); Stop-Job -Id $($frontend.Id)"
Write-Host ""
Write-Host "To view logs:" -ForegroundColor Yellow
Write-Host "  Receive-Job -Id $($backend.Id) -Keep"
Write-Host "  Receive-Job -Id $($frontend.Id) -Keep"
Write-Host ""
```

Run the script:
```powershell
# From project root
.\quick-start.ps1

# Or with custom server IP
.\quick-start.ps1 -ServerIP "192.168.100.83"
```

---

## Maintenance Script

Create `maintenance.ps1`:

```powershell
# Brand Growth - Maintenance Script

param(
    [Parameter(Mandatory=$true)]
    [ValidateSet('backup', 'update', 'clean', 'status')]
    [string]$Action
)

$projectPath = "C:\inetpub\brandgrowth"
$backupPath = "C:\Backups\BrandGrowth"

function Backup-System {
    Write-Host "Creating backup..." -ForegroundColor Yellow
    
    $timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
    $backupDir = "$backupPath\$timestamp"
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    
    # Backup database
    & "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe" `
        -u bg_user -p'password' brandgrowth_db `
        | Out-File -FilePath "$backupDir\database.sql" -Encoding utf8
    
    # Backup uploaded files
    Copy-Item "$projectPath\backend\storage\app\public" `
        -Destination "$backupDir\storage" -Recurse
    
    # Backup .env files
    Copy-Item "$projectPath\backend\.env" "$backupDir\backend.env"
    Copy-Item "$projectPath\.env.local" "$backupDir\frontend.env"
    
    Write-Host "✓ Backup created: $backupDir" -ForegroundColor Green
}

function Update-System {
    Write-Host "Updating system..." -ForegroundColor Yellow
    
    # Stop services
    pm2 stop all
    
    # Update backend
    Set-Location "$projectPath\backend"
    composer update
    php artisan migrate
    php artisan cache:clear
    php artisan config:cache
    
    # Update frontend
    Set-Location $projectPath
    npm update
    npm run build
    
    # Restart services
    pm2 restart all
    
    Write-Host "✓ System updated" -ForegroundColor Green
}

function Clean-System {
    Write-Host "Cleaning system..." -ForegroundColor Yellow
    
    # Clear Laravel caches
    Set-Location "$projectPath\backend"
    php artisan cache:clear
    php artisan config:clear
    php artisan route:clear
    php artisan view:clear
    
    # Clear old logs (keep last 7 days)
    $cutoff = (Get-Date).AddDays(-7)
    Get-ChildItem "$projectPath\backend\storage\logs" -Filter "*.log" |
        Where-Object { $_.LastWriteTime -lt $cutoff } |
        Remove-Item -Force
    
    # Clear npm cache
    Set-Location $projectPath
    npm cache clean --force
    
    Write-Host "✓ System cleaned" -ForegroundColor Green
}

function Show-Status {
    Write-Host "System Status" -ForegroundColor Cyan
    Write-Host "=============" -ForegroundColor Cyan
    Write-Host ""
    
    # Check MySQL
    Write-Host "MySQL: " -NoNewline
    $mysql = Get-Service MySQL80
    if ($mysql.Status -eq "Running") {
        Write-Host "Running" -ForegroundColor Green
    } else {
        Write-Host "Stopped" -ForegroundColor Red
    }
    
    # Check PM2
    Write-Host "PM2 Processes:" -ForegroundColor Cyan
    pm2 list
    
    # Check disk space
    Write-Host ""
    Write-Host "Disk Space:" -ForegroundColor Cyan
    Get-PSDrive C | Format-Table -AutoSize
    
    # Check log sizes
    Write-Host ""
    Write-Host "Log Sizes:" -ForegroundColor Cyan
    $logSize = (Get-ChildItem "$projectPath\backend\storage\logs" -Recurse |
        Measure-Object -Property Length -Sum).Sum / 1MB
    Write-Host "  Laravel logs: $([math]::Round($logSize, 2)) MB"
    
    # Check last backup
    Write-Host ""
    Write-Host "Last Backup:" -ForegroundColor Cyan
    $lastBackup = Get-ChildItem $backupPath |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 1
    if ($lastBackup) {
        Write-Host "  $($lastBackup.Name)"
    } else {
        Write-Host "  No backups found"
    }
}

# Execute action
switch ($Action) {
    'backup' { Backup-System }
    'update' { Update-System }
    'clean' { Clean-System }
    'status' { Show-Status }
}
```

Usage:
```powershell
.\maintenance.ps1 -Action backup
.\maintenance.ps1 -Action update
.\maintenance.ps1 -Action clean
.\maintenance.ps1 -Action status
```

---

## Additional Resources

### Official Documentation
- **Laravel:** https://laravel.com/docs
- **Next.js:** https://nextjs.org/docs
- **PHP on Windows:** https://windows.php.net/
- **IIS:** https://www.iis.net/

### Support
- Create issue on GitHub repository
- Contact system administrator
- Check deployment documentation

---

**Document Version:** 1.0  
**Platform:** Windows Server 2019+  
**Last Updated:** February 13, 2026

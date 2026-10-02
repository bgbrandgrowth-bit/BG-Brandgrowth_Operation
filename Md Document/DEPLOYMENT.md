# Brand Growth System - Deployment Guide

**Version:** 1.0  
**Last Updated:** February 13, 2026  
**System:** Next.js 14 + Laravel 10

---

## Table of Contents
1. [System Requirements](#system-requirements)
2. [Pre-Migration Checklist](#pre-migration-checklist)
3. [File Preparation](#file-preparation)
4. [New Server Setup](#new-server-setup)
5. [Backend Configuration](#backend-configuration)
6. [Frontend Configuration](#frontend-configuration)
7. [Database Setup](#database-setup)
8. [File Permissions](#file-permissions)
9. [Starting Services](#starting-services)
10. [Production Deployment](#production-deployment)
11. [Troubleshooting](#troubleshooting)
12. [Post-Deployment Verification](#post-deployment-verification)

---

## System Requirements

### Minimum Hardware
- **CPU:** 2 cores / 2.0 GHz
- **RAM:** 4 GB (8 GB recommended)
- **Storage:** 20 GB available space
- **Network:** Stable internet connection

### Software Requirements

#### Operating System
- **Linux:** Ubuntu 20.04+, Debian 11+, CentOS 8+
- **Windows Server:** 2019+ (with PowerShell 5.1+)
- **macOS:** 12.0+ (for development only)

#### Backend (Laravel)
- **PHP:** 8.1 or higher
- **PHP Extensions:**
  - BCMath
  - Ctype
  - cURL
  - DOM
  - Fileinfo
  - Filter
  - Hash
  - JSON
  - Mbstring
  - OpenSSL
  - PCRE
  - PDO
  - Session
  - Tokenizer
  - XML
- **Composer:** 2.0+
- **Database:** MySQL 8.0+ or MariaDB 10.3+

#### Frontend (Next.js)
- **Node.js:** 18.17.0 or higher
- **npm:** 9.0+ or **pnpm:** 8.0+ or **yarn:** 1.22+

#### Optional (Production)
- **Web Server:** Nginx 1.18+ or Apache 2.4+
- **Process Manager:** PM2 5.0+
- **SSL Certificate:** Let's Encrypt or commercial
- **Reverse Proxy:** For handling SSL termination

---

## Pre-Migration Checklist

### On Current Server

#### 1. Backup Database
```bash
# MySQL/MariaDB backup
mysqldump -u [username] -p [database_name] > bg_backup_$(date +%Y%m%d).sql

# With compression
mysqldump -u [username] -p [database_name] | gzip > bg_backup_$(date +%Y%m%d).sql.gz
```

#### 2. Export Environment Variables
```bash
# Backend
cd backend
cp .env .env.backup

# Frontend
cd ..
cp .env.local .env.local.backup
```

#### 3. List Installed Dependencies
```bash
# Backend dependencies
cd backend
composer show > composer_packages.txt

# Frontend dependencies
cd ..
npm list --depth=0 > npm_packages.txt
```

#### 4. Document Current Configuration
- Current IP addresses
- Port numbers
- Database credentials
- API keys and secrets
- Storage paths
- CORS settings

---

## File Preparation

### Create Archive (Linux/macOS)

```bash
# Create deployment package
tar -czf bg-system.tar.gz \
  --exclude='node_modules' \
  --exclude='backend/vendor' \
  --exclude='backend/storage/logs/*' \
  --exclude='backend/storage/framework/cache/*' \
  --exclude='backend/storage/framework/sessions/*' \
  --exclude='backend/storage/framework/views/*' \
  --exclude='.next' \
  --exclude='.git' \
  --exclude='*.log' \
  .
```

### Create Archive (Windows PowerShell)

```powershell
# Navigate to project root
cd "D:\WORKSPACE 1\BG"

# Create archive excluding unnecessary files
$exclude = @(
    'node_modules',
    'backend\vendor',
    'backend\storage\logs\*',
    'backend\storage\framework\cache\*',
    'backend\storage\framework\sessions\*',
    'backend\storage\framework\views\*',
    '.next',
    '.git',
    '*.log'
)

Compress-Archive -Path * -DestinationPath bg-system.zip -CompressionLevel Optimal
```

### Files to Transfer Separately (Secure Method)
- `.env` (backend) - Contains sensitive data
- `.env.local` (frontend) - Contains API URLs
- `backend/storage/app/public/avatars/` - User uploaded files
- Database backup file

---

## New Server Setup

### Step 1: System Update

**Ubuntu/Debian:**
```bash
sudo apt update && sudo apt upgrade -y
```

**CentOS/RHEL:**
```bash
sudo yum update -y
```

**Windows Server:**
```powershell
# Run as Administrator
Install-Module PSWindowsUpdate
Get-WindowsUpdate
Install-WindowsUpdate -AcceptAll
```

### Step 2: Install PHP

**Ubuntu/Debian:**
```bash
# Add PHP repository
sudo apt install software-properties-common
sudo add-apt-repository ppa:ondrej/php
sudo apt update

# Install PHP 8.2 and extensions
sudo apt install -y php8.2 php8.2-cli php8.2-fpm php8.2-mysql \
  php8.2-mbstring php8.2-xml php8.2-curl php8.2-zip php8.2-gd \
  php8.2-bcmath php8.2-tokenizer php8.2-intl

# Verify installation
php -v
```

**CentOS/RHEL:**
```bash
# Enable Remi repository
sudo yum install epel-release
sudo yum install https://rpms.remirepo.net/enterprise/remi-release-8.rpm
sudo yum module enable php:remi-8.2

# Install PHP and extensions
sudo yum install -y php php-cli php-fpm php-mysqlnd php-zip \
  php-mbstring php-xml php-curl php-gd php-bcmath php-tokenizer

# Verify installation
php -v
```

**Windows Server:**
```powershell
# Download and install PHP from https://windows.php.net/download/
# Or use Chocolatey
choco install php -y

# Verify installation
php -v
```

### Step 3: Install Composer

**Linux/macOS:**
```bash
# Download installer
php -r "copy('https://getcomposer.org/installer', 'composer-setup.php');"

# Verify installer (check hash from https://getcomposer.org/download/)
php -r "if (hash_file('sha384', 'composer-setup.php') === 'INSTALLER_HASH') { echo 'Installer verified'; } else { echo 'Installer corrupt'; unlink('composer-setup.php'); } echo PHP_EOL;"

# Install globally
sudo php composer-setup.php --install-dir=/usr/local/bin --filename=composer

# Remove installer
php -r "unlink('composer-setup.php');"

# Verify installation
composer --version
```

**Windows:**
```powershell
# Download and run Composer-Setup.exe from https://getcomposer.org/
# Or use Chocolatey
choco install composer -y

# Verify installation
composer --version
```

### Step 4: Install Node.js and npm

**Ubuntu/Debian:**
```bash
# Using NodeSource repository (Node.js 20 LTS)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node -v
npm -v
```

**CentOS/RHEL:**
```bash
# Using NodeSource repository
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo yum install -y nodejs

# Verify installation
node -v
npm -v
```

**Windows Server:**
```powershell
# Download installer from https://nodejs.org/
# Or use Chocolatey
choco install nodejs-lts -y

# Verify installation
node -v
npm -v
```

### Step 5: Install MySQL/MariaDB

**Ubuntu/Debian (MySQL):**
```bash
# Install MySQL Server
sudo apt install mysql-server -y

# Secure installation
sudo mysql_secure_installation

# Start and enable service
sudo systemctl start mysql
sudo systemctl enable mysql

# Verify installation
mysql --version
```

**Ubuntu/Debian (MariaDB):**
```bash
# Install MariaDB
sudo apt install mariadb-server mariadb-client -y

# Secure installation
sudo mysql_secure_installation

# Start and enable service
sudo systemctl start mariadb
sudo systemctl enable mariadb

# Verify installation
mysql --version
```

**Windows Server:**
```powershell
# Download MySQL installer from https://dev.mysql.com/downloads/installer/
# Or use Chocolatey
choco install mysql -y

# Verify installation
mysql --version
```

### Step 6: Install Web Server (Production)

**Nginx (Ubuntu/Debian):**
```bash
sudo apt install nginx -y
sudo systemctl start nginx
sudo systemctl enable nginx

# Verify installation
nginx -v
```

**Apache (Ubuntu/Debian):**
```bash
sudo apt install apache2 -y
sudo systemctl start apache2
sudo systemctl enable apache2

# Verify installation
apache2 -v
```

### Step 7: Install Additional Tools

```bash
# Git (for version control)
sudo apt install git -y

# Unzip (for extracting archives)
sudo apt install unzip -y

# Certbot (for SSL certificates - optional)
sudo apt install certbot python3-certbot-nginx -y

# PM2 (for process management)
sudo npm install -g pm2
```

---

## Backend Configuration

### Step 1: Extract Files

**Linux:**
```bash
# Create application directory
sudo mkdir -p /var/www/brandgrowth
cd /var/www/brandgrowth

# Extract archive
sudo tar -xzf /path/to/bg-system.tar.gz

# Set ownership
sudo chown -R $USER:$USER /var/www/brandgrowth
```

**Windows:**
```powershell
# Create application directory
New-Item -ItemType Directory -Path "C:\inetpub\brandgrowth" -Force
cd "C:\inetpub\brandgrowth"

# Extract archive
Expand-Archive -Path "C:\path\to\bg-system.zip" -DestinationPath .
```

### Step 2: Install Backend Dependencies

```bash
cd backend

# Install Composer dependencies (production)
composer install --no-dev --optimize-autoloader

# For development environment
composer install
```

### Step 3: Configure Environment File

```bash
# Copy example file
cp .env.example .env

# Edit configuration
nano .env
```

**Required .env Configuration:**

```env
# Application Configuration
APP_NAME="Brand Growth"
APP_ENV=production  # Use 'local' for development
APP_KEY=  # Will generate in next step
APP_DEBUG=false  # Set to 'true' for development
APP_URL=http://YOUR_SERVER_IP:7000

# Database Configuration
DB_CONNECTION=mysql
DB_HOST=127.0.0.1  # Use 'localhost' or actual host
DB_PORT=3306
DB_DATABASE=brandgrowth_db
DB_USERNAME=your_database_user
DB_PASSWORD=your_secure_password

# Session & Cache
SESSION_DRIVER=file
SESSION_LIFETIME=120
CACHE_DRIVER=file

# Queue Configuration
QUEUE_CONNECTION=sync

# Mail Configuration (Optional - for password reset)
MAIL_MAILER=smtp
MAIL_HOST=smtp.mailtrap.io  # Your SMTP server
MAIL_PORT=2525
MAIL_USERNAME=null
MAIL_PASSWORD=null
MAIL_ENCRYPTION=null
MAIL_FROM_ADDRESS="noreply@brandgrowth.com"
MAIL_FROM_NAME="${APP_NAME}"

# Sanctum Configuration
SANCTUM_STATEFUL_DOMAINS=YOUR_SERVER_IP:5000

# CORS Configuration
FRONTEND_URL=http://YOUR_SERVER_IP:5000
```

### Step 4: Generate Application Key

```bash
# Generate Laravel application key
php artisan key:generate

# Verify key is set in .env
grep APP_KEY .env
```

### Step 5: Configure Storage

```bash
# Create storage directories
mkdir -p storage/app/public/avatars
mkdir -p storage/framework/cache/data
mkdir -p storage/framework/sessions
mkdir -p storage/framework/views
mkdir -p storage/logs

# Create symbolic link
php artisan storage:link

# Verify link created
ls -la public/storage  # Linux
dir public\storage  # Windows
```

### Step 6: Update CORS Configuration

Edit `backend/config/cors.php`:

```php
return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['*'],
    'allowed_origins' => [
        'http://localhost:5000',
        'http://127.0.0.1:5000',
        'http://YOUR_SERVER_IP:5000',
        // Add your production domain
        // 'https://yourdomain.com',
    ],
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => true,
];
```

### Step 7: Optimize for Production (Optional)

```bash
# Cache configuration
php artisan config:cache

# Cache routes
php artisan route:cache

# Cache views
php artisan view:cache

# Optimize autoloader
composer dump-autoload --optimize
```

---

## Frontend Configuration

### Step 1: Install Dependencies

```bash
# Navigate to frontend root
cd /var/www/brandgrowth  # Linux
cd C:\inetpub\brandgrowth  # Windows

# Install npm packages
npm install

# Or use npm ci for production (faster, cleaner)
npm ci --production
```

### Step 2: Configure Environment

```bash
# Create environment file
nano .env.local  # Linux
notepad .env.local  # Windows
```

**Required .env.local Configuration:**

```env
# API Configuration
NEXT_PUBLIC_API_URL=http://YOUR_SERVER_IP:7000

# Optional: Analytics, third-party services
# NEXT_PUBLIC_GA_ID=your_google_analytics_id
```

### Step 3: Build for Production (Optional)

```bash
# Build Next.js application
npm run build

# Test production build locally
npm start
```

---

## Database Setup

### Step 1: Create Database

**MySQL/MariaDB:**
```bash
# Login to MySQL
mysql -u root -p

# Create database
CREATE DATABASE brandgrowth_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# Create user
CREATE USER 'bg_user'@'localhost' IDENTIFIED BY 'SecurePassword123!';

# Grant privileges
GRANT ALL PRIVILEGES ON brandgrowth_db.* TO 'bg_user'@'localhost';

# Flush privileges
FLUSH PRIVILEGES;

# Exit
EXIT;
```

### Step 2: Import Database (If Migrating)

```bash
# Restore from backup
mysql -u bg_user -p brandgrowth_db < bg_backup_20260213.sql

# Or restore compressed backup
gunzip < bg_backup_20260213.sql.gz | mysql -u bg_user -p brandgrowth_db
```

### Step 3: Run Migrations

```bash
cd backend

# Run migrations
php artisan migrate

# Verify migrations
php artisan migrate:status
```

### Step 4: Seed Database (Optional)

```bash
# Run seeders (if available)
php artisan db:seed

# Or run specific seeder
php artisan db:seed --class=DepartmentSeeder
```

---

## File Permissions

### Linux/Unix Permissions

```bash
cd /var/www/brandgrowth

# Set directory ownership
sudo chown -R www-data:www-data backend/storage
sudo chown -R www-data:www-data backend/bootstrap/cache

# Set directory permissions
sudo chmod -R 775 backend/storage
sudo chmod -R 775 backend/bootstrap/cache

# Set file permissions
sudo find backend/storage -type f -exec chmod 664 {} \;
sudo find backend/bootstrap/cache -type f -exec chmod 664 {} \;

# For development, you can use your user
sudo chown -R $USER:www-data backend/storage
sudo chown -R $USER:www-data backend/bootstrap/cache
```

### Windows Permissions

```powershell
# Run as Administrator
cd "C:\inetpub\brandgrowth"

# Grant IIS_IUSRS full control to storage
icacls backend\storage /grant IIS_IUSRS:F /T
icacls backend\bootstrap\cache /grant IIS_IUSRS:F /T

# Grant your user full control
icacls backend\storage /grant "${env:USERNAME}:F" /T
icacls backend\bootstrap\cache /grant "${env:USERNAME}:F" /T
```

---

## Starting Services

### Development Mode

#### Backend (Laravel)

**Linux/macOS:**
```bash
cd /var/www/brandgrowth/backend

# Start development server
php artisan serve --host=0.0.0.0 --port=7000

# With custom host
php artisan serve --host=192.168.100.83 --port=7000
```

**Windows:**
```powershell
cd "C:\inetpub\brandgrowth\backend"

# Start development server
php artisan serve --host=0.0.0.0 --port=7000
```

#### Frontend (Next.js)

**Linux/macOS:**
```bash
cd /var/www/brandgrowth

# Start development server
npm run dev

# Server will start on port 5000 (configured in package.json)
```

**Windows:**
```powershell
cd "C:\inetpub\brandgrowth"

# Start development server
npm run dev
```

### Production Mode

#### Option 1: Using PM2 (Recommended)

**Backend:**
```bash
cd /var/www/brandgrowth/backend

# Create PM2 ecosystem file
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'bg-backend',
    script: 'artisan',
    args: 'serve --host=0.0.0.0 --port=7000',
    interpreter: 'php',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      APP_ENV: 'production'
    }
  }]
}
EOF

# Start with PM2
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# Setup PM2 startup
pm2 startup
```

**Frontend:**
```bash
cd /var/www/brandgrowth

# Build for production
npm run build

# Start with PM2
pm2 start npm --name "bg-frontend" -- start

# Or create ecosystem file
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'bg-frontend',
    script: 'npm',
    args: 'start',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '500M',
    env: {
      NODE_ENV: 'production',
      PORT: 5000
    }
  }]
}
EOF

pm2 start ecosystem.config.js
pm2 save
```

**PM2 Management Commands:**
```bash
# View running processes
pm2 list

# View logs
pm2 logs

# View specific app logs
pm2 logs bg-backend
pm2 logs bg-frontend

# Restart app
pm2 restart bg-backend
pm2 restart bg-frontend

# Stop app
pm2 stop bg-backend
pm2 stop bg-frontend

# Delete app
pm2 delete bg-backend

# Monitor resources
pm2 monit
```

#### Option 2: Using Nginx as Reverse Proxy

**1. Configure Backend with Nginx + PHP-FPM:**

Create Nginx configuration: `/etc/nginx/sites-available/bg-backend`

```nginx
server {
    listen 7000;
    server_name YOUR_SERVER_IP your-domain.com;
    root /var/www/brandgrowth/backend/public;

    add_header X-Frame-Options "SAMEORIGIN";
    add_header X-Content-Type-Options "nosniff";

    index index.php;

    charset utf-8;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location = /favicon.ico { access_log off; log_not_found off; }
    location = /robots.txt  { access_log off; log_not_found off; }

    error_page 404 /index.php;

    location ~ \.php$ {
        fastcgi_pass unix:/var/run/php/php8.2-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
        include fastcgi_params;
    }

    location ~ /\.(?!well-known).* {
        deny all;
    }
}
```

Enable site:
```bash
sudo ln -s /etc/nginx/sites-available/bg-backend /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
sudo systemctl restart php8.2-fpm
```

**2. Configure Frontend with Nginx:**

Create Nginx configuration: `/etc/nginx/sites-available/bg-frontend`

```nginx
server {
    listen 5000;
    server_name YOUR_SERVER_IP your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable and start:
```bash
sudo ln -s /etc/nginx/sites-available/bg-frontend /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# Start Next.js on port 3000
cd /var/www/brandgrowth
npm run build
pm2 start npm --name "bg-frontend" -- start
```

#### Option 3: Using Systemd Services (Linux)

**Backend Service:**

Create: `/etc/systemd/system/bg-backend.service`

```ini
[Unit]
Description=Brand Growth Backend Service
After=network.target mysql.service

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/brandgrowth/backend
ExecStart=/usr/bin/php artisan serve --host=0.0.0.0 --port=7000
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

**Frontend Service:**

Create: `/etc/systemd/system/bg-frontend.service`

```ini
[Unit]
Description=Brand Growth Frontend Service
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/brandgrowth
Environment=NODE_ENV=production
Environment=PORT=5000
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

**Enable and start services:**
```bash
# Reload systemd
sudo systemctl daemon-reload

# Enable services
sudo systemctl enable bg-backend
sudo systemctl enable bg-frontend

# Start services
sudo systemctl start bg-backend
sudo systemctl start bg-frontend

# Check status
sudo systemctl status bg-backend
sudo systemctl status bg-frontend

# View logs
sudo journalctl -u bg-backend -f
sudo journalctl -u bg-frontend -f
```

---

## Production Deployment

### SSL/HTTPS Setup with Let's Encrypt

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx -y

# Obtain certificate
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Auto-renewal test
sudo certbot renew --dry-run

# Certificate will auto-renew via cron
```

### Firewall Configuration

**UFW (Ubuntu):**
```bash
# Enable firewall
sudo ufw enable

# Allow SSH
sudo ufw allow 22/tcp

# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Allow application ports
sudo ufw allow 5000/tcp
sudo ufw allow 7000/tcp

# Allow MySQL (only if remote access needed)
sudo ufw allow from YOUR_IP to any port 3306

# Check status
sudo ufw status
```

**Firewalld (CentOS/RHEL):**
```bash
# Start firewall
sudo systemctl start firewalld
sudo systemctl enable firewalld

# Allow ports
sudo firewall-cmd --permanent --add-port=22/tcp
sudo firewall-cmd --permanent --add-port=80/tcp
sudo firewall-cmd --permanent --add-port=443/tcp
sudo firewall-cmd --permanent --add-port=5000/tcp
sudo firewall-cmd --permanent --add-port=7000/tcp

# Reload
sudo firewall-cmd --reload

# Check rules
sudo firewall-cmd --list-all
```

### Security Hardening

**1. Disable Directory Listing:**

In `.htaccess` (Apache):
```apache
Options -Indexes
```

In Nginx config:
```nginx
autoindex off;
```

**2. Hide Server Information:**

PHP (`php.ini`):
```ini
expose_php = Off
```

Nginx (`nginx.conf`):
```nginx
server_tokens off;
```

**3. Set Up Regular Backups:**

```bash
# Create backup script
sudo nano /usr/local/bin/bg-backup.sh
```

```bash
#!/bin/bash
BACKUP_DIR="/backups/brandgrowth"
DATE=$(date +%Y%m%d_%H%M%S)

# Create backup directory
mkdir -p $BACKUP_DIR

# Backup database
mysqldump -u bg_user -p'password' brandgrowth_db | gzip > $BACKUP_DIR/db_$DATE.sql.gz

# Backup uploaded files
tar -czf $BACKUP_DIR/storage_$DATE.tar.gz /var/www/brandgrowth/backend/storage/app/public

# Keep only last 7 days
find $BACKUP_DIR -name "*.gz" -mtime +7 -delete

echo "Backup completed: $DATE"
```

```bash
# Make executable
sudo chmod +x /usr/local/bin/bg-backup.sh

# Add to crontab (daily at 2 AM)
sudo crontab -e
0 2 * * * /usr/local/bin/bg-backup.sh >> /var/log/bg-backup.log 2>&1
```

### Performance Optimization

**1. Enable OPcache:**

Edit `/etc/php/8.2/fpm/php.ini`:
```ini
opcache.enable=1
opcache.memory_consumption=128
opcache.interned_strings_buffer=8
opcache.max_accelerated_files=10000
opcache.revalidate_freq=2
opcache.fast_shutdown=1
```

**2. Configure PHP-FPM:**

Edit `/etc/php/8.2/fpm/pool.d/www.conf`:
```ini
pm = dynamic
pm.max_children = 50
pm.start_servers = 5
pm.min_spare_servers = 5
pm.max_spare_servers = 35
pm.max_requests = 500
```

**3. Enable Nginx Gzip:**

In `nginx.conf`:
```nginx
gzip on;
gzip_vary on;
gzip_proxied any;
gzip_comp_level 6;
gzip_types text/plain text/css text/xml text/javascript application/json application/javascript application/xml+rss application/rss+xml font/truetype font/opentype application/vnd.ms-fontobject image/svg+xml;
```

---

## Troubleshooting

### Common Issues and Solutions

#### 1. Permission Denied Errors

**Symptom:** Laravel returns "Permission denied" or cannot write to storage.

**Solution:**
```bash
# Reset permissions
cd /var/www/brandgrowth/backend
sudo chown -R www-data:www-data storage bootstrap/cache
sudo chmod -R 775 storage bootstrap/cache

# If using SELinux (CentOS/RHEL)
sudo semanage fcontext -a -t httpd_sys_rw_content_t "/var/www/brandgrowth/backend/storage(/.*)?"
sudo restorecon -Rv /var/www/brandgrowth/backend/storage
```

#### 2. 500 Internal Server Error

**Symptom:** Backend API returns 500 errors.

**Solution:**
```bash
# Check Laravel logs
tail -f backend/storage/logs/laravel.log

# Check PHP-FPM logs
sudo tail -f /var/log/php8.2-fpm.log

# Check Nginx error logs
sudo tail -f /var/log/nginx/error.log

# Enable debug mode temporarily
# In backend/.env
APP_DEBUG=true

# Clear all caches
php artisan cache:clear
php artisan config:clear
php artisan route:clear
php artisan view:clear
```

#### 3. Database Connection Failed

**Symptom:** "SQLSTATE[HY000] [2002] Connection refused"

**Solution:**
```bash
# Check MySQL is running
sudo systemctl status mysql

# Start MySQL if stopped
sudo systemctl start mysql

# Verify credentials
mysql -u bg_user -p brandgrowth_db

# Check .env configuration
cat backend/.env | grep DB_

# Test connection from PHP
php artisan tinker
>>> DB::connection()->getPdo();
```

#### 4. CORS Errors

**Symptom:** Browser console shows "CORS policy blocked"

**Solution:**
```bash
# Update backend/config/cors.php
# Add frontend URL to allowed_origins

# Clear config cache
php artisan config:clear

# Verify CORS middleware in routes
# backend/routes/api.php should have middleware(['api'])
```

#### 5. File Upload Fails

**Symptom:** Avatar upload returns error or file not saved.

**Solution:**
```bash
# Check storage link exists
ls -la backend/public/storage

# Recreate if missing
php artisan storage:link

# Check upload size limits in php.ini
upload_max_filesize = 10M
post_max_size = 10M

# Restart PHP-FPM
sudo systemctl restart php8.2-fpm

# Check directory permissions
ls -la backend/storage/app/public/avatars
```

#### 6. Port Already in Use

**Symptom:** "Address already in use" when starting server.

**Solution:**
```bash
# Find process using port 7000
sudo lsof -i :7000  # Linux
netstat -ano | findstr :7000  # Windows

# Kill process
sudo kill -9 PID  # Linux
taskkill /PID PID /F  # Windows

# Use different port
php artisan serve --port=7001
```

#### 7. npm Install Fails

**Symptom:** Install crashes or hangs during npm install.

**Solution:**
```bash
# Clear npm cache
npm cache clean --force

# Remove node_modules and package-lock
rm -rf node_modules package-lock.json

# Reinstall
npm install

# Try with legacy peer deps
npm install --legacy-peer-deps

# Increase memory limit
NODE_OPTIONS=--max_old_space_size=4096 npm install
```

#### 8. Frontend Build Fails

**Symptom:** "npm run build" fails with errors.

**Solution:**
```bash
# Clear Next.js cache
rm -rf .next

# Check for TypeScript errors
npm run lint

# Build with verbose output
npm run build -- --debug

# Check Node.js version
node -v  # Should be 18+

# Update Node.js if needed
nvm install 20
nvm use 20
```

#### 9. Session/Authentication Issues

**Symptom:** User logged out randomly or "Unauthenticated" errors.

**Solution:**
```bash
# Check session configuration in backend/.env
SESSION_DRIVER=file
SESSION_LIFETIME=120

# Check Sanctum configuration
SANCTUM_STATEFUL_DOMAINS=your-frontend-domain.com:5000

# Clear sessions
rm -rf backend/storage/framework/sessions/*

# Regenerate app key
php artisan key:generate

# Clear cookies in browser
# Logout and login again
```

#### 10. Frontend Cannot Connect to Backend

**Symptom:** API calls fail with network errors.

**Solution:**
```bash
# Verify backend is running
curl http://YOUR_SERVER_IP:7000/api/health

# Check .env.local has correct URL
cat .env.local
NEXT_PUBLIC_API_URL=http://YOUR_SERVER_IP:7000

# Restart frontend
pm2 restart bg-frontend

# Check firewall
sudo ufw status
sudo ufw allow 7000/tcp

# Test from different machine
curl http://YOUR_SERVER_IP:7000/api/health
```

### Debug Mode Checklist

When troubleshooting, enable detailed error reporting:

**Backend (.env):**
```env
APP_DEBUG=true
APP_LOG_LEVEL=debug
```

**Frontend:**
```bash
# Run in development mode
npm run dev

# Check browser console for errors
# Check Network tab in DevTools
```

**Check All Logs:**
```bash
# Laravel logs
tail -f backend/storage/logs/laravel.log

# PHP-FPM logs
sudo tail -f /var/log/php8.2-fpm.log

# Nginx logs
sudo tail -f /var/log/nginx/error.log
sudo tail -f /var/log/nginx/access.log

# System logs
sudo tail -f /var/log/syslog

# PM2 logs
pm2 logs
```

---

## Post-Deployment Verification

### Automated Testing Script

Create `verify-deployment.sh`:

```bash
#!/bin/bash

echo "=== Brand Growth Deployment Verification ==="
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m' # No Color

SERVER_IP="YOUR_SERVER_IP"
BACKEND_PORT="7000"
FRONTEND_PORT="5000"

# Test 1: Backend Health Check
echo -n "Testing backend health... "
if curl -s http://$SERVER_IP:$BACKEND_PORT/api/health > /dev/null; then
    echo -e "${GREEN}✓ PASS${NC}"
else
    echo -e "${RED}✗ FAIL${NC}"
fi

# Test 2: Frontend Accessibility
echo -n "Testing frontend accessibility... "
if curl -s http://$SERVER_IP:$FRONTEND_PORT > /dev/null; then
    echo -e "${GREEN}✓ PASS${NC}"
else
    echo -e "${RED}✗ FAIL${NC}"
fi

# Test 3: Database Connection
echo -n "Testing database connection... "
cd backend
if php artisan tinker --execute="DB::connection()->getPdo(); echo 'connected';" 2>/dev/null | grep -q "connected"; then
    echo -e "${GREEN}✓ PASS${NC}"
else
    echo -e "${RED}✗ FAIL${NC}"
fi
cd ..

# Test 4: Storage Link
echo -n "Testing storage link... "
if [ -L "backend/public/storage" ]; then
    echo -e "${GREEN}✓ PASS${NC}"
else
    echo -e "${RED}✗ FAIL${NC}"
fi

# Test 5: File Permissions
echo -n "Testing storage permissions... "
if [ -w "backend/storage/logs" ]; then
    echo -e "${GREEN}✓ PASS${NC}"
else
    echo -e "${RED}✗ FAIL${NC}"
fi

# Test 6: Environment Files
echo -n "Testing environment configuration... "
if [ -f "backend/.env" ] && [ -f ".env.local" ]; then
    echo -e "${GREEN}✓ PASS${NC}"
else
    echo -e "${RED}✗ FAIL${NC}"
fi

echo ""
echo "=== Verification Complete ==="
```

Make executable and run:
```bash
chmod +x verify-deployment.sh
./verify-deployment.sh
```

### Manual Testing Checklist

- [ ] **Backend Health Check**
  ```bash
  curl http://YOUR_SERVER_IP:7000/api/health
  ```
  Expected: JSON response with status

- [ ] **Frontend Loads**
  - Open browser: `http://YOUR_SERVER_IP:5000`
  - Expected: Login page appears

- [ ] **User Login**
  - Navigate to login page
  - Enter valid credentials
  - Expected: Successful login, redirect to dashboard

- [ ] **API Authentication**
  - Login via frontend
  - Check browser DevTools > Network tab
  - Expected: API calls succeed with 200 status

- [ ] **Avatar Upload**
  - Go to profile page
  - Upload avatar image
  - Expected: Image uploads and displays

- [ ] **Database Operations**
  - Create/Read/Update data via UI
  - Check database:
    ```bash
    mysql -u bg_user -p brandgrowth_db
    SELECT * FROM users LIMIT 5;
    ```

- [ ] **Birthday Notifications**
  - Check notification bell
  - Expected: Notifications appear for today's birthdays

- [ ] **File Storage**
  - Upload files
  - Check storage:
    ```bash
    ls -la backend/storage/app/public/avatars/
    ```
  - Expected: Files saved correctly

- [ ] **Permissions**
  ```bash
  # Should be writable
  touch backend/storage/logs/test.log
  rm backend/storage/logs/test.log
  ```

- [ ] **Service Restart**
  ```bash
  # Restart services
  pm2 restart all
  # Or
  sudo systemctl restart bg-backend bg-frontend
  
  # Services should come back online
  ```

- [ ] **Cross-Device Access**
  - Access from different device on same network
  - Expected: Application loads normally

- [ ] **Browser Console**
  - Open DevTools console
  - Expected: No JavaScript errors

- [ ] **Response Time**
  - Check page load times
  - Expected: Pages load within 2-3 seconds

---

## Maintenance

### Regular Tasks

**Daily:**
- Monitor error logs
- Check disk space: `df -h`
- Review PM2 process status: `pm2 list`

**Weekly:**
- Backup database
- Clear old log files
- Check for security updates: `sudo apt update`

**Monthly:**
- Update dependencies
- Review and optimize database
- Test disaster recovery procedures

### Update Procedures

**Backend Updates:**
```bash
cd backend

# Backup first
php artisan down
mysqldump -u bg_user -p brandgrowth_db > backup_pre_update.sql

# Update dependencies
composer update

# Run migrations
php artisan migrate

# Clear caches
php artisan cache:clear
php artisan config:clear
php artisan route:clear

# Back online
php artisan up

# Restart service
pm2 restart bg-backend
```

**Frontend Updates:**
```bash
cd /var/www/brandgrowth

# Update packages
npm update

# Rebuild
npm run build

# Restart
pm2 restart bg-frontend
```

### Monitoring

**Set up monitoring script** `monitor.sh`:

```bash
#!/bin/bash

# Check if services are running
if ! pgrep -f "php artisan serve" > /dev/null; then
    echo "Backend is down! Restarting..."
    pm2 restart bg-backend
fi

if ! pgrep -f "node.*next" > /dev/null; then
    echo "Frontend is down! Restarting..."
    pm2 restart bg-frontend
fi

# Check disk space
DISK_USAGE=$(df -h / | awk 'NR==2 {print $5}' | sed 's/%//')
if [ $DISK_USAGE -gt 80 ]; then
    echo "Warning: Disk usage is ${DISK_USAGE}%"
fi

# Check memory
MEM_USAGE=$(free | awk 'NR==2 {printf "%.0f", $3/$2*100}')
if [ $MEM_USAGE -gt 90 ]; then
    echo "Warning: Memory usage is ${MEM_USAGE}%"
fi
```

Add to crontab (every 5 minutes):
```bash
*/5 * * * * /usr/local/bin/monitor.sh >> /var/log/bg-monitor.log 2>&1
```

---

## Quick Reference

### Important Files

| File | Purpose |
|------|---------|
| `backend/.env` | Backend environment configuration |
| `.env.local` | Frontend environment configuration |
| `backend/config/cors.php` | CORS settings |
| `backend/config/database.php` | Database configuration |
| `backend/storage/logs/laravel.log` | Application logs |
| `backend/public/storage` | Public file access (symlink) |

### Important Commands

| Task | Command |
|------|---------|
| Start backend (dev) | `php artisan serve --host=0.0.0.0 --port=7000` |
| Start frontend (dev) | `npm run dev` |
| Build frontend | `npm run build` |
| Run migrations | `php artisan migrate` |
| Clear cache | `php artisan cache:clear` |
| Create storage link | `php artisan storage:link` |
| View logs | `tail -f backend/storage/logs/laravel.log` |
| Check PM2 status | `pm2 list` |
| Restart services | `pm2 restart all` |

### Default Ports

| Service | Port |
|---------|------|
| Frontend | 5000 |
| Backend | 7000 |
| MySQL | 3306 |

### Support Contacts

- **System Administrator:** [Your Contact]
- **Developer:** [Developer Contact]
- **Emergency:** [Emergency Contact]

---

## Appendix

### A. Environment Variables Reference

**Backend (.env):**
```env
APP_NAME=            # Application name
APP_ENV=             # Environment (local, production)
APP_KEY=             # Encryption key (generated)
APP_DEBUG=           # Debug mode (true/false)
APP_URL=             # Application URL

DB_CONNECTION=       # Database driver (mysql)
DB_HOST=             # Database host
DB_PORT=             # Database port (3306)
DB_DATABASE=         # Database name
DB_USERNAME=         # Database user
DB_PASSWORD=         # Database password

SESSION_DRIVER=      # Session storage (file, database, redis)
SESSION_LIFETIME=    # Session lifetime in minutes

SANTUM_STATEFUL_DOMAINS=  # Domains for Sanctum auth
```

**Frontend (.env.local):**
```env
NEXT_PUBLIC_API_URL=  # Backend API URL
```

### B. Directory Structure

```
brandgrowth/
├── app/                    # Next.js pages & layouts
├── components/             # React components
├── contexts/               # React contexts
├── lib/                    # Utility libraries
├── types/                  # TypeScript types
├── backend/
│   ├── app/               # Laravel application code
│   ├── config/            # Configuration files
│   ├── database/          # Migrations & seeders
│   ├── public/            # Public assets
│   ├── routes/            # API routes
│   ├── storage/           # File storage
│   └── vendor/            # Composer dependencies
├── .env.local             # Frontend environment
├── package.json           # Frontend dependencies
└── backend/.env           # Backend environment
```

### C. Database Schema Overview

**Main Tables:**
- `users` - User accounts
- `departments` - Department information
- `roles` - User roles
- `permissions` - Role permissions
- `birthday_notifications_sent` - Notification tracking
- `personal_access_tokens` - API tokens (Sanctum)

### D. API Endpoints

**Authentication:**
- `POST /api/login` - User login
- `POST /api/logout` - User logout
- `POST /api/register` - User registration
- `GET /api/user` - Get authenticated user

**Profile:**
- `POST /api/profile/update` - Update profile
- `POST /api/profile/change-password` - Change password

**Admin:**
- `GET /api/admin/users` - List users
- `POST /api/admin/users` - Create user
- `PUT /api/admin/users/{id}` - Update user
- `DELETE /api/admin/users/{id}` - Delete user

**Notifications:**
- `GET /api/notifications/birthday` - Get birthday notifications

---

**Document Version:** 1.0  
**Last Updated:** February 13, 2026  
**Maintained By:** Brand Growth Development Team

For questions or issues, please refer to the troubleshooting section or contact system administrators.

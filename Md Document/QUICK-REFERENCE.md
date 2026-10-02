# Brand Growth - Quick Reference Card

**One-page reference for common operations**

---

## 🚀 Start/Stop Servers

### Start Development Mode
```bash
# Windows
.\start-dev.ps1

# Linux/macOS - Terminal 1
cd backend && php artisan serve --host=0.0.0.0 --port=7000

# Linux/macOS - Terminal 2
npm run dev
```

### Stop Servers
```bash
# Windows
.\stop-dev.bat

# Linux
pkill -f "php artisan serve" && pkill -f "node.*next"
```

### Production (PM2)
```bash
pm2 list              # View status
pm2 restart all       # Restart all
pm2 stop all          # Stop all
pm2 logs             # View logs
pm2 monit            # Monitor resources
```

---

## 🔧 Configuration

### Ports
- Frontend: **5000**
- Backend: **7000**
- MySQL: **3306**

### Environment Files
- Backend: `backend/.env`
- Frontend: `.env.local`

### URLs
```
Local:   http://localhost:5000
Network: http://YOUR_IP:5000
API:     http://YOUR_IP:7000/api
```

---

## 💾 Database Operations

```bash
cd backend

# Run migrations
php artisan migrate

# Rollback last migration
php artisan migrate:rollback

# Rollback all migrations
php artisan migrate:reset

# Fresh migration (drop all tables)
php artisan migrate:fresh

# Check migration status
php artisan migrate:status

# Seed database
php artisan db:seed

# Database backup
mysqldump -u bg_user -p brandgrowth_db > backup.sql

# Restore backup
mysql -u bg_user -p brandgrowth_db < backup.sql
```

---

## 🗂️ Clear Caches

```bash
cd backend

# Clear all caches
php artisan cache:clear
php artisan config:clear
php artisan route:clear
php artisan view:clear

# Optimize for production
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

---

## 📁 File Operations

```bash
# Create storage link
php artisan storage:link

# Fix permissions (Linux)
sudo chown -R www-data:www-data storage bootstrap/cache
sudo chmod -R 775 storage bootstrap/cache

# Fix permissions (Windows - as Admin)
icacls storage /grant IIS_IUSRS:F /T
icacls bootstrap\cache /grant IIS_IUSRS:F /T
```

---

## 🔍 Debugging

### View Logs
```bash
# Laravel log
tail -f backend/storage/logs/laravel.log
Get-Content backend\storage\logs\laravel.log -Tail 50  # Windows

# PM2 logs
pm2 logs

# Nginx logs
sudo tail -f /var/log/nginx/error.log
```

### Check Service Status
```bash
# MySQL (Linux)
sudo systemctl status mysql

# MySQL (Windows)
Get-Service MySQL80

# PM2
pm2 status

# IIS (Windows)
Get-Service W3SVC
```

### Test Connections
```bash
# Test backend API
curl http://localhost:7000/api/health

# Test database
php artisan tinker
>>> DB::connection()->getPdo();

# Test frontend
curl http://localhost:5000
```

---

## 🐛 Common Issues

### Port Already in Use
```bash
# Linux
sudo lsof -i :7000
sudo kill -9 <PID>

# Windows
netstat -ano | findstr :7000
taskkill /PID <PID> /F
```

### Can't Connect to API
```bash
# Check backend .env
cat backend/.env | grep APP_URL

# Check frontend .env.local
cat .env.local

# Check CORS config
cat backend/config/cors.php

# Clear config cache
php artisan config:clear
```

### Permission Denied
```bash
# Linux
cd backend
sudo chown -R $USER:www-data storage
sudo chmod -R 775 storage

# Windows (run as Admin)
icacls storage /grant "${env:USERNAME}:F" /T
```

### Database Connection Failed
```bash
# Start MySQL (Linux)
sudo systemctl start mysql

# Start MySQL (Windows)
net start MySQL80

# Check credentials in .env
cat backend/.env | grep DB_
```

### Storage Link Missing
```bash
cd backend

# Remove if exists
rm public/storage  # Linux
Remove-Item public\storage  # Windows

# Recreate
php artisan storage:link
```

---

## 📦 Dependency Management

### Backend (Composer)
```bash
cd backend

composer install              # Install all
composer install --no-dev     # Production only
composer update               # Update all
composer require package/name # Add package
composer dump-autoload        # Refresh autoloader
```

### Frontend (npm)
```bash
npm install           # Install all
npm install --production  # Production only
npm update            # Update all
npm install package   # Add package
npm cache clean --force  # Clear cache
```

---

## 🔐 User Management

```bash
# Create admin user (if seeded)
php artisan db:seed --class=UserSeeder

# Create user via tinker
php artisan tinker
>>> $user = new App\Models\User();
>>> $user->name = 'Admin';
>>> $user->email = 'admin@example.com';
>>> $user->password = Hash::make('password');
>>> $user->save();
```

---

## 🚢 Deployment

### Build Production
```bash
# Backend
cd backend
composer install --no-dev --optimize-autoloader
php artisan config:cache
php artisan route:cache
php artisan view:cache

# Frontend
cd ..
npm run build
npm start
```

### Maintenance Mode
```bash
# Enable
php artisan down

# Disable
php artisan up

# With message
php artisan down --message="Upgrading system"
```

---

## 🔄 Git Operations

```bash
# Check status
git status

# Pull latest
git pull origin main

# Stash changes
git stash
git pull
git stash pop

# View logs
git log --oneline -10
```

---

## 📊 System Monitoring

### Check Resources
```bash
# Disk space
df -h  # Linux
Get-PSDrive C  # Windows

# Memory usage
free -h  # Linux
systeminfo | findstr Memory  # Windows

# CPU usage
top  # Linux
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10  # Windows
```

### Check Ports
```bash
# Linux
sudo netstat -tulpn | grep LISTEN

# Windows
netstat -ano | findstr LISTENING
```

### Find Process
```bash
# Linux
ps aux | grep php
ps aux | grep node

# Windows
Get-Process | Where-Object {$_.ProcessName -eq "php"}
Get-Process | Where-Object {$_.ProcessName -eq "node"}
```

---

## 🔑 Important Paths

```
Frontend Root:    /var/www/brandgrowth (Linux) or C:\inetpub\brandgrowth (Windows)
Backend Root:     /var/www/brandgrowth/backend
Uploads:          backend/storage/app/public/avatars/
Logs:             backend/storage/logs/
Public Storage:   backend/public/storage (symlink)
Environment:      backend/.env and .env.local
Config:           backend/config/
Routes:           backend/routes/api.php
```

---

## 📱 Network Access

### Find Your IP
```bash
# Linux
ip addr show | grep "inet " | grep -v 127.0.0.1

# Windows
ipconfig | findstr IPv4

# macOS
ifconfig | grep "inet " | grep -v 127.0.0.1
```

### Allow Through Firewall
```bash
# Linux (UFW)
sudo ufw allow 5000/tcp
sudo ufw allow 7000/tcp

# Windows
New-NetFirewallRule -DisplayName "BG Frontend" -Direction Inbound -Protocol TCP -LocalPort 5000 -Action Allow
New-NetFirewallRule -DisplayName "BG Backend" -Direction Inbound -Protocol TCP -LocalPort 7000 -Action Allow
```

---

## ⚡ Quick Fix Commands

```bash
# Full restart
cd backend
php artisan config:clear
php artisan cache:clear
php artisan route:clear
php artisan view:clear
cd ..
pm2 restart all

# Full cleanup
rm -rf node_modules vendor .next  # Linux
Remove-Item -Recurse -Force node_modules,vendor,.next  # Windows
composer install
npm install

# Reset database
cd backend
php artisan migrate:fresh
php artisan db:seed

# Regenerate key
php artisan key:generate
```

---

## 📞 Emergency Contacts

**System Admin:** _________________  
**Lead Developer:** _________________  
**Database Admin:** _________________  

---

## 🔗 Useful Links

- Laravel Docs: https://laravel.com/docs
- Next.js Docs: https://nextjs.org/docs
- Full Deployment Guide: [DEPLOYMENT.md](./DEPLOYMENT.md)
- Windows Guide: [DEPLOYMENT-WINDOWS.md](./DEPLOYMENT-WINDOWS.md)
- Migration Checklist: [MIGRATION-CHECKLIST.md](./MIGRATION-CHECKLIST.md)

---

**Version:** 1.0 | **Ports:** Frontend 5000, Backend 7000 | **Updated:** Feb 13, 2026

**Print this page and keep it handy for quick reference!**

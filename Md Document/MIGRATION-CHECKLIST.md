# Brand Growth - Server Migration Checklist

**Quick reference checklist for migrating to a new server**

---

## Pre-Migration (Old Server)

### Backup Data
- [ ] Export database using mysqldump
- [ ] Backup `.env` file (backend)
- [ ] Backup `.env.local` file (frontend)
- [ ] Copy user uploaded files (`backend/storage/app/public/avatars/`)
- [ ] Export list of Composer packages (`composer show > packages.txt`)
- [ ] Export list of npm packages (`npm list > packages.txt`)
- [ ] Document current server IP and ports
- [ ] Test all backups to ensure they're valid

### Create Archive
- [ ] Create deployment package (exclude `node_modules`, `vendor`, `.next`, `.git`)
- [ ] Verify archive integrity
- [ ] Transfer archive to new server
- [ ] Transfer environment files separately (secure method)

---

## New Server Setup

### Software Installation
- [ ] Update operating system
- [ ] Install PHP 8.1+ with required extensions
- [ ] Install Composer
- [ ] Install Node.js 18+ and npm
- [ ] Install MySQL/MariaDB
- [ ] Install Git (optional)
- [ ] Install web server (Nginx/Apache for production)
- [ ] Install PM2 (optional, for process management)

### Verify Installations
- [ ] Run `php -v` (should show 8.1+)
- [ ] Run `composer --version`
- [ ] Run `node -v` (should show 18+)
- [ ] Run `npm -v`
- [ ] Run `mysql --version`

---

## Project Setup

### Extract Files
- [ ] Create application directory (`/var/www/brandgrowth` or `C:\inetpub\brandgrowth`)
- [ ] Extract project archive
- [ ] Set correct ownership (Linux: `www-data`, Windows: `IIS_IUSRS`)

### Install Dependencies
- [ ] Navigate to `backend` directory
- [ ] Run `composer install` (or `composer install --no-dev` for production)
- [ ] Navigate to project root
- [ ] Run `npm install` (or `npm ci` for production)

---

## Backend Configuration

### Environment Setup
- [ ] Copy `.env.example` to `.env`
- [ ] Update `APP_URL` with new server IP:PORT
- [ ] Update database credentials (`DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`)
- [ ] Update `SANCTUM_STATEFUL_DOMAINS` with frontend URL
- [ ] Update `FRONTEND_URL` with new frontend address
- [ ] Generate application key: `php artisan key:generate`

### Storage Configuration
- [ ] Create storage directories:
  - [ ] `storage/app/public/avatars`
  - [ ] `storage/framework/cache`
  - [ ] `storage/framework/sessions`
  - [ ] `storage/framework/views`
  - [ ] `storage/logs`
- [ ] Create storage symbolic link: `php artisan storage:link`
- [ ] Set correct permissions on `storage` and `bootstrap/cache`
- [ ] Copy uploaded files to `storage/app/public/avatars/`

### CORS Configuration
- [ ] Edit `backend/config/cors.php`
- [ ] Add frontend URL to `allowed_origins` array
- [ ] Save changes

### Cache Optimization (Production)
- [ ] Run `php artisan config:cache`
- [ ] Run `php artisan route:cache`
- [ ] Run `php artisan view:cache`
- [ ] Run `composer dump-autoload --optimize`

---

## Frontend Configuration

### Environment Setup
- [ ] Create `.env.local` file
- [ ] Add `NEXT_PUBLIC_API_URL=http://SERVER_IP:7000`
- [ ] Verify URL matches backend configuration

### Build (Production)
- [ ] Run `npm run build`
- [ ] Verify build completes successfully
- [ ] Test production build: `npm start`

---

## Database Setup

### Create Database
- [ ] Login to MySQL: `mysql -u root -p`
- [ ] Create database: `CREATE DATABASE brandgrowth_db`
- [ ] Create user: `CREATE USER 'bg_user'@'localhost' IDENTIFIED BY 'password'`
- [ ] Grant privileges: `GRANT ALL PRIVILEGES ON brandgrowth_db.* TO 'bg_user'@'localhost'`
- [ ] Flush privileges: `FLUSH PRIVILEGES`

### Import/Migrate Data
- [ ] Import backup: `mysql -u bg_user -p brandgrowth_db < backup.sql` (if migrating)
- [ ] OR run migrations: `php artisan migrate` (if fresh install)
- [ ] Run seeders (if needed): `php artisan db:seed`
- [ ] Verify migrations: `php artisan migrate:status`

---

## Permissions (Linux)

### File Permissions
- [ ] Set ownership: `sudo chown -R www-data:www-data backend/storage backend/bootstrap/cache`
- [ ] Set directory permissions: `sudo chmod -R 775 backend/storage backend/bootstrap/cache`
- [ ] Set file permissions: `sudo find backend/storage -type f -exec chmod 664 {} \;`

### Windows Permissions
- [ ] Grant IIS_IUSRS full control: `icacls backend\storage /grant IIS_IUSRS:F /T`
- [ ] Grant user full control: `icacls backend\storage /grant USERNAME:F /T`

---

## Firewall Configuration

### Linux (UFW)
- [ ] Enable firewall: `sudo ufw enable`
- [ ] Allow SSH: `sudo ufw allow 22/tcp`
- [ ] Allow frontend port: `sudo ufw allow 5000/tcp`
- [ ] Allow backend port: `sudo ufw allow 7000/tcp`
- [ ] Allow HTTP/HTTPS (if using): `sudo ufw allow 80/tcp` and `sudo ufw allow 443/tcp`
- [ ] Check status: `sudo ufw status`

### Windows Firewall
- [ ] Create rule for frontend: `New-NetFirewallRule -DisplayName "BG Frontend" -Direction Inbound -Protocol TCP -LocalPort 5000 -Action Allow`
- [ ] Create rule for backend: `New-NetFirewallRule -DisplayName "BG Backend" -Direction Inbound -Protocol TCP -LocalPort 7000 -Action Allow`
- [ ] Verify rules: `Get-NetFirewallRule -DisplayName "BG*"`

---

## Start Services

### Development Mode

#### Linux/Mac
- [ ] Start backend: `cd backend && php artisan serve --host=0.0.0.0 --port=7000`
- [ ] Start frontend: `cd .. && npm run dev`

#### Windows
- [ ] Start backend: `cd backend; php artisan serve --host=0.0.0.0 --port=7000`
- [ ] Start frontend: `cd ..; npm run dev`

### Production Mode

#### Option 1: PM2
- [ ] Build frontend: `npm run build`
- [ ] Create ecosystem files for PM2
- [ ] Start backend: `pm2 start backend-ecosystem.config.js`
- [ ] Start frontend: `pm2 start frontend-ecosystem.config.js`
- [ ] Save PM2 config: `pm2 save`
- [ ] Setup startup: `pm2 startup` (follow instructions)

#### Option 2: Systemd (Linux)
- [ ] Create systemd service files
- [ ] Reload systemd: `sudo systemctl daemon-reload`
- [ ] Enable services: `sudo systemctl enable bg-backend bg-frontend`
- [ ] Start services: `sudo systemctl start bg-backend bg-frontend`
- [ ] Check status: `sudo systemctl status bg-backend bg-frontend`

#### Option 3: IIS + PM2 (Windows)
- [ ] Configure IIS for backend (PHP site on port 7000)
- [ ] Create `web.config` in `backend/public`
- [ ] Start backend via IIS
- [ ] Start frontend with PM2: `pm2 start npm --name bg-frontend -- start`

---

## Verification Tests

### Backend Tests
- [ ] Test health endpoint: `curl http://SERVER_IP:7000/api/health`
- [ ] Test database connection: `php artisan tinker` → `DB::connection()->getPdo();`
- [ ] Check Laravel logs: `tail -f backend/storage/logs/laravel.log`
- [ ] Verify storage link exists: `ls -la backend/public/storage`

### Frontend Tests
- [ ] Open browser: `http://SERVER_IP:5000`
- [ ] Verify login page loads
- [ ] Test user login
- [ ] Check browser console for errors (F12 → Console)
- [ ] Verify API calls succeed (F12 → Network tab)

### Functionality Tests
- [ ] Login with existing user
- [ ] Navigate to dashboard
- [ ] Go to profile page
- [ ] Upload avatar
- [ ] Change password
- [ ] Check birthday notifications
- [ ] Test CRUD operations (create/read/update/delete data)
- [ ] Test from different device on network
- [ ] Verify uploaded files are accessible

### Performance Tests
- [ ] Check page load times (should be < 3 seconds)
- [ ] Monitor memory usage: `free -h` (Linux) or Task Manager (Windows)
- [ ] Monitor CPU usage
- [ ] Check disk space: `df -h` (Linux) or `Get-PSDrive C` (Windows)

---

## Post-Deployment

### Security
- [ ] Set `APP_DEBUG=false` in production
- [ ] Disable directory listing
- [ ] Hide server information (PHP expose_php, server tokens)
- [ ] Set up SSL/HTTPS (optional but recommended)
- [ ] Configure HTTPS redirects (if using SSL)
- [ ] Update CORS to only allow specific domains
- [ ] Review firewall rules

### Monitoring
- [ ] Set up log monitoring
- [ ] Configure automated backups (daily recommended)
- [ ] Set up uptime monitoring
- [ ] Create maintenance scripts
- [ ] Document monitoring procedures

### Backup Strategy
- [ ] Create backup script (database + uploaded files)
- [ ] Schedule daily backups (cron or Task Scheduler)
- [ ] Test restore procedure
- [ ] Document backup location
- [ ] Set retention policy (keep last 7-30 days)

### Documentation
- [ ] Document new server IP addresses
- [ ] Document login credentials (secure location)
- [ ] Update team documentation
- [ ] Create runbook for common tasks
- [ ] Document troubleshooting steps

---

## Troubleshooting Quick Reference

### Common Issues

**500 Internal Server Error:**
```bash
# Check logs
tail -f backend/storage/logs/laravel.log

# Clear caches
php artisan cache:clear
php artisan config:clear
php artisan route:clear
php artisan view:clear
```

**Permission Denied:**
```bash
# Linux
sudo chown -R www-data:www-data backend/storage backend/bootstrap/cache
sudo chmod -R 775 backend/storage backend/bootstrap/cache

# Windows
icacls backend\storage /grant IIS_IUSRS:F /T
```

**Database Connection Failed:**
```bash
# Check MySQL is running
sudo systemctl status mysql  # Linux
Get-Service MySQL80  # Windows

# Test credentials
mysql -u bg_user -p brandgrowth_db

# Verify .env settings
cat backend/.env | grep DB_
```

**CORS Errors:**
```bash
# Update backend/config/cors.php
# Add frontend URL to allowed_origins

# Clear config cache
php artisan config:clear
```

**Port Already in Use:**
```bash
# Linux
sudo lsof -i :7000
sudo kill -9 PID

# Windows
netstat -ano | findstr :7000
taskkill /PID PID /F
```

**File Upload Fails:**
```bash
# Verify storage link
ls -la backend/public/storage  # Linux
dir backend\public\storage  # Windows

# Recreate if missing
php artisan storage:link

# Check directory permissions
ls -la backend/storage/app/public
```

---

## Rollback Plan

If migration fails, follow these steps to rollback:

1. [ ] Stop services on new server
2. [ ] Verify old server is still functional
3. [ ] Update DNS/IP routing back to old server
4. [ ] Notify users of temporary service restoration
5. [ ] Review migration logs and errors
6. [ ] Fix issues before attempting migration again

---

## Success Criteria

Migration is complete when:

- [ ] All services are running without errors
- [ ] Users can login successfully
- [ ] All features work as expected
- [ ] Uploaded files are accessible
- [ ] Database operations succeed
- [ ] Application is accessible from network
- [ ] No errors in logs
- [ ] Automated backups are configured
- [ ] Monitoring is set up
- [ ] Documentation is updated

---

## Contact Information

**System Administrator:** ___________________________

**Developer:** ___________________________

**Emergency Contact:** ___________________________

**Backup Location:** ___________________________

**Server Details:**
- Server IP: ___________________________
- Frontend Port: 5000
- Backend Port: 7000
- Database Port: 3306

---

## Notes

Space for additional notes during migration:

_____________________________________________

_____________________________________________

_____________________________________________

_____________________________________________

_____________________________________________

---

**Migration Date:** _______________

**Migrated By:** _______________

**Migration Duration:** _______________

**Issues Encountered:** ___________________________________________________

**Resolution:** ___________________________________________________

---

**Checklist Version:** 1.0  
**Last Updated:** February 13, 2026

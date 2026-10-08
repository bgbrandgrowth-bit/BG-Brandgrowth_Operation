# Brand Growth System — Documentation Master Index

| Attribute | Details |
| :--- | :--- |
| **Document ID** | `DOC-INDEX-MASTER` |
| **Version** | `v1.6.0` |
| **Status** | `ACTIVE` |
| **Last Updated** | `2026-10-02 15:30:00 UTC+7` |
| **Author / Agent** | `Antigravity AI Agent` |
| **Target Scope** | `System Architecture, Milestone Releases, Deployment & Operations` |

---

## 🚀 Release History & Milestones (Reverse Chronological)

| Version | Release Date & Time | Milestone Document | Key Scope |
| :---: | :---: | :--- | :--- |
| **v1.7.0** | 2026-10-08 14:40 UTC+7 | [RELEASE-V1.7.0-WEEKLY-REPORTS-WORKLOAD-SYNC-CONTRACT-DELIVERABLE-GROUPING.md](./RELEASE-V1.7.0-WEEKLY-REPORTS-WORKLOAD-SYNC-CONTRACT-DELIVERABLE-GROUPING.md) | Weekly Team/Staff Reports Workload & Task Scoping Sync (88 tasks / 16 deliverables), Automated PPTX Generation Suite, Contract Deliverables & Inbox Grouping Overhaul |
| **v1.6.0** | 2026-10-02 15:30 UTC+7 | [RELEASE-V1.6.0-SIDEBAR-RBAC-AND-NAVIGATION-ALIGNMENT.md](./RELEASE-V1.6.0-SIDEBAR-RBAC-AND-NAVIGATION-ALIGNMENT.md) | Sidebar Redesign, RBAC Matrix Realignment (10 clean modules, 25 obsolete perms purged), People/Training Top-Nav, Recycle Bin to Admin, Full-Fit Responsive Layouts |
| **v1.5.0** | 2026-10-01 10:25 UTC+7 | [RELEASE-V1.5.0-CONTRACTS-MANAGEMENT-AND-WORK-OPTIMIZATION.md](./RELEASE-V1.5.0-CONTRACTS-MANAGEMENT-AND-WORK-OPTIMIZATION.md) | Contracts Manage Elevation, Multi-Worker Server (`PHP_CLI_SERVER_WORKERS=8`), N+1 Query Elimination (637 $\rightarrow$ 7 queries), Sub-Route Page Caching |
| **v1.4.0** | 2026-10-01 02:30 UTC+7 | [RELEASE-V1.4.0-FINANCE-HUB-AND-SPEED-OPTIMIZATION.md](./RELEASE-V1.4.0-FINANCE-HUB-AND-SPEED-OPTIMIZATION.md) | Centralized Finance & Treasury Hub, 2-tier sticky nav, full-width UI, query caching |
| **v1.3.0** | 2026-09-30 18:00 UTC+7 | [RELEASE-V1.3.0-REPORTS-HUB-AND-SPEED-OPTIMIZATION.md](./RELEASE-V1.3.0-REPORTS-HUB-AND-SPEED-OPTIMIZATION.md) | Master Reports Hub, BI & operations analytics, DOM flattening, query caching |
| **v1.2.0** | 2026-09-30 12:00 UTC+7 | [RELEASE-V1.2.0-ADMIN-SETTINGS-AND-SPEED-OPTIMIZATION.md](./RELEASE-V1.2.0-ADMIN-SETTINGS-AND-SPEED-OPTIMIZATION.md) | System Settings Hub, compact administrative view, permission matrix |

---

## 📚 Core Standards & Architecture Documentation

### 1. [DOCUMENT-NAMING-AND-VERSIONING-RULES.md](./DOCUMENT-NAMING-AND-VERSIONING-RULES.md)
**System Standard: Document Naming, Semantic Versioning & Marking Protocol**
- Rules, taxonomy prefixes (`RELEASE-`, `SPEC-`, `ADR-`, `CHANGELOG-`), and metadata schema
- Agent skill mirror: [document-versioning-rules](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/.agents/skills/document-versioning-rules/SKILL.md)

---

### 2. [TECHNICAL-DOCUMENTATION.md](./TECHNICAL-DOCUMENTATION.md)
**Comprehensive Technical & Architectural Documentation**
- Complete technical reference covering architecture, ports, RBAC permission matrix, API reference, and database schema.

---

## 🛠️ Deployment & Operations Guides

### 1. [DEPLOYMENT.md](./DEPLOYMENT.md)
**Complete Deployment Guide - All Platforms**

Comprehensive guide covering:
- System requirements (Hardware & Software)
- Installation steps for Linux, Windows, macOS
- Backend configuration (Laravel + PHP)
- Frontend configuration (Next.js)
- Database setup and migrations
- Production deployment strategies
- Security hardening
- Performance optimization
- Complete troubleshooting guide
- Maintenance procedures

**Best for:** Full understanding of the deployment process, first-time setup, production deployment

---

### 2. [DEPLOYMENT-WINDOWS.md](./DEPLOYMENT-WINDOWS.md)
**Windows Server Deployment Guide**

Windows-specific deployment guide with:
- PowerShell commands and scripts
- Chocolatey package manager installation
- IIS configuration
- Windows services setup
- PM2 on Windows
- Windows-specific troubleshooting
- Quick-start automation script
- Maintenance scripts

**Best for:** Windows Server administrators, Windows development environments

---

### 3. [MIGRATION-CHECKLIST.md](./MIGRATION-CHECKLIST.md)
**Quick Reference Checklist**

Step-by-step checklist including:
- Pre-migration backup tasks
- Software installation verification
- Configuration steps
- Testing procedures
- Post-deployment security
- Rollback plan
- Success criteria
- Printable format for offline reference

**Best for:** Quick reference during migration, ensuring no steps are missed, team coordination

---

### 4. [TECHNICAL-DOCUMENTATION.md](./TECHNICAL-DOCUMENTATION.md)
**Comprehensive Technical & Architectural Documentation**

Complete technical reference covering:
- System overview, architecture diagram, and service ports
- Technology stack (Next.js 14, React 18, Laravel 12, Reverb, Sanctum)
- Project directory structure and development setup
- Authentication flow & RBAC permission matrix
- Admin area architecture & horizontal top navigation
- API reference across all 800+ endpoints
- Database schema, key models, and migrations
- Real-time WebSockets with Laravel Reverb
- Coding standards, naming conventions, and troubleshooting

**Best for:** Developers, architects, code contributors, and full-stack onboarding

---

## 🚀 Quick Start

### For Development

**1. First Time Setup:**
```bash
# Install dependencies
cd backend && composer install
cd .. && npm install

# Configure environment
cp backend/.env.example backend/.env
echo "NEXT_PUBLIC_API_URL=http://localhost:7000" > .env.local

# Setup database
php artisan key:generate
php artisan migrate
php artisan storage:link
```

**2. Start Development Servers:**

**Windows:**
```powershell
# Option 1: Use provided scripts
.\start-dev.ps1
# or
.\start-dev.bat

# Option 2: Manual start
cd backend
php artisan serve --host=0.0.0.0 --port=7000

# In new terminal
npm run dev
```

**Linux/macOS:**
```bash
# Terminal 1 - Backend
cd backend
php artisan serve --host=0.0.0.0 --port=7000

# Terminal 2 - Frontend
npm run dev
```

**3. Access Application:**
- Frontend: http://localhost:5000
- Backend API: http://localhost:7000

---

## 📋 System Requirements Summary

### Minimum Requirements
- **PHP:** 8.1+
- **Node.js:** 18.17+
- **MySQL/MariaDB:** 8.0+ / 10.3+
- **RAM:** 4 GB (8 GB recommended)
- **Storage:** 20 GB available

### Software Stack
- **Backend:** Laravel 10, PHP, MySQL
- **Frontend:** Next.js 14, React, TypeScript
- **Authentication:** Laravel Sanctum
- **Styling:** Tailwind CSS

---

## 🔧 Configuration Summary

### Ports
- **Frontend:** 5000
- **Backend:** 7000
- **Database:** 3306

### Environment Files

**Backend (`.env`):**
```env
APP_URL=http://YOUR_SERVER_IP:7000
DB_DATABASE=brandgrowth_db
DB_USERNAME=bg_user
DB_PASSWORD=your_password
SANCTUM_STATEFUL_DOMAINS=YOUR_SERVER_IP:5000
FRONTEND_URL=http://YOUR_SERVER_IP:5000
```

**Frontend (`.env.local`):**
```env
NEXT_PUBLIC_API_URL=http://YOUR_SERVER_IP:7000
```

---

## 📖 Common Tasks

### Start Development Servers
```bash
# Windows
.\start-dev.ps1

# Linux/macOS
# Terminal 1: cd backend && php artisan serve --host=0.0.0.0 --port=7000
# Terminal 2: npm run dev
```

### Stop Development Servers
```bash
# Windows
.\stop-dev.bat

# Linux
pkill -f "php artisan serve"
pkill -f "node.*next"
```

### Database Operations
```bash
cd backend

# Run migrations
php artisan migrate

# Rollback migration
php artisan migrate:rollback

# Seed database
php artisan db:seed

# Check migration status
php artisan migrate:status
```

### Clear Caches
```bash
cd backend
php artisan cache:clear
php artisan config:clear
php artisan route:clear
php artisan view:clear
```

### Build for Production
```bash
# Backend optimization
cd backend
composer install --no-dev --optimize-autoloader
php artisan config:cache
php artisan route:cache
php artisan view:cache

# Frontend build
cd ..
npm run build
npm start
```

---

## 🔍 Troubleshooting Quick Reference

### Can't Connect to Backend
```bash
# Check if backend is running
curl http://localhost:7000/api/health

# Verify .env.local has correct URL
cat .env.local

# Check CORS configuration
cat backend/config/cors.php
```

### Database Connection Failed
```bash
# Check MySQL is running
sudo systemctl status mysql  # Linux
Get-Service MySQL80  # Windows

# Test database connection
cd backend
php artisan tinker
>>> DB::connection()->getPdo();
```

### Permission Errors
```bash
# Linux
sudo chown -R www-data:www-data backend/storage backend/bootstrap/cache
sudo chmod -R 775 backend/storage backend/bootstrap/cache

# Windows (as Administrator)
icacls backend\storage /grant IIS_IUSRS:F /T
icacls backend\bootstrap\cache /grant IIS_IUSRS:F /T
```

### Port Already in Use
```bash
# Linux
sudo lsof -i :7000
sudo kill -9 <PID>

# Windows
netstat -ano | findstr :7000
taskkill /PID <PID> /F
```

---

## 📁 Directory Structure

```
brandgrowth/
├── app/                      # Next.js app directory
│   ├── (auth)/              # Authentication pages
│   ├── (dashboard)/         # Dashboard pages
│   ├── globals.css          # Global styles
│   └── layout.tsx           # Root layout
├── backend/                 # Laravel backend
│   ├── app/                 # Application code
│   ├── config/              # Configuration files
│   ├── database/            # Migrations & seeders
│   ├── public/              # Public assets
│   ├── routes/              # API routes
│   ├── storage/             # File storage
│   └── .env                 # Backend environment config
├── components/              # React components
│   ├── admin/              # Admin components
│   ├── auth/               # Auth components
│   ├── layout/             # Layout components
│   └── ui/                 # UI components
├── contexts/               # React contexts
├── lib/                    # Utility libraries
├── types/                  # TypeScript types
├── .env.local              # Frontend environment config
├── package.json            # Frontend dependencies
├── DEPLOYMENT.md           # Full deployment guide
├── DEPLOYMENT-WINDOWS.md   # Windows deployment guide
├── MIGRATION-CHECKLIST.md  # Migration checklist
├── start-dev.ps1           # Windows start script
├── start-dev.bat           # Windows batch start script
└── stop-dev.bat            # Windows stop script
```

---

## 🌐 Network Access

### Local Development
```
http://localhost:5000    # Frontend
http://localhost:7000    # Backend
```

### Network/Team Access
```
http://YOUR_LOCAL_IP:5000    # Frontend
http://YOUR_LOCAL_IP:7000    # Backend
```

To find your local IP:
```bash
# Linux
ip addr show | grep "inet " | grep -v 127.0.0.1

# Windows
ipconfig | findstr IPv4

# macOS
ifconfig | grep "inet " | grep -v 127.0.0.1
```

---

## 🔐 Security Checklist

### Development
- [ ] `.env` files are in `.gitignore`
- [ ] Default passwords are changed
- [ ] Debug mode is enabled for troubleshooting

### Production
- [ ] `APP_DEBUG=false` in `.env`
- [ ] Strong database passwords
- [ ] CORS configured for specific domains only
- [ ] SSL/HTTPS enabled
- [ ] Firewall configured
- [ ] Regular backups scheduled
- [ ] File permissions properly set
- [ ] Server information hidden

---

## 📞 Support & Resources

### Documentation
- **Laravel:** https://laravel.com/docs
- **Next.js:** https://nextjs.org/docs
- **React:** https://react.dev
- **Tailwind CSS:** https://tailwindcss.com/docs

### Troubleshooting
1. Check the [DEPLOYMENT.md](./DEPLOYMENT.md) troubleshooting section
2. Review Laravel logs: `tail -f backend/storage/logs/laravel.log`
3. Check browser console (F12) for frontend errors
4. Verify configuration files (`.env`, `.env.local`)

### Emergency Contacts
- **System Administrator:** [Contact Info]
- **Lead Developer:** [Contact Info]

---

## 🔄 Update & Maintenance

### Update Dependencies
```bash
# Backend
cd backend
composer update
php artisan migrate

# Frontend
cd ..
npm update
npm run build
```

### Backup Database
```bash
# Create backup
mysqldump -u bg_user -p brandgrowth_db > backup_$(date +%Y%m%d).sql

# Restore backup
mysql -u bg_user -p brandgrowth_db < backup_20260213.sql
```

### Monitor Logs
```bash
# Laravel logs
tail -f backend/storage/logs/laravel.log

# PM2 logs (if using PM2)
pm2 logs

# System logs
tail -f /var/log/syslog  # Linux
Get-EventLog -LogName Application -Newest 50  # Windows
```

---

## 🎯 Deployment Paths

### Choose Your Path:

**1. Quick Development Setup** → Use [start-dev scripts](#quick-start)

**2. New Server Deployment** → Follow [DEPLOYMENT.md](./DEPLOYMENT.md)

**3. Windows Server** → Use [DEPLOYMENT-WINDOWS.md](./DEPLOYMENT-WINDOWS.md)

**4. Migration from Existing Server** → Use [MIGRATION-CHECKLIST.md](./MIGRATION-CHECKLIST.md)

**5. Production Deployment** → See [DEPLOYMENT.md - Production Section](./DEPLOYMENT.md#production-deployment)

---

## 📝 Notes

- Default admin credentials should be changed after first login
- Regular backups are crucial - set up automated backups
- Monitor disk space and logs regularly
- Keep dependencies updated for security
- Test backups periodically to ensure they work

---

## ✅ Pre-Deployment Checklist

Before deploying to a new server:

- [ ] Read appropriate documentation file
- [ ] Verify system requirements
- [ ] Backup existing data (if migrating)
- [ ] Test deployment in development environment
- [ ] Prepare environment configuration files
- [ ] Document server IP addresses and credentials
- [ ] Plan rollback strategy
- [ ] Schedule downtime window (if needed)

---

**Documentation Version:** 1.0  
**Last Updated:** February 13, 2026  
**System Version:** Next.js 14 + Laravel 10  

---

## 📄 License

[Your License Information]

## 🤝 Contributing

[Contributing Guidelines]

---

**Need Help?** Start with the documentation file that best matches your situation, or contact your system administrator.

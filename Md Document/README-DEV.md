# BG Agency - Development Guide

## Quick Start

### Option 1: Using Batch File (Recommended for Windows)
Double-click `start-dev.bat` to start both servers automatically.

### Option 2: Using PowerShell Script
Right-click `start-dev.ps1` → "Run with PowerShell"

### Option 3: Manual Start
Open two terminal windows:

**Terminal 1 - Backend (LAN):**
```bash
cd backend
php artisan serve --host 0.0.0.0 --port 8000
```

**Terminal 2 - Frontend (LAN):**
```bash
npm run dev -- --hostname 0.0.0.0 --port 3000
```

## URLs

- **Frontend (Next.js)**: http://localhost:3000 (LAN: http://<your-ip>:3000)
- **Backend API (Laravel)**: http://localhost:8000/api (LAN: http://<your-ip>:8000/api)
- **Laravel Health Check**: http://localhost:8000/up (LAN: http://<your-ip>:8000/up)

## Stop Development Servers

### Quick Stop
Double-click `stop-dev.bat` to stop all servers.

### Manual Stop
Press `Ctrl+C` in each terminal window.

## Development Stack

- **Frontend**: Next.js 14.2.0, React 18.3.0, TypeScript 5.4.0, Tailwind CSS 3.4.0
- **Backend**: Laravel 11, PHP 8.x
- **Database**: MySQL 8.x (Laragon)
- **Authentication**: Laravel Sanctum + Token-based auth

## API Endpoints

### Public Routes
- `POST /api/register` - Register new user
- `POST /api/login` - Login user

### Protected Routes (Requires Bearer Token)
- `POST /api/logout` - Logout user
- `GET /api/me` - Get current user
- `POST /api/refresh` - Refresh auth token

## Environment Variables

### Frontend (.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:8000
# For team LAN access:
# NEXT_PUBLIC_API_URL=http://<your-ip>:8000
```

### Backend (.env)
```
DB_DATABASE=bg_agency_db
DB_USERNAME=root
DB_PASSWORD=
SANCTUM_STATEFUL_DOMAINS=localhost:3000,127.0.0.1:3000
# Add your LAN host for team access:
# SANCTUM_STATEFUL_DOMAINS=localhost:3000,127.0.0.1:3000,<your-ip>:3000
```

## Database

**Database Name**: `bg_agency_db`

**Run Migrations:**
```bash
cd backend
php artisan migrate
```

**Reset Database:**
```bash
cd backend
php artisan migrate:fresh
```

## Troubleshooting

### Port Already in Use
- **Backend**: Change port in `start-dev.*` files: `php artisan serve --port=8001`
- **Frontend**: Next.js will auto-select next available port (3001, 3002, etc.)

### Database Connection Error
1. Make sure Laragon MySQL is running
2. Check database exists: `bg_agency_db`
3. Verify credentials in `backend/.env`

### CORS Issues
Check `backend/config/cors.php` has correct frontend URL.

### Authentication Not Working
1. Clear browser localStorage
2. Check backend server is running
3. Verify `NEXT_PUBLIC_API_URL` in frontend `.env.local`

## Project Structure

```
BG/
├── app/                    # Next.js pages (App Router)
│   ├── (auth)/            # Auth pages (login, signup)
│   └── (dashboard)/       # Main app pages
├── backend/               # Laravel API
│   ├── app/
│   │   ├── Http/Controllers/Api/  # API controllers
│   │   └── Models/                # Database models
│   ├── config/            # Configuration files
│   ├── database/          # Migrations, seeders
│   └── routes/            # API routes
├── components/            # React components
├── lib/                   # Utilities (API client)
├── types/                 # TypeScript types
└── data/                  # Mock data
```

## Next Steps After Fresh Clone

1. **Install Dependencies:**
   ```bash
   npm install
   cd backend
   composer install
   ```

2. **Setup Environment:**
   ```bash
   # Frontend
   cp .env.example .env.local
   
   # Backend
   cd backend
   cp .env.example .env
   php artisan key:generate
   ```

3. **Create Database:**
   ```sql
   CREATE DATABASE bg_agency_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

4. **Run Migrations:**
   ```bash
   cd backend
   php artisan migrate
   ```

5. **Start Development:**
   - Double-click `start-dev.bat`
   - Or run `npm run dev` and `php artisan serve` separately

# 🚀 Quick Start Guide

Get your Agency Management Platform up and running in minutes!

## Prerequisites Check

Before you begin, ensure you have:
- ✅ Node.js 18 or higher ([Download here](https://nodejs.org/))
- ✅ A code editor (VS Code recommended)
- ✅ Terminal/Command prompt access

## Step-by-Step Setup

### 1. Navigate to Project Directory

```bash
cd "d:\WORKSPACE 1\BG"
```

### 2. Install Dependencies

This will install all required packages (Next.js, React, TypeScript, Tailwind CSS, and more):

```bash
npm install
```

⏱️ This may take 2-3 minutes depending on your internet speed.

### 3. Start Development Server

```bash
npm run dev
```

You should see:
```
- ready started server on 0.0.0.0:3000, url: http://localhost:3000
- event compiled client and server successfully
```

### 4. Open in Browser

Navigate to: **http://localhost:3000**

🎉 You should now see your Agency Management Platform!

## What You'll See

### Dashboard Homepage
- Revenue and KPI cards
- Interactive charts and graphs
- Recent activity feed
- Team performance metrics

### Navigation Menu (Left Sidebar)
All 7 main modules are accessible from the sidebar:
1. **Dashboard** - Main overview
2. **Admin** - Users, teams, roles
3. **CRM / Sales** - Leads pipeline, contracts
4. **Work / Delivery** - Projects, tasks
5. **Studio** - Content calendar
6. **Training** - Programs and consulting
7. **People / HR** - Attendance and leave
8. **Insights** - Analytics dashboard

## Testing the Application

### Navigate Through Modules

Click on any menu item in the sidebar to explore different sections:

- **CRM → Leads**: See the kanban-style pipeline
- **Work → Projects**: View project progress and milestones
- **Studio → Calendar**: Check the content calendar
- **Insights**: Explore comprehensive analytics

### Responsive Design

Try resizing your browser window or opening on mobile - the app is fully responsive!

## Common Issues & Solutions

### Issue: `npm install` fails
**Solution:** 
```bash
# Clear npm cache
npm cache clean --force

# Try again
npm install
```

### Issue: Port 3000 already in use
**Solution:**
```bash
# Use a different port
npm run dev -- -p 3001
```
Then open: http://localhost:3001

### Issue: TypeScript errors
**Solution:** TypeScript is strict. Just save the file again or restart the dev server:
```bash
# Stop server (Ctrl+C)
# Start again
npm run dev
```

## Development Tips

### Hot Reload
The app automatically reloads when you save changes. No need to refresh the browser!

### Mock Data
All data is currently mock data. You can find and modify it in each page component.

### Adding New Features
1. Create components in `/components/`
2. Add pages in `/app/[module]/`
3. Update sidebar in `/components/layout/sidebar.tsx`

## Next Steps

1. ✅ Explore all modules
2. ✅ Check the mock data structure
3. ✅ Review the code organization
4. ✅ Plan your MySQL database schema
5. ✅ Design your API structure

## Getting Help

- **README.md** - Full documentation
- **Code Comments** - Check inline comments in files
- **TypeScript Hints** - Hover over functions in VS Code

## Production Build

When ready to deploy:

```bash
# Create optimized production build
npm run build

# Test production build locally
npm start
```

## Useful Commands

```bash
# Development
npm run dev           # Start dev server

# Production
npm run build        # Build for production
npm start            # Run production server

# Code Quality
npm run lint         # Check for linting errors
```

---

## What's Included?

### ✅ Fully Functional Modules
- Dashboard with KPIs and charts
- User management system
- CRM leads pipeline
- Project management
- Content calendar
- Attendance tracking
- Analytics dashboard

### ✅ Modern UI/UX
- Responsive design
- Professional color scheme
- Interactive components
- Smooth animations

### ✅ Best Practices
- TypeScript for type safety
- Component-based architecture
- Reusable UI components
- Clean code structure

---

**Ready to Build Something Amazing?** 🚀

Your agency management platform is now running. Start exploring and customizing it to fit your needs!

For detailed documentation, see [README.md](README.md)

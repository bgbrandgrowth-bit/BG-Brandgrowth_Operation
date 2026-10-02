# Agency Management Platform 🚀

A comprehensive, modern web application for digital marketing agencies to manage their entire operations from sales to delivery. Built with Next.js 14, TypeScript, and Tailwind CSS.

## 🌟 Features

### 1. **Admin (Control Center)**
- User & Team Management
- Role-Based Access Control (RBAC)
- Service Catalog & Package Management
- Audit Logs & Notifications
- SOP Templates

### 2. **CRM / Sales Pipeline**
- Visual Kanban-style Leads Pipeline
- Contract Management
- Billing & Invoicing
- Commission Tracking
- Deal Value Analytics

### 3. **Work / Delivery OS**
- Project & Milestone Tracking
- Task Management with Approvals
- Progress Visualization
- Team Assignment
- Budget & Time Tracking
- My Day / Weekly Planning
- Standup Management

### 4. **Studio (Production)**
- Content Calendar (Monthly View)
- Content Workflow Management
- Asset Library
- Publishing Log
- Performance Tracking
- Multi-platform Support

### 5. **Training & Consulting**
- Training Program Management
- Consulting Sessions
- Resource Library
- Different service delivery patterns

### 6. **People (HR Light)**
- Check-in/Check-out Attendance
- Leave Request Management
- Holiday Calendar
- Team Utilization Tracking

### 7. **Insights (Director Dashboard)**
- Revenue & Financial Analytics
- Team Performance Metrics
- Client Retention Analysis
- Service Breakdown
- KPI Reporting with Charts
- Top Clients Analysis
- Conversion Rate Tracking

## 🛠️ Tech Stack

- **Framework:** Next.js 14 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **UI Components:** Custom components built with Radix UI
- **Charts:** Recharts
- **Icons:** Lucide React
- **State Management:** Zustand
- **Date Handling:** date-fns

## 📦 Installation

### Prerequisites
- Node.js 18+ installed
- npm or yarn package manager

### Setup Instructions

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Run Development Server**
   ```bash
   npm run dev
   ```

3. **Open in Browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## 🎨 Project Structure

```
BG/
├── app/                          # Next.js App Router
│   ├── admin/                    # Admin module
│   │   └── users/                # User management
│   ├── crm/                      # CRM/Sales module
│   │   └── leads/                # Leads pipeline
│   ├── work/                     # Work/Delivery module
│   │   └── projects/             # Project management
│   ├── studio/                   # Studio/Production module
│   │   └── calendar/             # Content calendar
│   ├── training/                 # Training module
│   ├── people/                   # HR module
│   │   └── attendance/           # Attendance tracking
│   ├── insights/                 # Analytics dashboard
│   ├── layout.tsx                # Root layout
│   ├── page.tsx                  # Dashboard homepage
│   └── globals.css               # Global styles
├── components/
│   ├── layout/
│   │   └── sidebar.tsx           # Navigation sidebar
│   └── ui/                       # Reusable UI components
│       ├── button.tsx
│       ├── card.tsx
│       └── badge.tsx
├── lib/
│   └── utils.ts                  # Utility functions
├── public/                       # Static assets
├── package.json
├── tsconfig.json
├── tailwind.config.js
└── next.config.js
```

## 📱 Pages Overview

### Dashboard (`/`)
- KPI cards (Revenue, Clients, Projects, Conversion)
- Revenue & Expenses chart
- Leads pipeline visualization
- Task completion trends
- Recent activity feed
- Team performance metrics

### Admin - Users (`/admin/users`)
- User list with roles and teams
- Team distribution
- Role & permission management
- User status tracking

### CRM - Leads (`/crm/leads`)
- Kanban pipeline (New, Qualified, Proposal, Negotiation, Won)
- Lead cards with contact info
- Deal value tracking
- Priority management
- Pipeline value analytics

### Work - Projects (`/work/projects`)
- Project list with progress bars
- Milestone tracking
- Budget vs. spent analysis
- Team assignment
- Task completion ratios
- Status badges

### Studio - Calendar (`/studio/calendar`)
- Monthly calendar view
- Content scheduling
- Platform-specific content (Instagram, Facebook, LinkedIn, etc.)
- Content type indicators (Image, Video, Post)
- Status workflow (Draft, In Review, Approved, Scheduled)

### People - Attendance (`/people/attendance`)
- Real-time check-in/out tracking
- Leave request management
- Holiday calendar
- Attendance statistics
- Hours worked tracking

### Insights (`/insights`)
- Revenue vs Target analytics
- Service revenue breakdown
- Team utilization rates
- Performance metrics radar chart
- Client acquisition trends
- Top 5 clients analysis

## 🎯 Key Features Highlights

### Smart Analytics
- Interactive charts and graphs
- Real-time KPI tracking
- Trend analysis
- Performance scorecards

### Modern UI/UX
- Responsive design (mobile, tablet, desktop)
- Dark mode ready
- Smooth animations
- Intuitive navigation

### Data-Driven Insights
- Revenue forecasting
- Team efficiency metrics
- Client retention analysis
- Service performance breakdown

### Workflow Management
- Visual kanban boards
- Progress tracking
- Status workflows
- Milestone management

## 🔧 Customization

### Mock Data
All data in the application is currently mock data located in each page component. To connect to a real backend:

1. Create API routes in `/app/api/`
2. Replace mock data with API calls
3. Implement database models (MySQL recommended)
4. Add authentication (NextAuth.js recommended)

### Styling
- Modify `tailwind.config.js` for color schemes
- Update `app/globals.css` for global styles
- Customize components in `components/ui/`

### Adding New Modules
1. Create new folder in `/app/[module-name]/`
2. Add page.tsx with your component
3. Update sidebar navigation in `components/layout/sidebar.tsx`

## 🚀 Deployment

### Vercel (Recommended)
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel
```

### Build for Production
```bash
npm run build
npm start
```

## 📊 Future Enhancements

- [ ] MySQL database integration
- [ ] User authentication & authorization
- [ ] Real-time notifications
- [ ] Email integration
- [ ] API for mobile apps
- [ ] Advanced reporting & exports
- [ ] AI-powered insights
- [ ] Automated workflows
- [ ] Client portal
- [ ] Time tracking integration

## 🤝 Contributing

This is an internal agency tool. For feature requests or bugs, please contact the development team.

## 📝 License

Proprietary - Internal Use Only

## 💡 Tips for Development

1. **Component Reusability:** Use the UI components in `/components/ui/` for consistency
2. **Type Safety:** Leverage TypeScript for better development experience
3. **Mock Data:** All mock data is in each page - easy to find and modify
4. **Responsive Design:** Test on multiple screen sizes
5. **Performance:** Use React Server Components where possible

## 🎓 Learning Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [Recharts](https://recharts.org/en-US/)

---

Built with ❤️ for digital marketing agencies

**Version:** 0.1.0  
**Last Updated:** February 11, 2026

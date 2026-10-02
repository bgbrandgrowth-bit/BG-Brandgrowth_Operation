import { SidebarProvider } from "@/components/layout/sidebar-provider";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileTopBar } from "@/components/layout/mobile-topbar";
import ProtectedRoute from "@/components/auth/protected-route";
import { RouteGuard } from "@/components/auth/route-guard";
import { AdminPrefetch } from "@/components/data/admin-prefetch";
import { DataPrefetch } from "@/components/data/data-prefetch";

import { AlertsProvider } from "@/contexts/alerts-context";
import { RealtimeBridge } from "@/components/realtime/realtime-bridge";
import dynamic from "next/dynamic";

// Defer notification popups — they must not affect LCP.
// They are loaded lazily and only mounted after the page is idle.
const BirthdayNotification = dynamic(
  () => import("@/components/people/birthday-notification").then(m => ({ default: m.BirthdayNotification })),
  { ssr: false, loading: () => null }
);
const UrgentNotification = dynamic(
  () => import("@/components/people/urgent-notification").then(m => ({ default: m.UrgentNotification })),
  { ssr: false, loading: () => null }
);

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute>
      <SidebarProvider>
        <AlertsProvider>

          <AdminPrefetch />
          <DataPrefetch />
          <RealtimeBridge />
          <Sidebar />
          <MobileTopBar />
          {/* RouteGuard enforces permissions globally — every page is protected */}
          <RouteGuard>
            {children}
          </RouteGuard>
          {/* Notification popups rendered last, after page content, so they never win LCP */}
          <BirthdayNotification />
          <UrgentNotification />
        </AlertsProvider>
      </SidebarProvider>
    </ProtectedRoute>
  );
}

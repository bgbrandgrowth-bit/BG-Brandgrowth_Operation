"use client"

import { useState, useRef, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Bell, AlertTriangle, Info, X, RefreshCw, CheckCheck } from "lucide-react"
import { cn } from "@/lib/utils"
import { useAlerts } from "@/contexts/alerts-context"

const SEVERITY_STYLES = {
  error:   { bg: "bg-red-50 border-red-200",       icon: "text-red-500",    dot: "bg-red-500"    },
  warning: { bg: "bg-orange-50 border-orange-200", icon: "text-orange-500", dot: "bg-orange-500" },
  info:    { bg: "bg-blue-50 border-blue-200",     icon: "text-blue-500",   dot: "bg-blue-500"   },
}

/** Sidebar-integrated notification bell. Pass collapsed=true when sidebar is collapsed. */
export function NotificationButton({ collapsed = false }: { collapsed?: boolean }) {
  const { alerts, totalCount, refresh, lastUpdated } = useAlerts()
  const [open, setOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const router = useRouter()
  const panelRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (
        panelRef.current && !panelRef.current.contains(e.target as Node) &&
        btnRef.current && !btnRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [open])

  const handleRefresh = async () => {
    setRefreshing(true)
    await refresh()
    setTimeout(() => setRefreshing(false), 600)
  }

  const handleAlertClick = (href: string) => {
    router.push(href)
    setOpen(false)
  }

  return (
    <div className="relative">
      {/* Bell trigger button */}
      <button
        ref={btnRef}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "relative flex items-center justify-center rounded-lg transition-colors",
          collapsed
            ? "p-2 hover:bg-accent text-muted-foreground hover:text-foreground"
            : "p-2 flex-shrink-0 hover:bg-accent text-muted-foreground hover:text-foreground",
          open && "bg-accent text-foreground"
        )}
        title="Alerts & Notifications"
      >
        <Bell className="h-5 w-5" />
        {totalCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500 items-center justify-center">
              <span className="text-[9px] font-bold text-white leading-none">
                {totalCount > 9 ? "9+" : totalCount}
              </span>
            </span>
          </span>
        )}
      </button>

      {/* Dropdown Panel — opens upward from the sidebar bottom */}
      {open && (
        <div
          ref={panelRef}
          className={cn(
            "absolute bottom-full mb-2 z-50 w-80 rounded-2xl border bg-background shadow-2xl",
            collapsed ? "left-0" : "left-0",
            "animate-in slide-in-from-bottom-4 fade-in-0 duration-200"
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-muted-foreground" />
              <span className="font-semibold text-sm">Alerts</span>
              {totalCount > 0 && (
                <span className="flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                  {totalCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={handleRefresh}
                className="rounded-md p-1.5 hover:bg-accent transition-colors"
                title="Refresh"
              >
                <RefreshCw className={cn("h-3.5 w-3.5 text-muted-foreground", refreshing && "animate-spin")} />
              </button>
              <button
                onClick={() => setOpen(false)}
                className="rounded-md p-1.5 hover:bg-accent transition-colors"
              >
                <X className="h-3.5 w-3.5 text-muted-foreground" />
              </button>
            </div>
          </div>

          {/* Alert list */}
          <div className="max-h-80 overflow-y-auto">
            {alerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                <CheckCheck className="h-8 w-8 mb-2 opacity-40" />
                <p className="text-sm">All clear — no alerts</p>
              </div>
            ) : (
              <div className="p-2 space-y-1.5">
                {alerts.map((alert) => {
                  const styles = SEVERITY_STYLES[alert.severity]
                  return (
                    <button
                      key={alert.id}
                      onClick={() => handleAlertClick(alert.href)}
                      className={cn(
                        "w-full text-left rounded-xl border px-3 py-2.5 transition-all hover:shadow-sm hover:scale-[1.01]",
                        styles.bg
                      )}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className={cn("mt-0.5 flex-shrink-0", styles.icon)}>
                          {alert.severity === "info"
                            ? <Info className="h-4 w-4" />
                            : <AlertTriangle className="h-4 w-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-semibold truncate">{alert.title}</p>
                            <span className={cn(
                              "flex-shrink-0 flex h-5 min-w-5 px-1 items-center justify-center rounded-full text-[10px] font-bold text-white",
                              styles.dot
                            )}>
                              {alert.count}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{alert.description}</p>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          {lastUpdated && (
            <div className="border-t px-4 py-2 text-[10px] text-muted-foreground text-right">
              Updated {lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

"use client"

import { useEffect, useMemo, useState } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { GlobalDialogPayload, setGlobalDialogApi } from "@/lib/app-dialog"

type DialogRequest = {
  kind: "confirm" | "alert"
  payload: GlobalDialogPayload
  resolve: (value?: any) => void
}

export function GlobalDialogProvider({ children }: { children: React.ReactNode }) {
  const [queue, setQueue] = useState<DialogRequest[]>([])
  const current = queue[0]

  const api = useMemo(() => ({
    confirm: (payload: GlobalDialogPayload) =>
      new Promise<boolean>((resolve) => {
        setQueue((prev) => [...prev, { kind: "confirm", payload, resolve }])
      }),
    alert: (payload: GlobalDialogPayload) =>
      new Promise<void>((resolve) => {
        setQueue((prev) => [...prev, { kind: "alert", payload, resolve }])
      }),
  }), [])

  useEffect(() => {
    setGlobalDialogApi(api)
    return () => setGlobalDialogApi(null)
  }, [api])

  const closeCurrent = (result?: boolean) => {
    if (!current) return
    if (current.kind === "confirm") current.resolve(Boolean(result))
    else current.resolve()
    setQueue((prev) => prev.slice(1))
  }

  return (
    <>
      {children}
      <AlertDialog open={!!current}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{current?.payload.title ?? "Notice"}</AlertDialogTitle>
            <AlertDialogDescription>{current?.payload.message ?? ""}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {current?.kind === "confirm" && (
              <AlertDialogCancel onClick={() => closeCurrent(false)}>
                {current?.payload.cancelText ?? "Cancel"}
              </AlertDialogCancel>
            )}
            <AlertDialogAction onClick={() => closeCurrent(true)}>
              {current?.payload.confirmText ?? "OK"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

"use client"

export type GlobalDialogPayload = {
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
}

type GlobalDialogApi = {
  confirm: (payload: GlobalDialogPayload) => Promise<boolean>
  alert: (payload: GlobalDialogPayload) => Promise<void>
}

let api: GlobalDialogApi | null = null

export function setGlobalDialogApi(next: GlobalDialogApi | null) {
  api = next
}

export async function appConfirm(
  messageOrPayload: string | GlobalDialogPayload,
  fallbackTitle = "Please Confirm"
): Promise<boolean> {
  const payload: GlobalDialogPayload =
    typeof messageOrPayload === "string"
      ? { title: fallbackTitle, message: messageOrPayload }
      : messageOrPayload

  if (api) return api.confirm(payload)
  if (process.env.NODE_ENV !== "production") {
    console.warn("Global dialog provider is not mounted for confirm dialog", payload)
  }
  return false
}

export async function appAlert(
  messageOrPayload: string | GlobalDialogPayload,
  fallbackTitle = "Notice"
): Promise<void> {
  const payload: GlobalDialogPayload =
    typeof messageOrPayload === "string"
      ? { title: fallbackTitle, message: messageOrPayload }
      : messageOrPayload

  if (api) return api.alert(payload)
  if (process.env.NODE_ENV !== "production") {
    console.warn("Global dialog provider is not mounted for alert dialog", payload)
  }
}

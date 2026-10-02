import type EchoLib from "laravel-echo"

type EchoInstance = InstanceType<typeof EchoLib>

let _echo: EchoInstance | null = null
let _initPromise: Promise<EchoInstance> | null = null

/**
 * Returns a singleton Laravel Echo client connected to Reverb.
 * Uses dynamic import() (ESM-safe) instead of require().
 * Calling this on the server (SSR) is safe — it returns null.
 */
export async function getEchoClient(): Promise<EchoInstance | null> {
  if (typeof window === "undefined") return null
  if (_echo) return _echo
  if (_initPromise) return _initPromise

  _initPromise = (async () => {
    try {
      const [{ default: EchoClass }, { default: Pusher }] = await Promise.all([
        import("laravel-echo"),
        import("pusher-js"),
      ])

      ;(window as unknown as { Pusher: unknown }).Pusher = Pusher

      const host   = process.env.NEXT_PUBLIC_REVERB_HOST ?? window.location.hostname
      const port   = Number(process.env.NEXT_PUBLIC_REVERB_PORT ?? 8080)
      const scheme = process.env.NEXT_PUBLIC_REVERB_SCHEME ?? "http"
      const isHttps = scheme === "https" || (typeof window !== "undefined" && window.location.protocol === "https:")
      const token = typeof window !== "undefined" ? (localStorage.getItem("auth_token") || "") : ""

      _echo = new EchoClass({
        broadcaster: "reverb",
        key: process.env.NEXT_PUBLIC_REVERB_APP_KEY ?? "fpenyapv1odvcwmj9zlo",
        wsHost: host,
        wsPort: port,
        wssPort: port,
        forceTLS: isHttps,
        useTLS: isHttps,
        encrypted: isHttps,
        authEndpoint: `${window.location.origin}/api/broadcasting/auth`,
        auth: {
          headers: token ? { Authorization: `Bearer ${token}`, Accept: "application/json" } : { Accept: "application/json" },
          params: {},
        },
        disableStats: true,
        enabledTransports: isHttps ? ["wss"] : ["ws"],
      })

      return _echo
    } catch (err) {
      console.warn("Echo client initialization skipped:", err)
      return null as any
    }
  })()

  return _initPromise
}


import { createSignal, onCleanup, onMount } from "solid-js"
import { measureNetworkHealth, type NetworkHealthResult } from "@/utils/network-health"

/**
 * Loads network health on mount, on browser online/offline, and when the tab becomes visible again.
 */
export function createNetworkHealthMonitor() {
  const [health, setHealth] = createSignal<NetworkHealthResult | undefined>()
  const [loading, setLoading] = createSignal(true)

  let visibilityTimer: number | undefined

  const refresh = async () => {
    setLoading(true)
    try {
      setHealth(await measureNetworkHealth())
    } catch {
      setHealth({
        score: 0,
        status: "unknown",
        online: typeof navigator !== "undefined" && navigator.onLine,
        latencyMs: null,
      })
    } finally {
      setLoading(false)
    }
  }

  const scheduleRefreshOnVisible = () => {
    if (typeof document === "undefined" || document.visibilityState !== "visible") return
    if (visibilityTimer !== undefined) window.clearTimeout(visibilityTimer)
    visibilityTimer = window.setTimeout(() => {
      visibilityTimer = undefined
      void refresh()
    }, 280)
  }

  onMount(() => {
    void refresh()

    const onConn = () => void refresh()
    window.addEventListener("online", onConn)
    window.addEventListener("offline", onConn)

    const onVis = () => scheduleRefreshOnVisible()
    document.addEventListener("visibilitychange", onVis)

    onCleanup(() => {
      window.removeEventListener("online", onConn)
      window.removeEventListener("offline", onConn)
      document.removeEventListener("visibilitychange", onVis)
      if (visibilityTimer !== undefined) window.clearTimeout(visibilityTimer)
    })
  })

  return { health, loading, refresh }
}

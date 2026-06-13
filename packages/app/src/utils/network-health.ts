/**
 * Browser-side network / connectivity health for dashboard widgets.
 * Combines navigator.onLine, Network Information API (when available), and a same-origin latency probe.
 */

export type NetworkHealthStatus = "excellent" | "good" | "fair" | "poor" | "offline" | "unknown"

export type NetworkHealthResult = {
  score: number
  status: NetworkHealthStatus
  online: boolean
  latencyMs: number | null
  effectiveType?: string
  downlinkMbps?: number
  rttMs?: number
}

type NetworkInformation = {
  effectiveType?: string
  downlink?: number
  rtt?: number
}

function connectionInfo(): NetworkInformation | undefined {
  if (typeof navigator === "undefined") return undefined
  const nav = navigator as Navigator & { connection?: NetworkInformation }
  return nav.connection
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

function scoreFromLatency(latencyMs: number | null, online: boolean): number {
  if (!online) return 0
  if (latencyMs === null) return 72

  if (latencyMs < 80) return 100
  if (latencyMs < 200) return 90
  if (latencyMs < 500) return 75
  if (latencyMs < 1200) return 55
  if (latencyMs < 3000) return 35
  return 20
}

function adjustForConnection(score: number, conn?: NetworkInformation): number {
  if (!conn?.effectiveType) return score
  const t = conn.effectiveType
  if (t === "slow-2g" || t === "2g") return clamp(score - 28, 0, 100)
  if (t === "3g") return clamp(score - 12, 0, 100)
  if (t === "4g") return clamp(score + 4, 0, 100)
  return score
}

function adjustForDownlink(score: number, conn?: NetworkInformation): number {
  const d = conn?.downlink
  if (typeof d !== "number" || Number.isNaN(d)) return score
  if (d >= 10) return clamp(score + 3, 0, 100)
  if (d < 1.5) return clamp(score - 15, 0, 100)
  return score
}

function statusFromScore(score: number, online: boolean): NetworkHealthStatus {
  if (!online) return "offline"
  if (score >= 88) return "excellent"
  if (score >= 70) return "good"
  if (score >= 45) return "fair"
  if (score >= 15) return "poor"
  return "unknown"
}

async function probeLatencyMs(): Promise<number | null> {
  if (typeof window === "undefined" || typeof fetch !== "function") return null

  const url = `${window.location.origin}/`
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), 6000)

  try {
    const t0 = performance.now()
    await fetch(url, {
      method: "HEAD",
      cache: "no-store",
      signal: ctrl.signal,
    })
    return Math.round(performance.now() - t0)
  } catch {
    const ctrl2 = new AbortController()
    const t2 = window.setTimeout(() => ctrl2.abort(), 6000)
    try {
      const t0 = performance.now()
      await fetch(url, {
        method: "GET",
        cache: "no-store",
        signal: ctrl2.signal,
      })
      return Math.round(performance.now() - t0)
    } catch {
      return null
    } finally {
      window.clearTimeout(t2)
    }
  } finally {
    window.clearTimeout(timer)
  }
}

/**
 * Returns a 0–100 "WiFi / network health" style score plus diagnostic hints.
 */
export async function measureNetworkHealth(): Promise<NetworkHealthResult> {
  const online = typeof navigator !== "undefined" && navigator.onLine
  const conn = connectionInfo()

  const latencyMs = online ? await probeLatencyMs() : null

  let score = scoreFromLatency(latencyMs, !!online)
  score = adjustForConnection(score, conn)
  score = adjustForDownlink(score, conn)

  if (online && latencyMs === null) {
    score = clamp(score - 12, 0, 100)
  }

  const rttMs = typeof conn?.rtt === "number" && conn.rtt > 0 ? Math.round(conn.rtt) : undefined

  return {
    score: clamp(Math.round(score), 0, 100),
    status: statusFromScore(score, !!online),
    online: !!online,
    latencyMs,
    effectiveType: conn?.effectiveType,
    downlinkMbps: conn?.downlink,
    rttMs,
  }
}

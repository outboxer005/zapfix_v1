import { type Accessor, Show, createMemo, createSignal } from "solid-js"
import { Button } from "@opencode-ai/ui/button"
import { Popover } from "@opencode-ai/ui/popover"
import { createNetworkHealthMonitor } from "@/hooks/use-network-health-monitor"
import { useLanguage } from "@/context/language"
import type { NetworkHealthResult } from "@/utils/network-health"

function ringColor(health: Accessor<NetworkHealthResult | undefined>) {
  const h = health()
  if (!h) return "var(--border-strong-base)"
  if (!h.online) return "var(--icon-critical-base)"
  if (h.score >= 80) return "var(--icon-success-base)"
  if (h.score >= 55) return "var(--text-strong)"
  return "var(--icon-warning-base)"
}

export function TitlebarNetworkHealth() {
  const language = useLanguage()
  const [open, setOpen] = createSignal(false)
  const { health, loading, refresh } = createNetworkHealthMonitor()

  const tier = createMemo(() => {
    if (loading()) return "loading"
    const h = health()
    if (!h) return "loading"
    if (!h.online) return "offline"
    if (h.score >= 85) return "excellent"
    if (h.score >= 68) return "good"
    if (h.score >= 45) return "fair"
    return "poor"
  })

  const pct = () => {
    const h = health()
    if (!h) return 0
    return Math.min(100, Math.max(0, h.score))
  }

  const ringStyle = () => {
    const p = pct()
    const c = ringColor(health)
    const deg = (p / 100) * 360
    return {
      background: `conic-gradient(from -90deg, ${c} 0deg, ${c} ${deg}deg, var(--surface-inset-base) ${deg}deg)`,
    }
  }

  return (
    <Popover
      open={open()}
      onOpenChange={setOpen}
      placement="bottom-end"
      gutter={8}
      shift={-8}
      triggerAs={Button}
      triggerProps={{
        variant: "ghost",
        class: "titlebar-network-trigger",
        "aria-label": language.t("titlebar.network.aria"),
      }}
      trigger={
        <div class="flex items-center gap-2.5 min-w-0 w-full" data-network-tier={tier()}>
          <div class="titlebar-network-orbit relative size-[22px] shrink-0" aria-hidden>
            <div class="size-[22px] rounded-full" style={ringStyle()} />
            <div class="absolute inset-[3px] rounded-full bg-background-base border border-border-weaker-base" />
          </div>
          <div class="flex min-w-0 flex-col items-start leading-none text-left gap-0.5">
            <span class="titlebar-network-label truncate max-w-[4.5rem]">
              {language.t("titlebar.network.shortTitle")}
            </span>
            <Show
              when={!loading() && health()}
              fallback={
                <span class="titlebar-network-score text-text-weak !font-medium">{language.t("titlebar.network.measuring")}</span>
              }
            >
              <span
                classList={{
                  "titlebar-network-score": true,
                  "text-icon-critical-base": !health()?.online,
                  "text-text-strong": !!health()?.online,
                }}
              >
                {health()!.score}
                <span>/100</span>
              </span>
            </Show>
          </div>
        </div>
      }
      class="[&_[data-slot=popover-body]]:p-0 w-[min(100vw-2rem,19rem)] bg-transparent border-0 shadow-none rounded-xl"
    >
      <div class="titlebar-network-popover">
        <div class="titlebar-network-popover-head">
          <div class="text-12-medium text-text-strong">{language.t("home.network.title")}</div>
          <div class="text-12-regular text-text-weak mt-1 leading-snug">{language.t("titlebar.network.hint")}</div>
        </div>
        <div class="titlebar-network-popover-body flex flex-col gap-2">
          <Show
            when={!loading() && health()}
            fallback={
              <div class="text-12-regular text-text-weak py-1">{language.t("home.network.checking")}</div>
            }
          >
            {(n) => (
              <div class="space-y-2">
                <div
                  classList={{
                    "text-20-medium tabular-nums tracking-tight": true,
                    "text-icon-success-base": n().online && n().score >= 80,
                    "text-text-strong": n().online && n().score >= 55 && n().score < 80,
                    "text-icon-warning-base": n().online && n().score < 55,
                    "text-icon-critical-base": !n().online,
                  }}
                >
                  {language.t("home.network.score", { score: String(n().score) })}
                </div>
                <Show when={!n().online}>
                  <p class="text-12-regular text-icon-critical-base leading-snug">{language.t("home.network.offline")}</p>
                </Show>
                <Show when={n().online && n().latencyMs !== null}>
                  <p class="text-12-regular text-text-weak">
                    {language.t("home.network.latency", { ms: String(n().latencyMs) })}
                  </p>
                </Show>
                <Show when={!!n().effectiveType}>
                  <p class="text-12-regular text-text-weak">
                    {language.t("home.network.type", { type: n().effectiveType ?? "" })}
                  </p>
                </Show>
              </div>
            )}
          </Show>
          <Button size="normal" variant="secondary" class="w-full mt-1 rounded-lg" onClick={() => void refresh()}>
            {language.t("home.network.refresh")}
          </Button>
        </div>
      </div>
    </Popover>
  )
}

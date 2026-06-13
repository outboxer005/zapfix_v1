import { For, Show, createMemo, createSignal } from "solid-js"
import { useNavigate } from "@solidjs/router"
import { Button } from "@opencode-ai/ui/button"
import { Icon } from "@opencode-ai/ui/icon"
import { IconButton } from "@opencode-ai/ui/icon-button"
import { useLanguage } from "@/context/language"
import { usePrompt } from "@/context/prompt"

type QuickCardIcon =
  | "sliders"
  | "bubble-5"
  | "terminal"
  | "pencil-line"
  | "circle-ban-sign"
  | "magnifying-glass"

interface QuickCard {
  icon: QuickCardIcon
  accentWell: boolean
  title: string
  sub: string
  prompt: string
}

interface NewSessionViewProps {
  worktree: string
}

export function NewSessionView(_props: NewSessionViewProps) {
  void _props.worktree
  const language = useLanguage()
  const prompt = usePrompt()
  const navigate = useNavigate()
  const [stripDismissed, setStripDismissed] = createSignal(false)

  const quickCards = createMemo((): QuickCard[] => [
    {
      icon: "sliders",
      accentWell: true,
      title: language.t("session.new.quickStrip.diagnose.title"),
      sub: language.t("session.new.quickStrip.diagnose.sub"),
      prompt: language.t("home.quick.diagnose"),
    },
    {
      icon: "bubble-5",
      accentWell: false,
      title: language.t("session.new.quickStrip.explain.title"),
      sub: language.t("session.new.quickStrip.explain.sub"),
      prompt: language.t("home.quick.explain"),
    },
    {
      icon: "terminal",
      accentWell: false,
      title: language.t("session.new.quickStrip.tests.title"),
      sub: language.t("session.new.quickStrip.tests.sub"),
      prompt: language.t("home.quick.tests"),
    },
    {
      icon: "pencil-line",
      accentWell: false,
      title: language.t("session.new.quickStrip.refactor.title"),
      sub: language.t("session.new.quickStrip.refactor.sub"),
      prompt: language.t("home.quick.refactor"),
    },
    {
      icon: "circle-ban-sign",
      accentWell: false,
      title: language.t("session.new.quickStrip.security.title"),
      sub: language.t("session.new.quickStrip.security.sub"),
      prompt: language.t("home.quick.security"),
    },
    {
      icon: "magnifying-glass",
      accentWell: false,
      title: language.t("session.new.quickStrip.onboard.title"),
      sub: language.t("session.new.quickStrip.onboard.sub"),
      prompt: language.t("home.quick.onboard"),
    },
  ])

  function applyQuickPrompt(text: string) {
    const t = text.trim()
    if (!t || !prompt.ready()) return
    prompt.set([{ type: "text", content: t, start: 0, end: t.length }], t.length)
  }

  return (
    <div class="relative flex h-full min-h-0 w-full flex-col overflow-hidden">
      <div
        class="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden
      >
        <div
          class="absolute -left-20 top-0 h-80 w-80 rounded-full opacity-30 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, color-mix(in srgb, var(--border-strong-selected) 45%, transparent) 0%, transparent 70%)",
          }}
        />
        <div
          class="absolute -right-16 top-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, color-mix(in srgb, var(--border-strong-base) 50%, transparent) 0%, transparent 65%)",
          }}
        />
        <div
          class="absolute bottom-0 left-1/2 h-48 w-[120%] -translate-x-1/2 opacity-20"
          style={{
            background:
              "radial-gradient(ellipse 50% 100% at 50% 100%, color-mix(in srgb, var(--border-strong-selected) 28%, transparent), transparent)",
          }}
        />
      </div>

      <div class="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
        <div class="h-3 shrink-0" aria-hidden />

        <div class="mx-auto flex w-full max-w-4xl flex-col items-center gap-8 px-4 pb-28 pt-20 md:px-6">
          <h1 class="w-full max-w-lg text-center text-20-medium text-text-strong tracking-tight md:text-[1.375rem] md:font-semibold">
            {language.t("session.new.title")}
          </h1>

          <Show when={!stripDismissed()}>
            <section class="session-quick-strip w-full" aria-label={language.t("session.new.quickStrip.title")}>
              <div class="session-quick-strip-header">
                <h2 class="session-quick-strip-title">{language.t("session.new.quickStrip.title")}</h2>
                <IconButton
                  icon="close-small"
                  variant="ghost"
                  class="shrink-0 rounded-lg size-8"
                  aria-label={language.t("session.new.quickStrip.close")}
                  onClick={() => setStripDismissed(true)}
                />
              </div>
              <div class="session-quick-strip-grid">
                <For each={quickCards()}>
                  {(card) => (
                    <button
                      type="button"
                      class="session-quick-strip-card"
                      onClick={() => applyQuickPrompt(card.prompt)}
                    >
                      <div
                        classList={{
                          "session-quick-strip-icon-well": true,
                          "session-quick-strip-icon-well--accent": card.accentWell,
                        }}
                      >
                        <Icon name={card.icon} size="normal" />
                      </div>
                      <div class="min-w-0 flex flex-col gap-0.5">
                        <span class="text-14-medium text-text-strong leading-snug">{card.title}</span>
                        <span class="text-12-regular text-text-weak leading-snug line-clamp-2">{card.sub}</span>
                      </div>
                    </button>
                  )}
                </For>
              </div>
            </section>
          </Show>

          <div class="session-diagnose-cta-card w-full border border-border-weak-base bg-gradient-to-br from-surface-base to-background-base p-4 shadow-xs-border-base md:p-5">
            <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div class="flex gap-3 text-left">
                <div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-inset-base text-text-strong">
                  <Icon name="sliders" size="normal" />
                </div>
                <div>
                  <div class="text-14-medium text-text-strong">{language.t("session.new.diagnoseCta")}</div>
                  <div class="text-12-regular text-text-weak mt-0.5 max-w-md leading-snug">
                    {language.t("session.new.diagnoseHint")}
                  </div>
                </div>
              </div>
              <Button
                size="large"
                icon="arrow-right"
                class="shrink-0 w-full md:w-auto"
                onClick={() => navigate("/diagnose")}
              >
                {language.t("home.articles.read")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

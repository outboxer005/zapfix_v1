import { For, Show, createMemo, createSignal } from "solid-js"
import { Button } from "@opencode-ai/ui/button"
import { Logo } from "@opencode-ai/ui/logo"
import { showToast } from "@opencode-ai/ui/toast"
import { useLayout } from "@/context/layout"
import { useNavigate } from "@solidjs/router"
import { base64Encode } from "@opencode-ai/util/encode"
import { usePlatform } from "@/context/platform"
import { useDialog } from "@opencode-ai/ui/context/dialog"
import { DialogSelectDirectory } from "@/components/dialog-select-directory"
import { DialogSelectServer } from "@/components/dialog-select-server"
import { useServer } from "@/context/server"
import { useGlobalSync } from "@/context/global-sync"
import { useLanguage } from "@/context/language"
import { DateTime } from "luxon"

export default function Home() {
  const sync = useGlobalSync()
  const layout = useLayout()
  const platform = usePlatform()
  const dialog = useDialog()
  const navigate = useNavigate()
  const server = useServer()
  const language = useLanguage()

  const [draft, setDraft] = createSignal("")
  const homedir = createMemo(() => sync.data.path.home)

  const recent = createMemo(() => {
    return sync.data.project
      .slice()
      .sort((a, b) => (b.time.updated ?? b.time.created) - (a.time.updated ?? a.time.created))
      .slice(0, 8)
  })

  const serverDotClass = createMemo(() => {
    const healthy = server.healthy()
    if (healthy === true) return "bg-icon-success-base"
    if (healthy === false) return "bg-icon-critical-base"
    return "bg-border-weak-base"
  })

  const quickPrompts = () => [
    language.t("home.quick.diagnose"),
    language.t("home.quick.explain"),
    language.t("home.quick.tests"),
    language.t("home.quick.refactor"),
    language.t("home.quick.security"),
    language.t("home.quick.onboard"),
  ]

  function openProject(directory: string) {
    layout.projects.open(directory)
    server.projects.touch(directory)
    navigate(`/${base64Encode(directory)}`)
  }

  function startSessionWithPrompt(directory: string, text: string) {
    const trimmed = text.trim()
    if (!trimmed) return
    layout.projects.open(directory)
    server.projects.touch(directory)
    const slug = base64Encode(directory)
    navigate(`/${slug}/session?prompt=${encodeURIComponent(trimmed)}`)
  }

  function submitHomeInput() {
    const text = draft()
    const list = recent()
    if (!text.trim()) return
    if (list.length === 0) {
      showToast({
        variant: "error",
        title: language.t("home.toast.needProject.title"),
        description: language.t("home.toast.needProject.description"),
      })
      return
    }
    startSessionWithPrompt(list[0].worktree, text)
    setDraft("")
  }

  async function chooseProject() {
    function resolve(result: string | string[] | null) {
      if (Array.isArray(result)) {
        for (const directory of result) {
          openProject(directory)
        }
      } else if (result) {
        openProject(result)
      }
    }

    if (platform.openDirectoryPickerDialog && server.isLocal()) {
      const result = await platform.openDirectoryPickerDialog?.({
        title: language.t("command.project.open"),
        multiple: true,
      })
      resolve(result)
    } else {
      dialog.show(
        () => <DialogSelectDirectory multiple={true} onSelect={resolve} />,
        () => resolve(null),
      )
    }
  }

  return (
    <div class="relative min-h-full w-full overflow-y-auto overflow-x-hidden">
      <div
        class="pointer-events-none absolute inset-x-0 top-0 h-72 opacity-40"
        style={{
          background:
            "radial-gradient(ellipse 70% 60% at 50% 0%, color-mix(in srgb, var(--border-strong-base) 32%, transparent), transparent 70%)",
        }}
      />

      <div class="relative mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-10 pb-24 md:px-6">
        <div class="flex flex-col items-center gap-3 text-center">
          <Logo class="h-9 w-auto opacity-[0.14]" />
          <Button
            size="large"
            variant="ghost"
            class="text-12-regular text-text-weak gap-2 rounded-full border border-border-weak-base px-3 py-1.5"
            onClick={() => dialog.show(() => <DialogSelectServer />)}
          >
            <span
              classList={{
                "size-2 shrink-0 rounded-full": true,
                [serverDotClass()]: true,
              }}
            />
            {server.name}
          </Button>
        </div>

        <div class="flex flex-col gap-3 text-center">
          <h1 class="text-20-medium text-text-strong tracking-tight md:text-[1.375rem] md:font-semibold">
            {language.t("home.hero.greeting")}
          </h1>
          <p class="text-14-regular text-text-weak mx-auto max-w-lg leading-relaxed">
            {language.t("home.hero.subtitle")}
          </p>
        </div>

        <div class="flex flex-col gap-3">
          <div class="text-12-medium uppercase tracking-wider text-text-weak pl-1">
            {language.t("home.quickPrompts.title")}
          </div>
          <div class="flex flex-wrap justify-center gap-2">
            <For each={quickPrompts()}>
              {(label) => (
                <button
                  type="button"
                  class="rounded-full border border-border-weak-base bg-surface-base px-3.5 py-2 text-12-regular text-text-base shadow-xs-border-base transition-colors hover:bg-surface-raised-base-hover"
                  onClick={() => {
                    const list = recent()
                    if (list.length === 0) {
                      showToast({
                        variant: "error",
                        title: language.t("home.toast.needProject.title"),
                        description: language.t("home.toast.needProject.description"),
                      })
                      return
                    }
                    startSessionWithPrompt(list[0].worktree, label)
                  }}
                >
                  {label}
                </button>
              )}
            </For>
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <div
            class="group relative flex flex-col rounded-2xl border border-border-weak-base bg-surface-base shadow-xs-border-base transition-shadow focus-within:shadow-md focus-within:ring-1 focus-within:ring-border-strong-base"
            data-component="home-chat-input"
          >
            <textarea
              class="min-h-28 w-full resize-none bg-transparent px-4 py-3.5 text-14-regular text-text-strong placeholder:text-text-weak outline-none"
              placeholder={language.t("home.input.placeholder")}
              value={draft()}
              onInput={(e) => setDraft(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.shiftKey) return
                e.preventDefault()
                submitHomeInput()
              }}
              rows={4}
            />
            <div class="flex items-center justify-between gap-2 border-t border-border-weaker-base px-3 py-2">
              <span class="text-12-regular text-text-weak pl-1">{language.t("home.input.hint")}</span>
              <Button
                size="large"
                variant="primary"
                icon="arrow-up"
                class="rounded-xl shrink-0"
                aria-label={language.t("home.input.send")}
                disabled={!draft().trim()}
                onClick={() => submitHomeInput()}
              />
            </div>
          </div>
        </div>

        <div class="grid gap-8 md:grid-cols-2">
          <section id="zapfix-home-articles" class="flex scroll-mt-24 flex-col gap-4 rounded-2xl border border-border-weak-base bg-surface-inset-base/40 p-5 shadow-xs-border-base">
            <div class="flex flex-col gap-1">
              <h2 class="text-14-medium text-text-strong">{language.t("home.articles.title")}</h2>
              <p class="text-12-regular text-text-weak leading-snug">{language.t("articles.page.subtitle")}</p>
            </div>
            <Button size="large" class="w-full sm:w-auto shrink-0" onClick={() => navigate("/articles")}>
              {language.t("home.articles.viewAll")}
            </Button>
          </section>

          <section class="flex flex-col gap-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-14-medium text-text-strong">{language.t("home.history.title")}</h2>
              <Button size="normal" icon="folder-add-left" class="shrink-0 pl-2 pr-2.5" onClick={chooseProject}>
                {language.t("command.project.open")}
              </Button>
            </div>
            <Show
              when={recent().length > 0}
              fallback={
                <div class="rounded-xl border border-dashed border-border-weak-base bg-surface-inset-base/50 px-4 py-8 text-center text-14-regular text-text-weak">
                  {language.t("home.history.empty")}
                </div>
              }
            >
              <ul class="flex flex-col gap-1.5">
                <For each={recent()}>
                  {(project) => (
                    <li>
                      <button
                        type="button"
                        class="flex w-full items-center justify-between gap-3 rounded-xl border border-border-weak-base bg-background-base px-3 py-2.5 text-left shadow-xs-border-base transition-colors hover:bg-surface-raised-base-hover"
                        onClick={() => openProject(project.worktree)}
                      >
                        <span class="text-12-mono text-text-strong truncate">
                          {project.worktree.replace(homedir(), "~")}
                        </span>
                        <span class="shrink-0 text-12-regular text-text-weak">
                          {DateTime.fromMillis(project.time.updated ?? project.time.created)
                            .setLocale(language.intl())
                            .toRelative()}
                        </span>
                      </button>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          </section>

          <section class="flex scroll-mt-24 flex-col gap-4 rounded-2xl border border-border-weak-base bg-surface-inset-base/40 p-5 shadow-xs-border-base md:col-span-2">
            <div class="flex flex-col gap-1">
              <h2 class="text-14-medium text-text-strong">Enterprise Operations</h2>
              <p class="text-12-regular text-text-weak leading-snug">
                Open the admin control plane to monitor commands, approvals, machines, integrations, and compliance.
              </p>
            </div>
            <div class="flex flex-wrap gap-2">
              <Button size="large" class="w-full sm:w-auto" onClick={() => navigate("/admin")}>
                Open Admin Dashboard
              </Button>
              <Button size="large" variant="ghost" class="w-full sm:w-auto" onClick={() => navigate("/diagnose")}>
                Run Full Diagnostics
              </Button>
            </div>
          </section>
        </div>
      </div>

    </div>
  )
}

import { For, Show, createMemo, createSignal } from "solid-js"
import { Icon } from "@opencode-ai/ui/icon"
import { useDialog } from "@opencode-ai/ui/context/dialog"
import { useNavigate } from "@solidjs/router"
import { base64Encode } from "@opencode-ai/util/encode"
import { DialogSelectDirectory } from "@/components/dialog-select-directory"
import { useLayout } from "@/context/layout"
import { useLanguage } from "@/context/language"
import { usePlatform } from "@/context/platform"
import { useServer } from "@/context/server"

type CategoryId = "all" | "featured" | "diagnostics" | "workspace" | "automation"

type ArticleDef = {
  id: string
  titleKey: "home.article.diagnose.title" | "home.article.workspace.title" | "home.article.shell.title"
  bodyKey: "home.article.diagnose.body" | "home.article.workspace.body" | "home.article.shell.body"
  href?: string
  icon: "sliders" | "folder-add-left" | "code-lines"
  category: Exclude<CategoryId, "all" | "featured">
  featured: boolean
}

const ARTICLES: ArticleDef[] = [
  {
    id: "diagnose",
    titleKey: "home.article.diagnose.title",
    bodyKey: "home.article.diagnose.body",
    href: "/diagnose",
    icon: "sliders",
    category: "diagnostics",
    featured: true,
  },
  {
    id: "workspace",
    titleKey: "home.article.workspace.title",
    bodyKey: "home.article.workspace.body",
    icon: "folder-add-left",
    category: "workspace",
    featured: true,
  },
  {
    id: "shell",
    titleKey: "home.article.shell.title",
    bodyKey: "home.article.shell.body",
    href: "/diagnose",
    icon: "code-lines",
    category: "automation",
    featured: true,
  },
]

const TAB_ORDER: CategoryId[] = ["all", "featured", "diagnostics", "workspace", "automation"]

export default function ArticlesPage() {
  const language = useLanguage()
  const navigate = useNavigate()
  const layout = useLayout()
  const platform = usePlatform()
  const dialog = useDialog()
  const server = useServer()

  const [search, setSearch] = createSignal("")
  const [category, setCategory] = createSignal<CategoryId>("all")

  const tabLabel = (id: CategoryId) =>
    language.t(
      (
        {
          all: "articles.tab.all",
          featured: "articles.tab.featured",
          diagnostics: "articles.tab.diagnostics",
          workspace: "articles.tab.workspace",
          automation: "articles.tab.automation",
        } as const
      )[id],
    )

  const filtered = createMemo(() => {
    const q = search().trim().toLowerCase()
    let items = [...ARTICLES]
    const c = category()
    if (c === "featured") items = items.filter((a) => a.featured)
    else if (c !== "all") items = items.filter((a) => a.category === c)

    if (q) {
      items = items.filter((a) => {
        const t = language.t(a.titleKey).toLowerCase()
        const b = language.t(a.bodyKey).toLowerCase()
        return t.includes(q) || b.includes(q)
      })
    } else if (c === "all") {
      items.sort((a, b) => Number(b.featured) - Number(a.featured))
    }

    return items
  })

  function openProject(directory: string) {
    layout.projects.open(directory)
    server.projects.touch(directory)
    navigate(`/${base64Encode(directory)}`)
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
      const result = await platform.openDirectoryPickerDialog({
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

  function openArticle(item: ArticleDef) {
    if (item.href) {
      navigate(item.href)
      return
    }
    void chooseProject()
  }

  function scrollToGrid() {
    document.getElementById("zapfix-articles-grid")?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <div class="zapfix-articles-page relative min-h-full w-full overflow-x-hidden overflow-y-auto">
      <div
        class="pointer-events-none absolute inset-x-0 top-0 h-80 opacity-50"
        style={{
          background:
            "radial-gradient(ellipse 65% 55% at 50% -10%, color-mix(in srgb, var(--border-strong-selected) 22%, transparent), transparent 72%)",
        }}
      />

      <div class="relative mx-auto w-full max-w-[1200px] px-4 py-10 pb-24 md:px-8">
        <div class="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_16.5rem] lg:gap-14 lg:items-start">
          <main class="min-w-0 flex flex-col gap-10">
            <header class="flex flex-col items-center gap-3 text-center">
              <h1 class="text-[1.65rem] font-semibold tracking-tight text-text-strong md:text-3xl">
                {language.t("articles.page.title")}
              </h1>
              <p class="max-w-xl text-14-regular leading-relaxed text-text-weak">
                {language.t("articles.page.subtitle")}
              </p>
            </header>

            <div class="w-full max-w-3xl mx-auto">
              <label class="zapfix-articles-search flex w-full items-center gap-3 rounded-xl border border-border-weak-base bg-surface-base px-4 py-3 shadow-xs-border-base transition-colors focus-within:border-border-strong-selected focus-within:ring-1 focus-within:ring-border-strong-selected/25">
                <Icon name="magnifying-glass" size="normal" class="shrink-0 text-icon-weak" />
                <input
                  type="search"
                  class="min-w-0 flex-1 bg-transparent text-14-regular text-text-strong placeholder:text-text-weak outline-none"
                  placeholder={language.t("articles.search.placeholder")}
                  value={search()}
                  onInput={(e) => setSearch(e.currentTarget.value)}
                  autocomplete="off"
                  aria-label={language.t("articles.search.placeholder")}
                />
              </label>
            </div>

            <nav
              class="zapfix-articles-tabs -mx-1 flex gap-1 overflow-x-auto pb-1 no-scrollbar"
              aria-label={language.t("articles.tabs.label")}
            >
              <For each={TAB_ORDER}>
                {(id) => (
                  <button
                    type="button"
                    class="shrink-0 rounded-lg px-3.5 py-2 text-13-medium transition-colors"
                    classList={{
                      "text-text-strong border-b-2 border-text-strong -mb-px rounded-b-none": category() === id,
                      "text-text-weak hover:text-text-base border-b-2 border-transparent": category() !== id,
                    }}
                    aria-current={category() === id ? "page" : undefined}
                    onClick={() => setCategory(id)}
                  >
                    {tabLabel(id)}
                  </button>
                )}
              </For>
            </nav>

            <section id="zapfix-articles-grid" class="flex flex-col gap-4 scroll-mt-28">
              <div class="flex flex-col gap-1">
                <h2 class="text-16-medium font-semibold text-text-strong">
                  {language.t("articles.grid.title")}
                </h2>
                <p class="text-13-regular text-text-weak">{language.t("articles.grid.subtitle")}</p>
              </div>

              <Show
                when={filtered().length > 0}
                fallback={
                  <div class="rounded-2xl border border-dashed border-border-weak-base bg-surface-inset-base/40 px-6 py-16 text-center text-14-regular text-text-weak">
                    {language.t("articles.empty")}
                  </div>
                }
              >
                <ul class="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <For each={filtered()}>
                    {(item) => (
                      <li>
                        <button
                          type="button"
                          class="zapfix-articles-card group flex w-full gap-4 rounded-2xl border border-border-weak-base bg-surface-inset-base p-4 text-left shadow-xs-border-base transition-all duration-200 md:p-5 md:gap-5 hover:border-border-strong-base/35 hover:bg-surface-raised-base-hover hover:shadow-md"
                          onClick={() => openArticle(item)}
                        >
                          <div class="flex size-14 shrink-0 items-center justify-center rounded-full border border-border-weak-base bg-surface-raised-base text-text-strong transition-colors group-hover:border-border-strong-selected/30">
                            <Icon name={item.icon} size="normal" />
                          </div>
                          <div class="min-w-0 flex flex-1 flex-col gap-1.5">
                            <div class="text-14-medium leading-snug text-text-strong">
                              {language.t(item.titleKey)}
                            </div>
                            <div class="text-12-regular leading-snug text-text-weak line-clamp-2">
                              {language.t(item.bodyKey)}
                            </div>
                            <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-11-medium uppercase tracking-wide text-text-weaker">
                              <span>{language.t("articles.meta.guide")}</span>
                              <span aria-hidden>·</span>
                              <span>{language.t("articles.meta.by", { name: "ZAPFIX" })}</span>
                            </div>
                          </div>
                        </button>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
            </section>
          </main>

          <aside class="flex flex-col gap-6 lg:sticky lg:top-24 rounded-2xl border border-border-weak-base bg-surface-base/80 p-5 shadow-xs-border-base backdrop-blur-md">
            <div class="text-12-medium uppercase tracking-wider text-text-weak">
              {language.t("articles.sidebar.title")}
            </div>
            <nav class="flex flex-col gap-1" aria-label={language.t("articles.sidebar.navLabel")}>
              <button
                type="button"
                class="rounded-lg px-3 py-2 text-left text-13-regular text-text-base transition-colors hover:bg-surface-raised-base-hover"
                onClick={() => scrollToGrid()}
              >
                {language.t("articles.sidebar.jumpGrid")}
              </button>
              <button
                type="button"
                class="rounded-lg px-3 py-2 text-left text-13-regular text-text-base transition-colors hover:bg-surface-raised-base-hover"
                onClick={() => {
                  setCategory("featured")
                  scrollToGrid()
                }}
              >
                {language.t("articles.sidebar.jumpFeatured")}
              </button>
              <button
                type="button"
                class="rounded-lg px-3 py-2 text-left text-13-regular text-text-base transition-colors hover:bg-surface-raised-base-hover"
                onClick={() => navigate("/diagnose")}
              >
                {language.t("articles.sidebar.diagnostics")}
              </button>
            </nav>
            {/* <p class="text-12-regular leading-relaxed text-text-weak">{language.t("articles.sidebar.hint")}</p> */}
          </aside>
        </div>
      </div>
    </div>
  )
}

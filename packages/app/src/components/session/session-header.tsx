import { Button } from "@opencode-ai/ui/button"
import { Keybind } from "@opencode-ai/ui/keybind"
import { getFilename } from "@opencode-ai/util/path"
import { createMemo, Show } from "solid-js"
import { Portal } from "solid-js/web"
import { useCommand } from "@/context/command"
import { useLanguage } from "@/context/language"
import { useLayout } from "@/context/layout"
import { useSessionLayout } from "@/pages/session/session-layout"
import { decode64 } from "@/utils/base64"

export function SessionHeader() {
  const layout = useLayout()
  const command = useCommand()
  const language = useLanguage()
  const { params } = useSessionLayout()

  const projectDirectory = createMemo(() => decode64(params.dir) ?? "")
  const project = createMemo(() => {
    const directory = projectDirectory()
    if (!directory) return
    return layout.projects.list().find((p) => p.worktree === directory || p.sandboxes?.includes(directory))
  })
  const name = createMemo(() => {
    const current = project()
    if (current) return current.name || getFilename(current.worktree)
    return getFilename(projectDirectory())
  })
  const hotkey = createMemo(() => command.keybind("file.open"))

  const centerMount = createMemo(
    () => document.getElementById("zapfix-titlebar-center") ?? document.getElementById("opencode-titlebar-center"),
  )
  const rightMount = createMemo(
    () => document.getElementById("zapfix-titlebar-right") ?? document.getElementById("opencode-titlebar-right"),
  )

  return (
    <>
      <Show when={centerMount()}>
        {(mount) => (
          <Portal mount={mount()}>
            <Button
              type="button"
              variant="ghost"
              size="small"
              class="titlebar-cmd-search hidden md:flex w-full min-w-0 items-center gap-2 justify-between cursor-default"
              onClick={() => command.trigger("file.open")}
              aria-label={language.t("session.header.searchFiles")}
            >
              <div class="flex min-w-0 flex-1 items-center overflow-visible">
                <span class="flex-1 min-w-0 text-12-regular text-text-weak truncate text-left">
                  {language.t("session.header.search.placeholder", {
                    project: name(),
                  })}
                </span>
              </div>

              <Show when={hotkey()}>
                {(keybind) => (
                  <Keybind class="shrink-0 !border-0 !bg-transparent !shadow-none px-0 text-text-weaker">
                    {keybind()}
                  </Keybind>
                )}
              </Show>
            </Button>
          </Portal>
        )}
      </Show>
      <Show when={rightMount()}>
        {(mount) => (
          <Portal mount={mount()}>
            <div class="flex items-center gap-2.5 shrink-0 justify-end min-h-0 min-w-0">
              {/* Titlebar right cluster — restore when needed (Regulate, Diagnose, tokens, server status, terminal).
              <div class="flex items-center gap-1.5 flex-wrap justify-end">
                <Tooltip placement="bottom" value="Regulate">
                  <Button
                    variant="ghost"
                    class="titlebar-pill-action titlebar-icon !w-auto shrink-0"
                    onClick={() => navigate("/diagnose")}
                    aria-label="Regulate"
                  >
                    <Icon size="small" name="sliders" />
                    <span class="text-12-regular text-text-base">Regulate</span>
                  </Button>
                </Tooltip>
                <Tooltip placement="bottom" value="Diagnose & Optimize">
                  <Button
                    variant="ghost"
                    class="titlebar-pill-action titlebar-icon !w-auto shrink-0"
                    onClick={() => {
                      if (params.dir && params.id) {
                        navigate(`/${params.dir}/session/${params.id}?diagnose=optimize`)
                        return
                      }
                      navigate("/diagnose?mode=optimize")
                    }}
                    aria-label="Diagnose and Optimize"
                  >
                    <Icon size="small" name="status" />
                    <span class="text-12-regular text-text-base">Diagnose</span>
                  </Button>
                </Tooltip>
                <Show when={tokenUsage() > 0}>
                  <div class="titlebar-stat-chip flex items-center gap-1.5 shrink-0">
                    <Icon size="small" name="brain" class="text-icon-weak" />
                    <span class="text-12-regular text-text-weak">Tokens</span>
                    <span class="text-12-medium text-text-strong tabular-nums">
                      {tokenUsage().toLocaleString(language.intl())}
                    </span>
                  </div>
                </Show>
                <Tooltip placement="bottom" value={language.t("status.popover.trigger")}>
                  <StatusPopover />
                </Tooltip>
                <TooltipKeybind
                  title={language.t("command.terminal.toggle")}
                  keybind={command.keybind("terminal.toggle")}
                >
                  <Button
                    variant="ghost"
                    class="group/terminal-toggle titlebar-icon w-9 h-8 p-0 box-border shrink-0"
                    onClick={toggleTerminal}
                    aria-label={language.t("command.terminal.toggle")}
                    aria-expanded={view().terminal.opened()}
                    aria-controls="terminal-panel"
                  >
                    <Icon size="small" name={view().terminal.opened() ? "terminal-active" : "terminal"} />
                  </Button>
                </TooltipKeybind>
              </div>
              */}
            </div>
          </Portal>
        )}
      </Show>
    </>
  )
}

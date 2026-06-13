import { type JSX } from "solid-js"
import { Icon } from "@opencode-ai/ui/icon"
import { useLanguage } from "@/context/language"

/** ChatGPT-style primary sidebar actions (theme tokens — works in light & dark). */
export function SidebarChatNav(props: {
  onNewChat: () => void
  onSearch: () => void
  onArticles: () => void
}): JSX.Element {
  const language = useLanguage()
  const label = language.t("sidebar.chatNav.groupLabel")

  return (
    <nav class="sidebar-chat-nav w-full" aria-label={label}>
      <button type="button" class="sidebar-chat-nav-item" onClick={() => props.onNewChat()}>
        <span class="sidebar-chat-nav-item-icon" aria-hidden>
          <Icon name="new-session" size="small" class="text-icon-base" />
        </span>
        <span class="sidebar-chat-nav-item-label">{language.t("sidebar.nav.newChat")}</span>
      </button>
      <button type="button" class="sidebar-chat-nav-item" onClick={() => props.onSearch()}>
        <span class="sidebar-chat-nav-item-icon" aria-hidden>
          <Icon name="magnifying-glass" size="small" class="text-icon-base" />
        </span>
        <span class="sidebar-chat-nav-item-label">{language.t("sidebar.nav.search")}</span>
      </button>
      <button type="button" class="sidebar-chat-nav-item" onClick={() => props.onArticles()}>
        <span class="sidebar-chat-nav-item-icon" aria-hidden>
          <Icon name="code-lines" size="small" class="text-icon-base" />
        </span>
        <span class="sidebar-chat-nav-item-label">{language.t("sidebar.nav.articles")}</span>
      </button>
    </nav>
  )
}

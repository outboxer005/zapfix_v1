import { createSignal, Show, For, type JSX } from "solid-js"
import { Icon } from "@opencode-ai/ui/icon"

interface IssueCategory {
  id: string
  label: string
  icon: string
  description: string
}

const ISSUE_CATEGORIES: IssueCategory[] = [
  {
    id: "performance",
    label: "Slow Performance",
    icon: "status",
    description: "System running slowly, high CPU/RAM usage",
  },
  {
    id: "storage",
    label: "Storage Issues",
    icon: "archive",
    description: "Low disk space, high usage, cleanup needed",
  },
  {
    id: "network",
    label: "Network Issues",
    icon: "link",
    description: "WiFi, internet connectivity problems",
  },
  {
    id: "software",
    label: "Software Issues",
    icon: "providers",
    description: "App crashes, errors, not responding",
  },
  {
    id: "security",
    label: "Security Issues",
    icon: "shield",
    description: "Malware, virus, security warnings",
  },
  {
    id: "hardware",
    label: "Hardware Issues",
    icon: "settings-gear",
    description: "Hardware not detected, driver problems",
  },
]

interface ChatInputProps {
  onSubmit: (issue: IssueDescription) => void
  isLoading?: boolean
}

export interface IssueDescription {
  description: string
  category?: string
  attachments?: File[]
}

/**
 * Chat input component for users to describe their PC issues
 */
export function ChatInput(props: ChatInputProps) {
  const [description, setDescription] = createSignal("")
  const [selectedCategory, setSelectedCategory] = createSignal<string | null>(null)
  const [attachments, setAttachments] = createSignal<File[]>([])
  const [showCategories, setShowCategories] = createSignal(false)

  const handleSubmit = () => {
    if (!description().trim()) {
      alert("Please describe your issue")
      return
    }

    props.onSubmit({
      description: description().trim(),
      category: selectedCategory() || undefined,
      attachments: attachments().length > 0 ? attachments() : undefined,
    })

    // Reset form
    setDescription("")
    setSelectedCategory(null)
    setAttachments([])
    setShowCategories(false)
  }

  const handleFileUpload = (e: Event) => {
    const input = e.target as HTMLInputElement
    if (input.files) {
      const files = Array.from(input.files)
      setAttachments([...attachments(), ...files])
    }
  }

  const removeAttachment = (index: number) => {
    setAttachments(attachments().filter((_, i) => i !== index))
  }

  const canSubmit = () => description().trim().length > 0 && !props.isLoading

  return (
    <div class="chat-input-container">
      {/* Issue Categories Quick-Select */}
      <Show when={showCategories()}>
        <div class="categories-panel">
          <div class="categories-header">
            <h3>Select Issue Category (Optional)</h3>
            <button 
              class="close-btn"
              onclick={() => setShowCategories(false)}
            >
              ✕
            </button>
          </div>
          <div class="categories-grid">
            <For each={ISSUE_CATEGORIES}>
              {(category) => (
                <button
                  class={`category-button ${selectedCategory() === category.id ? "selected" : ""}`}
                  onclick={() => {
                    setSelectedCategory(category.id)
                    setShowCategories(false)
                  }}
                  title={category.description}
                >
                  <span class="category-icon"><Icon name={category.icon as any} size="small" /></span>
                  <span class="category-label">{category.label}</span>
                </button>
              )}
            </For>
          </div>
        </div>
      </Show>

      {/* Main Input Area */}
      <div class="input-main">
        {/* Textarea for issue description */}
        <textarea
          class="issue-input"
          placeholder="Describe the issue you're experiencing with your PC... Example: 'My computer is running very slow, fans are loud, and programs are freezing'"
          value={description()}
          onInput={(e) => setDescription(e.currentTarget.value)}
          disabled={props.isLoading}
          rows={3}
        />

        {/* Attachments area */}
        <Show when={attachments().length > 0}>
          <div class="attachments-display">
            <div class="attachments-header inline-flex items-center gap-1"><Icon name="bullet-list" size="small" /> Attachments ({attachments().length})</div>
            <div class="attachments-list">
              <For each={attachments()}>
                {(file, index) => (
                  <div class="attachment-item">
                    <span class="attachment-icon"><Icon name="bullet-list" size="small" /></span>
                    <span class="attachment-name">{file.name}</span>
                    <span class="attachment-size">({(file.size / 1024).toFixed(2)}KB)</span>
                    <button
                      class="remove-attachment"
                      onclick={() => removeAttachment(index())}
                      title="Remove attachment"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </For>
            </div>
          </div>
        </Show>

        {/* Selected category display */}
        <Show when={selectedCategory()}>
          <div class="selected-category">
            {ISSUE_CATEGORIES.find(c => c.id === selectedCategory()) && (
              <span>
                <Icon name={(ISSUE_CATEGORIES.find(c => c.id === selectedCategory())?.icon || "status") as any} size="small" />
                {ISSUE_CATEGORIES.find(c => c.id === selectedCategory())?.label}
                <button
                  class="clear-category"
                  onclick={() => setSelectedCategory(null)}
                >
                  ✕
                </button>
              </span>
            )}
          </div>
        </Show>

        {/* Action buttons */}
        <div class="input-actions">
          <div class="action-buttons">
            <button
              class="btn btn-category"
              onclick={() => setShowCategories(!showCategories())}
              disabled={props.isLoading}
              title="Select an issue category"
            >
              <span class="inline-flex items-center gap-1"><Icon name="bullet-list" size="small" /> Category</span>
            </button>

            <label class="btn btn-attach">
              <span class="inline-flex items-center gap-1"><Icon name="plus" size="small" /> Attach Files</span>
              <input
                type="file"
                multiple
                hidden
                onchange={handleFileUpload}
                disabled={props.isLoading}
                accept="image/*,.txt,.log,.zip"
              />
            </label>

            <button
              class={`btn btn-submit ${canSubmit() ? "" : "disabled"}`}
              onclick={handleSubmit}
              disabled={!canSubmit()}
            >
              {props.isLoading ? "Analyzing..." : "Analyze Issue"}
            </button>
          </div>
        </div>

        {/* Character counter and tips */}
        <div class="input-footer">
          <span class="char-count">{description().length} characters</span>
          <span class="input-tip inline-flex items-center gap-1"><Icon name="help" size="small" /> Tip: Be specific about what's happening. Include error messages if you see any.</span>
        </div>
      </div>
    </div>
  )
}

export default ChatInput

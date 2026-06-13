import { For, Show } from "solid-js"
import { Icon } from "@opencode-ai/ui/icon"

export type CommandRiskBand = "green" | "orange" | "red"

export interface CommandAssessment {
  command: string
  riskBand: CommandRiskBand
  rationale: string
}

/**
 * Types for chat messages in the diagnostics interface
 */
export interface DiagnosticMessage {
  id: string
  role: "user" | "assistant" | "system"
  content: string
  timestamp: Date
  type?: "text" | "diagnostics" | "solution" | "status" | "error"
  diagnosticsData?: Record<string, any>
  solution?: {
    title: string
    description: string
    commands: string[]
    estimatedTime: string
    riskLevel: "low" | "medium" | "high"
    requiresRestart: boolean
    commandAssessments?: CommandAssessment[]
    riskTerms?: Record<CommandRiskBand, string>
  }
  execution?: {
    id: string
    status: "pending" | "running" | "success" | "error"
    output?: string
    errorMessage?: string
  }
}

interface ChatMessageProps {
  message: DiagnosticMessage
  onExecute?: (command: string) => void
  onApprove?: () => void
  onReject?: () => void
}

/**
 * Chat message component for displaying diagnostic messages, solutions, and status updates
 */
export function ChatMessage(props: ChatMessageProps) {
  const isUser = () => props.message.role === "user"
  const isAssistant = () => props.message.role === "assistant"
  const isSystem = () => props.message.role === "system"

  const messageType = () => props.message.type || "text"

  return (
    <div class={`chat-message ${props.message.role === "user" ? "message-user" : "message-assistant"}`}>
      <div class="message-header">
        <span class="message-role">
          <Show when={isUser()}>
            <span class="inline-flex items-center gap-1"><Icon name="bubble-5" size="small" /> You</span>
          </Show>
          <Show when={isAssistant()}>
            <span class="inline-flex items-center gap-1"><Icon name="models" size="small" /> ZapFix AI</span>
          </Show>
          <Show when={isSystem()}>
            <span class="inline-flex items-center gap-1"><Icon name="settings-gear" size="small" /> System</span>
          </Show>
        </span>
        <span class="message-time">{formatRelativeTime(props.message.timestamp)}</span>
      </div>

      <Show when={messageType() === "text"}>
        <div class="message-content text-content">{props.message.content}</div>
      </Show>

      <Show when={messageType() === "diagnostics"}>
        <DiagnosticsDisplay diagnostics={props.message.diagnosticsData} />
      </Show>

      <Show when={messageType() === "solution"}>
        <SolutionDisplay 
          solution={props.message.solution} 
          onExecute={props.onExecute}
          onApprove={props.onApprove}
          onReject={props.onReject}
        />
      </Show>

      <Show when={messageType() === "status"}>
        <StatusDisplay execution={props.message.execution} />
      </Show>

      <Show when={messageType() === "error"}>
        <div class="message-content error-content">
          <span class="error-icon"><Icon name="circle-x" size="small" /></span>
          {props.message.content}
        </div>
      </Show>
    </div>
  )
}

/**
 * Displays diagnostic results in a readable format
 */
function DiagnosticsDisplay(props: { diagnostics?: Record<string, any> }) {
  return (
    <div class="diagnostics-display">
      <div class="diagnostics-header inline-flex items-center gap-1">
        <Icon name="status" size="small" /> Diagnostic Results
      </div>
      <Show when={props.diagnostics} fallback={<div>No diagnostic data</div>}>
        <div class="diagnostics-content">
          {Object.entries(props.diagnostics || {}).map(([key, value]) => (
            <div class="diagnostic-item">
              <span class="diagnostic-key">{key}:</span>
              <span class="diagnostic-value">
                {typeof value === "object" ? JSON.stringify(value, null, 2) : String(value)}
              </span>
            </div>
          ))}
        </div>
      </Show>
    </div>
  )
}

/**
 * Displays solution recommendations with execution options
 */
function SolutionDisplay(props: {
  solution?: DiagnosticMessage["solution"]
  onExecute?: (command: string) => void
  onApprove?: () => void
  onReject?: () => void
}) {
  const assessments = () =>
    props.solution?.commandAssessments ??
    (props.solution?.commands ?? []).map((command) => ({
      command,
      riskBand: inferRiskBand(command),
      rationale: inferRiskRationale(command),
    }))

  const terms = () =>
    props.solution?.riskTerms ?? {
      green: "Green means low-risk and generally safe to run.",
      orange: "Orange means moderate risk and should be reviewed before execution.",
      red: "Red means high risk and can be harmful without backup/approval.",
    }

  return (
    <div class="solution-display">
      <div class="solution-header">
        <span class="solution-title inline-flex items-center gap-1">
          <Icon name="help" size="small" /> {props.solution?.title}
        </span>
        <span class={`risk-badge risk-${props.solution?.riskLevel || "medium"}`}>
          {props.solution?.riskLevel?.toUpperCase() || "MEDIUM"} Risk
        </span>
      </div>

      <div class="solution-description">{props.solution?.description}</div>

      <div class="solution-metadata">
        <span class="inline-flex items-center gap-1">
          <Icon name="status-active" size="small" /> Est. Time: {props.solution?.estimatedTime || "Unknown"}
        </span>
        <Show when={props.solution?.requiresRestart}>
          <span class="warning inline-flex items-center gap-1"><Icon name="warning" size="small" /> Requires restart</span>
        </Show>
      </div>

      <Show when={assessments().length > 0}>
        <div class="commands-section">
          <div class="commands-header">PowerShell Commands:</div>
          <div class="risk-legend">
            <span class="risk-chip chip-green">Green</span>
            <span>{terms().green}</span>
          </div>
          <div class="risk-legend">
            <span class="risk-chip chip-orange">Orange</span>
            <span>{terms().orange}</span>
          </div>
          <div class="risk-legend">
            <span class="risk-chip chip-red">Red</span>
            <span>{terms().red}</span>
          </div>
          <div class="commands-list">
            <For each={assessments()}>
              {(assessment, idx) => (
              <div class="command-item">
                <div class="command-number">{idx() + 1}</div>
                <div class="command-code">
                  <code>{assessment.command}</code>
                  <div class="command-risk-row">
                    <span class={`risk-chip chip-${assessment.riskBand}`}>{assessment.riskBand.toUpperCase()}</span>
                    <span class="command-rationale">{assessment.rationale}</span>
                  </div>
                </div>
              </div>
              )}
            </For>
          </div>
        </div>
      </Show>

      <div class="solution-actions">
        <button 
          class="btn btn-preview"
          onclick={() => props.onExecute?.(props.solution?.commands?.[0] || "")}
        >
          Preview
        </button>
        <button 
          class="btn btn-execute"
          onclick={() => props.onApprove?.()}
        >
          Execute Solution
        </button>
        <button 
          class="btn btn-decline"
          onclick={() => props.onReject?.()}
        >
          Ask for Alternatives
        </button>
      </div>
    </div>
  )
}

/**
 * Displays command execution status and results
 */
function StatusDisplay(props: { execution?: any }) {
  const statusIcon = () => {
    switch (props.execution?.status) {
      case "running":
        return "status-active" as const
      case "success":
        return "circle-check" as const
      case "error":
        return "circle-x" as const
      case "pending":
        return "status" as const
      default:
        return "help" as const
    }
  }

  const statusText = () => {
    switch (props.execution?.status) {
      case "running":
        return "Executing..."
      case "success":
        return "Completed Successfully"
      case "error":
        return "Execution Failed"
      case "pending":
        return "Pending Execution"
      default:
        return "Unknown Status"
    }
  }

  return (
    <div class={`execution-status status-${props.execution?.status || "pending"}`}>
      <div class="status-header">
        <span class="status-icon"><Icon name={statusIcon()} size="small" /></span>
        <span class="status-text">{statusText()}</span>
        <span class="execution-id">ID: {props.execution?.id?.slice(0, 8)}...</span>
      </div>

      <Show when={props.execution?.output}>
        <div class="status-output">
          <div class="output-header inline-flex items-center gap-1"><Icon name="bullet-list" size="small" /> Output:</div>
          <pre class="output-content">{props.execution?.output}</pre>
        </div>
      </Show>

      <Show when={props.execution?.errorMessage}>
        <div class="status-error">
          <div class="error-header inline-flex items-center gap-1"><Icon name="warning" size="small" /> Error:</div>
          <pre class="error-content">{props.execution?.errorMessage}</pre>
        </div>
      </Show>
    </div>
  )
}

function formatRelativeTime(timestamp: Date): string {
  const now = Date.now()
  const diffMs = now - timestamp.getTime()
  const minutes = Math.floor(diffMs / 60000)
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function inferRiskBand(command: string): CommandRiskBand {
  if (/format\s+[a-z]:|del\s+\/s\s+\/q|rd\s+\/s\s+\/q|reg\s+delete|bcdedit/i.test(command)) {
    return "red"
  }
  if (/set-service|stop-service|set-itemproperty|reg\s+add|netsh\s+advfirewall/i.test(command)) {
    return "orange"
  }
  return "green"
}

function inferRiskRationale(command: string): string {
  const band = inferRiskBand(command)
  if (band === "red") return "Potentially destructive or critical system mutation."
  if (band === "orange") return "Configuration-changing operation; review before executing."
  return "Low-impact command, generally diagnostic or scoped fix."
}

export default ChatMessage

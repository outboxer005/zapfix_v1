import { JSX } from "solid-js"
import { IconButton } from "@opencode-ai/ui/icon-button"
import { Tooltip } from "@opencode-ai/ui/tooltip"

export interface DiagnoseSidebarProps {
  placement?: "bottom" | "right"
  onDiagnoseClick?: () => void
}

/**
 * Diagnose button component for the sidebar
 */
export function DiagnoseSidebarButton(props: DiagnoseSidebarProps): JSX.Element {
  const placement = () => props.placement ?? "right"

  return (
    <Tooltip placement={placement()} value="Full System Diagnose - Comprehensive health check">
      <IconButton
        icon="settings-gear"
        variant="ghost"
        size="large"
        onClick={props.onDiagnoseClick}
        aria-label="Open full system diagnosis"
        title="Full System Diagnose"
        class="text-diagnostic-icon"
      />
    </Tooltip>
  )
}

/**
 * Diagnostic status indicator badge
 */
export function DiagnosticStatusBadge(props: {
  status: "healthy" | "warning" | "critical" | "checking"
  count?: number
}): JSX.Element {
  const statusConfig = {
    healthy: {
      color: "bg-green-600",
      text: "✓ Healthy",
    },
    warning: {
      color: "bg-yellow-600",
      text: "⚠ Warning",
    },
    critical: {
      color: "bg-red-600",
      text: "✕ Critical",
    },
    checking: {
      color: "bg-blue-600",
      text: "⟳ Checking",
    },
  }

  const config = statusConfig[props.status]

  return (
    <div class={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-white text-sm font-medium ${config.color}`}>
      <span>{config.text}</span>
      {props.count && props.count > 0 && <span class="text-xs opacity-90">({props.count})</span>}
    </div>
  )
}

/**
 * Chat Components Export Index
 * Consolidates all chat-related components for easy importing
 */

export { ChatMessage, type DiagnosticMessage } from "./chat-message"
export { ChatInput, type IssueDescription } from "./chat-input"
export { default as DiagnosticsPage } from "../../pages/diagnostics"

// Re-export styles (will be imported in components)
import "./chat-styles.css"

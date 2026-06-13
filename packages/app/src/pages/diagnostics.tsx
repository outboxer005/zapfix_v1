import {
  createSignal,
  onMount,
  Show,
  For,
  batch,
} from "solid-js"
import { createAutoScroll } from "@opencode-ai/ui/hooks"
import { Icon } from "@opencode-ai/ui/icon"
import { ChatInput, type IssueDescription } from "@/components/chat/chat-input"
import { ChatMessage, type CommandAssessment, type DiagnosticMessage } from "@/components/chat/chat-message"
import "@/components/chat/chat-styles.css"

/**
 * Main Diagnostics Page - PC Troubleshooting Chat Interface
 * Users describe PC issues, AI analyzes and provides solutions
 */
export default function DiagnosticsPage() {
  const [messages, setMessages] = createSignal<DiagnosticMessage[]>([])
  const [isAnalyzing, setIsAnalyzing] = createSignal(false)
  const [chatStatus, setChatStatus] = createSignal<"idle" | "analyzing" | "executing" | "completed">("idle")

  // Auto-scroll to latest messages
  const autoScroll = createAutoScroll({
    working: () => true,
    overflowAnchor: "dynamic",
  })

  onMount(() => {
    // Initialize with welcome message
    const welcomeMessage: DiagnosticMessage = {
      id: generateId(),
      role: "system",
      content:
        "Welcome to ZapFix - AI-Powered PC Troubleshooting\n\n" +
        "I can help you diagnose and fix common PC issues. Just describe the problem you're experiencing, " +
        "and I'll:\n\n" +
        "1. Gather diagnostic information from your system\n" +
        "2. Analyze the issue using AI\n" +
        "3. Provide targeted solutions\n" +
        "4. Help you safely execute fixes\n\n" +
        "Let's start by telling me what's wrong with your PC.",
      timestamp: new Date(),
      type: "text",
    }

    setMessages([welcomeMessage])
  })

  // Handle issue submission
  const handleIssueSubmit = async (issue: IssueDescription) => {
    batch(() => {
      setIsAnalyzing(true)
      setChatStatus("analyzing")

      // Add user message to chat
      const userMessage: DiagnosticMessage = {
        id: generateId(),
        role: "user",
        content: issue.description,
        timestamp: new Date(),
        type: "text",
      }

      setMessages([...messages(), userMessage])
    })

    try {
      // Step 1: Add analyzing status message
      addMessage({
        id: generateId(),
        role: "system",
        content: "Analyzing your issue and gathering system diagnostics...",
        timestamp: new Date(),
        type: "status",
        execution: {
          id: generateId(),
          status: "running",
        },
      })

      // Step 2: Gather diagnostics
      const diagnosticResult = await gatherDiagnostics(issue.category)

      addMessage({
        id: generateId(),
        role: "assistant",
        content: "Diagnostics gathered successfully",
        timestamp: new Date(),
        type: "diagnostics",
        diagnosticsData: diagnosticResult,
      })

      // Step 3: Send to ChatGPT for analysis
      addMessage({
        id: generateId(),
        role: "system",
        content: "Consulting ChatGPT for solution recommendations...",
        timestamp: new Date(),
        type: "status",
        execution: {
          id: generateId(),
          status: "running",
        },
      })

      const solution = await analyzeProblem(issue.description, diagnosticResult)

      // Step 4: Present solution
      addMessage({
        id: generateId(),
        role: "assistant",
        content: `Found ${solution.count} solution(s)`,
        timestamp: new Date(),
        type: "solution",
        solution: solution.recommended,
      })

      setChatStatus("completed")
    } catch (error) {
      addMessage({
        id: generateId(),
        role: "assistant",
        content: `Sorry, I encountered an error: ${error instanceof Error ? error.message : "Unknown error"}`,
        timestamp: new Date(),
        type: "error",
      })
      setChatStatus("idle")
    } finally {
      setIsAnalyzing(false)
    }
  }

  // Handle solution execution
  const handleExecuteSolution = async (command: string) => {
    batch(() => {
      setChatStatus("executing")

      addMessage({
        id: generateId(),
        role: "system",
        content: `Going to execute:\n\n${command}`,
        timestamp: new Date(),
        type: "status",
        execution: {
          id: generateId(),
          status: "pending",
        },
      })
    })

    try {
      const executionId = generateId()

      // Add execution started message
      addMessage({
        id: generateId(),
        role: "system",
        content: "Starting command execution...",
        timestamp: new Date(),
        type: "status",
        execution: {
          id: executionId,
          status: "running",
        },
      })

      const executionRisk = classifyCommandRisk(command)

      // Execute the command
      const result = await executeCommand(command)

      // Add execution result
      addMessage({
        id: generateId(),
        role: "system",
        content: result.success ? "Command executed successfully" : "Command failed",
        timestamp: new Date(),
        type: "status",
        execution: {
          id: executionId,
          status: result.success ? "success" : "error",
          output: `Risk band: ${executionRisk.toUpperCase()}\n${result.output}`,
          errorMessage: result.error,
        },
      })

      if (result.success) {
        // Add follow-up message
        addMessage({
          id: generateId(),
          role: "assistant",
          content:
            "Solution executed successfully.\n\n" +
            "Your issue should now be resolved. If you still experience problems, " +
            "feel free to describe them and I can provide additional solutions.",
          timestamp: new Date(),
          type: "text",
        })
      }

      setChatStatus("idle")
    } catch (error) {
      addMessage({
        id: generateId(),
        role: "assistant",
        content: `Execution failed: ${error instanceof Error ? error.message : "Unknown error"}`,
        timestamp: new Date(),
        type: "error",
      })
      setChatStatus("idle")
    }
  }

  const handleExecuteApprove = async () => {
    // Find the last solution message and execute it
    // This is a simplified version
    const lastSolution = messages()
      .filter((m) => m.type === "solution")
      .slice(-1)[0]

    if (lastSolution?.solution?.commands?.[0]) {
      await handleExecuteSolution(lastSolution.solution.commands[0])
    }
  }

  const handleExecuteReject = () => {
    addMessage({
      id: generateId(),
      role: "system",
      content: "Let me find alternative solutions for you...",
      timestamp: new Date(),
      type: "text",
    })

    // In production, would fetch alternatives
  }

  // Helper functions
  const addMessage = (message: DiagnosticMessage) => {
    setMessages([...messages(), message])
    queueMicrotask(() => autoScroll.forceScrollToBottom())
  }

  const gatherDiagnostics = async (category?: string) => {
    // Simulate gathering diagnostics
    // In production, would call pc-diagnostics tool
    await new Promise((resolve) => setTimeout(resolve, 2000))

    return {
      system: {
        os: "Windows 11 Pro",
        build: "23H2",
        memory: "16 GB (12 GB used)",
        cpu: "Intel i7-13700K",
        disk: "512 GB (185 GB free)",
      },
      performance: {
        cpuUsage: "45%",
        memoryUsage: "75%",
        diskUsage: "64%",
      },
      recentErrors: [
        "Disk space low warning",
        "High memory usage detected",
      ],
    }
  }

  const analyzeProblem = async (_description: string, _diagnostics: Record<string, any>) => {
    // Simulate ChatGPT analysis
    // In production, would call chatgpt-resolver tool
    await new Promise((resolve) => setTimeout(resolve, 3000))

    const commands = [
      "cleanmgr /autoclean",
      "Remove-Item -Path $env:TEMP -Recurse -Force",
      "Optimize-Volume -DriveLetter C -Defrag",
    ]
    const commandAssessments: CommandAssessment[] = commands.map((command) => ({
      command,
      riskBand: classifyCommandRisk(command),
      rationale: classifyCommandReason(command),
    }))

    return {
      count: 2,
      recommended: {
        title: "Clear Disk Space and Optimize Performance",
        description:
          "Your system has low free disk space (185 GB used out of 512 GB). This is likely causing performance issues.",
        commands,
        commandAssessments,
        riskTerms: {
          green: "Low-risk and usually safe. Mostly diagnostics or bounded cleanup.",
          orange: "Moderate-risk. Changes settings/services and needs review.",
          red: "High-risk. Can be harmful or destructive without backup and approval.",
        },
        estimatedTime: "5-15 minutes",
        riskLevel: "low" as const,
        requiresRestart: false,
      },
    }
  }

  const executeCommand = async (command: string) => {
    // Simulate command execution
    // In production, would call execute-solution tool via Tauri
    await new Promise((resolve) => setTimeout(resolve, 5000))

    return {
      success: true,
      output: "Command executed successfully. Disk space freed: 52.3 GB",
      error: undefined,
    }
  }

  return (
    <div class="diagnostics-page">
      {/* Header */}
      <div class="diagnostics-header">
        <div class="header-content">
          <h1 class="inline-flex items-center gap-2"><Icon name="settings-gear" size="medium" /> ZapFix - PC Troubleshooting Assistant</h1>
          <p>Describe your PC issue and let AI help diagnose and fix it</p>
        </div>
        <div class="header-status">
          <span class={`status-badge status-${chatStatus()}`}>
            {chatStatus() === "idle" && "Ready"}
            {chatStatus() === "analyzing" && "Analyzing..."}
            {chatStatus() === "executing" && "Executing..."}
            {chatStatus() === "completed" && "Complete"}
          </span>
        </div>
      </div>

      {/* Messages Container */}
      <div
        class="diagnostics-messages"
        ref={(el) => {
          autoScroll.scrollRef(el)
        }}
        onScroll={autoScroll.handleScroll}
        onPointerDown={autoScroll.handleInteraction}
        onWheel={autoScroll.handleInteraction}
      >
        <div
          ref={(el) => {
            autoScroll.contentRef(el)
          }}
        >
        <For each={messages()}>
          {(message) => (
            <ChatMessage
              message={message}
              onExecute={handleExecuteSolution}
              onApprove={handleExecuteApprove}
              onReject={handleExecuteReject}
            />
          )}
        </For>

        <Show when={isAnalyzing()}>
          <div class="thinking-indicator">
            <div class="spinner"></div>
            <span>ZapFix is analyzing...</span>
          </div>
        </Show>
        </div>
      </div>

      {/* Input Area */}
      <div class="diagnostics-input-area">
        <ChatInput onSubmit={handleIssueSubmit} isLoading={isAnalyzing()} />
      </div>

      {/* Footer Info */}
      <div class="diagnostics-footer">
        <span class="footer-info">
          <span class="inline-flex items-center gap-1">
            <Icon name="help" size="small" /> Always review solutions before executing them. Safe execution is our priority.
          </span>
        </span>
      </div>
    </div>
  )
}

// ============================================================================
// Helper Functions
// ============================================================================

function generateId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

function classifyCommandRisk(command: string): "green" | "orange" | "red" {
  if (/format\s+[a-z]:|del\s+\/s\s+\/q|rd\s+\/s\s+\/q|reg\s+delete|bcdedit/i.test(command)) {
    return "red"
  }
  if (/set-service|stop-service|set-itemproperty|reg\s+add|netsh\s+advfirewall|remove-item\s+-path/i.test(command)) {
    return "orange"
  }
  return "green"
}

function classifyCommandReason(command: string): string {
  const band = classifyCommandRisk(command)
  if (band === "red") return "High-impact command that may alter critical system state or data."
  if (band === "orange") return "Medium-impact command that modifies configuration or deletes scoped files."
  return "Low-impact command focused on diagnostics or safe optimization."
}

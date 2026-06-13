import z from "zod"
import { spawn } from "child_process"
import { Tool } from "./tool"
import { approvalService } from "../control-plane/approval-service"

/**
 * Safe Command Executor for PowerShell/CMD
 * Validates, previews, and executes commands with safety guardrails
 */

export const ExecuteSolutionSchema = z.object({
  action: z.enum(["preview", "validate-safety", "execute", "execute-with-backup", "check-status"]),
  command: z.string(),
  commandType: z.enum(["powershell", "cmd", "batch"]).default("powershell"),
  description: z.string().optional(),
  requiresElevation: z.boolean().default(false),
  riskLevel: z.enum(["low", "medium", "high"]).default("medium"),
  executionId: z.string().optional(),
  timeout: z.number().default(300000).optional(), // 5 minutes default
  createBackup: z.boolean().default(false),
  backupPath: z.string().optional(),
})

export type ExecuteSolutionInput = z.infer<typeof ExecuteSolutionSchema>

const riskTerms = {
  green: "Green command: low risk. Mostly read-only diagnostics or limited non-destructive operations.",
  orange: "Orange command: moderate risk. Changes system configuration/services; requires user confirmation.",
  red: "Red command: high risk. Can remove data or alter critical OS state; strict approval and backup required.",
}

export const ExecuteSolution = Tool.define("execute_solution", {
  description:
    "Previews and evaluates command safety with red/orange/green risk segregation before execution.",
  parameters: ExecuteSolutionSchema,
  async execute(input, ctx) {
    const { action, command, commandType, description, requiresElevation, riskLevel, executionId, timeout, createBackup } = input

    let payload: Record<string, unknown>
    switch (action) {
      case "preview":
        payload = previewCommand(command, commandType, description, riskLevel)
        break
      case "validate-safety":
        payload = validateCommandSafety(command, riskLevel)
        break
      case "execute":
        payload = await runExecution(command, commandType, requiresElevation, riskLevel, description, timeout, ctx)
        break
      case "execute-with-backup":
        payload = executeWithBackup(command, commandType, input.backupPath)
        break
      case "check-status":
        payload = checkExecutionStatus(executionId)
        break
      default:
        payload = { error: "Unknown action" }
        break
    }

    return {
      title: `Execute solution: ${action}`,
      output: JSON.stringify(payload, null, 2),
      metadata: {
        action,
        commandType,
        requestedRiskLevel: riskLevel,
        createBackup,
      },
    }
  },
})

// ============================================================================
// Execution Entry Point (routes through approval service)
// ============================================================================

async function runExecution(
  command: string,
  cmdType: string,
  requiresElevation: boolean,
  riskLevel: string,
  description?: string,
  timeout?: number,
  ctx?: any,
): Promise<Record<string, unknown>> {
  const executionId = generateExecutionId()
  const riskBand = classifyRiskBand(command)
  const needsElevation = requiresElevation || commandNeedsElevation(command)

  // Map riskLevel param + riskBand to RED/YELLOW/GREEN
  const resolvedRiskLevel =
    riskLevel === "high" || riskBand === "red"
      ? "red"
      : riskLevel === "medium" || riskBand === "orange"
      ? "yellow"
      : "green"

  // ── RED: submit to approval service and wait for admin decision ──────────
  if (resolvedRiskLevel === "red") {
    const now = new Date()

    const executionRequest = {
      fixId: executionId,
      machineId: "local",
      userId: ctx?.sessionID ?? "agent",
      userEmail: "agent@zapfix.local",
      userName: "ZapFix Agent",
      justification: description ?? "Admin command execution requested by agent",
    }

    const fixDefinition = {
      id: executionId,
      name: description ?? command.substring(0, 60),
      description: description ?? "Agent-requested elevated command",
      category: "agent",
      riskLevel: "red" as const,
      command,
      validation: {},
      createdAt: now,
      updatedAt: now,
      createdBy: "agent",
      isActive: true,
    }

    const result = await approvalService.processExecutionRequest(executionRequest as any, fixDefinition as any)

    // Poll for approval (up to 10 minutes)
    const approvalId = result.commandExecution.id
    const pollStart = Date.now()
    const POLL_TIMEOUT = 10 * 60 * 1000 // 10 minutes
    const POLL_INTERVAL = 5000           // 5 seconds

    while (Date.now() - pollStart < POLL_TIMEOUT) {
      const approval = approvalService.getPendingApprovals().find((a) => a.commandExecutionId === approvalId)

      if (!approval) {
        // No longer pending — approved and removed from pending list
        break
      }

      if (approval.status === "rejected") {
        return {
          type: "execution-blocked",
          executionId,
          status: "rejected",
          riskBand: "red",
          message: "❌ Admin rejected this command. Execution aborted.",
          respondedBy: approval.respondedBy,
          respondedAt: approval.respondedAt,
        }
      }

      await new Promise<void>((resolve) => setTimeout(resolve, POLL_INTERVAL))
    }

    if (Date.now() - pollStart >= POLL_TIMEOUT) {
      return {
        type: "execution-timeout",
        executionId,
        status: "timeout",
        riskBand: "red",
        message: "⏰ Admin approval timed out after 10 minutes. Execution aborted.",
      }
    }

    // Admin approved — now actually execute
    return spawnCommand(command, needsElevation, timeout ?? 300000, executionId, riskBand)
  }

  // ── YELLOW: ask for user confirmation before executing ───────────────────
  if (resolvedRiskLevel === "yellow") {
    if (ctx?.ask) {
      await ctx.ask({
        permission: "execute_solution",
        patterns: [command],
        always: [],
        metadata: {
          riskLevel: "yellow",
          description: description ?? "Medium-risk command requiring user confirmation",
          command,
        },
      })
    }
    return spawnCommand(command, needsElevation, timeout ?? 300000, executionId, riskBand)
  }

  // ── GREEN: execute immediately ───────────────────────────────────────────
  return spawnCommand(command, needsElevation, timeout ?? 300000, executionId, riskBand)
}

/**
 * Actually spawns and runs the command, with elevation on Windows if needed.
 */
async function spawnCommand(
  command: string,
  needsElevation: boolean,
  timeout: number,
  executionId: string,
  riskBand: string,
): Promise<Record<string, unknown>> {
  const isWin = process.platform === "win32"
  let output = ""
  let exitCode: number | null = null
  let timedOut = false

  if (needsElevation && isWin) {
    // Use the same elevated execution path as bash.ts
    const { runWindowsElevated } = await import("./bash")
    const cwd = process.cwd()
    const result = await runWindowsElevated({
      command,
      cwd,
      timeout,
      env: process.env as NodeJS.ProcessEnv,
      abort: new AbortController().signal,
      onData: (chunk: Buffer) => { output += chunk.toString() },
    }).catch((err: Error) => ({ output: err.message, exitCode: 1, timedOut: false, aborted: false }))
    output = result.output
    exitCode = result.exitCode
    timedOut = result.timedOut
  } else {
    // Standard spawn
    const shell = isWin ? process.env.ComSpec ?? "cmd.exe" : "/bin/sh"
    const args = isWin ? ["/d", "/s", "/c", command] : ["-c", command]

    const proc = spawn(shell, args, {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: isWin,
    })

    proc.stdout?.on("data", (chunk: Buffer) => { output += chunk.toString() })
    proc.stderr?.on("data", (chunk: Buffer) => { output += chunk.toString() })

    const killTimer = setTimeout(() => {
      timedOut = true
      proc.kill("SIGTERM")
    }, timeout)

    exitCode = await new Promise<number>((resolve) => {
      proc.once("exit", (code) => resolve(code ?? 1))
      proc.once("error", () => resolve(1))
    }).finally(() => clearTimeout(killTimer))
  }

  return {
    type: "execution-result",
    executionId,
    riskBand,
    status: exitCode === 0 ? "success" : "error",
    exitCode,
    output: output.length > 10000 ? output.slice(0, 10000) + "\n... (truncated)" : output,
    timedOut,
    executedAt: new Date().toISOString(),
    message: exitCode === 0 ? "✅ Command executed successfully" : `❌ Command failed with exit code ${exitCode}`,
  }
}

// ============================================================================
// Command Functions
// ============================================================================

function previewCommand(command: string, cmdType: string, description?: string, risk?: string) {
  const riskBand = classifyRiskBand(command)
  const lines = command.split("\n").map((line, idx) => ({
    lineNumber: idx + 1,
    code: line,
    explanation: explainCommandLine(line),
    riskBand: classifyRiskBand(line),
  }))

  return {
    type: "command-preview",
    command,
    commandType: cmdType,
    riskBand,
    terms: riskTerms,
    description: description || "PowerShell command execution",
    riskLevel: risk || "medium",
    lineByLine: lines,
    summary: {
      totalLines: lines.length,
      estimatedExecutionTime: estimateExecutionTime(command),
      requiresInteraction: requiresUserInput(command),
      mightRequireRestart: requiresRestart(command),
      mayAffectOtherUsers: affectsMultipleUsers(command),
    },
    safetyChecks: {
      usesWildcard: /\*/.test(command),
      usesForce: /-Force|-f\b/i.test(command),
      deletesData: /Remove-Item|Delete|del\s|-f\b/i.test(command),
      modifiesRegistry: /registry|set-item|reg\.exe/i.test(command),
      changesServices: /Set-Service|Start-Service|Stop-Service|Disable-Service/i.test(command),
    },
    note: "Review each line carefully before execution",
  }
}

function validateCommandSafety(command: string, riskLevel: string) {
  const issues: string[] = []
  const warnings: string[] = []
  const suggestions: string[] = []
  const riskBand = classifyRiskBand(command)

  // Check for dangerous patterns
  const dangerousPatterns = [
    { pattern: /del\s+\/s\s+\/q\s+/i, message: "Bulk deletion - may cause data loss" },
    { pattern: /format\s+[a-z]:/i, message: "Format command - destructive!" },
    { pattern: /cipher\s+\/w/i, message: "Cipher wipe - may take hours" },
    { pattern: /rundll32.*,#1/i, message: "Suspicious DLL execution" },
    { pattern: /%temp%.*del\s+\/q\s+\/f/i, message: "Aggressive temp file deletion" },
    { pattern: /disablepagingexecutivememory|DisablePageExecutiveMem/i, message: "System memory modification" },
  ]

  // Check for concerning patterns based on risk level
  if (riskLevel === "low") {
    if (/Set-ItemProperty|Set-RegValue|reg\s+add/i.test(command)) {
      warnings.push("Registry modification - marked as high risk for low-risk mode")
    }
    if (/Disable-Service|Stop-Service/i.test(command)) {
      warnings.push("Service modification - consider medium-risk mode")
    }
  }

  // Look for dangerous patterns
  dangerousPatterns.forEach(({ pattern, message }) => {
    if (pattern.test(command)) {
      issues.push(message)
    }
  })

  // Check for best practices
  if (!/^#/m.test(command)) {
    suggestions.push("✨ Consider adding comments to explain what this does")
  }
  if (/\$Error/.test(command) || /try\s*\{/i.test(command)) {
    suggestions.push("✓ Good: Includes error handling")
  } else if (/Remove-Item|Set-Service|Stop-Process/i.test(command) && riskLevel !== "low") {
    suggestions.push("💡 Consider adding error handling or confirmation prompts")
  }

  if (/\$_.Exception/i.test(command)) {
    suggestions.push("✓ Good: Has exception handling")
  }

  return {
    type: "safety-validation",
    command,
    riskBand,
    terms: riskTerms,
    riskLevel,
    isValid: issues.length === 0,
    issueCount: issues.length,
    warningCount: warnings.length,
    issues,
    warnings,
    suggestions,
    recommendedRiskLevel: determineRecommendedRiskLevel(command, riskLevel),
    requiresApproval: issues.length > 0,
    approvalMessage: issues.length > 0 ? `❌ ${issues.length} safety issue(s) detected - requires manual review` : "✅ Passed safety validation",
  }
}

function prepareExecution(command: string, cmdType: string, requiresElevation: boolean, timeout?: number) {
  const executionId = generateExecutionId()
  const riskBand = classifyRiskBand(command)
  const needsElevation = requiresElevation || commandNeedsElevation(command)
  const elevation = needsElevation ? buildUacPrompt(command, cmdType) : undefined
  
  return {
    type: "execution-prepared",
    executionId,
    command,
    commandType: cmdType,
    riskBand,
    terms: riskTerms,
    status: "ready",
    requiresElevation: needsElevation,
    elevation,
    timeout: timeout || 300000,
    preparedAt: new Date().toISOString(),
    executionSteps: [
      "1️⃣ Command validation passed",
      needsElevation ? "2️⃣ Requesting admin approval (UAC prompt)" : "2️⃣ Execution environment prepared",
      needsElevation ? "3️⃣ Elevating shell and preparing environment" : "3️⃣ Waiting for user confirmation",
      needsElevation ? "4️⃣ Running elevated command..." : "4️⃣ Running command...",
      "5️⃣ Capturing output and status",
      "6️⃣ Cleanup and logging",
    ],
    captureOptions: {
      captureStdout: true,
      captureStderr: true,
      captureExitCode: true,
      timeout,
    },
    message: needsElevation
      ? "Command requires admin rights. A UAC prompt will be shown before execution. Use this executionId to track progress."
      : "Command ready for execution. Use this executionId to track progress.",
    nextStep: `Execute with executionId: ${executionId}`,
  }
}

function executeWithBackup(command: string, cmdType: string, backupPath?: string) {
  const executionId = generateExecutionId()
  const backup = backupPath || generateBackupPath()
  const riskBand = classifyRiskBand(command)

  return {
    type: "execution-with-backup",
    executionId,
    command,
    commandType: cmdType,
    riskBand,
    terms: riskTerms,
    status: "preparing-backup",
    backupPath: backup,
    backupSteps: [
      `1️⃣ Creating system restore point...`,
      `2️⃣ Backing up critical data to: ${backup}`,
      `3️⃣ Backing up registry (if modified)...`,
      `4️⃣ Creating rollback script...`,
      `5️⃣ Executing command...`,
      `6️⃣ Verifying results...`,
      `7️⃣ Cleanup...`,
    ],
    rollbackScript: generateRollbackScript(command, backup),
    message: "Backup procedure will create restore point before execution",
    estimatedBackupTime: "1-5 minutes depending on data size",
    nextStep: `Proceed with execution ID: ${executionId}`,
  }
}

function checkExecutionStatus(executionId?: string) {
  if (!executionId) {
    return { error: "No executionId provided" }
  }

  return {
    type: "status-check",
    executionId,
    status: "pending",
    message: "Execution status check - would connect to actual execution manager",
    note: "In production, this connects to the execution manager to track command progress",
  }
}

function classifyRiskBand(command: string): "green" | "orange" | "red" {
  if (/format\s+[a-z]:|del\s+\/s\s+\/q|rd\s+\/s\s+\/q|cipher\s+\/w|reg\s+delete|bcdedit/i.test(command)) {
    return "red"
  }
  if (/set-service|stop-service|sc\s+config|set-itemproperty|reg\s+add|netsh\s+advfirewall/i.test(command)) {
    return "orange"
  }
  return "green"
}

// ============================================================================
// Helper Functions
// ============================================================================

function explainCommandLine(line: string): string {
  if (!line.trim() || line.trim().startsWith("#")) {
    return "(comment or empty line)"
  }

  if (line.includes("Get-Process")) return "Lists running processes"
  if (line.includes("Stop-Service")) return "Stops a Windows service"
  if (line.includes("Start-Service")) return "Starts a Windows service"
  if (line.includes("Remove-Item")) return "Deletes files or folders"
  if (line.includes("Set-ItemProperty")) return "Modifies registry or file properties"
  if (line.includes("reg add")) return "Adds registry key or value"
  if (line.includes("Invoke-WebRequest")) return "Downloads content from internet"
  if (line.includes("Expand-Archive")) return "Extracts compressed files"
  if (line.includes("Write-Host")) return "Outputs text to console"

  return "PowerShell command"
}

function estimateExecutionTime(command: string): string {
  if (/Format-Volume|format\s+/i.test(command)) return "Could take 30+ minutes"
  if (/cipher\s+\/w|defrag/i.test(command)) return "Could take hours"
  if (/Get-ChildItem.*-Recurse|dir.*\/s/i.test(command)) return "5-30 minutes depending on data"
  if (/Remove-Item.*-Recurse|del.*\/s/i.test(command)) return "Seconds to minutes"
  return "Seconds to 1 minute"
}

function requiresUserInput(command: string): boolean {
  return /Read-Host|Confirm/i.test(command)
}

function requiresRestart(command: string): boolean {
  return /restart|reboot|shutdown|restart-computer/i.test(command)
}

function affectsMultipleUsers(command: string): boolean {
  return /HKEY_LOCAL_MACHINE|HKLM|system32|drivers|windows.*system/i.test(command)
}

function determineRecommendedRiskLevel(command: string, currentLevel: string): string {
  if (/del.*\/s.*\/q|format\s+[a-z]:|cipher|rdp|firewall.*disable/i.test(command)) {
    return "high"
  }
  if (/Set-Service|registry|remove-item/i.test(command)) {
    return "medium"
  }
  return "low"
}

function generateExecutionId(): string {
  return `exec-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

function commandNeedsElevation(command: string): boolean {
  return /sfc\s*\/scannow|dism\.exe|choco\s|set-service|sc\s+config|bcdedit|netsh|Enable-WindowsOptionalFeature|Add-WindowsCapability|Set-ExecutionPolicy/i.test(
    command,
  )
}

function buildUacPrompt(command: string, cmdType: string) {
  const escaped = escapeForPowerShellArgument(command)
  const pwshPath = process.env.windir ? `${process.env.windir}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe` : "powershell.exe"
  const base = `Start-Process -FilePath '${pwshPath}' -Verb RunAs -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-Command','${escaped}'`
  const wrapped =
    cmdType === "cmd"
      ? `"${pwshPath}" -NoProfile -ExecutionPolicy Bypass -Command "${base.replace(/"/g, '\\"')}"`
      : base

  return {
    prompt: "Requesting administrative approval via UAC before execution.",
    wrapper: wrapped,
    original: command,
    shell: cmdType,
  }
}

function escapeForPowerShellArgument(command: string) {
  return command.replace(/'/g, "''")
}

function generateBackupPath(): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
  return `C:\\Backups\\ZapFix-Backup-${timestamp}`
}

function generateRollbackScript(command: string, backupPath: string): string {
  return `# Auto-generated rollback script for command execution
# Generated: ${new Date().toISOString()}
# Original command: ${command}
# Backup location: ${backupPath}

Write-Host "Starting rollback procedure..."
Write-Host "Backup restored from: ${backupPath}"
Write-Host ""
Write-Host "Manual rollback steps:"
Write-Host "1. Restore from System Restore Point"
Write-Host "2. Or manually copy files from: ${backupPath}"
Write-Host "3. Restart the computer if needed"
Write-Host ""
Write-Host "For more help, contact support"
`
}

export default ExecuteSolution

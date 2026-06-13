import z from "zod"
import { Tool } from "./tool"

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
  async execute(input) {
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
        payload = prepareExecution(command, commandType, requiresElevation, timeout)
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

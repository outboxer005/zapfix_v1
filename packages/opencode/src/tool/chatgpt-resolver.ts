import z from "zod"
import { Tool } from "./tool"

/**
 * ChatGPT-powered PC Issue Analyzer and Resolver
 * Analyzes diagnostics and generates solutions using OpenAI API
 */

export const ChatGPTResolverSchema = z.object({
  action: z.enum([
    "analyze-issue",
    "generate-solution",
    "validate-command",
    "explain-solution",
    "get-alternatives",
  ]),
  issueDescription: z.string().optional(),
  diagnosticData: z.record(z.string(), z.unknown()).optional(),
  suggestedCommand: z.string().optional(),
  conversationHistory: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string(),
  })).optional(),
  riskLevel: z.enum(["low", "medium", "high"]).default("medium").optional(),
})

export type ChatGPTResolverInput = z.infer<typeof ChatGPTResolverSchema>

export const ChatGPTResolver = Tool.define("chatgpt_resolver", {
  description:
    "Plans ChatGPT issue analysis prompts and validates command safety with explicit red/orange/green risk bands.",
  parameters: ChatGPTResolverSchema,
  async execute(input) {
    const { action, issueDescription, diagnosticData, suggestedCommand, conversationHistory, riskLevel } = input

    let payload: Record<string, unknown>
    switch (action) {
      case "analyze-issue":
        payload = await analyzeIssue(issueDescription, diagnosticData, conversationHistory)
        break
      case "generate-solution":
        payload = await generateSolution(issueDescription, diagnosticData, riskLevel ?? "medium", conversationHistory)
        break
      case "validate-command":
        payload = await validateCommand(suggestedCommand, riskLevel ?? "medium")
        break
      case "explain-solution":
        payload = await explainSolution(suggestedCommand, conversationHistory)
        break
      case "get-alternatives":
        payload = await getAlternatives(issueDescription, diagnosticData, conversationHistory)
        break
      default:
        payload = { error: "Unknown action" }
        break
    }

    return {
      title: `ChatGPT resolver: ${action}`,
      output: JSON.stringify(payload, null, 2),
      metadata: {
        action,
        riskLevel: riskLevel ?? "medium",
        hasIssueDescription: Boolean(issueDescription),
        hasDiagnosticData: Boolean(diagnosticData),
      },
    }
  },
})

// ============================================================================
// AI Analysis Functions
// ============================================================================

async function analyzeIssue(
  issue?: string,
  diagnostics?: Record<string, any>,
  history?: Array<{ role: string; content: string }>
) {
  return {
    type: "analysis",
    status: "pending",
    description: "Analyzing PC issue...",
    systemPrompt: buildSystemPrompt(),
    userMessage: buildAnalysisPrompt(issue, diagnostics),
    conversationContext: history || [],
    expectedOutput: {
      issueCategory: "string (e.g., 'performance', 'network', 'storage', 'security')",
      severity: "string (low|medium|high|critical)",
      rootCauses: ["list of potential root causes"],
      implications: "string describing impact if not fixed",
      urgency: "string (routine|important|urgent|critical)",
    },
    note: "Sends issue description and diagnostics to ChatGPT for analysis",
  }
}

async function generateSolution(
  issue?: string,
  diagnostics?: Record<string, any>,
  riskLevel: "low" | "medium" | "high" = "medium",
  history?: Array<{ role: string; content: string }>
) {
  return {
    type: "solution-generation",
    status: "pending",
    description: "Generating targeted solutions...",
    systemPrompt: buildSystemPrompt(),
    userMessage: buildSolutionPrompt(issue, diagnostics, riskLevel),
    conversationContext: history || [],
    riskLevel,
    expectedOutput: {
      solutions: [{
        title: "string",
        description: "string",
        steps: ["step 1", "step 2", "..."],
        commands: ["PowerShell commands"],
        estimatedTime: "string (e.g., '5-10 minutes')",
        riskLevel: "low|medium|high",
        backupNeeded: "boolean",
        requiresRestart: "boolean",
      }],
      recommended: "index of recommended solution",
      successRate: "percentage estimate",
    },
    note: "Generates PowerShell-based solutions tailored to the issue",
  }
}

async function validateCommand(command?: string, riskLevel: "low" | "medium" | "high" = "medium") {
  if (!command) {
    return { error: "No command provided for validation" }
  }

  // Basic command validation patterns
  const dangerousPatterns = [
    /format\s/i,
    /del\s+\/s\s+\/q/i,
    /rd\s+\/s\s+\/q/i,
    /cipher\s+\/w/i,
    /cipher\s+\/h/i,
    /rm\s+-rf\s+\//i,
    /dd\s+if=|of=/i,
  ]

  const isSuspicious = dangerousPatterns.some((pattern) => pattern.test(command))
  const riskBand = classifyRiskBand(command)
  const terms = {
    green: "Low-risk command. Read-only or limited-scope actions with minimal system impact.",
    orange: "Moderate-risk command. Can change configuration/services; review before execution.",
    red: "High-risk command. Can remove data or alter critical system state; require explicit approval.",
  }

  return {
    type: "validation",
    command,
    isValid: !isSuspicious,
    riskBand,
    terms,
    riskAssessment: {
      estimatedRisk: isSuspicious ? "high" : riskLevel,
      destructive: isSuspicious,
      requiresElevation: /admin|sudo|elevation/i.test(command),
      requiresRestart: /restart|reboot|shutdown/i.test(command),
      userDataAtRisk: /documents|pictures|downloads|appdata|user/i.test(command),
    },
    warnings: isSuspicious ? ["⚠️ Command contains potentially destructive operations"] : [],
    recommendations: buildRecommendations(command),
    systemPrompt: buildSystemPrompt(),
    validationPrompt: buildValidationPrompt(command),
    note: "AI validation checks command safety and compatibility",
  }
}

async function explainSolution(command?: string, history?: Array<{ role: string; content: string }>) {
  if (!command) {
    return { error: "No command provided for explanation" }
  }

  return {
    type: "explanation",
    command,
    status: "pending",
    systemPrompt: buildSystemPrompt(),
    userMessage: `Explain this PowerShell command in simple terms, what it does, and any potential side effects:\n\n${command}`,
    conversationContext: history || [],
    expectedOutput: {
      simpleSummary: "one-line explanation",
      detailedExplanation: "paragraph explaining the command",
      whatItDoes: ["list of actions"],
      sideEffects: ["potential consequences"],
      roleBackInstructions: "how to undo if needed",
    },
    note: "Generates user-friendly explanation of PowerShell commands",
  }
}

async function getAlternatives(
  issue?: string,
  diagnostics?: Record<string, any>,
  history?: Array<{ role: string; content: string }>
) {
  return {
    type: "alternatives",
    status: "pending",
    description: "Generating alternative solutions...",
    systemPrompt: buildSystemPrompt(),
    userMessage: buildAlternativesPrompt(issue, diagnostics),
    conversationContext: history || [],
    expectedOutput: {
      alternatives: [{
        approach: "string",
        description: "string",
        pros: ["pros"],
        cons: ["cons"],
        complexity: "easy|medium|hard",
        estimatedTime: "string",
      }],
      comparison: "table comparing all approaches",
    },
    note: "Provides multiple solution approaches for user selection",
  }
}

// ============================================================================
// Prompt Builders
// ============================================================================

function buildSystemPrompt(): string {
  return `You are an expert Windows systems administrator and PC troubleshooting specialist. Your role is to help diagnose and resolve PC issues.

KEY GUIDELINES:
1. Always prioritize user data safety and system stability
2. Suggest safe, non-destructive solutions first
3. Provide PowerShell commands that are clear and well-commented
4. Warn about commands that could cause data loss or system instability
5. Suggest backups before running risky operations
6. Provide step-by-step instructions for complex procedures
7. Explain what each command does and why it's needed
8. Consider the user's technical skill level
9. Always mention if a restart is needed
10. Suggest easiest and safest solution first, then alternatives

RESPONSE FORMAT:
- Be concise but thorough
- Use clear formatting with headers and bullet points
- Include estimated time to complete
- Rate the risk level (Low/Medium/High)
- Provide PowerShell commands where applicable
`
}

function buildAnalysisPrompt(issue?: string, diagnostics?: Record<string, any>): string {
  const diagSummary = diagnostics ? JSON.stringify(diagnostics, null, 2) : "No diagnostics provided"
  
  return `User reported issue: "${issue || 'Unknown issue'}"

Diagnostic data collected:
${diagSummary}

Please analyze this issue and:
1. Categorize the type of problem
2. Rate the severity (low/medium/high/critical)
3. List potential root causes
4. Assess the urgency
5. Explain the potential impact if left unfixed`
}

function buildSolutionPrompt(
  issue?: string,
  diagnostics?: Record<string, any>,
  riskLevel: string = "medium"
): string {
  const diagSummary = diagnostics ? JSON.stringify(diagnostics, null, 2) : "No diagnostics provided"
  
  return `User's PC issue: "${issue || 'Unknown issue'}"

Diagnostic data:
${diagSummary}

Risk tolerance: ${riskLevel}

Please provide:
1. 2-3 targeted solutions appropriate for the risk level
2. For each solution:
   - Clear description of what it does
   - Step-by-step instructions
   - PowerShell commands (if applicable)
   - Estimated time to complete
   - Whether a backup is needed
   - Whether a restart is needed
3. Mark the recommended solution
4. Estimate success rate`
}

function buildValidationPrompt(command: string): string {
  return `Validate this PowerShell command for safety and effectiveness:

${command}

Check for:
1. Is this command safe to run?
2. Could it cause data loss?
3. Does it require admin elevation?
4. Will it need a system restart?
5. Are there any warnings or side effects?
6. Did the user likely intend this command?
7. Are there safer alternatives?`
}

function buildAlternativesPrompt(issue?: string, diagnostics?: Record<string, any>): string {
  const diagSummary = diagnostics ? JSON.stringify(diagnostics, null, 2) : "No diagnostics provided"
  
  return `For this issue: "${issue || 'Unknown issue'}"

Diagnostic data:
${diagSummary}

Please provide:
1. 2-3 alternative solution approaches
2. For each:
   - Describe the approach
   - What are the pros and cons
   - Complexity level (easy/medium/hard)
   - Estimated time
   - When to use this approach over others
3. Create a comparison table
4. Recommend which is best for different scenarios`
}

function buildRecommendations(command: string): string[] {
  const recommendations: string[] = []

  if (/remove-item|del|rmdir/i.test(command)) {
    recommendations.push("💾 Consider backing up files before running delete operations")
  }
  if (/admin|elevation/i.test(command)) {
    recommendations.push("🔑 This command requires administrator privileges")
  }
  if (/registry|reg\.exe/i.test(command)) {
    recommendations.push("⚠️ Modifying registry - create a system restore point first")
  }
  if (/service|stop|start/i.test(command)) {
    recommendations.push("🔄 Explain what this service does before disabling it")
  }
  if (/driver|install|uninstall/i.test(command)) {
    recommendations.push("🔌 Driver changes may require a restart")
  }

  return recommendations
}

function classifyRiskBand(command: string): "green" | "orange" | "red" {
  if (/format\s+[a-z]:|del\s+\/s\s+\/q|rd\s+\/s\s+\/q|cipher\s+\/w|bcdedit|reg\s+delete/i.test(command)) {
    return "red"
  }
  if (/set-service|stop-service|sc\s+config|set-itemproperty|reg\s+add|netsh\s+advfirewall/i.test(command)) {
    return "orange"
  }
  return "green"
}

export default ChatGPTResolver

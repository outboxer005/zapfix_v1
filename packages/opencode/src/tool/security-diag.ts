import { Tool } from "@/tool/base"
import { z } from "zod"
import { execSync } from "child_process"

const limitLines = (value: string, maxLines: number) => value.split(/\r?\n/).slice(0, maxLines).join("\n").trim()

const SecurityDiagTool = Tool.define({
  id: "security-diag",
  name: "Security Diagnostics",
  description: "Performs security analysis and identifies potential vulnerabilities",
  category: "diagnostic",
  input: z.object({
    checkType: z.enum(["defender", "firewall", "processes", "accounts", "all"]).default("all"),
  }),
  execute: async (input) => {
    const runCommand = (cmd: string): string => {
      try {
        return execSync(cmd, { encoding: "utf-8", maxBuffer: 1024 * 1024 }).trim()
      } catch (e: any) {
        return `Error: ${e.message}`
      }
    }

    const results: Record<string, any> = {
      checkType: input.checkType,
      checks: {},
      findings: [],
      recommendations: [],
    }

    // Windows Defender
    if (input.checkType === 'all' || input.checkType === 'defender') {
      results.checks.defender = {
        status: runCommand('powershell -Command "Get-MpComputerStatus | Select-Object -Property RealTimeProtectionEnabled,DefinitionUpdatesServiceNotRunning"').substring(0, 300),
        lastQuickScan: runCommand('powershell -Command "Get-MpComputerStatus | Select-Object -Property LastQuickScanTime"').substring(0, 300),
      }
    }

    // Firewall
    if (input.checkType === 'all' || input.checkType === 'firewall') {
      results.checks.firewall = {
        profiles: limitLines(runCommand('netsh advfirewall show allprofiles'), 20),
        rules: limitLines(runCommand('netsh advfirewall firewall show rule name=all'), 30),
      }
    }

    // Processes
    if (input.checkType === 'all' || input.checkType === 'processes') {
      results.checks.processes = {
        running: limitLines(runCommand('tasklist /v'), 40),
        suspicious: runCommand('wmic process list brief where priority=256 /format:csv'),
      }
    }

    // User accounts
    if (input.checkType === 'all' || input.checkType === 'accounts') {
      results.checks.accounts = {
        localUsers: runCommand('net user /domain').substring(0, 500),
        adminAccounts: runCommand('wmic useraccount where adminrights=true get name /format:csv'),
      }
    }

    // Security event log
    results.checks.eventLog = {
      recentErrors: runCommand('wevtutil qe System /c:10 /f:text /q:"*[System[Level<=2]]"').substring(0, 500),
    }

    // File system integrity (sample)
    results.checks.fileSystem = {
      systemFileCheck: runCommand('sfc /scannow').substring(0, 300) || 'Run elevated shell to perform SFC scan',
    }

    // Findings and recommendations
    if (results.checks.defender?.status?.includes('False')) {
      results.findings.push('Windows Defender real-time protection is disabled')
      results.recommendations.push('Enable Windows Defender in Windows Security settings')
    }

    if (results.checks.firewall?.profiles?.includes('OFF')) {
      results.findings.push('Firewall is disabled')
      results.recommendations.push('Enable Windows Firewall for protection')
    }

    return {
      output: JSON.stringify(results, null, 2),
      title: `Security Diagnostics - ${input.checkType}`,
      metadata: {
        checkType: input.checkType,
        timestamp: new Date().toISOString(),
        findingsCount: results.findings.length,
      },
    }
  },
})

export default SecurityDiagTool

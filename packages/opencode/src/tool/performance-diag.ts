import { Tool } from "@/tool/base"
import { z } from "zod"
import { execSync } from "child_process"

const limitLines = (value: string, maxLines: number) => value.split(/\r?\n/).slice(0, maxLines).join("\n").trim()

const PerformanceDiagTool = Tool.define({
  id: "performance-diag",
  name: "Performance Diagnostics",
  description: "Analyzes system performance and identifies bottlenecks",
  category: "diagnostic",
  input: z.object({
    duration: z.number().default(10).describe("Sampling duration in seconds"),
    checkStartup: z.boolean().default(true),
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
      duration: input.duration,
      checks: {},
      findings: [],
      recommendations: [],
    }

    // CPU usage sample
    results.checks.cpu = {
      processes: limitLines(runCommand('tasklist /v'), 30),
      topProcesses: limitLines(runCommand('wmic process list brief /format:csv'), 15),
    }

    // Memory pressure
    const memInfo = runCommand('wmic Os get TotalVisibleMemorySize,FreePhysicalMemorySize,AvailableVirtualMemory /format:csv')
    results.checks.memory = { info: memInfo }

    // Disk I/O
    results.checks.disk = {
      usage: runCommand('wmic logicaldisk get name,size,freespace,PercentFreeSpace /format:csv'),
      activeProcesses: runCommand('tasklist | findstr /i explorer').substring(0, 500),
    }

    // Startup programs
    if (input.checkStartup) {
      results.checks.startup = {
        services: limitLines(runCommand('wmic service where StartMode="Auto" get name,state,processid /format:csv'), 20),
        scheduledTasks: limitLines(runCommand('schtasks /query /fo LIST /v'), 20),
      }
    }

    // System load analysis
    const cpuOutput = runCommand('wmic cpu get LoadPercentage /format:csv')
    if (cpuOutput.includes('100')) {
      results.findings.push('High CPU usage detected')
      results.recommendations.push('Close unnecessary applications')
    }

    const diskOutput = runCommand('wmic logicaldisk get freespace /format:csv')
    if (diskOutput.includes('0')) {
      results.findings.push('Low disk space warning')
      results.recommendations.push('Delete unnecessary files or expand disk space')
    }

    return {
      output: JSON.stringify(results, null, 2),
      title: `Performance Diagnostics - ${input.duration}s sample`,
      metadata: {
        duration: input.duration,
        timestamp: new Date().toISOString(),
        findingsCount: results.findings.length,
      },
    }
  },
})

export default PerformanceDiagTool

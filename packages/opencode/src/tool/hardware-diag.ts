import { Tool } from "@/tool/base"
import { z } from "zod"
import { execSync } from "child_process"

const HardwareDiagTool = Tool.define({
  id: "hardware-diag",
  name: "Hardware Diagnostics",
  description: "Performs comprehensive hardware diagnostics and identifies potential issues",
  category: "diagnostic",
  input: z.object({
    level: z.enum(["quick", "deep", "specific"]).default("quick"),
    specificCheck: z.enum(["memory", "disk", "cpu", "graphics", "devices"]).optional(),
  }),
  execute: async (input) => {
    const runCommand = (cmd: string): string => {
      try {
        return execSync(cmd, { encoding: "utf-8" }).trim()
      } catch (e: any) {
        return `Error: ${e.message}`
      }
    }

    const results: Record<string, any> = {
      level: input.level,
      checks: {},
      findings: [],
      recommendations: [],
    }

    // CPU diagnostics
    results.checks.cpu = {
      info: runCommand('wmic cpu get name,cores,threads,currentclockspeed /format:csv'),
      temperature: runCommand('wmic /namespace:\\\\root\\cimv2 path win32_temperatureprobe get currentreading /format:csv'),
    }

    // Memory diagnostics
    const memInfo = runCommand('wmic Os get TotalVisibleMemorySize,FreePhysicalMemorySize /format:csv')
    const memLines = memInfo.split('\n').filter((l: any) => l.trim() && !l.includes('TotalVisible'))
    if (memLines.length > 0) {
      const [total, free] = memLines[0].split(',').map((v: any) => parseInt(v))
      const usagePercent = total ? ((total - free) / total * 100).toFixed(2) : 'N/A'
      results.checks.memory = { total, free, usagePercent: `${usagePercent}%` }
      if (usagePercent > 80) {
        results.findings.push('High memory usage detected')
        results.recommendations.push('Close unnecessary applications or add more RAM')
      }
    }

    // Disk diagnostics
    results.checks.disk = {
      info: runCommand('wmic logicaldisk get name,size,freespace /format:csv'),
      status: runCommand('wmic logicaldisk get name,status /format:csv'),
    }

    // Graphics diagnostics
    if (input.level === 'deep' || input.specificCheck === 'graphics') {
      results.checks.graphics = {
        info: runCommand('wmic path win32_videocontroller get name,memory,driverversion /format:csv'),
      }
    }

    // Device diagnostics
    if (input.level === 'deep' || input.specificCheck === 'devices') {
      results.checks.devices = {
        problemDevices: runCommand('wmic path win32_pnpdevice where ConfigManagerErrorCode<>0 get Name,ConfigManagerErrorCode /format:csv'),
      }
    }

    return {
      output: JSON.stringify(results, null, 2),
      title: `Hardware Diagnostics - ${input.level}`,
      metadata: {
        level: input.level,
        timestamp: new Date().toISOString(),
        findingsCount: results.findings.length,
      },
    }
  },
})

export default HardwareDiagTool

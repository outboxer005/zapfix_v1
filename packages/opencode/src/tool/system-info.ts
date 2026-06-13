import { Tool } from "@/tool/base"
import { z } from "zod"
import { execSync } from "child_process"

const limitLines = (value: string, maxLines: number) => value.split(/\r?\n/).slice(0, maxLines).join("\n").trim()

const SystemInfoTool = Tool.define({
  id: "system-info",
  name: "System Information",
  description: "Gathers comprehensive system information for diagnostics",
  category: "diagnostic",
  input: z.object({
    category: z.enum(["hardware", "software", "network", "health", "all"]).default("all"),
  }),
  execute: async (input) => {
    const runCommand = (cmd: string): string => {
      try {
        return execSync(cmd, { encoding: "utf-8" }).trim()
      } catch (e: any) {
        return `Error: ${e.message}`
      }
    }

    const info: Record<string, any> = {}

    if (input.category === "all" || input.category === "hardware") {
      info.hardware = {
        systemInfo: runCommand("systeminfo"),
        processorInfo: runCommand('wmic cpu get name,cores,threads /format:csv'),
        memoryInfo: runCommand('wmic Os get TotalVisibleMemorySize,FreePhysicalMemory /format:csv'),
        diskInfo: runCommand('wmic logicaldisk get name,size,freespace /format:csv'),
      }
    }

    if (input.category === "all" || input.category === "software") {
      info.software = {
        osVersion: runCommand("ver"),
        installedPrograms: limitLines(runCommand("wmic product get name /format:csv"), 20),
        runningProcesses: limitLines(runCommand("tasklist"), 30),
      }
    }

    if (input.category === "all" || input.category === "network") {
      info.network = {
        ipConfig: runCommand("ipconfig"),
        networkAdapters: runCommand("wmic nic get name,macaddress,netconnectionstatus /format:csv"),
      }
    }

    if (input.category === "all" || input.category === "health") {
      info.health = {
        eventLog: runCommand("wevtutil qe System /c:10 /f:text"),
        diskHealth: runCommand("wmic logicaldisk get name,status /format:csv"),
      }
    }

    return {
      output: JSON.stringify(info, null, 2),
      title: `System Information - ${input.category}`,
      metadata: { category: input.category, timestamp: new Date().toISOString() },
    }
  },
})

export default SystemInfoTool

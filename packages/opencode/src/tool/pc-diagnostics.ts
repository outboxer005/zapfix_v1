import z from "zod"
import { Tool } from "./tool"

/**
 * Comprehensive Windows PC Diagnostics Tool
 * Collects system information, logs, processes, and metrics for issue diagnosis
 */

export const PCDiagnosticsSchema = z.object({
  command: z.enum([
    "system-info",
    "event-logs",
    "running-processes",
    "disk-usage",
    "network-config",
    "software-inventory",
    "driver-status",
    "performance-metrics",
    "memory-analysis",
    "startup-items",
    "services-status",
    "installed-hotfixes",
    "full-diagnostic",
  ]),
  limitResults: z.number().default(50).optional(),
  filterByTime: z.enum(["hour", "day", "week", "month"]).optional(),
  detailed: z.boolean().default(false).optional(),
})

export type PCDiagnosticsInput = z.infer<typeof PCDiagnosticsSchema>

export const PCDiagnostics = Tool.define("pc_diagnostics", {
  description:
    "Plans Windows PC diagnostics. Returns a curated list of PowerShell/CMD commands to investigate system issues.",
  parameters: PCDiagnosticsSchema,
  async execute(input) {
    const { command, limitResults = 50, filterByTime, detailed = false } = input

    let payload: Record<string, unknown>
    switch (command) {
      case "system-info":
        payload = await getSystemInfo()
        break
      case "event-logs":
        payload = await getEventLogs(limitResults, filterByTime, detailed)
        break
      case "running-processes":
        payload = await getRunningProcesses(limitResults, detailed)
        break
      case "disk-usage":
        payload = await getDiskUsage(detailed)
        break
      case "network-config":
        payload = await getNetworkConfiguration(detailed)
        break
      case "software-inventory":
        payload = await getSoftwareInventory(limitResults)
        break
      case "driver-status":
        payload = await getDriverStatus()
        break
      case "performance-metrics":
        payload = await getPerformanceMetrics()
        break
      case "memory-analysis":
        payload = await getMemoryAnalysis(detailed)
        break
      case "startup-items":
        payload = await getStartupItems()
        break
      case "services-status":
        payload = await getServicesStatus(limitResults)
        break
      case "installed-hotfixes":
        payload = await getInstalledHotfixes()
        break
      case "full-diagnostic":
        payload = await runFullDiagnostic()
        break
      default:
        payload = { error: "Unknown diagnostic command" }
        break
    }

    return {
      title: `PC diagnostics: ${command}`,
      output: JSON.stringify(payload, null, 2),
      metadata: {
        command,
        detailed,
        filterByTime: filterByTime ?? null,
        limitResults,
      },
    }
  },
})

function compactCommands(items: Array<string | null>) {
  return items.filter((value): value is string => Boolean(value))
}

// ============================================================================
// Diagnostic Functions
// ============================================================================

async function getSystemInfo() {
  return {
    type: "system-info",
    description: "Basic system information",
    commands: [
      "wmic os get caption,version,buildnumber,installdate",
      "wmic computersystem get name,manufacturer,model,systemtype,totalphysicalmemory",
      "wmic path win32_processor get name,cores,threads,maxclockspeed",
      "wmic logicaldisk where drivetype=3 get name,size,freespace",
    ],
    info: "Retrieves OS version, hardware specs, and storage information",
  }
}

async function getEventLogs(limit: number, timeFilter?: string, detailed?: boolean) {
  const timeFilterCmd = getTimeFilterQuery(timeFilter)
  
  return {
    type: "event-logs",
    description: "Windows event logs - errors and warnings",
    commands: [
      `wevtutil query-events System /count:${limit} /reverse /format:text /rd:true`,
      `wevtutil query-events Application /count:${limit} /reverse /format:text /rd:true`,
      `Get-EventLog -LogName System -Newest ${limit} -EntryType Error,Warning | Select TimeGenerated,Source,EventID,Message ${timeFilterCmd}`,
    ],
    note: "Scans System and Application event logs for errors and warnings",
    detailed,
  }
}

async function getRunningProcesses(limit: number, detailed?: boolean) {
  return {
    type: "running-processes",
    description: "List of running processes with resource usage",
    commands: [
      `tasklist /v /fo csv | Select-Object -First ${limit}`,
      `Get-Process | Sort-Object WorkingSet -Descending | Select-Object -First ${limit} Name,ID,ProcessName,WorkingSet,CPU`,
    ],
    note: "Shows top processes by memory usage",
    detailed,
  }
}

async function getDiskUsage(detailed?: boolean) {
  return {
    type: "disk-usage",
    description: "Disk space usage analysis",
    commands: compactCommands([
      "wmic logicaldisk where drivetype=3 get name,size,freespace,FreeSpace*100/Size",
      "Get-Volume | Select DriveLetter,Size,SizeRemaining,FileSystemLabel,FileSystem",
      detailed ? `Get-ChildItem -Path C:\\ -Recurse -Force -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum | Select Count,@{N="TotalSize(GB)";E={$_.Sum/1GB}}` : null,
    ]),
    note: "Analyzes disk space and identifies large files if detailed",
    detailed,
  }
}

async function getNetworkConfiguration(detailed?: boolean) {
  return {
    type: "network-config",
    description: "Network configuration and connectivity",
    commands: compactCommands([
      "ipconfig /all",
      `Get-NetIPAddress | Select IPAddress,InterfaceAlias,AddressFamily`,
      "Get-NetAdapter | Select Name,Status,MacAddress,Speed",
      detailed ? "netstat -an | Select-String ESTABLISHED" : null,
    ]),
    note: "Shows network adapters, IP config, and connection status",
    detailed,
  }
}

async function getSoftwareInventory(limit: number) {
  return {
    type: "software-inventory",
    description: "Installed software and applications",
    commands: [
      `reg query HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall | Select-Object -First ${limit}`,
      `Get-ItemProperty HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\* | Select DisplayName,DisplayVersion,InstallDate | Sort InstallDate -Descending | Select -First ${limit}`,
    ],
    note: "Lists recently installed software",
    limit,
  }
}

async function getDriverStatus() {
  return {
    type: "driver-status",
    description: "Device drivers and hardware information",
    commands: [
      "wmic datafile where name='drivers' list",
      "Get-PnpDevice | Where-Object {$_.Status -eq 'Unknown' -or $_.Status -eq 'Error'} | Select-Object Name,Status,Class",
      "dism /online /get-drivers /format:table",
    ],
    note: "Identifies problematic device drivers",
  }
}

async function getPerformanceMetrics() {
  return {
    type: "performance-metrics",
    description: "Real-time performance metrics",
    commands: [
      "Get-WmiObject win32_processor | Select LoadPercentage,Name",
      "Get-WmiObject win32_operatingsystem | Select @{N='FreeMemory(GB)';E={$_.FreePhysicalMemory/1MB}},@{N='TotalMemory(GB)';E={$_.TotalVisibleMemorySize/1MB}}",
      "wmic os get SystemUpTime",
      "systeminfo | Select-String -Pattern 'boot time'",
    ],
    note: "Shows CPU and memory usage, system uptime",
  }
}

async function getMemoryAnalysis(detailed?: boolean) {
  return {
    type: "memory-analysis",
    description: "Detailed memory usage analysis",
    commands: compactCommands([
      "Get-Process | Sort-Object WorkingSet -Descending | Select -First 20 Name,@{N='Memory(MB)';E={$_.WorkingSet/1MB}}",
      "wmic OS get totalvisiblememoryszie,freephysicalmemory",
      detailed ? "Get-Process | Select Name,@{N='MemoryMB';E={[math]::Round($_.WorkingSet/1MB,2)}} | Where {$_.MemoryMB -gt 100} | Sort MemoryMB -Descending" : null,
    ]),
    note: "Identifies memory-heavy processes",
    detailed,
  }
}

async function getStartupItems() {
  return {
    type: "startup-items",
    description: "Programs and services that start automatically",
    commands: [
      "wmic startup get name,command,user",
      "Get-ItemProperty HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run | Select * -ExcludeProperty PSPath,PSParentPath,PSChildName,PSDrive,PSProvider",
      "Get-ScheduledTask | Where-Object {$_.State -eq 'Ready'} | Select TaskName,Author,Enabled",
    ],
    note: "Shows auto-startup programs and scheduled tasks",
  }
}

async function getServicesStatus(limit: number) {
  return {
    type: "services-status",
    description: "Windows services status",
    commands: [
      `Get-Service | Where-Object {$_.Status -eq 'Stopped'} | Select-Object -First ${limit} Name,DisplayName,Status,StartType`,
      `Get-Service | Where-Object {$_.StartType -eq 'Automatic' -and $_.Status -eq 'Stopped'} | Select Name,DisplayName`,
    ],
    note: "Identifies stopped services that should be running",
    limit,
  }
}

async function getInstalledHotfixes() {
  return {
    type: "installed-hotfixes",
    description: "Windows updates and hotfixes",
    commands: [
      "wmic qfe list brief",
      "Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 20 HotFixID,InstalledOn,InstalledBy,Description",
    ],
    note: "Shows recently installed Windows updates",
  }
}

async function runFullDiagnostic() {
  return {
    type: "full-diagnostic",
    description: "Comprehensive PC diagnostic scan",
    components: [
      "system-info",
      "event-logs",
      "running-processes",
      "disk-usage",
      "network-config",
      "memory-analysis",
      "driver-status",
      "services-status",
      "startup-items",
      "installed-hotfixes",
    ],
    estimatedTime: "2-3 minutes",
    note: "Runs all diagnostic checks for complete system analysis",
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

function getTimeFilterQuery(timeFilter?: string): string {
  switch (timeFilter) {
    case "hour":
      return "| Where-Object {$_.TimeGenerated -gt (Get-Date).AddHours(-1)}"
    case "day":
      return "| Where-Object {$_.TimeGenerated -gt (Get-Date).AddDays(-1)}"
    case "week":
      return "| Where-Object {$_.TimeGenerated -gt (Get-Date).AddDays(-7)}"
    case "month":
      return "| Where-Object {$_.TimeGenerated -gt (Get-Date).AddDays(-30)}"
    default:
      return ""
  }
}

export default PCDiagnostics

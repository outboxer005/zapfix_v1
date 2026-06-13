import { Tool } from "@/tool/base"
import { z } from "zod"
import { execSync } from "child_process"

const limitLines = (value: string, maxLines: number) => value.split(/\r?\n/).slice(0, maxLines).join("\n").trim()

const NetworkDiagTool = Tool.define({
  id: "network-diag",
  name: "Network Diagnostics",
  description: "Performs network connectivity diagnostics and identifies connection issues",
  category: "diagnostic",
  input: z.object({
    test: z.enum(["connectivity", "dns", "wifi", "firewall", "all"]).default("all"),
    target: z.string().default("8.8.8.8"),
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
      test: input.test,
      checks: {},
      findings: [],
      recommendations: [],
    }

    // Connectivity test
    if (input.test === 'all' || input.test === 'connectivity') {
      try {
        const pingResult = runCommand(`ping -n 4 ${input.target}`)
        results.checks.ping = { output: pingResult.substring(0, 500) }
        if (pingResult.includes('Request timed out')) {
          results.findings.push('Network connectivity issues detected')
          results.recommendations.push('Check internet connection and firewall settings')
        }
      } catch (e) {
        results.findings.push('Ping failed')
      }
    }

    // DNS test
    if (input.test === 'all' || input.test === 'dns') {
      results.checks.dns = {
        config: runCommand('ipconfig /all | findstr /i dns'),
        resolution: runCommand('nslookup google.com').substring(0, 300),
      }
    }

    // Wi-Fi test
    if (input.test === 'all' || input.test === 'wifi') {
      results.checks.wifi = {
        networks: limitLines(runCommand('netsh wlan show networks mode=bssid'), 20),
        currentConnection: runCommand('netsh wlan show interfaces'),
      }
    }

    // Firewall test
    if (input.test === 'all' || input.test === 'firewall') {
      results.checks.firewall = {
        status: runCommand('netsh advfirewall show allprofiles'),
        rules: runCommand('netsh advfirewall show rule name=all').substring(0, 500),
      }
    }

    // Network adapters
    results.checks.adapters = {
      info: runCommand('wmic nic get name,netconnectionstatus,speed /format:csv'),
    }

    return {
      output: JSON.stringify(results, null, 2),
      title: `Network Diagnostics - ${input.test}`,
      metadata: {
        test: input.test,
        target: input.target,
        timestamp: new Date().toISOString(),
        findingsCount: results.findings.length,
      },
    }
  },
})

export default NetworkDiagTool

import z from "zod"
import { spawn } from "child_process"
import { Tool } from "./tool"
import path from "path"
import DESCRIPTION from "./bash.txt"
import { Log } from "../util/log"
import { Instance } from "../project/instance"
import { lazy } from "@/util/lazy"
import { Language } from "web-tree-sitter"
import fs from "fs/promises"

import { Filesystem } from "@/util/filesystem"
import { fileURLToPath } from "url"
import { Flag } from "@/flag/flag.ts"
import { Shell } from "@/shell/shell"

import { BashArity } from "@/permission/arity"
import { Truncate } from "./truncate"
import { Plugin } from "@/plugin"

const MAX_METADATA_LENGTH = 30_000
const DEFAULT_TIMEOUT = Flag.OPENCODE_EXPERIMENTAL_BASH_DEFAULT_TIMEOUT_MS || 2 * 60 * 1000

const MAX_WINDOWS_PATH_LEN = 240

export const log = Log.create({ service: "bash-tool" })

const quotePsSingle = (value: string) => `'${value.replaceAll("'", "''")}'`

const makeTempOutPath = () => {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const file = `opencode-elevated-${id}.log`
  const base = process.env.TEMP || process.env.TMP || "C:\\Windows\\Temp"
  const full = path.join(base, file)
  // Keep command lines under practical limits on older Windows APIs.
  return full.length > MAX_WINDOWS_PATH_LEN ? path.join("C:\\Windows\\Temp", file) : full
}

export async function runWindowsElevated(opts: {
  command: string
  cwd: string
  timeout: number
  env: NodeJS.ProcessEnv
  abort: AbortSignal
  onData: (chunk: Buffer) => void
}) {
  const stdoutPath = makeTempOutPath()
  const stderrPath = makeTempOutPath().replace(/\.log$/i, "-err.log")

  const shellPath = Shell.acceptable()
  const elevatedCmd =
    shellPath.toLowerCase().includes("bash") || shellPath.toLowerCase().endsWith("sh")
      ? `\"${shellPath.replaceAll('"', '\\"')}\" -lc \"${opts.command.replaceAll('"', '\\"')}\"`
      : opts.command

  const script = [
    "$ErrorActionPreference = 'Stop'",
    `$workdir = ${quotePsSingle(opts.cwd)}`,
    `$stdoutPath = ${quotePsSingle(stdoutPath)}`,
    `$stderrPath = ${quotePsSingle(stderrPath)}`,
    `$cmd = ${quotePsSingle(elevatedCmd)}`,
    "New-Item -ItemType Directory -Force -Path ([System.IO.Path]::GetDirectoryName($stdoutPath)) | Out-Null",
    "if (Test-Path $stdoutPath) { Remove-Item -Force $stdoutPath }",
    "if (Test-Path $stderrPath) { Remove-Item -Force $stderrPath }",
    `$args = @('/d', '/s', '/c', $cmd + ' 1>"' + $stdoutPath + '" 2>"' + $stderrPath + '"')`,
    "$proc = Start-Process -FilePath 'cmd.exe' -ArgumentList $args -WorkingDirectory $workdir -Verb RunAs -PassThru -WindowStyle Hidden -Wait",
    "exit $proc.ExitCode",
  ].join("; ")

  const proc = spawn(process.env.windir ? `${process.env.windir}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe` : "powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script], {
    cwd: opts.cwd,
    env: opts.env,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  })

  let timedOut = false
  let aborted = false
  let exited = false

  const abortHandler = () => {
    aborted = true
    proc.kill("SIGTERM")
  }

  const timeoutTimer = setTimeout(() => {
    timedOut = true
    proc.kill("SIGTERM")
  }, opts.timeout + 100)

  if (opts.abort.aborted) abortHandler()
  else opts.abort.addEventListener("abort", abortHandler, { once: true })

  const exitCode = await new Promise<number>((resolve, reject) => {
    proc.once("exit", (code) => {
      exited = true
      resolve(code ?? 1)
    })
    proc.once("error", (error) => {
      exited = true
      reject(error)
    })
  }).finally(() => {
    opts.abort.removeEventListener("abort", abortHandler)
    clearTimeout(timeoutTimer)
  })

  if (!exited) {
    proc.kill("SIGTERM")
  }

  let output = ""
  const append = (text: string) => {
    if (!text) return
    const chunk = Buffer.from(text)
    output += text
    opts.onData(chunk)
  }

  const [stdout, stderr] = await Promise.all([
    fs.readFile(stdoutPath, "utf8").catch(() => ""),
    fs.readFile(stderrPath, "utf8").catch(() => ""),
  ])

  append(stdout)
  append(stderr)

  await Promise.all([
    fs.unlink(stdoutPath).catch(() => undefined),
    fs.unlink(stderrPath).catch(() => undefined),
  ])

  return { output, exitCode, timedOut, aborted }
}

const resolveWasm = (asset: string) => {
  if (asset.startsWith("file://")) return fileURLToPath(asset)
  if (asset.startsWith("/") || /^[a-z]:/i.test(asset)) return asset
  const url = new URL(asset, import.meta.url)
  return fileURLToPath(url)
}

const parser = lazy(async () => {
  const { Parser } = await import("web-tree-sitter")
  const { default: treeWasm } = await import("web-tree-sitter/tree-sitter.wasm" as string, {
    with: { type: "wasm" },
  })
  const treePath = resolveWasm(treeWasm)
  await Parser.init({
    locateFile() {
      return treePath
    },
  })
  const { default: bashWasm } = await import("tree-sitter-bash/tree-sitter-bash.wasm" as string, {
    with: { type: "wasm" },
  })
  const bashPath = resolveWasm(bashWasm)
  const bashLanguage = await Language.load(bashPath)
  const p = new Parser()
  p.setLanguage(bashLanguage)
  return p
})

// TODO: we may wanna rename this tool so it works better on other shells
export const BashTool = Tool.define("bash", async () => {
  const shell = Shell.acceptable()
  log.info("bash tool using shell", { shell })

  return {
    description: DESCRIPTION.replaceAll("${directory}", Instance.directory)
      .replaceAll("${maxLines}", String(Truncate.MAX_LINES))
      .replaceAll("${maxBytes}", String(Truncate.MAX_BYTES)),
    parameters: z.object({
      command: z.string().describe("The command to execute"),
      timeout: z.number().describe("Optional timeout in milliseconds").optional(),
      elevated: z
        .boolean()
        .describe("Windows only. Run command with UAC elevation prompt (Run as administrator)")
        .optional(),
      workdir: z
        .string()
        .describe(
          `The working directory to run the command in. Defaults to ${Instance.directory}. Use this instead of 'cd' commands.`,
        )
        .optional(),
      description: z
        .string()
        .describe(
          "Clear, concise description of what this command does in 5-10 words. Examples:\nInput: ls\nOutput: Lists files in current directory\n\nInput: git status\nOutput: Shows working tree status\n\nInput: npm install\nOutput: Installs package dependencies\n\nInput: mkdir foo\nOutput: Creates directory 'foo'",
        ),
    }),
    async execute(params, ctx) {
      const cwd = params.workdir || Instance.directory
      if (params.timeout !== undefined && params.timeout < 0) {
        throw new Error(`Invalid timeout value: ${params.timeout}. Timeout must be a positive number.`)
      }
      const timeout = params.timeout ?? DEFAULT_TIMEOUT
      const elevated = params.elevated ?? false
      const tree = await parser().then((p) => p.parse(params.command))
      if (!tree) {
        throw new Error("Failed to parse command")
      }
      const directories = new Set<string>()
      if (!Instance.containsPath(cwd)) directories.add(cwd)
      const patterns = new Set<string>()
      const always = new Set<string>()

      for (const node of tree.rootNode.descendantsOfType("command")) {
        if (!node) continue

        // Get full command text including redirects if present
        let commandText = node.parent?.type === "redirected_statement" ? node.parent.text : node.text

        const command = []
        for (let i = 0; i < node.childCount; i++) {
          const child = node.child(i)
          if (!child) continue
          if (
            child.type !== "command_name" &&
            child.type !== "word" &&
            child.type !== "string" &&
            child.type !== "raw_string" &&
            child.type !== "concatenation"
          ) {
            continue
          }
          command.push(child.text)
        }

        // not an exhaustive list, but covers most common cases
        if (["cd", "rm", "cp", "mv", "mkdir", "touch", "chmod", "chown", "cat"].includes(command[0])) {
          for (const arg of command.slice(1)) {
            if (arg.startsWith("-") || (command[0] === "chmod" && arg.startsWith("+"))) continue
            const resolved = await fs.realpath(path.resolve(cwd, arg)).catch(() => "")
            log.info("resolved path", { arg, resolved })
            if (resolved) {
              const normalized =
                process.platform === "win32" ? Filesystem.windowsPath(resolved).replace(/\//g, "\\") : resolved
              if (!Instance.containsPath(normalized)) {
                const dir = (await Filesystem.isDir(normalized)) ? normalized : path.dirname(normalized)
                directories.add(dir)
              }
            }
          }
        }

        // cd covered by above check
        if (command.length && command[0] !== "cd") {
          patterns.add(commandText)
          always.add(BashArity.prefix(command).join(" ") + " *")
        }
      }

      if (directories.size > 0) {
        const globs = Array.from(directories).map((dir) => {
          // Preserve POSIX-looking paths with /s, even on Windows
          if (dir.startsWith("/")) return `${dir.replace(/[\\/]+$/, "")}/*`
          return path.join(dir, "*")
        })
        await ctx.ask({
          permission: "external_directory",
          patterns: globs,
          always: globs,
          metadata: {},
        })
      }

      if (patterns.size > 0) {
        await ctx.ask({
          permission: "bash",
          patterns: Array.from(patterns),
          always: Array.from(always),
          metadata: {},
        })
      }

      const shellEnv = await Plugin.trigger(
        "shell.env",
        { cwd, sessionID: ctx.sessionID, callID: ctx.callID },
        { env: {} },
      )
      let output = ""
      let exitCode: number | null = null

      // Initialize metadata with empty output
      ctx.metadata({
        metadata: {
          output: "",
          description: params.description,
          elevated,
        },
      })

      const append = (chunk: Buffer) => {
        output += chunk.toString()
        ctx.metadata({
          metadata: {
            // truncate the metadata to avoid GIANT blobs of data (has nothing to do w/ what agent can access)
            output: output.length > MAX_METADATA_LENGTH ? output.slice(0, MAX_METADATA_LENGTH) + "\n\n..." : output,
            description: params.description,
            elevated,
          },
        })
      }

      let timedOut = false
      let aborted = false

      if (elevated) {
        if (process.platform !== "win32") {
          throw new Error("The elevated flag is currently only supported on Windows")
        }

        const env = {
          ...process.env,
          ...shellEnv.env,
        }

        const abortHandler = () => {
          aborted = true
        }

        if (ctx.abort.aborted) aborted = true
        ctx.abort.addEventListener("abort", abortHandler, { once: true })

        const elevatedResult = await runWindowsElevated({
          command: params.command,
          cwd,
          timeout,
          env,
          abort: ctx.abort,
          onData: append,
        }).finally(() => {
          ctx.abort.removeEventListener("abort", abortHandler)
        })

        output = elevatedResult.output
        exitCode = elevatedResult.exitCode
        timedOut = elevatedResult.timedOut
        aborted = aborted || elevatedResult.aborted
      } else {
        const isCmd = shell.toLowerCase().endsWith("cmd.exe")
        const isPwsh = shell.toLowerCase().endsWith("powershell.exe") || shell.toLowerCase().endsWith("pwsh.exe")
        
        const args = isCmd 
            ? ["/d", "/s", "/c", params.command] 
            : (isPwsh ? ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", params.command] : ["-c", params.command])

        const proc = spawn(shell, args, {
          cwd,
          env: {
            ...process.env,
            ...shellEnv.env,
          },
          stdio: ["ignore", "pipe", "pipe"],
          detached: process.platform !== "win32",
          windowsHide: process.platform === "win32",
        })

        proc.stdout?.on("data", append)
        proc.stderr?.on("data", append)

        let exited = false
        const kill = () => Shell.killTree(proc, { exited: () => exited })

        if (ctx.abort.aborted) {
          aborted = true
          await kill()
        }

        const abortHandler = () => {
          aborted = true
          void kill()
        }

        ctx.abort.addEventListener("abort", abortHandler, { once: true })

        const timeoutTimer = setTimeout(() => {
          timedOut = true
          void kill()
        }, timeout + 100)

        await new Promise<void>((resolve, reject) => {
          const cleanup = () => {
            clearTimeout(timeoutTimer)
            ctx.abort.removeEventListener("abort", abortHandler)
          }

          proc.once("exit", () => {
            exited = true
            cleanup()
            resolve()
          })

          proc.once("error", (error) => {
            exited = true
            cleanup()
            reject(error)
          })
        })

        exitCode = proc.exitCode
      }

      const resultMetadata: string[] = []

      if (timedOut) {
        resultMetadata.push(`bash tool terminated command after exceeding timeout ${timeout} ms`)
      }

      if (aborted) {
        resultMetadata.push("User aborted the command")
      }

      if (resultMetadata.length > 0) {
        output += "\n\n<bash_metadata>\n" + resultMetadata.join("\n") + "\n</bash_metadata>"
      }

      return {
        title: params.description,
        metadata: {
          output: output.length > MAX_METADATA_LENGTH ? output.slice(0, MAX_METADATA_LENGTH) + "\n\n..." : output,
          exit: exitCode,
          description: params.description,
          elevated,
        },
        output,
      }
    },
  }
})

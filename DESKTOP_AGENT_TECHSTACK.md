# Zapfix Demo Overview

What Zapfix Is

Zapfix is an AI-powered desktop coding assistant that combines a native desktop application with a full agent runtime. It helps users run coding workflows from one place, with fast local performance and flexible model integrations.

What We Are Demonstrating

- A native desktop app experience (cross-platform shell)
- An intelligent agent that can orchestrate coding tasks
- Integration-ready architecture for tools, providers, and workflows
- Installer-based distribution for easy setup on client machines

*Product Components*
Desktop App

The desktop app is built with Tauri and a modern frontend stack, giving us:
- Native desktop packaging and installer support
- Smooth UI performance through webview rendering
- Access to OS-level capabilities through Tauri plugins

### Agent Runtime

The core agent runtime powers:
- Command execution and task orchestration
- Tool and protocol integrations (including MCP-style workflows)
- Multi-model/provider support for AI backends
- Session and project-aware behavior

    ## Tech Stack (Short)

    - Language/runtime: TypeScript, Rust, Bun
    - Desktop: Tauri v2 + Vite + SolidJS
    - Agent core: Bun-based runtime with modular provider/tool architecture
    - Integrations: MCP/ACP-compatible patterns, Git and API integrations
    - Packaging: Tauri bundle pipeline with NSIS installer generation on Windows

## Build and Installer

From the project root:

```bash
bun install
bun run build:desktop
```

Windows installer output:

```text
packages/desktop/src-tauri/target/release/bundle/nsis/ZAPFIX_<version>_x64-setup.exe
```

## Why This Is Demo-Ready

- The desktop installer is generated successfully in the current setup
- The architecture is already modular and extensible
- The product combines strong UX (desktop shell) with strong capability (agent runtime)
- It is positioned for both live demos and real pilot deployments

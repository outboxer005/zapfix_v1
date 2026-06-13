type AgentModel = {
  providerID: string
  modelID: string
}

type Agent = {
  model?: AgentModel
  variant?: string
}

type Model = AgentModel & {
  variants?: Record<string, unknown>
}

type VariantInput = {
  variants: string[]
  selected: string | null | undefined
  configured: string | undefined
}

const THINKING_PRIORITY = ["minimal", "low", "medium", "high", "max", "thinking", "reasoning", "deep"] as const

const rankVariant = (value: string) => {
  const key = value.toLowerCase()
  const index = THINKING_PRIORITY.findIndex((item) => item === key)
  if (index >= 0) return index
  return THINKING_PRIORITY.length
}

const orderVariants = (variants: string[]) =>
  variants
    .slice()
    .sort((a, b) => {
      const diff = rankVariant(a) - rankVariant(b)
      if (diff !== 0) return diff
      return a.localeCompare(b)
    })

export function getConfiguredAgentVariant(input: { agent: Agent | undefined; model: Model | undefined }) {
  if (!input.agent?.variant) return undefined
  if (!input.agent.model) return undefined
  if (!input.model?.variants) return undefined
  if (input.agent.model.providerID !== input.model.providerID) return undefined
  if (input.agent.model.modelID !== input.model.modelID) return undefined
  if (!(input.agent.variant in input.model.variants)) return undefined
  return input.agent.variant
}

export function resolveModelVariant(input: VariantInput) {
  if (input.selected === null) return undefined
  if (input.selected && input.variants.includes(input.selected)) return input.selected
  if (input.configured && input.variants.includes(input.configured)) return input.configured
  return undefined
}

export function cycleModelVariant(input: VariantInput) {
  const variants = orderVariants(input.variants)
  if (variants.length === 0) return undefined
  if (input.selected === null) return variants[0]
  if (input.selected && variants.includes(input.selected)) {
    const index = variants.indexOf(input.selected)
    return variants[(index + 1) % variants.length]
  }
  if (input.configured && variants.includes(input.configured)) {
    const index = variants.indexOf(input.configured)
    return variants[(index + 1) % variants.length]
  }
  return variants[0]
}

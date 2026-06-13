import { dict as en } from "./en"

type Keys = keyof typeof en

export const dict = {
} satisfies Partial<Record<Keys, string>>

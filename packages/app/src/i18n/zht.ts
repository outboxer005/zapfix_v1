import { dict as en } from "./en"

type Keys = keyof typeof en

export const dict = {
  "language.zht": "Chinese (Traditional)",
  "terminal.title": "Terminal",
  "terminal.title.numbered": "Terminal {{number}}",
} satisfies Partial<Record<Keys, string>>

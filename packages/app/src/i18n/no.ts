import { dict as en } from "./en"

type Keys = keyof typeof en

export const dict = {
  "language.no": "Norsk",
  "terminal.title": "Terminal",
  "terminal.title.numbered": "Terminal {{number}}",
} satisfies Partial<Record<Keys, string>>


export type ChatEvent =
  | { type: "text"; delta: string }
  | { type: "error"; message: string }

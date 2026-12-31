const SIGN_IN_ERRORS: Record<number, string> = {
  401: "You're signed out.",
  403: "This is a read-only demo.",
}

export class ChatError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message)
  }
}

export async function chatRequest(url: string, options: RequestInit, fallback: string) {
  const response = await fetch(url, options)
  if (response.ok) return response

  const data = await response.json().catch(() => null)
  const message = SIGN_IN_ERRORS[response.status] ?? data?.error ?? fallback
  throw new ChatError(message, response.status)
}

export function errorMessage(error: unknown, fallback: string) {
  return error instanceof ChatError ? error.message : fallback
}

export function isSignInError(error: unknown) {
  return error instanceof ChatError && (error.status === 401 || error.status === 403)
}

export function isMissingChat(error: unknown) {
  return error instanceof ChatError && error.status === 404
}

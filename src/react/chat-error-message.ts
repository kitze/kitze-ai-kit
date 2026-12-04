const DEFAULT_FALLBACK_MESSAGE = "Chat request failed.";

const unwrapJsonErrorMessage = (raw: string): string | null => {
  if (!raw.startsWith("{")) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "error" in parsed &&
      typeof (parsed as { error: unknown }).error === "string"
    ) {
      const trimmed = (parsed as { error: string }).error.trim();

      if (trimmed.length > 0) {
        return trimmed;
      }
    }
  } catch {
    // Not JSON after all; fall through to the raw message.
  }

  return null;
};

/**
 * Normalizes errors surfaced by AI SDK transports or SSE endpoints into clean
 * display copy. Non-2xx responses from `/api/chat` or `laravel-rust-ai-gateway`
 * often arrive with the raw JSON body as `error.message` (`{"error":"…"}`), so
 * unwrap that and fall back to the plain message for everything else.
 */
export const formatChatErrorMessage = (
  error: unknown,
  fallbackMessage: string = DEFAULT_FALLBACK_MESSAGE
): string => {
  let rawMessage = "";

  if (error instanceof Error) {
    rawMessage = error.message;
  } else if (typeof error === "string") {
    rawMessage = error;
  } else if (
    typeof error === "object" &&
    error !== null &&
    "error" in error &&
    typeof (error as { error: unknown }).error === "string"
  ) {
    rawMessage = (error as { error: string }).error;
  } else if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof (error as { message: unknown }).message === "string"
  ) {
    rawMessage = (error as { message: string }).message;
  }

  const trimmed = rawMessage.trim();

  if (trimmed.length === 0) {
    return fallbackMessage;
  }

  return unwrapJsonErrorMessage(trimmed) ?? trimmed;
};

/** Alias of `formatChatErrorMessage`. */
export const toChatErrorMessage = formatChatErrorMessage;

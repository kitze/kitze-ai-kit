import { describe, expect, it } from "vitest";

import {
  formatChatErrorMessage,
  toChatErrorMessage,
} from "./chat-error-message";

describe("formatChatErrorMessage", () => {
  it("unwraps the JSON error body returned by /api/chat or gateway endpoints", () => {
    const error = new Error(
      '{"error":"Selected AI provider is not enabled or is missing an API key."}'
    );

    expect(formatChatErrorMessage(error)).toBe(
      "Selected AI provider is not enabled or is missing an API key."
    );
    expect(toChatErrorMessage(error)).toBe(
      "Selected AI provider is not enabled or is missing an API key."
    );
  });

  it("keeps plain messages as they are", () => {
    expect(formatChatErrorMessage(new Error("Network down"))).toBe(
      "Network down"
    );
    expect(formatChatErrorMessage("Rate limit exceeded")).toBe(
      "Rate limit exceeded"
    );
  });

  it("extracts messages from error-like plain objects", () => {
    expect(formatChatErrorMessage({ error: "Gateway unavailable" })).toBe(
      "Gateway unavailable"
    );
    expect(formatChatErrorMessage({ message: "Timed out" })).toBe("Timed out");
  });

  it("falls back for empty, nullish, or unrecognised JSON", () => {
    expect(formatChatErrorMessage(new Error("   "))).toBe(
      "Chat request failed."
    );
    expect(formatChatErrorMessage(null, "Custom fallback")).toBe(
      "Custom fallback"
    );
    expect(formatChatErrorMessage(new Error('{"code":42}'))).toBe(
      '{"code":42}'
    );
    expect(formatChatErrorMessage(new Error("{not json"))).toBe("{not json");
    expect(formatChatErrorMessage(new Error('{"error":"   "}'))).toBe(
      '{"error":"   "}'
    );
  });
});

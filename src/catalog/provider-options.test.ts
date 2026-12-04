import { describe, expect, it } from "vitest";

import {
  THINKING_BUDGETS,
  getProviderOptionsForIntelligence,
  isOpenAiReasoningModel,
  resolveProviderOptions,
} from "./provider-options";

describe("resolveProviderOptions", () => {
  it("returns undefined for standard intelligence across all providers", () => {
    expect(resolveProviderOptions("openai", "standard")).toBeUndefined();
    expect(resolveProviderOptions("anthropic", "standard")).toBeUndefined();
    expect(resolveProviderOptions("gemini", "standard")).toBeUndefined();
    expect(resolveProviderOptions("google", "standard")).toBeUndefined();
  });

  it("maps OpenAI intelligence levels to reasoningEffort + auto summary", () => {
    expect(resolveProviderOptions("openai", "low")).toEqual({
      openai: { reasoningEffort: "low", reasoningSummary: "auto" },
    });
    expect(resolveProviderOptions("openai", "medium")).toEqual({
      openai: { reasoningEffort: "medium", reasoningSummary: "auto" },
    });
    expect(resolveProviderOptions("openai", "high")).toEqual({
      openai: { reasoningEffort: "high", reasoningSummary: "auto" },
    });
  });

  it("supports custom reasoningSummary and guards non-reasoning OpenAI models", () => {
    expect(isOpenAiReasoningModel("gpt-5.4")).toBe(true);
    expect(isOpenAiReasoningModel("o3")).toBe(true);
    expect(isOpenAiReasoningModel("o4-mini")).toBe(true);
    expect(isOpenAiReasoningModel("gpt-4.1")).toBe(false);
    expect(isOpenAiReasoningModel("gpt-4o")).toBe(false);

    expect(
      resolveProviderOptions("openai", "high", {
        modelId: "gpt-5.4",
        reasoningSummary: "detailed",
      })
    ).toEqual({
      openai: { reasoningEffort: "high", reasoningSummary: "detailed" },
    });

    expect(
      resolveProviderOptions("openai", "high", { modelId: "gpt-4.1" })
    ).toBeUndefined();
    expect(
      getProviderOptionsForIntelligence("openai", "gpt-4o", "medium")
    ).toBeUndefined();
    expect(
      getProviderOptionsForIntelligence("openai", "o3", "high")
    ).toEqual({
      openai: { reasoningEffort: "high", reasoningSummary: "auto" },
    });
  });

  it("maps Anthropic intelligence levels to thinking budgetTokens", () => {
    expect(resolveProviderOptions("anthropic", "low")).toEqual({
      anthropic: {
        thinking: { budgetTokens: THINKING_BUDGETS.low, type: "enabled" },
      },
    });
    expect(resolveProviderOptions("anthropic", "medium")).toEqual({
      anthropic: {
        thinking: { budgetTokens: THINKING_BUDGETS.medium, type: "enabled" },
      },
    });
    expect(resolveProviderOptions("anthropic", "high")).toEqual({
      anthropic: {
        thinking: { budgetTokens: THINKING_BUDGETS.high, type: "enabled" },
      },
    });
  });

  it("maps Gemini and Google alias to google.thinkingConfig", () => {
    const expected = {
      google: {
        thinkingConfig: {
          includeThoughts: true,
          thinkingBudget: 6000,
        },
      },
    };

    expect(resolveProviderOptions("gemini", "medium")).toEqual(expected);
    expect(resolveProviderOptions("google", "medium")).toEqual(expected);
    expect(resolveProviderOptions(" Gemini ", "high")).toEqual({
      google: {
        thinkingConfig: {
          includeThoughts: true,
          thinkingBudget: 12_000,
        },
      },
    });
  });

  it("allows custom thinking budgets and ignores non-positive overrides", () => {
    expect(
      resolveProviderOptions("anthropic", "high", {
        thinkingBudgets: { high: 24_000 },
      })
    ).toEqual({
      anthropic: {
        thinking: { budgetTokens: 24_000, type: "enabled" },
      },
    });

    expect(
      resolveProviderOptions("anthropic", "low", {
        thinkingBudgets: { low: 0 },
      })
    ).toBeUndefined();
  });

  it("returns undefined for providers without normalized thinking options", () => {
    expect(resolveProviderOptions("mistral", "high")).toBeUndefined();
    expect(resolveProviderOptions("groq", "high")).toBeUndefined();
    expect(resolveProviderOptions("llama", "high")).toBeUndefined();
    expect(resolveProviderOptions("unknown", "medium")).toBeUndefined();
  });
});

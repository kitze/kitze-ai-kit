import { describe, expect, it } from "vitest";

import {
  AI_PROVIDERS,
  AI_PROVIDER_IDS,
  AI_PROVIDER_SECRET_KIND_PREFIX,
  CURATED_AI_PROVIDERS,
  Capability,
  DEFAULT_MODELS,
  DEFAULT_MODEL_BY_PROVIDER,
  PROVIDER_MODEL_CATALOG,
  formatComposerModelLabel,
  getAiProviderSecretKind,
  getDefaultModelForProvider,
  getDefaultModelForProviderFromCatalog,
  getGroupedModelsForProvider,
  getIntelligenceLevelsForModel,
  getModelFromCatalog,
  getModelShortLabel,
  getModelsForProvider,
  getProviderEnabledKey,
  getProviderInfo,
  isAiProviderId,
  listConfiguredAiProviders,
  listConfiguredProviders,
  resolveConfiguredProvider,
  resolveIntelligenceForModel,
  resolveProviderOptions,
} from "./index";

describe("curated model catalog", () => {
  it("provides models and defaults for every curated provider", () => {
    expect(CURATED_AI_PROVIDERS).toEqual([
      "openai",
      "anthropic",
      "gemini",
      "mistral",
      "groq",
    ]);

    for (const providerId of CURATED_AI_PROVIDERS) {
      const models = getModelsForProvider(providerId);
      const defaultModelId = getDefaultModelForProvider(providerId);

      expect(models.length).toBeGreaterThan(0);
      expect(DEFAULT_MODEL_BY_PROVIDER[providerId]).toBe(defaultModelId);
      expect(DEFAULT_MODELS[providerId]).toBe(defaultModelId);
      expect(getModelFromCatalog(providerId, defaultModelId)).toBeDefined();
    }
  });

  it("keeps provider metadata and capabilities accessible", () => {
    expect(AI_PROVIDER_IDS).toContain("openai");
    expect(AI_PROVIDER_IDS).toContain("groq");
    expect(isAiProviderId("anthropic")).toBe(true);
    expect(isAiProviderId("unknown")).toBe(false);

    const openai = getProviderInfo("openai");
    expect(openai?.name).toBe("OpenAI");
    expect(openai?.capabilities).toContain(Capability.ToolStreaming);
    expect(AI_PROVIDERS.length).toBe(AI_PROVIDER_IDS.length);
  });

  it("groups models while preserving declaration order", () => {
    const groups = getGroupedModelsForProvider("openai");
    expect(groups.map((group) => group.label)).toEqual([
      "Flagship",
      "Fast",
      "Reasoning",
      "Legacy",
    ]);
    expect(groups[0]?.models.map((m) => m.id)).toEqual(["gpt-5.5", "gpt-5.4"]);
  });

  it("throws when asking for a default model on an unconfigured provider", () => {
    expect(getDefaultModelForProviderFromCatalog("cohere")).toBeUndefined();
    expect(() => getDefaultModelForProvider("cohere")).toThrow(
      'No default model configured for provider "cohere".'
    );
  });

  it("formats short model labels and composer labels cleanly", () => {
    expect(getModelShortLabel("openai", "gpt-5.5")).toBe("5.5");
    expect(getModelShortLabel("openai", "gpt-5.4")).toBe("5.4");
    expect(getModelShortLabel("openai", "gpt-5.4-mini")).toBe("5.4 Mini");
    expect(getModelShortLabel("openai", "gpt-5.4-nano")).toBe("5.4 Nano");
    expect(getModelShortLabel("anthropic", "claude-sonnet-4-20250514")).toBe(
      "Sonnet 4"
    );
    expect(getModelShortLabel("openai", "custom-model")).toBe("custom-model");

    expect(formatComposerModelLabel("openai", "gpt-5.4", "standard")).toBe(
      "5.4"
    );
    expect(formatComposerModelLabel("openai", "gpt-5.4", "medium")).toBe(
      "5.4 High"
    );
    expect(formatComposerModelLabel("openai", "gpt-5.4", "high")).toBe(
      "5.4 Extra High"
    );
  });

  it("resolves valid intelligence levels per model", () => {
    expect(getIntelligenceLevelsForModel("openai", "gpt-5.4-nano")).toEqual([
      "standard",
    ]);
    expect(getIntelligenceLevelsForModel("openai", "unknown-model")).toEqual([
      "standard",
    ]);

    expect(resolveIntelligenceForModel("openai", "gpt-5.4", "high")).toBe(
      "high"
    );
    expect(resolveIntelligenceForModel("openai", "gpt-5.4-nano", "high")).toBe(
      "standard"
    );
    // Reasoning-only models like o3 do not support "standard"; falls back to first allowed level.
    expect(resolveIntelligenceForModel("openai", "o3", "standard")).toBe("low");
    expect(PROVIDER_MODEL_CATALOG.groq?.length).toBeGreaterThanOrEqual(2);
  });

  it("derives provider preference and secret-vault keys deterministically", () => {
    expect(getProviderEnabledKey("openai")).toBe("aiProviderEnabledopenai");
    expect(AI_PROVIDER_SECRET_KIND_PREFIX).toBe("ai-provider:");
    expect(getAiProviderSecretKind("anthropic")).toBe("ai-provider:anthropic");
  });
});

describe("listConfiguredProviders & resolveConfiguredProvider", () => {
  it("lists configured providers from a simple keys map", () => {
    const result = listConfiguredProviders({
      keys: {
        anthropic: "   ",
        groq: "gsk_test",
        openai: "sk-test",
      },
    });

    expect(result).toEqual([
      { id: "openai", name: "OpenAI" },
      { id: "groq", name: "Groq" },
    ]);
  });

  it("respects explicit enabled flags and custom provider ordering", () => {
    const result = listConfiguredProviders({
      enabled: { groq: true, openai: false },
      keys: { groq: "gsk_test", openai: "sk-test" },
      providers: ["groq", "openai"],
    });

    expect(result).toEqual([{ id: "groq", name: "Groq" }]);
  });

  it("supports preference-key maps via listConfiguredProviders and listConfiguredAiProviders", () => {
    const preferences = {
      aiProviderEnabledanthropic: true,
      aiProviderEnabledopenai: false,
    };
    const keys = {
      anthropic: "sk-ant-123",
      openai: "sk-openai-123",
    };

    expect(listConfiguredProviders(preferences, keys)).toEqual([
      { id: "anthropic", name: "Anthropic" },
    ]);
    expect(listConfiguredAiProviders(preferences, keys)).toEqual([
      { id: "anthropic", name: "Anthropic" },
    ]);
  });

  it("resolves a requested provider with validated intelligence and providerOptions", () => {
    const resolved = resolveConfiguredProvider({
      intelligence: "high",
      keys: { anthropic: " sk-ant-secret ", openai: "sk-openai-secret" },
      providerId: "anthropic",
    });

    expect(resolved).toEqual({
      ok: true,
      value: {
        apiKey: "sk-ant-secret",
        intelligence: "high",
        modelId: "claude-sonnet-4-20250514",
        providerId: "anthropic",
        providerOptions: {
          anthropic: {
            thinking: {
              budgetTokens: 12_000,
              type: "enabled",
            },
          },
        },
      },
    });
  });

  it("falls back to the first configured provider when none is requested", () => {
    const resolved = resolveConfiguredProvider({
      intelligence: "medium",
      keys: { gemini: "AIza-test" },
    });

    expect(resolved).toEqual({
      ok: true,
      value: {
        apiKey: "AIza-test",
        intelligence: "medium",
        modelId: "gemini-2.5-flash-preview-05-20",
        providerId: "gemini",
        providerOptions: {
          google: {
            thinkingConfig: {
              includeThoughts: true,
              thinkingBudget: 6000,
            },
          },
        },
      },
    });
  });

  it("returns structured errors when unsupported or unconfigured", () => {
    expect(
      resolveConfiguredProvider({
        keys: { openai: "sk-test" },
        providerId: "not-a-provider",
      })
    ).toEqual({
      error: "Unsupported AI provider.",
      ok: false,
      status: 400,
    });

    expect(
      resolveConfiguredProvider({
        enabled: { openai: false },
        keys: { openai: "sk-test" },
        providerId: "openai",
      })
    ).toMatchObject({ ok: false, status: 400 });

    expect(resolveConfiguredProvider({ keys: {} })).toMatchObject({
      ok: false,
      status: 400,
    });

    // Supported provider without a default model returns structured error instead of throwing
    expect(
      resolveConfiguredProvider({
        keys: { cohere: "cohere-key" },
        providerId: "cohere",
        providers: ["cohere"],
      })
    ).toEqual({
      error: "No model configured for the selected AI provider.",
      ok: false,
      status: 400,
    });
    expect(
      resolveConfiguredProvider({
        keys: { cohere: "cohere-key" },
        providers: ["cohere"],
      })
    ).toEqual({
      error: "No model configured for the selected AI provider.",
      ok: false,
      status: 400,
    });
    expect(
      resolveConfiguredProvider({
        keys: { cohere: "cohere-key" },
        modelId: "command-r-plus",
        providerId: "cohere",
        providers: ["cohere"],
      })
    ).toMatchObject({
      ok: true,
      value: { modelId: "command-r-plus", providerId: "cohere" },
    });
  });

  it("advertises only intelligence levels backed by providerOptions and rejects non-integer thinking budgets", () => {
    for (const [providerId, models] of Object.entries(PROVIDER_MODEL_CATALOG)) {
      for (const model of models ?? []) {
        for (const level of model.intelligenceLevels) {
          if (level === "standard") {
            continue;
          }
          const opts = resolveProviderOptions(providerId, level, {
            modelId: model.id,
          });
          expect(opts, `${providerId}/${model.id}/${level}`).toBeDefined();
        }
      }
    }

    // TypeScript assignability check to JSON-record providerOptions shape
    type JsonRecord = Record<string, Record<string, unknown>>;
    const assignable: JsonRecord | undefined = resolveProviderOptions(
      "openai",
      "high",
      { modelId: "gpt-5.4" }
    );
    expect(assignable).toBeDefined();

    for (const badBudget of [Number.POSITIVE_INFINITY, Number.NaN, 12.5, 0, -100]) {
      expect(
        resolveProviderOptions("anthropic", "high", {
          thinkingBudgets: { high: badBudget },
        })
      ).toBeUndefined();
      expect(
        resolveProviderOptions("google", "high", {
          thinkingBudgets: { high: badBudget },
        })
      ).toBeUndefined();
    }
  });
});

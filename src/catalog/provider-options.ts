import type { IntelligenceLevel } from "./model-catalog-data";

export type ReasoningEffortLevel = Exclude<IntelligenceLevel, "standard">;

export const THINKING_BUDGETS: Readonly<Record<IntelligenceLevel, number>> = {
  high: 12_000,
  low: 2000,
  medium: 6000,
  standard: 0,
};

export type AnthropicProviderOptions = {
  anthropic: {
    thinking: {
      budgetTokens: number;
      type: "enabled";
    };
  };
};

export type GoogleProviderOptions = {
  google: {
    thinkingConfig: {
      includeThoughts: true;
      thinkingBudget: number;
    };
  };
};

export type OpenAiProviderOptions = {
  openai: {
    reasoningEffort: ReasoningEffortLevel;
    /**
     * Without a summary request OpenAI reasons silently; `"auto"` streams
     * reasoning parts the chat UI can display.
     */
    reasoningSummary: "auto" | "concise" | "detailed";
  };
};

export type IntelligenceProviderOptions =
  | AnthropicProviderOptions
  | GoogleProviderOptions
  | OpenAiProviderOptions;

export interface ResolveProviderOptionsConfig {
  /**
   * Optional model ID. When supplied for OpenAI, non-reasoning models (such as
   * `gpt-4.1` or `gpt-4o`) return `undefined` so the API does not reject
   * `reasoningEffort`.
   */
  modelId?: string | undefined;
  /** Override the OpenAI `reasoningSummary` value (defaults to `"auto"`). */
  reasoningSummary?: "auto" | "concise" | "detailed" | undefined;
  /** Override thinking token budgets per non-standard intelligence level. */
  thinkingBudgets?:
    | Partial<Record<ReasoningEffortLevel, number>>
    | undefined;
}

/**
 * Returns whether an OpenAI model accepts `reasoningEffort` / `reasoningSummary`.
 * Non-reasoning models like `gpt-4.1` or `gpt-4o` reject those parameters.
 */
export const isOpenAiReasoningModel = (modelId: string): boolean =>
  modelId.startsWith("o") || modelId.startsWith("gpt-5");

/**
 * Normalizes a cross-provider `IntelligenceLevel` (`standard` / `low` / `medium`
 * / `high`) into the provider-specific options object expected by the Vercel AI
 * SDK (`openai.reasoningEffort` + `reasoningSummary`, `anthropic.thinking`,
 * `google.thinkingConfig`).
 */
export const resolveProviderOptions = (
  provider: string,
  intelligence: IntelligenceLevel,
  config?: ResolveProviderOptionsConfig
): IntelligenceProviderOptions | undefined => {
  if (intelligence === "standard") {
    return undefined;
  }

  const normalizedProvider = provider.trim().toLowerCase();

  switch (normalizedProvider) {
    case "openai": {
      if (
        config?.modelId !== undefined &&
        !isOpenAiReasoningModel(config.modelId)
      ) {
        return undefined;
      }

      return {
        openai: {
          reasoningEffort: intelligence,
          reasoningSummary: config?.reasoningSummary ?? "auto",
        },
      };
    }

    case "anthropic": {
      const budget =
        config?.thinkingBudgets?.[intelligence] ??
        THINKING_BUDGETS[intelligence];

      if (!Number.isSafeInteger(budget) || budget <= 0) {
        return undefined;
      }

      return {
        anthropic: {
          thinking: {
            budgetTokens: budget,
            type: "enabled",
          },
        },
      };
    }

    case "gemini":
    case "google": {
      const budget =
        config?.thinkingBudgets?.[intelligence] ??
        THINKING_BUDGETS[intelligence];

      if (!Number.isSafeInteger(budget) || budget <= 0) {
        return undefined;
      }

      return {
        google: {
          thinkingConfig: {
            includeThoughts: true,
            thinkingBudget: budget,
          },
        },
      };
    }

    default: {
      return undefined;
    }
  }
};

/**
 * Convenience 3-argument wrapper matching `(providerId, modelId, intelligence)`.
 */
export const getProviderOptionsForIntelligence = (
  providerId: string,
  modelId: string,
  intelligence: IntelligenceLevel
): IntelligenceProviderOptions | undefined =>
  resolveProviderOptions(providerId, intelligence, { modelId });

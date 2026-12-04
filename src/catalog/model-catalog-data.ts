import type { AiProviderId } from "./providers";

export type IntelligenceLevel = "standard" | "low" | "medium" | "high";

export const INTELLIGENCE_LEVELS = [
  "standard",
  "low",
  "medium",
  "high",
] as const satisfies readonly IntelligenceLevel[];

export interface ProviderModelDefinition {
  group: string;
  id: string;
  label: string;
  description?: string;
  supportsThinking?: boolean;
  intelligenceLevels: readonly IntelligenceLevel[];
}

export const DEFAULT_MODEL_BY_PROVIDER: Partial<Record<AiProviderId, string>> =
  {
    anthropic: "claude-sonnet-4-20250514",
    gemini: "gemini-2.5-flash-preview-05-20",
    groq: "llama-3.3-70b-versatile",
    llama: "llama-3.3-70b-versatile",
    mistral: "mistral-small-latest",
    openai: "gpt-5.4",
  };

/** Alias of `DEFAULT_MODEL_BY_PROVIDER` for drop-in compatibility with server helpers. */
export const DEFAULT_MODELS: Partial<Record<AiProviderId, string>> =
  DEFAULT_MODEL_BY_PROVIDER;

export const PROVIDER_MODEL_CATALOG: Partial<
  Record<AiProviderId, readonly ProviderModelDefinition[]>
> = {
  anthropic: [
    {
      group: "Flagship",
      id: "claude-opus-4-20250514",
      intelligenceLevels: ["standard", "low", "medium", "high"],
      label: "Claude Opus 4",
      supportsThinking: true,
    },
    {
      group: "Flagship",
      id: "claude-sonnet-4-20250514",
      intelligenceLevels: ["standard", "low", "medium", "high"],
      label: "Claude Sonnet 4",
      supportsThinking: true,
    },
    {
      group: "Fast",
      id: "claude-3-5-haiku-20241022",
      intelligenceLevels: ["standard"],
      label: "Claude 3.5 Haiku",
    },
  ],
  gemini: [
    {
      group: "Flagship",
      id: "gemini-2.5-pro-preview-05-06",
      intelligenceLevels: ["standard", "medium", "high"],
      label: "Gemini 2.5 Pro",
      supportsThinking: true,
    },
    {
      group: "Fast",
      id: "gemini-2.5-flash-preview-05-20",
      intelligenceLevels: ["standard", "low", "medium", "high"],
      label: "Gemini 2.5 Flash",
      supportsThinking: true,
    },
    {
      group: "Legacy",
      id: "gemini-2.0-flash",
      intelligenceLevels: ["standard", "low", "medium", "high"],
      label: "Gemini 2.0 Flash",
    },
  ],
  groq: [
    {
      group: "Flagship",
      id: "llama-3.3-70b-versatile",
      intelligenceLevels: ["standard"],
      label: "Llama 3.3 70B",
    },
    {
      group: "Fast",
      id: "llama-3.1-8b-instant",
      intelligenceLevels: ["standard"],
      label: "Llama 3.1 8B Instant",
    },
    {
      group: "Reasoning",
      id: "deepseek-r1-distill-llama-70b",
      intelligenceLevels: ["standard"],
      label: "DeepSeek R1 Distill 70B",
      supportsThinking: true,
    },
  ],
  llama: [
    {
      group: "Models",
      id: "llama-3.3-70b-versatile",
      intelligenceLevels: ["standard"],
      label: "Llama 3.3 70B",
    },
  ],
  mistral: [
    {
      group: "Flagship",
      id: "mistral-large-latest",
      intelligenceLevels: ["standard", "medium", "high"],
      label: "Mistral Large",
    },
    {
      group: "Fast",
      id: "mistral-small-latest",
      intelligenceLevels: ["standard"],
      label: "Mistral Small",
    },
  ],
  openai: [
    {
      group: "Flagship",
      id: "gpt-5.5",
      intelligenceLevels: ["standard", "medium", "high"],
      label: "GPT-5.5",
      supportsThinking: true,
    },
    {
      group: "Flagship",
      id: "gpt-5.4",
      intelligenceLevels: ["standard", "medium", "high"],
      label: "GPT-5.4",
      supportsThinking: true,
    },
    {
      group: "Fast",
      id: "gpt-5.4-mini",
      intelligenceLevels: ["standard", "low", "medium"],
      label: "GPT-5.4 Mini",
    },
    {
      group: "Fast",
      id: "gpt-5.4-nano",
      intelligenceLevels: ["standard"],
      label: "GPT-5.4 Nano",
    },
    {
      group: "Fast",
      id: "gpt-4.1-mini",
      intelligenceLevels: ["standard"],
      label: "GPT-4.1 Mini",
    },
    {
      group: "Reasoning",
      id: "o3",
      intelligenceLevels: ["low", "medium", "high"],
      label: "o3",
      supportsThinking: true,
    },
    {
      group: "Reasoning",
      id: "o4-mini",
      intelligenceLevels: ["low", "medium", "high"],
      label: "o4-mini",
      supportsThinking: true,
    },
    {
      group: "Reasoning",
      id: "o3-mini",
      intelligenceLevels: ["low", "medium", "high"],
      label: "o3-mini",
      supportsThinking: true,
    },
    {
      group: "Legacy",
      id: "gpt-4.1",
      intelligenceLevels: ["standard", "medium", "high"],
      label: "GPT-4.1",
    },
    {
      group: "Legacy",
      id: "gpt-4o",
      intelligenceLevels: ["standard", "medium", "high"],
      label: "GPT-4o",
    },
  ],
};

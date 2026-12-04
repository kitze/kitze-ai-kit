import { Capability } from "./capabilities";
import type { CapabilityType } from "./capabilities";

export interface AiProviderInfo {
  id: string;
  name: string;
  description?: string;
  capabilities: readonly CapabilityType[];
  logoUrl?: string;
}

const defineAiProviders = <const TProviders extends readonly AiProviderInfo[]>(
  providers: TProviders
) => providers;

export const AI_PROVIDERS = defineAiProviders([
  {
    capabilities: [
      Capability.ImageInput,
      Capability.ImageGeneration,
      Capability.ObjectGeneration,
      Capability.ToolUsage,
      Capability.ToolStreaming,
      Capability.CodeGeneration,
      Capability.FunctionCalling,
      Capability.VisionAnalysis,
    ],
    id: "openai",
    name: "OpenAI",
  },
  {
    capabilities: [
      Capability.ImageInput,
      Capability.ObjectGeneration,
      Capability.ToolUsage,
      Capability.ToolStreaming,
      Capability.CodeGeneration,
      Capability.VisionAnalysis,
    ],
    id: "anthropic",
    name: "Anthropic",
  },
  {
    capabilities: [
      Capability.ImageInput,
      Capability.ImageGeneration,
      Capability.ObjectGeneration,
      Capability.ToolUsage,
      Capability.VisionAnalysis,
    ],
    id: "gemini",
    name: "Google Gemini",
  },
  {
    capabilities: [
      Capability.ObjectGeneration,
      Capability.ToolUsage,
      Capability.CodeGeneration,
    ],
    id: "mistral",
    name: "Mistral AI",
  },
  {
    capabilities: [
      Capability.ObjectGeneration,
      Capability.ToolUsage,
      Capability.ToolStreaming,
      Capability.CodeGeneration,
    ],
    id: "groq",
    name: "Groq",
  },
  {
    capabilities: [
      Capability.ObjectGeneration,
      Capability.ToolUsage,
      Capability.CodeGeneration,
    ],
    id: "llama",
    name: "Llama",
  },
  {
    capabilities: [
      Capability.ImageInput,
      Capability.ImageGeneration,
      Capability.ObjectGeneration,
      Capability.ToolUsage,
      Capability.ToolStreaming,
    ],
    id: "xai",
    name: "xAI Grok",
  },
  {
    capabilities: [Capability.ObjectGeneration, Capability.ToolUsage],
    id: "cohere",
    name: "Cohere",
  },
  {
    capabilities: [
      Capability.ObjectGeneration,
      Capability.ToolUsage,
      Capability.ToolStreaming,
    ],
    id: "perplexity",
    name: "Perplexity",
  },
  {
    capabilities: [
      Capability.ImageInput,
      Capability.ObjectGeneration,
      Capability.ToolUsage,
      Capability.ToolStreaming,
    ],
    id: "azure",
    name: "Azure OpenAI",
  },
  {
    capabilities: [
      Capability.ImageInput,
      Capability.ImageGeneration,
      Capability.ObjectGeneration,
      Capability.ToolUsage,
      Capability.ToolStreaming,
    ],
    id: "amazon-bedrock",
    name: "Amazon Bedrock",
  },
]);

export type AiProviderId = (typeof AI_PROVIDERS)[number]["id"];

export const AI_PROVIDER_IDS: readonly AiProviderId[] = AI_PROVIDERS.map(
  (provider) => provider.id
);

/** Core providers shipped with curated model catalogs and defaults. */
export const CURATED_AI_PROVIDERS: readonly AiProviderId[] = [
  "openai",
  "anthropic",
  "gemini",
  "mistral",
  "groq",
];

/** Default allowlist checked by provider resolution helpers (includes `llama` alias for Groq-backed Llama). */
export const ENABLED_AI_PROVIDERS: readonly AiProviderId[] = [
  "openai",
  "anthropic",
  "gemini",
  "mistral",
  "groq",
  "llama",
];

export const isAiProviderId = (value: string): value is AiProviderId =>
  AI_PROVIDER_IDS.some((configuredId) => configuredId === value);

export const getProviderInfo = (
  providerId: AiProviderId
): AiProviderInfo | undefined =>
  AI_PROVIDERS.find((provider) => provider.id === providerId);

export const getProviderEnabledKey = <TProviderId extends string>(
  providerId: TProviderId
): `aiProviderEnabled${TProviderId}` => `aiProviderEnabled${providerId}`;

/**
 * Namespace prefix for BYOK provider API keys stored in a secret vault
 * (e.g. `ai-provider:openai`).
 */
export const AI_PROVIDER_SECRET_KIND_PREFIX = "ai-provider:";

export const getAiProviderSecretKind = <TProviderId extends string>(
  providerId: TProviderId
): `${typeof AI_PROVIDER_SECRET_KIND_PREFIX}${TProviderId}` =>
  `${AI_PROVIDER_SECRET_KIND_PREFIX}${providerId}`;

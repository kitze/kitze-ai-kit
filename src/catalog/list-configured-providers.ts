import {
  getDefaultModelForProviderFromCatalog,
  resolveIntelligenceForModel,
} from "./model-catalog";
import type { IntelligenceLevel } from "./model-catalog-data";
import { resolveProviderOptions } from "./provider-options";
import type { IntelligenceProviderOptions } from "./provider-options";
import {
  AI_PROVIDERS,
  ENABLED_AI_PROVIDERS,
  getProviderEnabledKey,
  isAiProviderId,
} from "./providers";
import type { AiProviderId } from "./providers";

export interface ConfiguredAiProvider {
  id: AiProviderId;
  name: string;
}

export type AiProviderPreferences = Partial<
  Record<`aiProviderEnabled${AiProviderId}`, boolean | undefined>
> &
  Record<string, unknown>;

export type AiProviderKeyMap = Partial<
  Record<AiProviderId, string | undefined>
>;

export interface ListConfiguredProvidersInput {
  /**
   * Optional per-provider enabled map (either `{ openai: true }` or preference
   * keys `{ aiProviderEnabledopenai: true }`). When omitted, any provider with
   * a non-empty API key in `keys` is treated as enabled.
   */
  enabled?:
    | Partial<Record<AiProviderId, boolean | undefined>>
    | AiProviderPreferences
    | undefined;
  /** Map of provider IDs to API keys. Blank / whitespace-only keys are ignored. */
  keys: AiProviderKeyMap;
  /** Ordered provider allowlist (defaults to `ENABLED_AI_PROVIDERS`). */
  providers?: readonly AiProviderId[] | undefined;
}

const isProviderEnabled = (
  enabled: ListConfiguredProvidersInput["enabled"],
  providerId: AiProviderId
): boolean => {
  if (enabled === undefined) {
    return true;
  }

  const direct = (enabled as Record<string, unknown>)[providerId];

  if (typeof direct === "boolean") {
    return direct;
  }

  return Boolean(
    (enabled as Record<string, unknown>)[getProviderEnabledKey(providerId)]
  );
};

const isInputObject = (
  value: ListConfiguredProvidersInput | AiProviderPreferences
): value is ListConfiguredProvidersInput =>
  "keys" in value && typeof value.keys === "object" && value.keys !== null;

/**
 * Lists AI providers that are enabled and have a non-empty API key.
 *
 * Accepts either a framework-agnostic `{ keys, enabled?, providers? }` object
 * or the `(preferences, providerKeys, providers?)` pair used in preference-key
 * stores (`aiProviderEnabled<id>`).
 */
export function listConfiguredProviders(
  input: ListConfiguredProvidersInput
): ConfiguredAiProvider[];
export function listConfiguredProviders(
  preferences: AiProviderPreferences,
  providerKeys: AiProviderKeyMap,
  providers?: readonly AiProviderId[]
): ConfiguredAiProvider[];
export function listConfiguredProviders(
  inputOrPreferences: ListConfiguredProvidersInput | AiProviderPreferences,
  providerKeys?: AiProviderKeyMap,
  providersArg?: readonly AiProviderId[]
): ConfiguredAiProvider[] {
  const keys =
    providerKeys !== undefined
      ? providerKeys
      : isInputObject(inputOrPreferences)
        ? inputOrPreferences.keys
        : {};
  const enabled =
    providerKeys !== undefined
      ? (inputOrPreferences as AiProviderPreferences)
      : isInputObject(inputOrPreferences)
        ? inputOrPreferences.enabled
        : undefined;
  const providers =
    providersArg ??
    (isInputObject(inputOrPreferences)
      ? inputOrPreferences.providers
      : undefined) ??
    ENABLED_AI_PROVIDERS;

  return providers.flatMap((providerId) => {
    const apiKey = keys[providerId]?.trim();

    if (!apiKey || !isProviderEnabled(enabled, providerId)) {
      return [];
    }

    const provider = AI_PROVIDERS.find((entry) => entry.id === providerId);

    return [
      {
        id: providerId,
        name: provider?.name ?? providerId,
      },
    ];
  });
}

/** Alias matching `(preferences, providerKeys)` call sites. */
export const listConfiguredAiProviders = (
  preferences: AiProviderPreferences,
  providerKeys: AiProviderKeyMap,
  providers?: readonly AiProviderId[]
): ConfiguredAiProvider[] =>
  listConfiguredProviders(preferences, providerKeys, providers);

export interface ResolvedConfiguredProvider {
  apiKey: string;
  intelligence: IntelligenceLevel;
  modelId: string;
  providerId: AiProviderId;
  providerOptions: IntelligenceProviderOptions | undefined;
}

export type ResolveConfiguredProviderResult =
  | { ok: true; value: ResolvedConfiguredProvider }
  | { error: string; ok: false; status: number };

export interface ResolveConfiguredProviderInput
  extends ListConfiguredProvidersInput {
  intelligence?: IntelligenceLevel | undefined;
  modelId?: string | undefined;
  providerId?: string | undefined;
}

/**
 * Resolves the requested (or first configured) provider, its model ID, trimmed
 * API key, validated intelligence level, and normalized provider options.
 */
export const resolveConfiguredProvider = (
  input: ResolveConfiguredProviderInput
): ResolveConfiguredProviderResult => {
  const allowedProviders = input.providers ?? ENABLED_AI_PROVIDERS;
  const requestedProviderId = input.providerId;
  const requestedIntelligence = input.intelligence ?? "standard";

  const finalize = (
    providerId: AiProviderId,
    apiKey: string
  ): ResolveConfiguredProviderResult => {
    const modelId =
      input.modelId?.trim() ||
      getDefaultModelForProviderFromCatalog(providerId);

    if (!modelId) {
      return {
        error: "No model configured for the selected AI provider.",
        ok: false,
        status: 400,
      };
    }

    const intelligence = resolveIntelligenceForModel(
      providerId,
      modelId,
      requestedIntelligence
    );
    const providerOptions = resolveProviderOptions(providerId, intelligence, {
      modelId,
    });

    return {
      ok: true,
      value: {
        apiKey,
        intelligence,
        modelId,
        providerId,
        providerOptions,
      },
    };
  };

  if (requestedProviderId) {
    if (
      !isAiProviderId(requestedProviderId) ||
      !allowedProviders.includes(requestedProviderId)
    ) {
      return {
        error: "Unsupported AI provider.",
        ok: false,
        status: 400,
      };
    }

    const apiKey = input.keys[requestedProviderId]?.trim() ?? "";

    if (!apiKey || !isProviderEnabled(input.enabled, requestedProviderId)) {
      return {
        error:
          "Selected AI provider is not enabled or is missing an API key. Configure it in Settings.",
        ok: false,
        status: 400,
      };
    }

    return finalize(requestedProviderId, apiKey);
  }

  for (const providerId of allowedProviders) {
    const apiKey = input.keys[providerId]?.trim() ?? "";

    if (!apiKey || !isProviderEnabled(input.enabled, providerId)) {
      continue;
    }

    return finalize(providerId, apiKey);
  }

  return {
    error:
      "No AI provider is configured. Enable a provider and add an API key in Settings.",
    ok: false,
    status: 400,
  };
};

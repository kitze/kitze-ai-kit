import {
  DEFAULT_MODEL_BY_PROVIDER,
  DEFAULT_MODELS,
  INTELLIGENCE_LEVELS,
  PROVIDER_MODEL_CATALOG,
} from "./model-catalog-data";
import type {
  IntelligenceLevel,
  ProviderModelDefinition,
} from "./model-catalog-data";
import type { AiProviderId } from "./providers";

export type {
  IntelligenceLevel,
  ProviderModelDefinition,
} from "./model-catalog-data";

export {
  DEFAULT_MODEL_BY_PROVIDER,
  DEFAULT_MODELS,
  INTELLIGENCE_LEVELS,
  PROVIDER_MODEL_CATALOG,
};

export interface GroupedProviderModels {
  label: string;
  models: ProviderModelDefinition[];
}

export const INTELLIGENCE_LEVEL_LABELS: Record<IntelligenceLevel, string> = {
  high: "High",
  low: "Low",
  medium: "Medium",
  standard: "Standard",
};

export const INTELLIGENCE_COMPOSER_LABELS: Record<IntelligenceLevel, string> = {
  high: "Extra High",
  low: "Low",
  medium: "High",
  standard: "Standard",
};

export const getModelsForProvider = (
  providerId: AiProviderId
): readonly ProviderModelDefinition[] =>
  PROVIDER_MODEL_CATALOG[providerId] ?? [];

export const getGroupedModelsForProvider = (
  providerId: AiProviderId
): GroupedProviderModels[] => {
  const grouped = new Map<string, ProviderModelDefinition[]>();

  for (const model of getModelsForProvider(providerId)) {
    const existing = grouped.get(model.group) ?? [];
    existing.push(model);
    grouped.set(model.group, existing);
  }

  return [...grouped.entries()].map(([label, models]) => ({
    label,
    models,
  }));
};

export const getDefaultModelForProviderFromCatalog = (
  providerId: AiProviderId
): string | undefined =>
  DEFAULT_MODEL_BY_PROVIDER[providerId] ??
  getModelsForProvider(providerId)[0]?.id;

export const getDefaultModelForProvider = (
  providerId: AiProviderId
): string => {
  const modelId = getDefaultModelForProviderFromCatalog(providerId);

  if (!modelId) {
    throw new Error(
      `No default model configured for provider "${providerId}".`
    );
  }

  return modelId;
};

export const getModelFromCatalog = (
  providerId: AiProviderId,
  modelId: string
): ProviderModelDefinition | undefined =>
  getModelsForProvider(providerId).find((entry) => entry.id === modelId);

export const getModelShortLabel = (
  providerId: AiProviderId,
  modelId: string
): string => {
  const model = getModelFromCatalog(providerId, modelId);

  if (!model) {
    return modelId;
  }

  if (providerId === "openai") {
    if (model.id.startsWith("gpt-5.5")) {
      return "5.5";
    }
    if (model.id.startsWith("gpt-5.4-mini")) {
      return "5.4 Mini";
    }
    if (model.id.startsWith("gpt-5.4-nano")) {
      return "5.4 Nano";
    }
    if (model.id.startsWith("gpt-5.4")) {
      return "5.4";
    }
  }

  return model.label.replace(/^GPT-/u, "").replace(/^Claude /u, "");
};

export const getIntelligenceLevelsForModel = (
  providerId: AiProviderId,
  modelId: string
): readonly IntelligenceLevel[] => {
  const model = getModelFromCatalog(providerId, modelId);
  return model?.intelligenceLevels ?? ["standard"];
};

export const resolveIntelligenceForModel = (
  providerId: AiProviderId,
  modelId: string,
  intelligence: IntelligenceLevel
): IntelligenceLevel => {
  const allowed = getIntelligenceLevelsForModel(providerId, modelId);

  if (allowed.includes(intelligence)) {
    return intelligence;
  }

  return allowed.includes("standard") ? "standard" : (allowed[0] ?? "standard");
};

export const formatComposerModelLabel = (
  providerId: AiProviderId,
  modelId: string,
  intelligence: IntelligenceLevel
): string => {
  const shortModel = getModelShortLabel(providerId, modelId);
  const intelligenceLabel = INTELLIGENCE_COMPOSER_LABELS[intelligence];

  if (intelligence === "standard") {
    return shortModel;
  }

  return `${shortModel} ${intelligenceLabel}`;
};

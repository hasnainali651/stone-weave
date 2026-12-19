/**
 * lib/models.ts
 *
 * Frontend model registry for the model selector UI.
 * Mirrors the worker's MODEL_REGISTRY_BY_PROVIDER.
 */

export interface ModelInfo {
  id: string;
  name: string;
  provider: "anthropic" | "openai" | "google" | "deepseek";
  tier: "normal" | "premium";
  speed: "very-fast" | "fast" | "medium";
  quality: "medium" | "high";
  description: string;
  supportsVision: boolean;
  maxOutputTokens: number;
  tag?: string;
  isThinking?: boolean;
  hasNotice?: boolean;
  isUnavailable?: boolean;
}

export const MODELS: ModelInfo[] = [
  {
    id: "gemini-3-8-flash",
    provider: "google",
    name: "Gemini 3.8 Flash",
    tier: "normal",
    speed: "very-fast",
    quality: "high",
    supportsVision: true,
    maxOutputTokens: 16384,
    description: "Fast and capable Google Flash model available on every plan.",
  },
  {
    id: "gemini-3-6-flash",
    provider: "google",
    name: "Gemini 3.6 Flash",
    tier: "normal",
    speed: "fast",
    quality: "medium",
    supportsVision: true,
    maxOutputTokens: 16384,
    description: "Lightweight Google Flash model for quick iterations and edits.",
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    name: "Claude Haiku 5.5",
    tier: "normal",
    speed: "very-fast",
    quality: "high",
    supportsVision: true,
    maxOutputTokens: 16384,
    description: "Fast, low-cost Anthropic model for everyday coding and Q&A.",
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    name: "DeepSeek Flash",
    tier: "normal",
    speed: "fast",
    quality: "high",
    supportsVision: false,
    maxOutputTokens: 16384,
    description: "Fast, cost-effective DeepSeek coding and reasoning model.",
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    name: "Claude Sonnet 5.5",
    tier: "premium",
    speed: "medium",
    quality: "high",
    supportsVision: true,
    maxOutputTokens: 16384,
    description: "Best code quality. Ideal for complex features and architecture.",
  },
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    name: "Claude Opus 5.5",
    tier: "premium",
    speed: "medium",
    quality: "high",
    supportsVision: true,
    maxOutputTokens: 16384,
    description: "Flagship reasoning and architecture model for demanding tasks.",
  },
];

export const DEFAULT_MODEL_ID = "gemini-3-8-flash";

export const PROVIDER_LABELS: Record<string, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
  deepseek: "DeepSeek",
};

export const PROVIDER_ORDER: Array<
  "anthropic" | "openai" | "google" | "deepseek"
> = ["anthropic", "openai", "google", "deepseek"];

/**
 * Finds a model by ID from the MODELS array, mapping retired legacy IDs
 * saved on older projects onto their active replacement slots.
 */
export function getModelById(id: string): ModelInfo | undefined {
  if (id === "gemini-2-flash") {
    return MODELS.find((m) => m.id === "gemini-3-8-flash");
  }
  if (id === "gemini-2-pro") {
    return MODELS.find((m) => m.id === "gemini-3-6-flash");
  }
  if (id === "claude-haiku-3-5") {
    return MODELS.find((m) => m.id === "claude-haiku-5-5");
  }
  if (id === "claude-sonnet-4-5" || id === "claude-sonnet-4-6") {
    return MODELS.find((m) => m.id === "claude-sonnet-5-5");
  }
  if (id === "claude-opus-4-6") {
    return MODELS.find((m) => m.id === "claude-opus-5-5");
  }
  if (id === "deepseek-v3" || id === "deepseek-r1") {
    return MODELS.find((m) => m.id === "deepseek-flash");
  }
  if (id === "gpt-4o-mini") {
    return MODELS.find((m) => m.id === "claude-haiku-5-5");
  }
  if (id === "gpt-4o") {
    return MODELS.find((m) => m.id === "claude-sonnet-5-5");
  }
  return MODELS.find((m) => m.id === id);
}

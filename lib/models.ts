/**
 * lib/models.ts
 *
 * Frontend model registry for the model selector UI.
 * Mirrors the worker's MODEL_REGISTRY_BY_PROVIDER.
 */
export interface ModelInfo {
  id: string;
  name: string;
  provider: "anthropic" | "openai" | "google" | "deepseek" | "cloudflare";
  tier: "normal" | "premium";
  speed: "very-fast" | "fast" | "medium" | "varies";
  quality: "medium" | "high";
  description: string;
  supportsVision: boolean;
  maxOutputTokens: number;
  tag?: string;
  isThinking?: boolean;
  hasNotice?: boolean;
  isUnavailable?: boolean;
}

/** Get model from MODELS array by id */
export function getModelById(modelId: string): ModelInfo | undefined {
  return MODELS.find((model) => model.id === modelId);
}

/** Limestone effort level sent to the server (only for the `limestone` model). */
export type LimestoneEffort = "standard" | "low" | "medium" | "high";

export const LIMESTONE_EFFORT_LABELS: Record<LimestoneEffort, string> = {
  standard: "Standard",
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const DEFAULT_MODEL_ID = "gemini-3-8-flash";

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
  {
    id: "limestone",
    provider: "cloudflare",
    name: "Limestone",
    tier: "normal",
    speed: "varies",
    quality: "high",
    supportsVision: false,
    maxOutputTokens: 6000,
    description: "StoneWeave's pooled model. Pick an effort level to trade speed for depth.",
    tag: "limestone",
    isThinking: true,
  },
];
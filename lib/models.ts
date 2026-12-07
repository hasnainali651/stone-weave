/**
 * lib/models.ts
 *
 * Frontend model registry for the model selector UI.
 * Mirrors the worker's MODEL_REGISTRY but includes UI-specific
 * metadata like speed indicators, quality badges, and descriptions.
 *
 * This file is the single source of truth for model display info
 * on the frontend. The worker has its own registry for API routing.
 *
 * Used by: components/editor/model-selector.tsx
 */

/**
 * Metadata for a single model displayed in the model selector.
 *
 * @property id - Unique model ID sent to the API (e.g., "claude-sonnet-4-5")
 * @property name - Human-readable display name
 * @property provider - Provider group for UI section headers
 * @property tier - "fast" (free) or "premium" (Pro only)
 * @property speed - Relative speed indicator
 * @property quality - Relative quality indicator
 * @property creditCost - Credits consumed per generation
 * @property description - Short description shown in the dropdown
 */
export interface ModelInfo {
  id: string;
  name: string;
  provider: "anthropic" | "openai" | "google" | "deepseek";
  tier: "normal" | "premium";
  speed: "very-fast" | "fast" | "medium";
  quality: "medium" | "high";
  creditCost: number;
  description: string;
  supportsVision: boolean;
  maxOutputTokens: number;
  tag?: string;
  isThinking?: boolean;
  hasNotice?: boolean;
  isUnavailable?: boolean;
}

/**
 * All supported AI models grouped by provider.
 * Order matches the Phase 7 spec — providers listed as:
 * Anthropic → OpenAI → Google → DeepSeek
 */
export const MODELS: ModelInfo[] = [
  {
    id: "gemini-2-flash",
    provider: "google",
    name: "Gemini 3.5 Flash",
    tier: "normal",
    speed: "very-fast",
    quality: "high",
    creditCost: 12,
    supportsVision: true,
    maxOutputTokens: 16384,
    description: "Fast and capable Google model available on the free tier.",
  },
  {
    id: "gemini-2-pro",
    provider: "google",
    name: "Gemini 3.5 Flash Lite",
    tier: "normal",
    speed: "medium",
    quality: "high",
    creditCost: 8,
    supportsVision: true,
    maxOutputTokens: 16384,
    description: "Lightest Google model. Best for quick edits and low-latency responses.",
  },
  {
    id: "claude-sonnet-4-5",
    provider: "anthropic",
    name: "Claude Sonnet 4.5",
    tier: "premium",
    speed: "medium",
    quality: "high",
    creditCost: 12,
    supportsVision: true,
    maxOutputTokens: 16384,
    description: "Best code quality. Ideal for complex features and architecture.",
  },
  {
    id: "claude-haiku-3-5",
    provider: "anthropic",
    name: "Claude Haiku 3.5",
    tier: "normal",
    speed: "fast",
    quality: "medium",
    creditCost: 8,
    supportsVision: true,
    maxOutputTokens: 16384,
    description: "Fast and lightweight. Great for quick iterations and simple changes.",
  },
  {
    id: "gpt-4o",
    provider: "openai",
    name: "GPT-4o",
    tier: "premium",
    speed: "medium",
    quality: "high",
    creditCost: 8,
    supportsVision: true,
    maxOutputTokens: 16384,
    description: "Versatile and reliable flagship model from OpenAI.",
  },
  {
    id: "gpt-4o-mini",
    provider: "openai",
    name: "GPT-4o Mini",
    tier: "normal",
    speed: "fast",
    quality: "medium",
    creditCost: 6,
    supportsVision: true,
    maxOutputTokens: 16384,
    description: "Blazing fast and cost-effective. Perfect for everyday code edits.",
  },
  {
    id: "deepseek-v3",
    provider: "deepseek",
    name: "DeepSeek V3",
    tier: "normal",
    speed: "fast",
    quality: "medium",
    creditCost: 8,
    supportsVision: false,
    maxOutputTokens: 8192,
    description: "Capable general coding model with strong algorithmic performance.",
  },
  {
    id: "deepseek-r1",
    provider: "deepseek",
    name: "DeepSeek R1",
    tier: "normal",
    speed: "medium",
    quality: "high",
    creditCost: 6,
    supportsVision: false,
    maxOutputTokens: 16384,
    description: "Deep reasoning model with step-by-step thinking traces.",
  },
];

/**
 * Default model ID used when none is specified.
 */
export const DEFAULT_MODEL_ID = "gemini-2-flash";

/**
 * Provider display names for section headers in the model selector.
 */
export const PROVIDER_LABELS: Record<string, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
  deepseek: "DeepSeek",
};

/**
 * Provider ordering for the model selector dropdown.
 */
export const PROVIDER_ORDER: Array<
  "anthropic" | "openai" | "google" | "deepseek"
> = ["anthropic", "openai", "google", "deepseek"];

/**
 * Finds a model by ID from the MODELS array.
 * Supports legacy and canonical model aliases.
 * Returns undefined if not found.
 */
export function getModelById(id: string): ModelInfo | undefined {
  if (id === "gemini-3-8-flash") return MODELS.find((m) => m.id === "gemini-2-flash");
  if (id === "gemini-3-6-flash") return MODELS.find((m) => m.id === "gemini-2-pro");
  if (id === "claude-sonnet-4-6") return MODELS.find((m) => m.id === "claude-sonnet-4-5");
  return MODELS.find((m) => m.id === id);
}

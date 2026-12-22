/**
 * types/design-spec.ts
 *
 * Client mirror of the design-spec route shapes
 * (worker/src/routes/design-specs.ts and worker/src/services/design-spec-store.ts).
 * The client only reads what the worker stored and validated; it never invents
 * fields. Keep this in sync with the worker by hand.
 *
 * A design spec is stored one row per project and per version, append-only.
 * `specBody` is the inner body of the <design_spec> block; the tags are added
 * when the spec is injected into an Agent prompt (see worker/src/ai/prompts/compose.ts).
 */

export type DesignSpecStatus = "draft" | "approved";

export interface DesignSpec {
  id: string;
  version: number;
  status: DesignSpecStatus;
  guideVersion: string;
  /** Inner body only, without the <design_spec> tags. */
  specBody: string;
  sourcePlanMessageId: string | null;
  createdAt: number;
  updatedAt: number;
}

/** GET /api/projects/:projectId/design-spec */
export interface DesignSpecState {
  latest: DesignSpec | null;
  approved: DesignSpec | null;
}

/** Reasons mirrored from worker/src/ai/design-spec-parser.ts. */
export type DesignSpecParseReason =
  | "ok"
  | "missing"
  | "duplicated"
  | "truncated"
  | "empty"
  | "invalid";

/**
 * POST /api/projects/:projectId/design-spec — parse a Plan response.
 * On failure `version` is null and `summary` is the full Plan text.
 */
export interface SaveDesignSpecFromPlanResult {
  ok: boolean;
  reason: DesignSpecParseReason;
  summary: string;
  version: number | null;
}

/** POST .../design-spec/revise and POST .../design-spec/:version/approve */
export interface DesignSpecResult {
  ok: true;
  spec: DesignSpec;
}

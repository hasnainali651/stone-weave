import { ChatMessage } from "@/types/chat";
import { Project, ProjectFile, VersionMeta } from "@/types/project";
import type {
  DesignSpecResult,
  DesignSpecState,
  SaveDesignSpecFromPlanResult,
} from "@/types/design-spec";
import type { PaidPlanId, PlanId } from "@/lib/plans";

export function getWorkerUrl(): string {
  if (process.env.NEXT_PUBLIC_WORKER_URL) {
    return process.env.NEXT_PUBLIC_WORKER_URL;
  }
  if (typeof window !== "undefined" && window.location.hostname === "localhost") {
    return "http://localhost:8787";
  }
  return "http://127.0.0.1:8787";
}

export const WORKER_URL = getWorkerUrl();

export interface ApiError {
  error: string;
  message: string;
}

type GetTokenFunction = () => Promise<string | null>;

async function authenticatedFetch<T>(
  getToken: GetTokenFunction,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await getToken();
  if (!token) {
    throw new Error("Not Authenticated: No session token available");
  }

  const fullUrl = `${getWorkerUrl()}${path}`;

  let response: Response;
  try {
    response = await fetch(fullUrl, {
      // Default to no-store for real-time safety; allows explicit override for immutable assets
      cache: options.cache ?? "no-store",
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const hint =
      message.toLowerCase().includes("cors") ||
      message.toLowerCase().includes("failed to fetch") ||
      message.toLowerCase().includes("networkerror")
        ? [
            "",
            "Diagnostic hints:",
            `  • Is the Cloudflare Worker running at ${WORKER_URL} ?`,
            "    (start it with: cd worker && npx wrangler dev)",
            `  • Is NEXT_PUBLIC_WORKER_URL (current: "${
              process.env.NEXT_PUBLIC_WORKER_URL || "(unset, using default)"
            }") pointing to the correct worker URL?`,
            "  • If accessing the frontend via http://127.0.0.1:3000 try http://localhost:3000 (or vice versa)",
            "  • Check the browser DevTools Network tab for CORS preflight (OPTIONS) errors",
          ].join("\n")
        : "";

    throw new Error(
      `Network error calling ${path}: ${message}${hint}`,
      err instanceof Error ? { cause: err } : undefined,
    );
  }

  if (!response.ok) {
    let errorBody: { error?: string; code?: string; retryAfter?: number } = {
      error: "Unknown error",
      code: "UNKNOWN_ERROR",
    };
    const responseText = await response.text().catch(() => "");

    if (responseText) {
      try {
        errorBody = JSON.parse(responseText) as {
          error?: string;
          code?: string;
          retryAfter?: number;
        };
      } catch {
        if (!errorBody.error) {
          errorBody.error = responseText;
        }
      }
    }

    if (response.status === 429) {
      const retryAfter = errorBody.retryAfter || 60;
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("rate-limited", { detail: { retryAfter } }),
        );
      }
    }

    throw new Error(
      errorBody.error || `Request failed with status ${response.status}`,
    );
  }

  return response.json() as Promise<T>;
}

export function createApiClient(getToken: GetTokenFunction) {
  return {
    projects: {
      list: () =>
        authenticatedFetch<{ projects: Project[] }>(getToken, "/api/projects"),
      get: (id: string) =>
        authenticatedFetch<{ project: Project }>(
          getToken,
          `/api/projects/${id}`,
        ),
      getFiles: (id: string) =>
        authenticatedFetch<{ files: ProjectFile[]; version: number }>(
          getToken,
          `/api/projects/${id}/files`,
        ),

      create: (data: { name: string; model: string; description: string }) =>
        authenticatedFetch<{ project: Project }>(getToken, "/api/projects", {
          method: "POST",
          body: JSON.stringify(data),
        }),
      update: (id: string, data: { name?: string; model?: string }) =>
        authenticatedFetch<{ project: Project }>(
          getToken,
          `/api/projects/${id}`,
          {
            method: "PATCH",
            body: JSON.stringify(data),
          },
        ),
      delete: (id: string) =>
        authenticatedFetch<{ success: boolean }>(
          getToken,
          `/api/projects/${id}`,
          {
            method: "DELETE",
          },
        ),
    },
    chats: {
      getHistory: (projectId: string) => {
        return authenticatedFetch<{ messages: ChatMessage[] }>(
          getToken,
          `/api/chat/${projectId}`,
        );
      },
      sendMessage: (
        projectId: string,
        data: { content?: string; message?: string; model?: string },
      ) => {
        return authenticatedFetch<{ message: ChatMessage }>(
          getToken,
          `/api/chat/${projectId}`,
          {
            method: "POST",
            body: JSON.stringify({
              message: data.message || data.content || "",
              model: data.model,
            }),
          },
        );
      },
      submitFeedback: (
        projectId: string,
        messageId: string,
        data: {
          feedback: "like" | "dislike" | null;
          model?: string;
          hadTools?: boolean;
        },
      ) => {
        return authenticatedFetch<{
          ok: boolean;
          messageId: string;
          feedback: "like" | "dislike" | null;
        }>(
          getToken,
          `/api/chat/${projectId}/messages/${encodeURIComponent(messageId)}/feedback`,
          {
            method: "POST",
            body: JSON.stringify(data),
          },
        );
      },
    },
    budget: {
      get: () =>
        authenticatedFetch<{
          plan: PlanId;
          balanceUsd: number;
          balanceMicroUsd?: number;
          monthlyBudgetUsd: number;
          percentRemaining: number;
          periodStart: string;
          periodEnd: string;
          planExpiresAt: string | null;
          pendingPlan?: PlanId | null;
          limits?: {
            maxProjects: number;
            allowedModelTiers: ("normal" | "premium")[];
            allowedModes: ("ask" | "plan" | "agent")[];
            allowZipExport: boolean;
          };
        }>(getToken, "/api/budget"),
    },
    billing: {
      paddleConfig: () =>
        authenticatedFetch<{
          enabled: boolean;
          environment: "sandbox" | "live";
          currentPlan: PlanId;
          clientToken: string | null;
          customerId: string | null;
          hasPaddleSubscription: boolean;
          subscriptionStatus?: string | null;
          currentPeriodEnd?: string | null;
          scheduledChangeAction?: string | null;
          scheduledChangeAt?: string | null;
        }>(getToken, "/api/billing/paddle/config"),
      paddleCheckout: (data: {
        plan: PaidPlanId;
        billingCycle: "month" | "year";
        requestId: string;
      }) =>
        authenticatedFetch<{ transactionId: string }>(
          getToken,
          "/api/billing/paddle/checkout",
          {
            method: "POST",
            body: JSON.stringify(data),
          },
        ),
      paddlePortal: () =>
        authenticatedFetch<{ url: string }>(
          getToken,
          "/api/billing/paddle/portal",
          { method: "POST" },
        ),
    },
    versions: {
      list: (projectId: string) =>
        authenticatedFetch<{ versions: VersionMeta[] }>(
          getToken,
          `/api/projects/${projectId}/versions`,
        ),
      get: (projectId: string, version: number, opts?: { cache?: RequestCache }) => {
        if (
          version === null ||
          version === undefined ||
          typeof version !== "number" ||
          Number.isNaN(version) ||
          !Number.isFinite(version) ||
          version < 0 ||
          !Number.isInteger(version)
        ) {
          throw new Error(
            `Invalid version number for get: ${JSON.stringify(
              version as unknown,
            )} (project ${projectId})`,
          );
        }
        return authenticatedFetch<{
          files: ProjectFile[];
          versionNumber: number;
          meta: VersionMeta;
        }>(getToken, `/api/projects/${projectId}/versions/${version}`, {
          cache: opts?.cache,
        });
      },
      diff: (
        projectId: string,
        v1: number,
        v2: number,
        opts?: { cache?: RequestCache },
      ) => {
        const check = (v: unknown, name: string) => {
          if (
            v === null ||
            v === undefined ||
            typeof v !== "number" ||
            Number.isNaN(v) ||
            !Number.isFinite(v) ||
            v < 0 ||
            !Number.isInteger(v)
          ) {
            throw new Error(
              `Invalid ${name} for diff: ${JSON.stringify(v)} (project ${projectId})`,
            );
          }
        };
        check(v1, "v1");
        check(v2, "v2");
        return authenticatedFetch<{
          from: number;
          to: number;
          changes: Array<{
            path: string;
            type: "added" | "removed" | "modified";
            oldContent: string | null;
            newContent: string | null;
          }>;
        }>(getToken, `/api/projects/${projectId}/versions/${v1}/diff/${v2}`, {
          cache: opts?.cache,
        });
      },
      restore: (projectId: string, version: number) => {
        if (
          version === null ||
          version === undefined ||
          typeof version !== "number" ||
          Number.isNaN(version) ||
          !Number.isFinite(version) ||
          version < 0 ||
          !Number.isInteger(version)
        ) {
          throw new Error(
            `Invalid version number for restore: ${JSON.stringify(
              version as unknown,
            )} (project ${projectId})`,
          );
        }
        return authenticatedFetch<{
          version: VersionMeta;
          files: ProjectFile[];
        }>(getToken, `/api/projects/${projectId}/versions/${version}/restore`, {
          method: "POST",
        });
      },
      saveManual: (projectId: string, files: ProjectFile[]) =>
        authenticatedFetch<{ version: VersionMeta | null; message?: string }>(
          getToken,
          `/api/projects/${projectId}/versions`,
          {
            method: "POST",
            body: JSON.stringify({ files }),
          },
        ),
    },
    designSpec: {
      /** The latest draft and the latest approved spec, or null when none exist. */
      get: (projectId: string) =>
        authenticatedFetch<DesignSpecState>(
          getToken,
          `/api/projects/${projectId}/design-spec`,
        ),
      /** Parses a Plan response and stores its <design_spec> block as a draft. */
      saveFromPlan: (
        projectId: string,
        data: { planText: string; sourcePlanMessageId?: string },
      ) =>
        authenticatedFetch<SaveDesignSpecFromPlanResult>(
          getToken,
          `/api/projects/${projectId}/design-spec`,
          {
            method: "POST",
            body: JSON.stringify(data),
          },
        ),
      /** Stores an edited spec body as a new draft version (no model call). */
      revise: (
        projectId: string,
        data: { specBody: string; sourcePlanMessageId?: string },
      ) =>
        authenticatedFetch<DesignSpecResult>(
          getToken,
          `/api/projects/${projectId}/design-spec/revise`,
          {
            method: "POST",
            body: JSON.stringify(data),
          },
        ),
      /** Flips a draft version to approved, so Agent mode injects it. */
      approve: (projectId: string, version: number) =>
        authenticatedFetch<DesignSpecResult>(
          getToken,
          `/api/projects/${projectId}/design-spec/${version}/approve`,
          { method: "POST" },
        ),
    },
  };
}

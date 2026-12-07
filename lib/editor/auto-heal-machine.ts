/**
 * Explicit finite state machine for preview auto-healing.
 */

export type AutoHealStatus = "NOT_READY" | "READY" | "ACTIVE" | "OVERLOADED";

export interface AutoHealState {
  status: AutoHealStatus;
  attempts: number;
  justGenerated: boolean;
}

export const MAX_AUTO_HEAL_ATTEMPTS = 3;

export const INITIAL_AUTO_HEAL_STATE: AutoHealState = {
  status: "NOT_READY",
  attempts: 0,
  justGenerated: false,
};

export type AutoHealEvent =
  | { type: "PROJECT_READY" }
  | { type: "AI_GENERATION_COMPLETED" }
  | { type: "MANUAL_USER_PROMPT" }
  | { type: "ERROR_REPORTED"; isStreaming: boolean }
  | { type: "HEAL_TURN_FINISHED" }
  | { type: "RESET" };

export interface AutoHealTransitionResult {
  nextState: AutoHealState;
  effect:
    | { type: "none" }
    | { type: "dispatch_heal"; attempt: number }
    | { type: "notify_overloaded" };
}

export function transitionAutoHeal(
  state: AutoHealState,
  event: AutoHealEvent,
): AutoHealTransitionResult {
  switch (event.type) {
    case "RESET":
      return { nextState: INITIAL_AUTO_HEAL_STATE, effect: { type: "none" } };

    case "PROJECT_READY":
      if (state.status !== "NOT_READY") {
        return { nextState: state, effect: { type: "none" } };
      }
      return {
        nextState: { ...state, status: "READY" },
        effect: { type: "none" },
      };

    case "AI_GENERATION_COMPLETED":
      return {
        nextState: { ...state, justGenerated: true },
        effect: { type: "none" },
      };

    case "MANUAL_USER_PROMPT":
      return {
        nextState: {
          status: state.status === "OVERLOADED" ? "READY" : state.status,
          attempts: 0,
          justGenerated: false,
        },
        effect: { type: "none" },
      };

    case "HEAL_TURN_FINISHED":
      if (state.status !== "ACTIVE") {
        return { nextState: state, effect: { type: "none" } };
      }
      return {
        nextState: { ...state, status: "READY" },
        effect: { type: "none" },
      };

    case "ERROR_REPORTED": {
      if (
        !state.justGenerated ||
        state.status !== "READY" ||
        event.isStreaming
      ) {
        return { nextState: state, effect: { type: "none" } };
      }

      if (state.attempts >= MAX_AUTO_HEAL_ATTEMPTS) {
        return {
          nextState: {
            status: "OVERLOADED",
            attempts: state.attempts,
            justGenerated: false,
          },
          effect: { type: "notify_overloaded" },
        };
      }

      const nextAttempt = state.attempts + 1;
      return {
        nextState: {
          status: "ACTIVE",
          attempts: nextAttempt,
          justGenerated: state.justGenerated,
        },
        effect: { type: "dispatch_heal", attempt: nextAttempt },
      };
    }
  }
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AutoHealEvent,
  AutoHealState,
  INITIAL_AUTO_HEAL_STATE,
  MAX_AUTO_HEAL_ATTEMPTS,
  transitionAutoHeal,
} from "@/lib/editor/auto-heal-machine";

export interface UseAutoHealOptions {
  isStreamingRef: React.RefObject<boolean>;
  onDispatchHeal: (prompt: string) => void;
  onOverloaded: () => void;
}

export function useAutoHeal({
  isStreamingRef,
  onDispatchHeal,
  onOverloaded,
}: UseAutoHealOptions) {
  const [state, setState] = useState<AutoHealState>(INITIAL_AUTO_HEAL_STATE);
  const stateRef = useRef<AutoHealState>(INITIAL_AUTO_HEAL_STATE);

  const send = useCallback(
    (event: AutoHealEvent) => {
      const { nextState, effect } = transitionAutoHeal(stateRef.current, event);
      stateRef.current = nextState;
      setState(nextState);

      if (effect.type === "notify_overloaded") {
        onOverloaded();
      }
      return { nextState, effect };
    },
    [onOverloaded],
  );

  const reportPreviewError = useCallback(
    (error: { message: string }) => {
      const { effect } = send({
        type: "ERROR_REPORTED",
        isStreaming: isStreamingRef.current,
      });
      if (effect.type === "dispatch_heal") {
        const healPrompt =
          `The app has a build/runtime error that needs to be fixed ` +
          `(attempt ${effect.attempt}/${MAX_AUTO_HEAL_ATTEMPTS}): ${error.message}`;
        onDispatchHeal(healPrompt);
      }
    },
    [isStreamingRef, onDispatchHeal, send],
  );

  const markReady = useCallback(() => {
    send({ type: "PROJECT_READY" });
  }, [send]);

  const markGenerationCompleted = useCallback(() => {
    send({ type: "AI_GENERATION_COMPLETED" });
  }, [send]);

  const markManualUserPrompt = useCallback(() => {
    send({ type: "MANUAL_USER_PROMPT" });
  }, [send]);

  const markHealTurnFinished = useCallback(() => {
    send({ type: "HEAL_TURN_FINISHED" });
  }, [send]);

  useEffect(() => {
    return () => {
      stateRef.current = INITIAL_AUTO_HEAL_STATE;
    };
  }, []);

  return {
    autoHealState: state.status,
    autoHealStateRef: stateRef,
    reportPreviewError,
    markReady,
    markGenerationCompleted,
    markManualUserPrompt,
    markHealTurnFinished,
  };
}

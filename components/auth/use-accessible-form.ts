"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type FieldErrors<T extends string> = Partial<Record<T, string>>;

/**
 * Coordinates non-intrusive form validation and screen reader announcements:
 * - Never shows field errors before interaction (blur or submit).
 * - Clears a field's error on input once fixed.
 * - Announces blur errors via a single polite live region after focus settles.
 * - Focuses the first invalid field when submit validation fails.
 */
export function useAccessibleForm<T extends string>(fields: readonly T[]) {
  const [errors, setErrors] = useState<FieldErrors<T>>({});
  const [touched, setTouched] = useState<Partial<Record<T, boolean>>>({});
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAnnouncedFieldRef = useRef<T | null>(null);

  useEffect(() => {
    return () => {
      if (announceTimerRef.current) {
        clearTimeout(announceTimerRef.current);
      }
    };
  }, []);

  const announce = useCallback((field: T, label: string, message: string) => {
    if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
    setLiveAnnouncement("");
    lastAnnouncedFieldRef.current = field;
    announceTimerRef.current = setTimeout(() => {
      setLiveAnnouncement(`${label}: ${message}`);
    }, 450);
  }, []);

  const clearFieldError = useCallback((field: T) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (lastAnnouncedFieldRef.current === field) {
      if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
      setLiveAnnouncement("");
    }
  }, []);

  const validateField = useCallback(
    (
      field: T,
      input: HTMLInputElement | null,
      label: string,
      customValidator?: (el: HTMLInputElement) => string | null,
      shouldAnnounce = true,
    ): string | null => {
      if (!input) return null;
      let msg: string | null = null;
      if (customValidator) {
        msg = customValidator(input);
      } else if (!input.validity.valid) {
        msg = input.validationMessage || "Please check this field.";
      }

      setErrors((prev) => {
        if (msg === null) {
          if (!prev[field]) return prev;
          const next = { ...prev };
          delete next[field];
          return next;
        }
        return { ...prev, [field]: msg };
      });

      if (msg && shouldAnnounce) {
        announce(field, label, msg);
      } else if (!msg && lastAnnouncedFieldRef.current === field) {
        if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
        setLiveAnnouncement("");
      }

      return msg;
    },
    [announce],
  );

  const markTouched = useCallback((field: T) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  }, []);

  const resetAll = useCallback(() => {
    setErrors({});
    setTouched({});
    setLiveAnnouncement("");
  }, []);

  const getFieldAria = useCallback(
    (field: T, baseDescribedBy?: string, errorId?: string) => {
      const errorMsg = errors[field];
      const isInvalid = Boolean(errorMsg);
      const ids = [
        baseDescribedBy,
        isInvalid && errorId ? errorId : undefined,
      ].filter(Boolean);

      return {
        "aria-invalid": isInvalid ? ("true" as const) : ("false" as const),
        "aria-describedby": ids.length > 0 ? ids.join(" ") : undefined,
      };
    },
    [errors],
  );

  const focusFirstInvalid = useCallback(
    (
      refs: Partial<Record<T, HTMLInputElement | null>>,
      nextErrors: FieldErrors<T>,
    ) => {
      for (const field of fields) {
        if (nextErrors[field] && refs[field]) {
          refs[field]?.focus();
          return true;
        }
      }
      return false;
    },
    [fields],
  );

  return {
    errors,
    setErrors,
    touched,
    markTouched,
    clearFieldError,
    validateField,
    resetAll,
    getFieldAria,
    focusFirstInvalid,
    liveAnnouncement,
  };
}

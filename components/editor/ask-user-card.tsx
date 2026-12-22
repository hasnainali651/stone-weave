"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Loader2, RotateCcw } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  fontFamilyFor,
  fontClassNames,
  isPreviewFont,
} from "@/lib/editor/ask-user-fonts";
import type {
  AskUserAnswer,
  AskUserQuestion,
  AskUserQuestionSet,
  AskUserSetState,
} from "@/types/ask-user";

/** Submission handed to the host; the host POSTs it and drives the resume. */
export interface AskUserSubmitPayload {
  action: "submit" | "decline";
  answers: AskUserAnswer[];
}

export interface AskUserCardProps {
  setId: string;
  /** Status from the persisted part; a hint only. The fetched set is authoritative. */
  statusHint: AskUserSetState;
  /** Loads the stored question set (owner + feature-flag gated on the worker). */
  loadSet: (setId: string) => Promise<AskUserQuestionSet>;
  /** POSTs the answers and drives the resumed turn. */
  onSubmit: (setId: string, payload: AskUserSubmitPayload) => Promise<void>;
}

/** Per-question local answer before it is shaped into an `AskUserAnswer`. */
interface LocalAnswer {
  mode: "option" | "other" | "you_decide" | null;
  selected: string[];
  otherText: string;
  /** page_list: which edited items are kept, keyed by item index. */
  pageKept: Record<number, boolean>;
}

const initialAnswer = (): LocalAnswer => ({
  mode: null,
  selected: [],
  otherText: "",
  pageKept: {},
});

function pageItems(question: AskUserQuestion, optionId: string | undefined) {
  const option = question.options.find((o) => o.id === optionId);
  const preview = option?.preview;
  if (preview && "items" in preview) return preview.items;
  return [];
}

/** First color whose role matches the pattern, else the color at `fallbackIndex`. */
function colorFor(
  colors: Array<{ role: string; hex: string }>,
  pattern: RegExp,
  fallbackIndex: number,
): { role: string; hex: string } | undefined {
  return (
    colors.find((c) => pattern.test(c.role)) ??
    colors[fallbackIndex] ??
    colors[0]
  );
}

/**
 * Palette specimen (design section 9): a small surface with text, a primary
 * button and an accent, plus labeled swatches with the hex text so color is
 * not the only signal.
 */
function PaletteSpecimen({
  colors,
}: {
  colors: Array<{ role: string; hex: string }>;
}) {
  const surface = colorFor(colors, /surface|background|bg|base/i, 0);
  const text = colorFor(colors, /text|foreground|ink|heading/i, 1);
  const primary = colorFor(colors, /primary|button|action|brand/i, 2);
  const accent = colorFor(colors, /accent|secondary|highlight/i, 3);

  return (
    <div className="mt-1.5 flex flex-col gap-1.5">
      {/* Mini specimen: surface + text + primary button + accent chip. */}
      <div
        className="flex items-center gap-2 rounded-lg border border-border/40 px-2.5 py-2"
        style={{ backgroundColor: surface?.hex }}
        aria-hidden="true"
      >
        <span
          className="text-[11px] font-medium leading-4"
          style={{ color: text?.hex }}
        >
          Aa Sample heading
        </span>
        <span
          className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
          style={{ backgroundColor: primary?.hex, color: surface?.hex }}
        >
          Button
        </span>
        <span
          className="ml-auto size-3.5 rounded-full border border-black/10"
          style={{ backgroundColor: accent?.hex }}
        />
      </div>
      {/* Labeled swatches with hex text. */}
      <div className="flex flex-wrap gap-1.5">
        {colors.map((color) => (
          <span
            key={`${color.role}-${color.hex}`}
            className="flex items-center gap-1 rounded border border-border/40 bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground"
          >
            <span
              className="size-2.5 rounded-sm border border-black/10"
              style={{ backgroundColor: color.hex }}
              aria-hidden="true"
            />
            {color.role}
            <span className="font-mono uppercase">{color.hex}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * font_pair sample rendered in the real fonts. The block reserves its height
 * with a min-height so the card does not jump when the font arrives; if a
 * family is not shipped, the browser falls back and a note explains it.
 */
function FontPairSample({
  display,
  body,
  sampleHeading,
  sampleBody,
}: {
  display: string;
  body: string;
  sampleHeading: string;
  sampleBody: string;
}) {
  const displayShipped = isPreviewFont(display);
  const bodyShipped = isPreviewFont(body);
  const fallback = !displayShipped || !bodyShipped;

  return (
    <div className="mt-1.5 flex flex-col gap-1">
      <div className="min-h-13 rounded-lg border border-border/40 bg-background px-2.5 py-1.5">
        <p
          className="text-[13px] font-semibold leading-5"
          style={{ fontFamily: fontFamilyFor(display) }}
        >
          {sampleHeading}
        </p>
        <p
          className="text-[11px] leading-4 text-muted-foreground"
          style={{ fontFamily: fontFamilyFor(body) }}
        >
          {sampleBody}
        </p>
      </div>
      <p className="text-[10px] text-muted-foreground">
        <span className="font-medium">{display}</span>
        {" + "}
        <span className="font-medium">{body}</span>
        {fallback && " — font failed to load, showing a fallback"}
      </p>
    </div>
  );
}

/** Human-readable one-line summary of the answered set (design section 9). */
function summaryFor(set: AskUserQuestionSet): string {
  const parts: string[] = [];
  for (const question of set.questions) {
    const answer = set.answers?.find((a) => a.question_id === question.id);
    if (!answer) continue;
    if (answer.source === "you_decide") {
      parts.push("You decide");
    } else if (answer.source === "other") {
      if (Array.isArray(answer.custom)) {
        parts.push(answer.custom.map((i) => i.name).join(", "));
      } else if (typeof answer.custom === "string" && answer.custom.trim()) {
        parts.push(answer.custom.trim());
      }
    } else if (answer.source === "option") {
      const labels = (answer.selected ?? [])
        .map((id) => question.options.find((o) => o.id === id)?.label)
        .filter((l): l is string => Boolean(l));
      if (labels.length > 0) parts.push(labels.join(", "));
    }
  }
  return parts.join(" · ");
}

export function AskUserCard({
  setId,
  statusHint,
  loadSet,
  onSubmit,
}: AskUserCardProps) {
  const [set, setSet] = useState<AskUserQuestionSet | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [answers, setAnswers] = useState<Record<string, LocalAnswer>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadSet(setId)
      .then((loaded) => {
        if (!cancelled) setSet(loaded);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Could not load the card");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [setId, loadSet, reloadToken]);

  const retryLoad = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    setReloadToken((n) => n + 1);
  }, []);

  const status: AskUserSetState = set?.status ?? statusHint;

  /**
   * The @font-face rules of `next/font` loaders live on their `className`;
   * mounting them once at the card root lets every sample inside resolve its
   * family. Only shipped families are collected.
   */
  const fontFaceClassNames = useMemo(() => {
    if (!set) return [];
    const families: string[] = [];
    for (const question of set.questions) {
      for (const option of question.options) {
        if (
          question.type === "font_pair" &&
          option.preview &&
          "display" in option.preview
        ) {
          families.push(option.preview.display, option.preview.body);
        }
      }
    }
    return fontClassNames(families);
  }, [set]);

  const updateAnswer = useCallback(
    (questionId: string, next: LocalAnswer) => {
      setAnswers((prev) => ({ ...prev, [questionId]: next }));
    },
    [],
  );

  const answersFor = useCallback(
    (questionId: string): LocalAnswer => answers[questionId] ?? initialAnswer(),
    [answers],
  );

  /** A required question is unanswered until it has a mode. */
  const unansweredRequired = useMemo(() => {
    if (!set) return [];
    return set.questions.filter(
      (q) => q.required && !answersFor(q.id).mode,
    );
  }, [set, answersFor]);

  const canSubmit = unansweredRequired.length === 0 && !submitting;

  const buildAnswers = useCallback(
    (options?: { allYouDecide?: boolean }): AskUserAnswer[] => {
      if (!set) return [];
      return set.questions.map((question) => {
        const local = options?.allYouDecide
          ? { ...initialAnswer(), mode: "you_decide" as const }
          : answersFor(question.id);
        if (local.mode === "you_decide") {
          return { question_id: question.id, source: "you_decide" };
        }
        if (local.mode === "other") {
          if (question.type === "page_list") {
            const items = pageItems(question, question.recommended).filter(
              (_, idx) => local.pageKept[idx] !== false,
            );
            return { question_id: question.id, source: "other", custom: items };
          }
          return {
            question_id: question.id,
            source: "other",
            custom: local.otherText.trim(),
          };
        }
        if (local.mode === "option" && local.selected.length > 0) {
          const answer: AskUserAnswer = {
            question_id: question.id,
            source: "option",
            selected: local.selected,
          };
          if (question.type === "page_list") {
            const items = pageItems(question, local.selected[0]).filter(
              (_, idx) => local.pageKept[idx] !== false,
            );
            answer.custom = items;
          }
          return answer;
        }
        return { question_id: question.id, source: "skipped" };
      });
    },
    [set, answersFor],
  );

  const submit = useCallback(
    async (payload: AskUserSubmitPayload) => {
      setSubmitting(true);
      setSubmitError(null);
      try {
        await onSubmit(setId, payload);
        setSet((prev) => (prev ? { ...prev, status: "answered" } : prev));
      } catch (err: unknown) {
        setSubmitError(err instanceof Error ? err.message : "Could not submit");
      } finally {
        setSubmitting(false);
      }
    },
    [onSubmit, setId],
  );

  if (loading) {
    return (
      <div
        data-slot="ask-user-card"
        className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-3 text-xs text-muted-foreground"
      >
        <Loader2 className="size-3 animate-spin" />
        <span>Loading design questions…</span>
      </div>
    );
  }

  if (loadError || !set) {
    return (
      <div
        data-slot="ask-user-card"
        className="flex items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/5 px-3.5 py-3 text-xs"
        role="alert"
      >
        <span className="text-destructive">
          {loadError ?? "Could not load the card"}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 px-2.5 text-xs cursor-pointer"
          onClick={retryLoad}
        >
          <RotateCcw className="mr-1 size-3" /> Retry
        </Button>
      </div>
    );
  }

  if (status !== "pending") {
    const summary = summaryFor(set);
    return (
      <div
        data-slot="ask-user-card"
        data-status={status}
        className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2.5 text-xs text-muted-foreground"
      >
        <Check className="size-3.5 shrink-0 text-emerald-500" />
        <span className="truncate">
          {status === "declined"
            ? "You skipped — using the recommended options"
            : summary || "Answers recorded"}
        </span>
      </div>
    );
  }

  return (
    <div
      data-slot="ask-user-card"
      data-status={status}
      className={cn(
        "flex w-full min-w-0 flex-col gap-3 rounded-xl border border-border/60 bg-card px-3.5 py-3 shadow-xs",
        ...fontFaceClassNames,
      )}
      aria-label="Design questions"
    >
      <p className="text-sm font-medium text-foreground/90">{set.purpose}</p>

      <div className="flex flex-col gap-4">
        {set.questions.map((question) => (
          <QuestionField
            key={question.id}
            question={question}
            value={answersFor(question.id)}
            disabled={submitting}
            onChange={(next) => updateAnswer(question.id, next)}
          />
        ))}
      </div>

      {submitError && (
        <p className="text-xs text-destructive" role="alert">
          {submitError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          className="h-8 px-3 text-xs cursor-pointer"
          disabled={!canSubmit}
          onClick={() => submit({ action: "submit", answers: buildAnswers() })}
        >
          {submitting ? (
            <>
              <Loader2 className="mr-1.5 size-3 animate-spin" /> Submitting…
            </>
          ) : (
            "Submit"
          )}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-8 px-3 text-xs cursor-pointer"
          disabled={submitting}
          onClick={() =>
            submit({ action: "submit", answers: buildAnswers({ allYouDecide: true }) })
          }
        >
          You decide for all
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-8 px-3 text-xs text-muted-foreground cursor-pointer"
          disabled={submitting}
          onClick={() => submit({ action: "decline", answers: [] })}
        >
          Skip
        </Button>
      </div>
    </div>
  );
}

interface QuestionFieldProps {
  question: AskUserQuestion;
  value: LocalAnswer;
  disabled: boolean;
  onChange: (next: LocalAnswer) => void;
}

function QuestionField({
  question,
  value,
  disabled,
  onChange,
}: QuestionFieldProps) {
  const isMulti = Boolean(question.multi) && question.type === "choice";
  const recommended = question.options.find((o) => o.id === question.recommended);
  const orderedOptions = useMemo(() => {
    const rest = question.options.filter((o) => o.id !== question.recommended);
    return recommended ? [recommended, ...rest] : question.options;
  }, [question.options, question.recommended, recommended]);

  const toggleOption = (optionId: string) => {
    if (isMulti) {
      const selected = value.selected.includes(optionId)
        ? value.selected.filter((id) => id !== optionId)
        : [...value.selected, optionId];
      onChange({ ...value, mode: "option", selected });
    } else {
      onChange({
        ...value,
        mode: "option",
        selected: [optionId],
        pageKept: {},
      });
    }
  };

  const controlType = isMulti ? "checkbox" : "radio";

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="flex flex-col gap-0.5">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {question.header}
        </span>
        <span className="text-sm text-foreground/95">{question.text}</span>
      </legend>

      <div
        role={isMulti ? "group" : "radiogroup"}
        aria-label={question.text}
        className="flex flex-col gap-1.5"
      >
        {orderedOptions.map((option) => {
          const checkedByOption =
            value.mode === "option" && value.selected.includes(option.id);
          const isRecommended = option.id === question.recommended;
          return (
            <div key={option.id} className="flex flex-col gap-1">
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 transition-colors",
                  checkedByOption
                    ? "border-primary/60 bg-primary/5"
                    : "border-border/60 hover:bg-muted/40",
                  disabled && "pointer-events-none opacity-60",
                )}
              >
                <input
                  type={controlType}
                  name={`ask-${question.id}`}
                  className="mt-0.5 size-3.5 accent-primary"
                  checked={checkedByOption}
                  disabled={disabled}
                  onChange={() => toggleOption(option.id)}
                />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-foreground/90">
                    <span className="break-words">{option.label}</span>
                    {isRecommended && (
                      <span className="rounded bg-primary/10 px-1 py-px text-[10px] font-semibold text-primary">
                        Recommended
                      </span>
                    )}
                  </span>
                  <span className="text-xs leading-5 text-muted-foreground">
                    {option.description}
                  </span>
                  {question.type === "direction" && option.preview && "mood" in option.preview && (
                    <span className="flex flex-wrap gap-1 pt-0.5">
                      {option.preview.mood.map((word) => (
                        <span
                          key={word}
                          className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
                        >
                          {word}
                        </span>
                      ))}
                    </span>
                  )}
                  {question.type === "palette" && option.preview && "colors" in option.preview && (
                    <PaletteSpecimen colors={option.preview.colors} />
                  )}
                  {question.type === "font_pair" && option.preview && "display" in option.preview && (
                    <FontPairSample
                      display={option.preview.display}
                      body={option.preview.body}
                      sampleHeading={option.preview.sampleHeading}
                      sampleBody={option.preview.sampleBody}
                    />
                  )}
                </span>
              </label>

              {question.type === "page_list" && checkedByOption && (
                <ul className="ml-6 flex flex-col gap-1 pb-1">
                  {pageItems(question, option.id).map((item, idx) => {
                    const kept = value.pageKept[idx] !== false;
                    return (
                      <li key={`${item.name}-${idx}`}>
                        <label className="flex items-center gap-2 text-xs text-muted-foreground">
                          <input
                            type="checkbox"
                            className="size-3.5 accent-primary"
                            checked={kept}
                            disabled={disabled}
                            onChange={() =>
                              onChange({
                                ...value,
                                mode: "option",
                                pageKept: { ...value.pageKept, [idx]: !kept },
                              })
                            }
                          />
                          <span className="break-words text-foreground/80">
                            {item.name}
                          </span>
                          <span className="truncate">{item.purpose}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}

        {/* "Other" free text, where the type allows it. */}
        {(question.type === "choice" || question.type === "direction") && (
          <label
            className={cn(
              "flex items-start gap-2.5 rounded-lg border px-3 py-2 transition-colors",
              value.mode === "other"
                ? "border-primary/60 bg-primary/5"
                : "border-border/60 hover:bg-muted/40",
              disabled && "pointer-events-none opacity-60",
            )}
          >
            <input
              type={controlType}
              name={`ask-${question.id}`}
              className="mt-0.5 size-3.5 accent-primary"
              checked={value.mode === "other"}
              disabled={disabled}
              onChange={() => onChange({ ...value, mode: "other" })}
            />
            <input
              type="text"
              placeholder="Other — type your own"
              maxLength={500}
              className="min-w-0 flex-1 rounded border border-border/60 bg-background px-2 py-1 text-sm outline-none focus:border-primary/60"
              value={value.otherText}
              disabled={disabled}
              onFocus={() => {
                if (value.mode !== "other") onChange({ ...value, mode: "other" });
              }}
              onChange={(e) =>
                onChange({ ...value, mode: "other", otherText: e.target.value })
              }
            />
          </label>
        )}

        <label
          className={cn(
            "flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm text-muted-foreground transition-colors",
            value.mode === "you_decide"
              ? "border-primary/60 bg-primary/5"
              : "border-border/60 hover:bg-muted/40",
            disabled && "pointer-events-none opacity-60",
          )}
        >
          <input
            type="radio"
            name={`ask-${question.id}`}
            className="size-3.5 accent-primary"
            checked={value.mode === "you_decide"}
            disabled={disabled}
            onChange={() => onChange({ ...value, mode: "you_decide" })}
          />
          You decide
        </label>
      </div>

      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground/70">Why:</span>{" "}
        {question.reason}
      </p>
    </fieldset>
  );
}

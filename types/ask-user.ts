/**
 * types/ask-user.ts
 *
 * Client mirror of the `ask_user` question/answer shapes
 * (worker/src/ai/tools/ask-user-schema.ts and ask-user-state.ts).
 * The client only reads what the worker stored and validated; it never
 * invents fields. Keep this in sync with the worker schema by hand.
 */

export type AskUserSetState =
  | "pending"
  | "answered"
  | "declined"
  | "expired"
  | "cancelled"
  | "replaced_by_chat"
  | "invalid";

export type AskUserQuestionType =
  | "choice"
  | "direction"
  | "palette"
  | "font_pair"
  | "page_list"
  | "text";

export type AskUserAnswerSource = "option" | "you_decide" | "other" | "skipped";

export interface DirectionPreview {
  mood: string[];
  look: string;
}
export interface PalettePreview {
  colors: Array<{ role: string; hex: string }>;
}
export interface FontPairPreview {
  display: string;
  body: string;
  sampleHeading: string;
  sampleBody: string;
}
export interface PageListPreview {
  items: Array<{ name: string; purpose: string }>;
}
export interface TextPreview {
  placeholder?: string;
  maxLength?: number;
}
export type AskUserPreview =
  | DirectionPreview
  | PalettePreview
  | FontPairPreview
  | PageListPreview
  | TextPreview;

export interface AskUserOption {
  id: string;
  label: string;
  description: string;
  preview?: AskUserPreview;
}

export interface AskUserQuestion {
  id: string;
  header: string;
  text: string;
  type: AskUserQuestionType;
  multi?: boolean;
  options: AskUserOption[];
  recommended: string;
  reason: string;
  required?: boolean;
}

export interface PageListItem {
  name: string;
  purpose: string;
}

export interface AskUserAnswer {
  question_id: string;
  source: AskUserAnswerSource;
  selected?: string[];
  custom?: string | PageListItem[];
}

/**
 * The card payload returned by GET /api/chat/:projectId/ask-user/:setId.
 * Rendered from stored data so a reload shows the same card.
 */
export interface AskUserQuestionSet {
  setId: string;
  status: AskUserSetState;
  purpose: string;
  questions: AskUserQuestion[];
  answers: AskUserAnswer[] | null;
  expiresAt: number;
}

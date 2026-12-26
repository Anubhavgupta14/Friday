// Core shared types. Everything the planner needs is plain data so it can be unit-tested.

/** Where a task's minutes come from when a day is planned. */
export type Bucket = "dsa" | "sd" | "extra" | "ai";

/** What the task is about (used for filtering, colours and readiness). */
export type Area =
  | "dsa" // Pratyush 60-day sheet
  | "gpack" // Google gap pack (topics the sheet doesn't cover)
  | "sd" // system design concepts + classic designs
  | "lld" // low-level / design-coding hybrids
  | "beh" // Googleyness & Leadership
  | "craft" // rebuild hand-coding + 2026 code-comprehension / AI-assisted formats
  | "mock" // mock interviews
  | "ai" // the sheet's optional AI-engineering videos
  | "custom"; // added by you or from hot questions

export type Kind = "video" | "problem" | "learn" | "practice" | "design" | "quiz" | "story" | "mock";

/** What a study day is about. A day is one or the other, never both. */
export type Focus = "dsa" | "sd";

export type Difficulty = "E" | "M" | "H";

export interface Link {
  label: string;
  url: string;
}

export interface Task {
  id: string;
  area: Area;
  bucket: Bucket;
  moduleId: string;
  module: string;
  title: string;
  kind: Kind;
  url?: string;
  links?: Link[];
  estMin: number;
  difficulty?: Difficulty;
  /** LeetCode slug, for problems */
  slug?: string;
  pattern?: string;
  note?: string;
  /** Only schedulable once this task id is done */
  gate?: string;
  /** The gate may be satisfied by an earlier item on the same day (attempt → compare) */
  gateSameDay?: boolean;
  /** Interview questions to answer out loud (quiz items) */
  questions?: string[];
  /** Only schedulable on/after this date (YYYY-MM-DD) */
  notBefore?: string;
  /** Recurring series: items in the same series are spaced out */
  series?: string;
  spacingDays?: number;
  /** Not counted for "interview-ready" */
  optional?: boolean;
  /** Position inside its bucket queue (lower = earlier) */
  order: number;
}

/** A spaced-repetition review generated when a problem is completed. */
export interface Review {
  id: string; // rev:<taskId>:<stage>
  taskId: string;
  stage: number;
  dueDate: string;
  estMin: number;
  doneDate?: string | null;
}

export type DayStatusKind = "off" | "light";

export interface DayOverride {
  date: string;
  status: DayStatusKind;
  capacityMin: number; // 0 for off
  reason?: string | null;
}

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

/** How a DSA day is split. Shares are relative; `sd` is unused because system design gets whole days. */
export interface Allocation {
  dsa: number;
  sd: number;
  extra: number;
  rev: number;
}

export interface Settings {
  ownerName: string;
  partnerName: string;
  ownerEmail: string;
  partnerEmail: string;
  targetDate: string; // YYYY-MM-DD
  timezone: string; // IANA, e.g. Asia/Kolkata
  capacity: Record<Weekday, number>; // minutes per weekday
  allocation: Record<Weekday, Allocation>; // shares, sum ~1
  /** weekdays that default to system design; every other day is DSA */
  sdDays: Weekday[];
  /** system design sessions the planner guarantees per Mon–Sun week */
  sdMinPerWeek: number;
  /** your own choice for specific dates; beats sdDays */
  focusPicks: Record<string, Focus>;
  includeAiVideos: boolean;
  /** done minutes / planned minutes below this → "missed" */
  missThreshold: number;
  /** below this (but above miss) → "partial" */
  partialThreshold: number;
  notifyPartnerOnPartial: boolean;
  /** rest days per Mon–Sun week that don't trigger an accountability email */
  freeRestDaysPerWeek: number;
  /** send the night nudge if nothing is done by the evening check */
  nightNudge: boolean;
  /** email yourself today's plan every morning */
  morningPlanEmail: boolean;
  /** companies to look for fresh interview questions about */
  hotCompanies: string[];
  hotLookbackDays: number;
}

export interface PlanItem {
  taskId: string; // task id or review id
  title: string;
  estMin: number;
  bucket: Bucket | "rev";
  isReview?: boolean;
}

export interface DayPlan {
  date: string;
  capacityMin: number;
  plannedMin: number;
  /** set on simulated days; stored plans derive it from their items (see planFocus) */
  focus?: Focus;
  items: PlanItem[];
}

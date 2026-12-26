import type { Settings, Weekday, Allocation } from "./types";

// Split of a DSA day. System design days are 100% system design.
const wkday: Allocation = { dsa: 0.75, rev: 0.25, sd: 0, extra: 0 };
const wkend: Allocation = { dsa: 0.45, rev: 0.2, sd: 0, extra: 0.35 };

export const DEFAULT_SETTINGS: Settings = {
  ownerName: "Anubhav",
  partnerName: "Partner",
  ownerEmail: "",
  partnerEmail: "",
  targetDate: "2027-07-01",
  timezone: "Asia/Kolkata",
  // Your answers: ~2h on office days, 3–4h on weekend days.
  capacity: { mon: 120, tue: 120, wed: 120, thu: 120, fri: 120, sat: 210, sun: 210 },
  allocation: {
    mon: wkday,
    tue: wkday,
    wed: wkday,
    thu: wkday,
    fri: { dsa: 0.55, rev: 0.15, sd: 0, extra: 0.3 },
    sat: wkend,
    sun: wkend,
  },
  sdDays: ["wed", "sat"],
  sdMinPerWeek: 2,
  focusPicks: {},
  includeAiVideos: false,
  missThreshold: 0.4,
  partialThreshold: 0.8,
  notifyPartnerOnPartial: true,
  freeRestDaysPerWeek: 1,
  nightNudge: true,
  morningPlanEmail: true,
  hotCompanies: ["Google", "Microsoft", "Amazon"],
  hotLookbackDays: 14,
};

export const WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** A partner only exists when an email is set. Otherwise accountability mail goes to the owner. */
export function hasPartner(s: Pick<Settings, "partnerEmail">): boolean {
  return (s.partnerEmail ?? "").trim().length > 0;
}

/** Merge stored (possibly partial/old) settings over defaults, plus env-provided identity. */
export function withDefaults(stored: Partial<Settings> | null | undefined, env: Record<string, string | undefined> = {}): Settings {
  const base: Settings = {
    ...DEFAULT_SETTINGS,
    ownerName: env.OWNER_NAME || DEFAULT_SETTINGS.ownerName,
    ownerEmail: env.OWNER_EMAIL || DEFAULT_SETTINGS.ownerEmail,
    partnerName: env.PARTNER_NAME || DEFAULT_SETTINGS.partnerName,
    partnerEmail: env.PARTNER_EMAIL || DEFAULT_SETTINGS.partnerEmail,
  };
  const s = stored ?? {};
  return {
    ...base,
    ...s,
    capacity: { ...base.capacity, ...(s.capacity ?? {}) },
    allocation: Object.fromEntries(
      WEEKDAYS.map((d) => [d, { ...base.allocation[d], ...(s.allocation?.[d] ?? {}) }])
    ) as Settings["allocation"],
    hotCompanies: s.hotCompanies?.length ? s.hotCompanies : base.hotCompanies,
  };
}

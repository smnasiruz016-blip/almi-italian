// RR-460 · the section clock of a CILS practice test (the network mock countdown standard).
//
// Imports nothing: CilsTestRunner (a client component) and the RR-460 gate both read it.
//
// The rules:
//   - the deadline is stored (localStorage, keyed by level, test and section), so a reload or a
//     new visit keeps the same deadline, and the learner's answers are stored with it;
//   - at zero while the learner is present the section ends by itself: inputs lock, "Time is up
//     for this section", and what was answered is marked;
//   - if the deadline passed while the learner was away, the section is NEVER submitted
//     silently: the learner chooses "Submit what I had" or "Start this section again".

export type StoredSection = { deadline: number; answers: Record<string, string> };

/** "fresh": nothing stored, start a new clock. "running": time left. "expired-away": the
 *  deadline passed before this page load, so the learner was not there when it ran out. */
export type ClockPhase = "fresh" | "running" | "expired-away";

export const storageKey = (levelSlug: string, test: number, sectionSlug: string) => `cilsv1:${levelSlug}:${test}:${sectionSlug}`;

export function parseStored(raw: string | null): StoredSection | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<StoredSection>;
    if (typeof v.deadline !== "number" || !Number.isFinite(v.deadline)) return null;
    const answers = v.answers && typeof v.answers === "object" && !Array.isArray(v.answers) ? (v.answers as Record<string, string>) : {};
    return { deadline: v.deadline, answers };
  } catch {
    return null;
  }
}

/** What a page load finds. Decided once, at load. */
export function phaseOnLoad(stored: StoredSection | null, now: number): ClockPhase {
  if (!stored) return "fresh";
  return now >= stored.deadline ? "expired-away" : "running";
}

export function newDeadline(now: number, minutes: number): number {
  return now + minutes * 60_000;
}

export function secondsLeft(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

/** The only case in which the runner submits without a click: the learner is on the page
 *  (the clock was running when the page loaded) and the clock has just reached zero. */
export function autoSubmitAtZero(phaseAtLoad: ClockPhase, left: number): boolean {
  return phaseAtLoad !== "expired-away" && left === 0;
}

export const TIME_UP_COPY = "Time is up for this section";
export const AWAY_COPY = "Time ran out for this section while you were away";
export const SUBMIT_WHAT_I_HAD = "Submit what I had";
export const START_AGAIN = "Start this section again";
export const RESUME_MOCK = "Resume mock";
export const START_NEW_MOCK = "Start a new mock";

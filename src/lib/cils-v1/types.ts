// RR-427 · CILS content-v1 — the shapes that may cross into the browser.
//
// This file imports nothing, on purpose: a client component that needs these types must not
// be able to drag the keyed pack (src/lib/cils-v1/content.ts) into the bundle by accident.
// Nothing here carries an answer, an accept list or an explanation.

export type SectionKey = "asc" | "let" | "ana";
/** RR-490: "W" = a free writing answer (pack2026). Not keyed: word count, models and notes come back after submission. */
export type ItemKind = "Q" | "J" | "S" | "C" | "W";

/** One item as served: the question, never the key. */
export type ServedItem = {
  id: string;
  kind: ItemKind;
  stem: string;
  /** Index into the part's texts; -1 = the item belongs to the part, not to one text. */
  text: number;
  /** Q only: the options, in authored order (letter = position: a, b, c, d). */
  options?: string[];
  /** J only: the two labels the learner chooses between ("SÌ"/"NO" or "V"/"F"). */
  choices?: [string, string];
  /** C only: true for a whole-sentence transformation (TRASF), false for a one-gap answer. */
  sentence?: boolean;
  /** RR-490 · W only: the word range of the task. */
  words?: [number, number];
  /** RR-490 · listening items that each have their own clip (CILS B1C ascolto 1, CELI 2 i C3). */
  audio?: { url: string; sec: number };
  audioTitle?: string;
};

export type ServedText = {
  id: string;
  title: string;
  /** Absent for Ascolto: the script is the answer to a listening item, so it is revealed only
   *  in the marking reply, after submission. */
  body?: string;
  /** Ascolto only: the pre-rendered clip. */
  audio?: { url: string; sec: number };
};

export type ServedPart = {
  head: string;
  anweisung: string;
  texts: ServedText[];
  /** S only: the lettered fragments / announcements to choose from. */
  ads: { id: string; text: string }[];
  items: ServedItem[];
  /** RR-490 · CELI 2 i A2: one section letter can answer several statements (no duplicate rule). */
  repeatLetters?: boolean;
  /** RR-490 · plays allowed per clip in this part (default 2). */
  plays?: number;
};

export type ServedSection = {
  levelSlug: string;
  levelLabel: string;
  test: number;
  key: SectionKey;
  slug: string;
  title: string;
  minutes: number;
  parts: ServedPart[];
  total: number;
  /** RR-490 · pack2026 sections are marked by their own route and carry their own exam line. */
  endpoint?: string;
  officialNote?: string;
  exam?: "CILS_B1C" | "CELI2I";
};

/** What the marking route returns for one item, after submission. */
export type MarkedItem = {
  correct: boolean;
  /** The learner's answer as the server read it ("" = no answer). */
  given: string;
  /** The right answer, as a learner reads it. */
  answer: string;
  /** C only: every other accepted form. */
  alsoAccepted?: string[];
  why: string;
  /** S only: this letter was given to more than one position in the part, so it scores 0 here. */
  duplicate?: boolean;
  /** RR-490 · the script of an item that has its own clip, revealed after submission. */
  transcript?: string;
};

export type SectionResult = {
  ok: true;
  /** Always "Punteggio AlmiItalian". Never an official CILS score. */
  label: string;
  note: string;
  score: number;
  total: number;
  items: Record<string, MarkedItem>;
  /** Ascolto only: each part's scripts, revealed now that the attempt is closed. */
  transcripts?: { title: string; body: string }[][];
  /** RR-490 · the same answers on the exam's published scale. */
  points?: { value: number; max: number; label: string };
  /** RR-490 · W items: the learner's word count against the range, and the models, after submission. */
  written?: Record<string, { words: number; range: [number, number]; inRange: boolean; models: { label: string; text: string }[]; notes: string[] }>;
};

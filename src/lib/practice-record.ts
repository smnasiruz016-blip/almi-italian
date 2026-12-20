// RR-460 · the pure half of src/lib/practice-log.ts: what one marked section is stored as.
// Imports nothing, so the RR-460 gate can run it without a database client.

export type LoggedExam = "CILS_STANDARD" | "CILS_B1C" | "CELI";

export type SectionRecord = {
  exam: LoggedExam;
  level: string;
  /** ASCOLTO | LETTURA | ANALISI, the same words the section bank uses. */
  section: string;
  result: {
    source: "cils-v1" | "bank" | "pack2026";
    test?: number;
    score: number;
    total: number;
    /** item id → right or wrong, and what the learner gave. */
    items: Record<string, { correct: boolean; given?: string }>;
  };
};

const CILS_V1_SECTION: Record<string, string> = { ascolto: "ASCOLTO", lettura: "LETTURA", analisi: "ANALISI" };

/** CILS content-v1: B1 Cittadinanza runs on its own engine; every other level is standard CILS. */
export function cilsV1Record(input: {
  levelCode: string;
  test: number;
  sectionSlug: string;
  score: number;
  total: number;
  items: Record<string, { correct: boolean; given: string }>;
}): SectionRecord {
  return {
    exam: input.levelCode === "B1C" ? "CILS_B1C" : "CILS_STANDARD",
    level: input.levelCode,
    section: CILS_V1_SECTION[input.sectionSlug] ?? input.sectionSlug.toUpperCase(),
    result: {
      source: "cils-v1",
      test: input.test,
      score: input.score,
      total: input.total,
      items: Object.fromEntries(Object.entries(input.items).map(([id, m]) => [id, { correct: m.correct, given: m.given }])),
    },
  };
}

/** The 270-item section bank (/api/it/submit): exam, level and section come from the server-resolved items. */
export function bankRecord(input: {
  exam: string;
  level: string;
  section: string;
  correct: number;
  total: number;
  marks: { itemId: string; atom: string; correct: boolean }[];
}): SectionRecord {
  return {
    exam: (["CILS_STANDARD", "CILS_B1C", "CELI"].includes(input.exam) ? input.exam : "CILS_STANDARD") as LoggedExam,
    level: input.level,
    section: input.section,
    result: {
      source: "bank",
      score: input.correct,
      total: input.total,
      items: Object.fromEntries(input.marks.map((m) => [`${m.itemId}:${m.atom}`, { correct: m.correct }])),
    },
  };
}

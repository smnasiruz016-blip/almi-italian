// RR-460 · what a marked objective section leaves behind.
//
// Until RR-460 nothing was stored when a learner submitted Ascolto, Lettura or Analisi: neither
// /api/it/submit (the 270-item section bank) nor /api/it/cils-v1/submit (the 3,400-item CILS
// tests) wrote a row, so production has ItalianAttempt = 0 and ItalianSession = 0 ever, while
// AiEvaluation (writing / speaking) has rows. That was a code gap, not a DB one.
//
// WHY ItalianSession AND NOT ItalianAttempt. ItalianAttempt.itemId is a required foreign key to
// ItalianItem (a DB table of 100 seeded rows). The served banks are bundled JSON: CILS
// content-v1 ids look like "A1-T1-asc-P1-1" and the section bank's are sha256 stable ids, and
// neither exists in ItalianItem, so a per-item ItalianAttempt row cannot be written without a
// schema change (parked in the RR-460 report with the exact SQL). ItalianSession needs no item:
// one row per marked section, mode PRACTICE_SET, with the marks in `result`. That is a code-only
// change on the existing schema.
//
// A failed write never takes the learner's marks away: the route still answers with them and
// says `saved: false`, and the failure is logged as an error event (never swallowed silently).
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import type { SectionRecord } from "@/lib/practice-record";
export { bankRecord, cilsV1Record, type LoggedExam, type SectionRecord } from "@/lib/practice-record";

/** Writes one ItalianSession row for a marked section. Returns whether it was stored. */
export async function saveSectionResult(userId: string, rec: SectionRecord): Promise<boolean> {
  try {
    await prisma.italianSession.create({
      data: {
        userId,
        mode: "PRACTICE_SET",
        exam: rec.exam,
        level: rec.level,
        section: rec.section,
        result: rec.result as unknown as Prisma.InputJsonValue,
      },
    });
    return true;
  } catch (e) {
    console.error(
      JSON.stringify({ evt: "practice-save-failed", userId, exam: rec.exam, level: rec.level, section: rec.section, error: (e as Error).message }),
    );
    return false;
  }
}

export type SavedSection = { id: string; exam: string; level: string; section: string; score: number | null; total: number | null; test: number | null; createdAt: Date };

/** A learner's most recent marked sections, newest first. Scoped to `userId` in the query. */
export async function recentSections(userId: string, take = 8): Promise<SavedSection[]> {
  const rows = await prisma.italianSession.findMany({
    where: { userId, mode: "PRACTICE_SET" },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, exam: true, level: true, section: true, result: true, createdAt: true },
  });
  return rows.map((r) => {
    const res = (r.result ?? {}) as { score?: unknown; total?: unknown; test?: unknown };
    return {
      id: r.id,
      exam: String(r.exam),
      level: r.level,
      section: r.section ?? "",
      score: typeof res.score === "number" ? res.score : null,
      total: typeof res.total === "number" ? res.total : null,
      test: typeof res.test === "number" ? res.test : null,
      createdAt: r.createdAt,
    };
  });
}

// RR-490 · marks one section of a pack2026 citizenship mock (CILS B1 Cittadinanza / CELI 2 i), on the
// server. Same door as /api/it/cils-v1/submit: refuseSection() decides before the body is read,
// because the reply discloses the key, the reasons, the transcripts and the models.
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { refuseSection } from "@/lib/section-access";
import { gradeP26Section, p26ExamBySlug, type P26GradeBody } from "@/lib/pack2026/content";
import { saveSectionResult } from "@/lib/practice-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function logRefusal(status: number, reason: string, userId?: string) {
  console.warn(JSON.stringify({ evt: "refusal", route: "/api/it/p26/submit", status, reason, userId: userId ?? null }));
}

export async function POST(req: Request): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    logRefusal(401, "no-session");
    return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });
  }
  const refusal = refuseSection(user);
  if (refusal) {
    logRefusal(402, refusal.toLowerCase(), user.id);
    return NextResponse.json({ ok: false, error: "Practice is part of AlmiItalian Pro." }, { status: 402 });
  }
  let body: P26GradeBody;
  try {
    body = (await req.json()) as P26GradeBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }
  const graded = gradeP26Section(body ?? {});
  if (!graded.ok) return NextResponse.json({ ok: false, error: graded.error }, { status: graded.status });
  const exam = p26ExamBySlug(String(body.level))!;
  // One ItalianSession row per marked section (the RR-460 pattern); CELI 2 i is stored as CELI / 2I.
  const saved = await saveSectionResult(user.id, {
    exam: exam.code === "CILS_B1C" ? "CILS_B1C" : "CELI",
    level: exam.code === "CILS_B1C" ? "B1C" : "2I",
    section: String(body.section).toUpperCase(),
    result: {
      source: "pack2026",
      test: Number(body.test),
      score: graded.score,
      total: graded.total,
      items: Object.fromEntries(Object.entries(graded.items).map(([id, m]) => [id, { correct: m.correct, given: m.given }])),
    },
  });
  return NextResponse.json({ ...graded, saved });
}

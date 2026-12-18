// RR-427 · marks one section of a CILS content-v1 practice test, on the server.
//
// Same door as /api/it/submit: refuseSection() decides before the body is read, because the
// reply discloses the key for every item of the section. The body says which level, test and
// section, and what the learner chose; every key, every accept list and the point total come
// from the server-loaded pack (gradeSection in @/lib/cils-v1/content).
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { refuseSection } from "@/lib/section-access";
import { gradeSection, levelBySlug, type GradeBody } from "@/lib/cils-v1/content";
import { cilsV1Record, saveSectionResult } from "@/lib/practice-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function logRefusal(status: number, reason: string, userId?: string) {
  console.warn(JSON.stringify({ evt: "refusal", route: "/api/it/cils-v1/submit", status, reason, userId: userId ?? null }));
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
  let body: GradeBody;
  try {
    body = (await req.json()) as GradeBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }
  const graded = gradeSection(body ?? {});
  if (!graded.ok) return NextResponse.json({ ok: false, error: graded.error }, { status: graded.status });
  // RR-460: the marked section is stored (one ItalianSession row); see @/lib/practice-log.
  const lv = levelBySlug(String(body.level));
  const saved = lv
    ? await saveSectionResult(
        user.id,
        cilsV1Record({ levelCode: lv.code, test: Number(body.test), sectionSlug: String(body.section), score: graded.score, total: graded.total, items: graded.items }),
      )
    : false;
  return NextResponse.json({ ...graded, saved });
}

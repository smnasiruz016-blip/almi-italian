// RR-490 · the model answers (text and pre-rendered audio) and notes for one pack2026 writing or
// speaking task, AFTER the attempt. Same rule as /api/it/cils-v1/model: the request must carry
// the learner's own attempt (writing: at least MODEL_MIN_WORDS real words; speaking: the
// confirmation that they answered aloud). Nothing is stored and nothing is scored.
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { refuseSection } from "@/lib/section-access";
import { p26Models, p26Tasks } from "@/lib/pack2026/content";
import { MODEL_MIN_WORDS, wordCount } from "@/lib/text/word-count";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });
  if (refuseSection(user)) return NextResponse.json({ ok: false, error: "Practice is part of AlmiItalian Pro." }, { status: 402 });

  let b: { id?: unknown; attempt?: unknown; spoken?: unknown };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }
  const task = typeof b.id === "string" ? p26Tasks().get(b.id) : undefined;
  if (!task) return NextResponse.json({ ok: false, error: "Unknown task" }, { status: 404 });
  const words = typeof b.attempt === "string" ? wordCount(b.attempt) : 0;
  const attempted = task.skill === "writing" ? words >= MODEL_MIN_WORDS : b.spoken === true || words >= MODEL_MIN_WORDS;
  if (!attempted) {
    return NextResponse.json(
      { ok: false, error: task.skill === "writing" ? `Write your answer first (at least ${MODEL_MIN_WORDS} words).` : "Answer aloud first, then confirm." },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true, ...p26Models(b.id as string)! });
}

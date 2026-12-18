// RR-427 · the model answer and notes for one writing / speaking task, AFTER the attempt.
//
// The models are never on the task page. This route hands them over only when the request
// carries the learner's own attempt: for writing, the text they wrote (at least MIN_WORDS
// words); for speaking, the confirmation that they answered aloud. Nothing is stored and
// nothing is scored: the models are examples, not a mark.
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { refuseSection } from "@/lib/section-access";
import { packModel } from "@/lib/cils-v1/content";
import { MODEL_MIN_WORDS, wordCount } from "@/lib/text/word-count";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// RR-460: one shared counter (a word must contain a letter or a digit) and one shared minimum.
const MIN_WORDS = MODEL_MIN_WORDS;

export async function POST(req: Request): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });
  if (refuseSection(user)) return NextResponse.json({ ok: false, error: "Practice is part of AlmiItalian Pro." }, { status: 402 });

  let b: { level?: unknown; skill?: unknown; n?: unknown; attempt?: unknown; spoken?: unknown };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }
  if (typeof b.level !== "string" || (b.skill !== "writing" && b.skill !== "speaking") || typeof b.n !== "number") {
    return NextResponse.json({ ok: false, error: "Unknown task" }, { status: 400 });
  }
  const words = typeof b.attempt === "string" ? wordCount(b.attempt) : 0;
  const attempted = b.skill === "writing" ? words >= MIN_WORDS : b.spoken === true || words >= MIN_WORDS;
  if (!attempted) {
    return NextResponse.json(
      { ok: false, error: b.skill === "writing" ? `Write your answer first (at least ${MIN_WORDS} words).` : "Answer aloud first, then confirm." },
      { status: 409 },
    );
  }
  const model = packModel(b.level, b.skill, b.n);
  if (!model) return NextResponse.json({ ok: false, error: "Unknown task" }, { status: 404 });
  return NextResponse.json({ ok: true, ...model });
}

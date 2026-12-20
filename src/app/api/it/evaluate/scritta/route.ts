// POST /api/it/evaluate/scritta — AI estimate for a Produzione scritta task.
//
// ORDER OF CHECKS — deliberate, do not reorder. Every step above the model call is free;
// the model call is the one that spends.
//   1. no session                → 401, nothing loaded
//   2. not entitled              → 402 / 403, nothing loaded, NO tokens
//   3. rate limit                → 429, still no tokens
//   4. load the item SERVER-SIDE by its stable id
//   5. evaluate (the evaluator guards itself again — see lib/ai/entitlement.ts)
//
// The client sends an item id and its own text. It never sends the task, the criteria, the
// exam, the level or the scale: those are facts about the ITEM and the server owns them, the
// same rule /api/it/submit already keeps. A client that could supply its own rubric could ask
// to be marked against an easier one.

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { checkAiEntitlement, releaseFreeEvaluation } from "@/lib/ai/entitlement";
import { logRefusal } from "@/lib/observability";
import { limitByClient, tooManyRequests } from "@/lib/rate-limit";
import { getItemByStableId } from "@/lib/item-id";
import { p26EvaluableItem } from "@/lib/pack2026/content";
import { evaluate } from "@/lib/ai/evaluate";
import { gradableLength, MIN_GRADE_CHARS, UNDER_FLOOR_COPY } from "@/lib/text/word-count";
import { LabelledEstimateSchema } from "@/lib/ai/schemas";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Long enough for a real learner response, short enough that nobody can post a novel and
 *  bill us for reading it. */
const MAX_RESPONSE_CHARS = 6_000;

type Body = { itemId?: string; response?: string };

export async function POST(req: Request): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });
  }

  // BEFORE anything is loaded and long before anything is spent.
  // Includes the TRIAL CAP: a trialing account gets TRIAL_EVALUATIONS_PER_SKILL of this
  // skill, and the third attempt is refused HERE — before any client is built and before a
  // single token is spent. 402, never 500.
  const refusal = await checkAiEntitlement(user.id, "SCRITTA");
  if (refusal) {
    logRefusal({ route: "/api/it/evaluate/scritta", status: refusal.status, reason: refusal.reason, req, userId: user.id });
    return NextResponse.json(
      { ok: false, error: refusal.error, upgradeUrl: refusal.upgradeUrl },
      { status: refusal.status },
    );
  }

  // RR-399 A3: a free-48-hours account now HOLDS its reserved free evaluation. Every answer below that is not an estimate gives
  // it back, so a refused or failed request never uses up the learner's one free Produzione scritta.
  const release = () => releaseFreeEvaluation(user.id, "SCRITTA");
  const refuse = async (body: unknown, init: { status: number }): Promise<NextResponse> => {
    await release();
    return NextResponse.json(body, init);
  };

  const limited = limitByClient("aiScritta", req);
  if (!limited.ok) {
    await release();
    return tooManyRequests(limited.retryAfterSeconds);
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return refuse({ ok: false, error: "Invalid body" }, { status: 400 });
  }

  const text = typeof body.response === "string" ? body.response.trim() : "";
  if (!text) return refuse({ ok: false, error: "Nothing to evaluate." }, { status: 400 });
  // RR-460: a real-words floor before any provider is called (dashes and dots are not words).
  if (gradableLength(text) < MIN_GRADE_CHARS) {
    return refuse({ ok: false, error: UNDER_FLOOR_COPY }, { status: 422 });
  }
  if (text.length > MAX_RESPONSE_CHARS) {
    return refuse({ ok: false, error: "That response is too long to evaluate." }, { status: 413 });
  }

  // RR-490: a pack2026 writing task (CILS B1C / CELI 2 i mocks and extra bank) is resolved server-side the same way.
  const item = typeof body.itemId === "string" ? (getItemByStableId(body.itemId) ?? p26EvaluableItem(body.itemId)) : undefined;
  if (!item) return refuse({ ok: false, error: "Unknown item" }, { status: 404 });
  if (item.section !== "SCRITTA") {
    return refuse({ ok: false, error: "That item is not a Produzione scritta task." }, { status: 400 });
  }

  const p = item.payload as { task?: string; criteria?: string[]; minWords?: number; maxWords?: number };
  const result = await evaluate({
    userId: user.id,
    skill: "SCRITTA",
    exam: item.exam,
    level: item.level,
    criteria: Array.isArray(p.criteria) ? p.criteria : [],
    task: String(p.task ?? ""),
    response: text,
    minWords: p.minWords,
    maxWords: p.maxWords,
  }).catch(async (e: unknown) => {
    await release(); // RR-399 A3: the AI call threw, the learner received nothing
    throw e;
  });

  if (!result.ok) {
    return refuse({ ok: false, error: result.error }, { status: result.status ?? 502 });
  }

  // Validated on the way IN as well as the way out: a row that does not carry its estimate
  // label must never exist, so it cannot be read back and rendered unlabelled later.
  const stored = LabelledEstimateSchema.parse(result.estimate);
  await prisma.aiEvaluation.create({
    data: {
      userId: user.id,
      skill: "SCRITTA",
      stableItemId: body.itemId!,
      exam: item.exam,
      level: item.level,
      section: item.section,
      response: text,
      evaluation: stored,
      labelKind: stored.labelKind,
      model: "claude-sonnet-4-6",
      costCents: result.costCents,
    },
  });

  return NextResponse.json({ ok: true, estimate: stored });
}

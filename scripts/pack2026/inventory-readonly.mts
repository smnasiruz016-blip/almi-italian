// RR-490 · STEP 0, READ-ONLY. Counts what the production database holds for AlmiItalian content,
// to settle where production reads its items from. Writes nothing. Prints counts only.
//
//   node run-apply.mjs almi-italian <worktree> scripts/pack2026/inventory-readonly.mts
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function withRetry<T>(f: () => Promise<T>, tries = 4): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try { return await f(); } catch (e) { last = e; await new Promise((r) => setTimeout(r, 3000 * (i + 1))); }
  }
  throw last;
}

async function main() {
  const items = await withRetry(() => prisma.italianItem.groupBy({ by: ["exam", "level", "section"], _count: true, orderBy: [{ exam: "asc" }, { level: "asc" }, { section: "asc" }] }));
  console.log("ItalianItem rows by exam/level/section:");
  let n = 0;
  for (const r of items) { console.log(`  ${r.exam}.${r.level}.${r.section} = ${r._count}`); n += r._count; }
  console.log(`ItalianItem total = ${n}`);
  const titles = await withRetry(() => prisma.italianItem.findMany({ select: { id: true, title: true, exam: true, level: true }, where: { exam: { in: ["CILS_B1C", "CELI"] } } }));
  const pack = titles.filter((t) => /CILS-B1C-M|CELI2i|P26/i.test(t.id + " " + t.title));
  console.log(`ItalianItem rows whose id/title looks like a pack2026 id = ${pack.length}`);
  console.log(`ItalianAttempt total = ${await withRetry(() => prisma.italianAttempt.count())}`);
  const sess = await withRetry(() => prisma.italianSession.groupBy({ by: ["exam", "mode"], _count: true }));
  console.log("ItalianSession by exam/mode:", sess.map((s) => `${s.exam}/${s.mode}=${s._count}`).join(" ") || "(none)");
  console.log(`AiEvaluation total = ${await withRetry(() => prisma.aiEvaluation.count())}`);
}

main().then(() => prisma.$disconnect()).catch(async (e) => { console.error("READ FAILED:", (e as Error).message.slice(0, 300)); await prisma.$disconnect(); process.exit(1); });

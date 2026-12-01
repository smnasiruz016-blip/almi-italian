// RR-427 PROOF · the CILS content-v1 gate turns RED when ONE accept form is removed, and GREEN
// again on the restored pack.   npx tsx scripts/proofs/cils-v1-accept-sabotage.mts
//
// Works on COPIES in the OS temp folder; the committed pack is never touched. Step 1 removes the
// form "fra" from C1 T1 Analisi Prova 1 (1) (accept ["tra", "fra"]) and runs the gate on that
// copy: it must exit 1, naming the accept count (D) and the md5 (A), and the removed form must
// now score 0 through the real marker. Step 2 runs the gate on an untouched copy: exit 0.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { markOne, type RawItem } from "../../src/lib/cils-v1/score";

const SRC = join(process.cwd(), "src", "data", "cils-v1", "content-v1.json");
const dir = mkdtempSync(join(tmpdir(), "cils-v1-proof-"));
const gate = (file: string) =>
  spawnSync(process.execPath, ["--import", "tsx", join("scripts", "gates", "cils-v1-gate.mts"), "--file", file], { encoding: "utf8", windowsHide: true });

let bad = false;
try {
  const raw = readFileSync(SRC, "utf8");
  const before = raw.split('"fra"').length - 1;
  const pack = JSON.parse(raw);
  const item: RawItem = pack.levels.find((l: { level: string }) => l.level === "C1").tests[0].sections.ana.teile[0].items[0];
  if (JSON.stringify(item.accept) !== '["tra","fra"]') throw new Error(`fixture moved: ${JSON.stringify(item.accept)}`);

  // 1. sabotage: one accept form removed
  item.accept = ["tra"];
  const broken = join(dir, "broken.json");
  writeFileSync(broken, JSON.stringify(pack, null, 1));
  const r1 = gate(broken);
  const out1 = `${r1.stdout}${r1.stderr}`;
  const redD = /D\. 1415 accept forms, pinned 1416/.test(out1);
  const redA = /A\. md5 .* pinned/.test(out1);
  const scoresNow = markOne(item, "fra").correct;
  console.log(`1. one accept form removed ("fra"): gate exit ${r1.status}; accept-count RED ${redD}; md5 RED ${redA}; "fra" now scores ${scoresNow ? 1 : 0}`);
  for (const l of out1.split("\n").filter((x) => /✗/.test(x))) console.log(`     ${l.trim()}`);
  if (r1.status !== 1 || !redD || !redA || scoresNow) bad = true;

  // 2. restored: the untouched bytes
  const good = join(dir, "restored.json");
  writeFileSync(good, raw);
  const r2 = gate(good);
  console.log(`2. restored pack: gate exit ${r2.status}; ${(r2.stdout.match(/passed|FAILED/) ?? ["?"])[0]}`);
  if (r2.status !== 0) bad = true;
  if (before < 1) bad = true;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(bad ? "\nPROOF FAILED" : "\nPROOF OK: RED when one accept form is removed, GREEN when restored");
process.exit(bad ? 1 : 0);

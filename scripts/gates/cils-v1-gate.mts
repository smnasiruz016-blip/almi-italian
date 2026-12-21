// CILS content-v1 GATE (RR-427) — the served pack is the canonical pack, whole and intact.
//
//   npm run gate:cils-v1                    (wired into `build`, so it blocks)
//   npx tsx scripts/gates/cils-v1-gate.mts --file <copy.json>   checks a copy (sabotage proofs)
//
//   A. PARITY      md5 of src/data/cils-v1/content-v1.json = CONTENT_MD5 (the content pass's md5).
//   B. SHAPE       8 levels × 5 tests; every part's item count and type as in the Source of Truth
//                  (AlmiItalian_SourceOfTruth_2026-12-01.md §3, as built in the pack); per-level
//                  totals = items_per_level; 3400 in all; section minutes = SoT §4.
//   C. KEYS        Q key inside its options (3 at A1/A2/A2I/B1C, 4 above); J key one of its pair and
//                  one pair per part; S keys in the part's list and never repeated; C answer is one
//                  of its accept forms; every item explains its key; every "(n)" gap exists.
//   D. ACCEPT      the number of accept forms is pinned (ACCEPT_FORMS), and every form scores 1
//                  through the real marker — so removing or breaking ONE form turns this RED.
//   E. AUDIO       every Ascolto script has its clip (file on disk, size as in the manifest,
//                  rendered from THIS script's md5, voices from the voice plan); no stray clip.
//   F. PACKS       A1, A2, A2I, C1, C2: 15 writing + 15 speaking, each with prompt, model, note.
//   G. NO KEY OUT  servedSection() output carries no answer / accept / why, and no Ascolto script.
//   H. OLD BANK    the 270-item bank is still there, bucket by bucket.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { CONTENT_MD5, AUDIO, LEVELS, SECTIONS, audioKey, servedSection } from "../../src/lib/cils-v1/content";
import { markOne, type RawPart } from "../../src/lib/cils-v1/score";
import { voicePlan } from "../../src/lib/cils-v1/voices";
import { RAW_BANK } from "../../src/lib/items";

const ROOT = process.cwd();
const failures: string[] = [];
const fail = (m: string) => failures.push(m);
const md5 = (s: string | Buffer) => createHash("md5").update(s).digest("hex");

const argv = process.argv.slice(2);
const fi = argv.indexOf("--file");
const FILE = fi >= 0 ? argv[fi + 1] : join(ROOT, "src", "data", "cils-v1", "content-v1.json");
const PROOF = fi >= 0; // checking a copy: A–D only (E–H read the served module, not the copy)

/** Accept forms in the pack as delivered (832×1 + 210×2 + 30×3 + 16×4 + 2×5). */
export const ACCEPT_FORMS = 1424; // RR-495: +8 (full re-solve of ana P2)

/** SoT §3 as built in the pack: per section, one entry per part, "<count><type>". Types: Q3/Q4
 *  multiple choice by option count, J statement (SÌ/NO or V/F), S letter per position, C open. */
const SHAPE: Record<string, Partial<Record<"asc" | "let" | "ana", string[]>>> = {
  A1: { asc: ["6Q3", "6Q3"], let: ["4Q3", "12J", "4S"], ana: ["10C", "10C", "8Q3"] },
  A2: { asc: ["6Q3", "6Q3"], let: ["4Q3", "12J", "4S"], ana: ["10C", "10C", "8Q3"] },
  A2I: { asc: ["6Q3", "6J"], let: ["6C", "6S"] },
  B1: { asc: ["7Q4", "7Q4", "12J"], let: ["7Q4", "14J", "10S"], ana: ["20C", "20C", "15Q4", "10Q4"] },
  B1C: { asc: ["6Q3", "12J"], let: ["12J", "6Q3"] },
  B2: { asc: ["7Q4", "7Q4", "13J"], let: ["7Q4", "15J", "10S"], ana: ["20C", "20C", "15Q4", "10Q4"] },
  C1: { asc: ["7Q4", "7Q4", "15J"], let: ["7Q4", "15J", "15S"], ana: ["20C", "20C", "15Q4", "6C"] },
  C2: { asc: ["7Q4", "7Q4", "15J"], let: ["7Q4", "15J", "15S"], ana: ["20C", "20C", "15Q4", "6C"] },
};
/** SoT §4: ascolto / lettura / analisi / scritta minutes. */
const MINUTES: Record<string, [number, number, number | null, number]> = {
  A1: [30, 30, 30, 30], A2: [20, 40, 40, 40], A2I: [20, 30, null, 40], B1: [30, 50, 60, 70],
  B1C: [30, 40, null, 40], B2: [30, 50, 60, 70], C1: [40, 70, 70, 90], C2: [40, 80, 90, 90],
};
const NAMES: Record<string, string> = {
  A1: "CILS A1", A2: "CILS A2", A2I: "CILS A2 Integrazione", B1: "CILS UNO-B1", B1C: "CILS B1 Cittadinanza",
  B2: "CILS DUE-B2", C1: "CILS TRE-C1", C2: "CILS QUATTRO-C2",
};
const PACK_LEVELS = ["A1", "A2", "A2I", "C1", "C2"];

type Lvl = { level: string; name: string; minutes: Record<string, number | null>; tests: { n: number; sections: Record<string, { teile: RawPart[] } | null> }[]; pack: { skill: string; n: number; task: string; fields: Record<string, string> }[] | null };

const text = readFileSync(FILE, "utf8");
const pack = JSON.parse(text) as { levels: Lvl[]; n_items: number; items_per_level: Record<string, number>; scoring_note: string };

// ── A. PARITY ───────────────────────────────────────────────────────────────
const got = md5(readFileSync(FILE));
if (got !== CONTENT_MD5) fail(`A. md5 of ${relative(ROOT, FILE)} is ${got}, pinned ${CONTENT_MD5}: the served pack is not the canonical pack`);

// ── B. SHAPE, C. KEYS, D. ACCEPT ────────────────────────────────────────────
let total = 0;
let forms = 0;
const typeOf = (i: { kind: string; options?: string[] }) => (i.kind === "Q" ? `Q${i.options?.length ?? 0}` : i.kind);
if (pack.levels.length !== 8) fail(`B. ${pack.levels.length} levels, expected 8`);
for (const [code, shape] of Object.entries(SHAPE)) {
  const l = pack.levels.find((x) => x.level === code);
  if (!l) { fail(`B. level ${code} missing`); continue; }
  if (l.name !== NAMES[code]) fail(`B. ${code} is named "${l.name}", expected "${NAMES[code]}"`);
  const [ma, ml, mn, ms] = MINUTES[code];
  if (l.minutes.ascolto !== ma || l.minutes.lettura !== ml || (l.minutes.analisi ?? null) !== mn || l.minutes.scritta !== ms) {
    fail(`B. ${code} minutes ${JSON.stringify(l.minutes)} ≠ SoT §4 ${JSON.stringify(MINUTES[code])}`);
  }
  if (l.tests.length !== 5 || l.tests.map((t) => t.n).join() !== "1,2,3,4,5") fail(`B. ${code} has tests ${l.tests.map((t) => t.n).join()} — expected 1..5`);
  let lvTotal = 0;
  for (const t of l.tests) {
    for (const key of ["asc", "let", "ana"] as const) {
      const want = shape[key];
      const sec = t.sections[key];
      if (!want) { if (sec) fail(`B. ${code} T${t.n} has a ${key} section the SoT does not`); continue; }
      if (!sec) { fail(`B. ${code} T${t.n} ${key} missing`); continue; }
      const have = sec.teile.map((p) => {
        const types = [...new Set(p.items.map(typeOf))];
        return types.length === 1 ? `${p.items.length}${types[0]}` : `${p.items.length}${types.join("/")}`;
      });
      if (have.join() !== want.join()) fail(`B. ${code} T${t.n} ${key}: parts ${have.join(" ")} ≠ ${want.join(" ")}`);
      sec.teile.forEach((p, pi) => {
        const at = `${code} T${t.n} ${key} P${pi + 1}`;
        const pairs = new Set<string>();
        const sKeys: string[] = [];
        p.items.forEach((it, i) => {
          lvTotal++;
          const where = `${at} #${i + 1}`;
          if (!it.why?.trim()) fail(`C. ${where}: no explanation`);
          if (it.text >= p.texts.length) fail(`C. ${where}: points at text ${it.text}, part has ${p.texts.length}`);
          if (/^\(\d+\)$/.test(it.stem) && !(p.texts[it.text]?.body ?? "").includes(it.stem)) fail(`C. ${where}: gap ${it.stem} is not in its text`);
          if (it.kind === "Q") {
            const n = ["A1", "A2", "A2I", "B1C"].includes(code) ? 3 : 4;
            if (it.options?.length !== n) fail(`C. ${where}: ${it.options?.length} options, expected ${n}`);
            if (!"abcd".slice(0, it.options?.length ?? 0).includes(it.answer) || it.answer.length !== 1) fail(`C. ${where}: key "${it.answer}" is not an option letter`);
            if (!markOne(it, it.answer).correct) fail(`C. ${where}: the key does not score`);
          } else if (it.kind === "J") {
            if (!["SÌ", "NO", "V", "F"].includes(it.answer)) fail(`C. ${where}: key "${it.answer}"`);
            pairs.add(it.answer === "V" || it.answer === "F" ? "VF" : "SN");
          } else if (it.kind === "S") {
            if (!p.ads.some((a) => a.id === it.answer)) fail(`C. ${where}: key "${it.answer}" is not in the part's list`);
            sKeys.push(it.answer);
          } else if (it.kind === "C") {
            const acc = it.accept ?? [];
            forms += acc.length;
            if (!acc.length) fail(`C. ${where}: empty accept list`);
            if (!acc.includes(it.answer)) fail(`C. ${where}: answer "${it.answer}" is not one of its accept forms`);
            for (const a of acc) if (!markOne(it, a).correct) fail(`D. ${where}: accept form "${a}" does not score 1`);
          } else fail(`C. ${where}: unknown kind ${(it as { kind: string }).kind}`);
        });
        if (pairs.size > 1) fail(`C. ${at}: SÌ/NO and V/F mixed in one part`);
        if (new Set(sKeys).size !== sKeys.length) fail(`C. ${at}: a letter is the key of two positions`);
      });
    }
  }
  if (lvTotal !== pack.items_per_level[NAMES[code]]) fail(`B. ${code}: ${lvTotal} items, items_per_level says ${pack.items_per_level[NAMES[code]]}`);
  total += lvTotal;
}
if (total !== 3400 || pack.n_items !== 3400) fail(`B. ${total} items (n_items ${pack.n_items}), expected 3400`);
if (forms !== ACCEPT_FORMS) fail(`D. ${forms} accept forms, pinned ${ACCEPT_FORMS}: a form was removed or added`);
if (!/Punteggio AlmiItalian/.test(pack.scoring_note) || !/Non è il punteggio ufficiale CILS/.test(pack.scoring_note)) fail(`G. scoring_note no longer says "Punteggio AlmiItalian … Non è il punteggio ufficiale CILS"`);

// ── F. PACKS ────────────────────────────────────────────────────────────────
for (const l of pack.levels) {
  const want = PACK_LEVELS.includes(l.level);
  if (!want) { if (l.pack?.length) fail(`F. ${l.level} has a pack the scope does not`); continue; }
  const w = (l.pack ?? []).filter((p) => p.skill === "writing");
  const s = (l.pack ?? []).filter((p) => p.skill === "speaking");
  if (w.length !== 15 || s.length !== 15) fail(`F. ${l.level}: ${w.length} writing + ${s.length} speaking, expected 15 + 15`);
  for (const p of l.pack ?? []) {
    const models = Object.keys(p.fields).filter((k) => /^MODELLO\d*$/.test(k));
    if (!p.fields.PROMPT?.trim() || !models.length || !p.fields.NOTE?.trim()) fail(`F. ${l.level} ${p.skill} ${p.n}: prompt, model or note missing`);
    if (l.level === "A2I" && p.skill === "writing" && /Compito 2/.test(p.task) && models.length !== 3) fail(`F. A2I writing ${p.n} (task 2) has ${models.length} replies, expected 3`);
  }
}

if (!PROOF) {
  // ── E. AUDIO ──────────────────────────────────────────────────────────────
  const keys = new Set<string>();
  let seed = 0;
  let bytes = 0;
  for (const lv of LEVELS) {
    const l = pack.levels.find((x) => x.level === lv.code)!;
    for (const t of l.tests) {
      t.sections.asc!.teile.forEach((p, pi) => p.texts.forEach((x, xi) => {
        const key = audioKey(lv.code, t.n, pi, xi);
        keys.add(key);
        const plan = voicePlan(x.body, seed++);
        const e = AUDIO[key];
        if (!e) { fail(`E. ${key}: no clip`); return; }
        const file = join(ROOT, "public", e.url);
        if (e.url !== `/audio/cils-v1/${key}.mp3`) fail(`E. ${key}: url ${e.url}`);
        if (!existsSync(file)) { fail(`E. ${key}: ${e.url} missing on disk`); return; }
        if (statSync(file).size !== e.bytes || e.bytes < 8000) fail(`E. ${key}: ${statSync(file).size} bytes on disk, manifest ${e.bytes}`);
        if (e.scriptMd5 !== md5(x.body)) fail(`E. ${key}: rendered from another version of the script — render again`);
        if (e.voices.join() !== [...new Set(plan.map((r) => r.voice))].join() || e.labels.join() !== [...new Set(plan.map((r) => r.label))].join()) fail(`E. ${key}: voices/labels differ from the voice plan`);
        for (const r of plan) if (/^[A-ZÀ-Ü][A-ZÀ-Ü .']{1,30}:/.test(r.text)) fail(`E. ${key}: a spoken turn still starts with a label`);
        bytes += e.bytes;
      }));
    }
  }
  for (const k of Object.keys(AUDIO)) if (!keys.has(k)) fail(`E. manifest entry ${k} belongs to no script`);
  const dir = join(ROOT, "public", "audio", "cils-v1");
  const walk = (d: string): string[] => (existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])) : []);
  for (const f of walk(dir)) {
    const k = relative(dir, f).split("\\").join("/").replace(/\.mp3$/, "");
    if (!keys.has(k)) fail(`E. stray file public/audio/cils-v1/${k}`);
  }
  console.log(`  E. ${keys.size} Ascolto scripts, ${Object.keys(AUDIO).length} clips, ${(bytes / 1024 / 1024).toFixed(1)} MB`);

  // ── G. NO KEY OUT ─────────────────────────────────────────────────────────
  let served = 0;
  for (const lv of LEVELS) for (let n = 1; n <= 5; n++) for (const s of SECTIONS) {
    const sec = servedSection(lv.slug, n, s.slug);
    if (!sec) continue;
    served += sec.total;
    const json = JSON.stringify(sec);
    if (/"(answer|accept|why)"\s*:/.test(json)) fail(`G. ${lv.code} T${n} ${s.slug}: a served section carries a key field`);
    if (s.key === "asc" && sec.parts.some((p) => p.texts.some((x) => x.body))) fail(`G. ${lv.code} T${n} ascolto: a script is served before submission`);
    if (s.key === "asc" && sec.parts.some((p) => p.texts.some((x) => !x.audio))) fail(`G. ${lv.code} T${n} ascolto: a text has no audio URL`);
  }
  if (served !== 3400) fail(`G. ${served} items served, expected 3400`);

  // ── H. OLD BANK ───────────────────────────────────────────────────────────
  if (RAW_BANK.length !== 270) fail(`H. the old bank holds ${RAW_BANK.length} items, expected 270`);
}

console.log(`CILS content-v1 gate — ${relative(ROOT, FILE)}`);
console.log(`  A. md5 ${got}`);
console.log(`  B–D. ${total} items in 8 levels × 5 tests; ${forms} accept forms`);
if (failures.length) {
  for (const f of failures.slice(0, 400)) console.error(`  ✗ ${f}`);
  if (failures.length > 400) console.error(`  … and ${failures.length - 400} more`);
  console.error(`\nCILS content-v1 gate FAILED (${failures.length})`);
  process.exit(1);
}
console.log("CILS content-v1 gate passed");

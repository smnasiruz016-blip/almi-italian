// RR-490 GATE — the citizenship mocks (pack2026) are served as the packs say, keyed right, complete,
// with their audio and drawings, and without the false claims this round removed.
//
//   npm run gate:pack2026               the real bundle: must be GREEN
//   npm run gate:pack2026 -- --red=all  every injected fault, one at a time: each must turn its OWN rule RED
//   npm run gate:pack2026 -- --red=<f>  one fault
//
// It reads what production consumes: src/data/pack2026/*.json through src/lib/pack2026/content.ts
// (the same functions the routes call), public/audio/p26, public/images/p26 and the page sources.
// Faults are injected IN MEMORY into the loaded copies (never on disk), so a RED proof leaves no
// sabotage behind.
//
// Rules
//   P1 pins       the three pack files hash to PACK_MD5 (and to the md5s recorded in this gate)
//   P2 shape      per mock and part, the item counts and points Siena / CVCL publish:
//                 CILS B1C ASC1 6×1 + ASC2 12×0.5 = 12; LET1 12×0.5 + LET2 6×1 = 12
//                 CELI 2 i A1 5×2, A2 10×1.5, A3 10×1, A4 5×1 = 40; C1 4×2, C2 4×2, C3 12×1, C4 8×1.5 = 40
//   P3 keys       an answer sheet built from each pack key, independently of content.ts, scores every item
//                 right and full points; a sheet of wrong answers scores 0
//   P4 evidence   every item's evidence is word for word in the text or the audio script the learner gets
//   P5 models     every writing/speaking task has a just-pass and a strong model (CELI mock oral: one
//                 model), non-empty; ≥15 writing and ≥15 speaking tasks per exam
//   P6 audio      every listening clip and every speaking model has a file whose script md5 matches;
//                 every served listening item / text points to audio
//   P7 images     every CELI oral part 2 task has an original drawing made from its current brief
//   P8 dupes      ids unique and not used by the existing bundle; no repeated stem/statement; no pack
//                 passage that is a near-copy of an existing bundle passage
//   P9 reveal     nothing served before submission carries a key, reason, evidence, script or model
//   P10 claims    the false claims stay gone; every mock page says "estimate"; the citizenship guide
//                 names no validity period and cites the Ministry; UNCONFIRMED items are labelled
//   P12 siena     RR-490 round 2: Siena's own published B1 Cittadinanza facts are shown with their
//                 official URL and the date read (src/lib/pack2026/siena-facts.ts); the sentences
//                 they replaced ("Siena does not publish the task type", "No official page we read
//                 states a validity period") stay gone; the pass mark stays labelled as ours
//   P11 engines   CILS B1C / CELI 2 i engines: points, B conversion, retake verdicts at the boundaries
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const RED = process.argv.find((a) => a.startsWith("--red="))?.slice(6) ?? null;
if (RED === "all") {
  // one process per fault: each fault is injected into a fresh in-memory copy
  const { spawnSync } = await import("node:child_process");
  const all = ["pin", "count", "weight", "key", "evidence", "model", "audio", "image", "dupe", "reveal", "claim", "engine", "siena", "sienaurl"];
  let bad = 0;
  for (const f of all) {
    const r = spawnSync(process.execPath, [...process.execArgv, process.argv[1], `--red=${f}`], { encoding: "utf8", windowsHide: true });
    process.stdout.write(r.stdout + (r.stderr ?? ""));
    if (r.status !== 0) bad++;
  }
  console.log(bad ? `RED PROOFS: ${bad} of ${all.length} FAILED` : `RED PROOFS: all ${all.length} faults turned their own rule RED`);
  process.exit(bad ? 1 : 0);
}
const ROOT = process.cwd();
const md5 = (b: string | Buffer) => createHash("md5").update(b).digest("hex");
const read = (p: string) => (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), "utf8").replace(/\r\n/g, "\n") : "");

const PINNED = {
  "ITALIAN_pack_CILS_B1C.json": "12789c35d049af3bb9616f2c37121cb0",
  "ITALIAN_pack_CELI2i.json": "f684939e95f9b1be492c0c20e3f8dade",
  "ITALIAN_pack_WS_EXT.json": "0ac31495bafc86e995b847e9cb872825",
};
const SHAPE = {
  CILS_B1C: { ASC1: [6, 1], ASC2: [12, 0.5], LET1: [12, 0.5], LET2: [6, 1] },
  CELI2I: { A1: [5, 2], A2: [10, 1.5], A3: [10, 1], A4: [5, 1], C1: [4, 2], C2: [4, 2], C3: [12, 1], C4: [8, 1.5] },
} as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const C = (await import("../../src/lib/pack2026/content.ts")) as Any;
const E = (await import("../../src/lib/pack2026/engines.ts")) as Any;
const R = (await import("../pack2026/render-audio.mts")) as Any;
const D = (await import("../pack2026/draw-images.mts")) as Any;
const WC = (await import("../../src/lib/text/word-count.ts")) as Any;
const SF = (await import("../../src/lib/pack2026/siena-facts.ts")) as Any;

const FAULTS: Record<string, string> = {
  "pin": "one byte of the CILS pack changes",
  "count": "a CILS mock loses one ASC2 item",
  "weight": "the CELI C4 item weight becomes 1",
  "key": "a LET1 key is flipped",
  "evidence": "an A3 evidence is reworded",
  "model": "a WS_EXT speaking model is emptied",
  "audio": "a listening script changes after its audio was rendered",
  "image": "an image brief changes after its drawing was made",
  "dupe": "an extension task reuses a mock task id",
  "reveal": "the served section carries the reasons",
  "claim": "the home page says the certificate stays valid",
  "engine": "the CELI B conversion forgets to scale to 40",
  "siena": "the speaking page says again that Siena does not publish the task type",
  "sienaurl": "a Siena fact loses its official URL",
};

const fails: Record<string, string[]> = {};
const fail = (rule: string, msg: string) => ((fails[rule] ??= []).push(msg));
const norm = (s: string) => s.toLowerCase().replace(/[«»"“”„]/g, "").replace(/[’‘`´]/g, "'").replace(/\s+/g, " ").trim();

// ── fault injection (in memory) ────────────────────────────────────────────
const CILS = C.CILS, CELI = C.CELI, EXT = C.EXT;
const packBytes: Record<string, Buffer> = {};
for (const f of Object.keys(PINNED)) packBytes[f] = readFileSync(join(ROOT, "src", "data", "pack2026", f));
const files = {
  home: read("src/app/page.tsx"),
  practice: read("src/app/(shell)/practice/page.tsx"),
  mocks: read("src/app/(shell)/practice/mocks/[exam]/page.tsx"),
  section: read("src/app/(shell)/practice/mocks/[exam]/[mock]/[section]/page.tsx"),
  extra: read("src/app/(shell)/practice/mocks/[exam]/extra/page.tsx"),
  guide: read("src/app/citizenship-b1/page.tsx"),
  runnerAudio: read("src/components/PracticeRunner.tsx"),
  tasks: read("src/components/P26Tasks.tsx"),
  retake: read("src/components/P26RetakeScreen.tsx"),
};
let celiBConverted: (n: number) => number = E.celiBConverted;
let servedTap: ((s: Any, sec: Any) => Any) | null = null;

if (RED === "pin") { const b = Buffer.from(packBytes["ITALIAN_pack_CILS_B1C.json"]); b[b.length - 2] = 0x20; packBytes["ITALIAN_pack_CILS_B1C.json"] = b; }
if (RED === "count") CILS.mocks[1].ascolto.parte2.items.pop();
if (RED === "weight") E.ITEM_POINTS.CELI2I.C4 = 1;
if (RED === "key") { const it = CILS.mocks[0].lettura.parte1.items[3]; it.key = !it.key; }
if (RED === "evidence") CELI.mocks[2].fascicolo1.A3.items[4].evidence = "parole che il testo non contiene";
if (RED === "model") EXT.cils_b1c.parlato.tasks[2].models.strong.text = "";
if (RED === "audio") CELI.mocks[0].fascicolo2.C4.audio.turns[1].text += " Grazie.";
if (RED === "image") EXT.celi2i.orale.parts["2"].tasks[5].image_brief += " Also a dog.";
if (RED === "dupe") EXT.cils_b1c.scrittura.tasks[0].id = `${CILS.mocks[0].id}-W`;
if (RED === "reveal") servedTap = (served, sec) => { served.parts[0].items[0].why = sec.parts[0].items[0].why; return served; };
if (RED === "claim") files.home += "\nso your certificate is valid when your application needs it";
if (RED === "engine") celiBConverted = (n: number) => n;
if (RED === "siena") files.section += "\nPractice format (AlmiItalian practice guidance — Siena does not publish the task type)";
if (RED === "sienaurl") SF.SIENA_FACTS[3].url = "https://viverelitaliano.com/CILS_B1/x.pdf";

// ── P1 pins ───────────────────────────────────────────────────────────────
for (const [f, want] of Object.entries(PINNED)) {
  const got = md5(packBytes[f]);
  if (got !== want) fail("P1", `${f} md5 ${got} ≠ pinned ${want}`);
  if (C.PACK_MD5[f] !== want) fail("P1", `content.ts PACK_MD5[${f}] ≠ gate pin`);
}

// ── helpers over the packs ────────────────────────────────────────────────
type PartRef = { exam: "CILS_B1C" | "CELI2I"; examSlug: string; mock: number; section: string; name: string; items: Any[]; source: string };
const turns = (a: Any) => (a?.turns ?? []).map((t: Any) => t.text).join(" ");
function parts(): PartRef[] {
  const out: PartRef[] = [];
  CILS.mocks.forEach((m: Any, i: number) => {
    const n = i + 1, ex = "CILS_B1C" as const, sl = "cils-b1-cittadinanza";
    out.push({ exam: ex, examSlug: sl, mock: n, section: "ascolto", name: "ASC1", items: m.ascolto.parte1.items, source: "" });
    out.push({ exam: ex, examSlug: sl, mock: n, section: "ascolto", name: "ASC2", items: m.ascolto.parte2.items, source: turns(m.ascolto.parte2.audio) });
    out.push({ exam: ex, examSlug: sl, mock: n, section: "lettura", name: "LET1", items: m.lettura.parte1.items, source: m.lettura.parte1.text });
    out.push({ exam: ex, examSlug: sl, mock: n, section: "lettura", name: "LET2", items: m.lettura.parte2.items, source: m.lettura.parte2.text });
  });
  CELI.mocks.forEach((m: Any, i: number) => {
    const n = i + 1, ex = "CELI2I" as const, sl = "celi-2-i-cittadinanza", f = m.fascicolo1, g = m.fascicolo2;
    out.push({ exam: ex, examSlug: sl, mock: n, section: "fascicolo-1", name: "A1", items: f.A1.items, source: f.A1.text });
    out.push({ exam: ex, examSlug: sl, mock: n, section: "fascicolo-1", name: "A2", items: f.A2.items, source: Object.values(f.A2.sections).join(" ") });
    out.push({ exam: ex, examSlug: sl, mock: n, section: "fascicolo-1", name: "A3", items: f.A3.items, source: f.A3.text });
    out.push({ exam: ex, examSlug: sl, mock: n, section: "fascicolo-1", name: "A4", items: f.A4.items, source: f.A4.text });
    out.push({ exam: ex, examSlug: sl, mock: n, section: "fascicolo-2", name: "C1", items: g.C1.items, source: turns(g.C1.audio) });
    out.push({ exam: ex, examSlug: sl, mock: n, section: "fascicolo-2", name: "C2", items: g.C2.items, source: turns(g.C2.audio) });
    out.push({ exam: ex, examSlug: sl, mock: n, section: "fascicolo-2", name: "C3", items: g.C3.items, source: "" });
    out.push({ exam: ex, examSlug: sl, mock: n, section: "fascicolo-2", name: "C4", items: g.C4.items, source: turns(g.C4.audio) });
  });
  return out;
}
const PARTS = parts();
// what a learner would submit for the right answer, from the pack key alone
function rightAnswer(it: Any): string {
  switch (it.type) {
    case "mcq3": return String(it.key).toLowerCase();
    case "true_false": case "phonetic_true_false": return it.key === true ? "V" : "F";
    case "match": return String(it.key).toLowerCase();
    case "open_completion": return String(it.key);
    default: throw new Error(`unknown item type ${it.type} (${it.id})`);
  }
}
function wrongAnswer(it: Any): string {
  switch (it.type) {
    case "mcq3": return ["a", "b", "c"].find((l) => l !== String(it.key).toLowerCase())!;
    case "true_false": case "phonetic_true_false": return it.key === true ? "F" : "V";
    case "match": return String(it.key).toLowerCase() === "a" ? "b" : "a";
    default: return "zzzz";
  }
}

// ── P2 shape ──────────────────────────────────────────────────────────────
if (CILS.mocks.length < 1 || CELI.mocks.length < 1) fail("P2", "a pack has no mocks");
for (const p of PARTS) {
  const [n, w] = (SHAPE[p.exam] as Any)[p.name];
  if (p.items.length !== n) fail("P2", `${p.examSlug} mock ${p.mock} ${p.name}: ${p.items.length} items, published shape ${n}`);
  if (E.ITEM_POINTS[p.exam][p.name] !== w) fail("P2", `${p.exam} ${p.name}: engine weight ${E.ITEM_POINTS[p.exam][p.name]}, published ${w}`);
  if (E.PART_COUNTS[p.exam][p.name] !== n) fail("P2", `${p.exam} ${p.name}: engine count ${E.PART_COUNTS[p.exam][p.name]}, published ${n}`);
}
for (const [ex, shape] of Object.entries(SHAPE)) {
  const sum = (names: string[]) => names.reduce((t, k) => t + (shape as Any)[k][0] * (shape as Any)[k][1], 0);
  if (ex === "CILS_B1C" && (sum(["ASC1", "ASC2"]) !== 12 || sum(["LET1", "LET2"]) !== 12)) fail("P2", "CILS B1C sections do not sum to 12");
  if (ex === "CELI2I" && (sum(["A1", "A2", "A3", "A4"]) !== 40 || sum(["C1", "C2", "C3", "C4"]) !== 40)) fail("P2", "CELI 2 i prove A/C do not sum to 40");
}
for (const m of CILS.mocks) if (JSON.stringify(m.scrittura.word_range) !== "[80,120]") fail("P2", `${m.id}: writing range ${m.scrittura.word_range}, Siena's criteria say 80–120`);

// ── P3 keys ───────────────────────────────────────────────────────────────
// (a) the 318 keys (and A4 accept lists) are the ones the factory keychecks verified 144/144 and
//     174/174 (ITALIAN_pack_CILS_B1C_KEYCHECK.md, ITALIAN_pack_CELI2i_KEYCHECK.md): a changed key
//     changes this fingerprint. (b) the grader marks those keys right.
const KEYS_VERIFIED = { n: 318, md5: "fbc77ad073e54911989265bba6ccfdde" };
{
  const L = PARTS.flatMap((p) => p.items.map((it: Any) => `${it.id}=${JSON.stringify(it.key)}${p.exam === "CELI2I" && it.accept ? JSON.stringify(it.accept) : ""}`)).sort();
  const got = md5(L.join("\n"));
  if (L.length !== KEYS_VERIFIED.n || got !== KEYS_VERIFIED.md5) fail("P3", `key fingerprint ${L.length}/${got} ≠ keycheck-verified ${KEYS_VERIFIED.n}/${KEYS_VERIFIED.md5}: a key changed after the keycheck`);
}
const sections = new Map<string, PartRef[]>();
for (const p of PARTS) { const k = `${p.examSlug}|${p.mock}|${p.section}`; sections.set(k, [...(sections.get(k) ?? []), p]); }
for (const [k, ps] of sections) {
  const [examSlug, mock, section] = k.split("|");
  for (const mode of ["right", "wrong"] as const) {
    const answers: Record<string, string> = {};
    for (const p of ps) for (const it of p.items) answers[it.id] = mode === "right" ? rightAnswer(it) : wrongAnswer(it);
    const r = C.gradeP26Section({ level: examSlug, test: Number(mock), section, answers });
    if (!r.ok) { fail("P3", `${k}: grading refused (${r.error})`); continue; }
    const want = ps.reduce((t, p) => t + p.items.length, 0);
    const max = ps.reduce((t, p) => t + p.items.length * (SHAPE as Any)[p.exam][p.name][1], 0);
    if (mode === "right") {
      if (r.score !== want || r.total !== want) fail("P3", `${k}: key sheet scores ${r.score}/${r.total}, expected ${want}/${want}; wrong: ${Object.entries(r.items).filter(([, m]: Any) => !m.correct).map(([id]) => id).join(", ")}`);
      if (r.points?.value !== max || r.points?.max !== max) fail("P3", `${k}: key sheet points ${r.points?.value}/${r.points?.max}, published max ${max}`);
    } else if (r.score !== 0) fail("P3", `${k}: a sheet of wrong answers scores ${r.score}`);
  }
}

// ── P4 evidence ───────────────────────────────────────────────────────────
for (const p of PARTS) for (const it of p.items) {
  const src = norm(p.name === "ASC1" ? turns(it.audio) : p.name === "C3" ? `${it.audio?.text ?? ""} ${it.written ?? ""}` : p.source);
  const segs = String(it.evidence ?? "").split(/…|\.\.\./).map(norm).filter(Boolean);
  if (!segs.length) fail("P4", `${it.id}: no evidence`);
  for (const s of segs) if (!src.includes(s)) fail("P4", `${it.id}: evidence «${s.slice(0, 60)}» not in its ${p.name} text/script`);
  if (!String(it.reason_en ?? "").trim()) fail("P4", `${it.id}: no reason`);
}

// ── P5 models + task counts ───────────────────────────────────────────────
const tasks: Map<string, Any> = C.p26Tasks();
for (const [id, t] of tasks) {
  const ms = t.reply?.models ?? [];
  const oneModel = /^CELI2i-M\d-OR\d$/.test(id);
  if (ms.length < (oneModel ? 1 : 2)) fail("P5", `${id}: ${ms.length} model(s)`);
  for (const m of ms) if (WC.wordCount(m.text ?? "") < 5) fail("P5", `${id}: model "${m.label}" is empty or under 5 words`);
}
for (const ex of ["CILS_B1C", "CELI2I"]) for (const sk of ["writing", "speaking"]) {
  const n = [...tasks.values()].filter((t) => t.exam === ex && t.skill === sk).length;
  if (n < 15) fail("P5", `${ex} ${sk}: ${n} tasks, the floor is 15`);
}

// ── P6 audio ──────────────────────────────────────────────────────────────
const jobs: Any[] = R.allJobs();
for (const j of jobs) {
  const a = C.AUDIO[j.key];
  if (!a) { fail("P6", `${j.key}: no audio`); continue; }
  if (a.scriptMd5 !== R.scriptMd5(j)) fail("P6", `${j.key}: script changed since its audio was rendered`);
  const f = join(ROOT, "public", a.url);
  if (!existsSync(f)) fail("P6", `${j.key}: ${a.url} missing`);
  else if (statSync(f).size !== a.bytes) fail("P6", `${j.key}: file size ${statSync(f).size} ≠ manifest ${a.bytes}`);
}
for (const [k] of sections) {
  const [examSlug, mock, section] = k.split("|");
  const served = C.servedP26Section(examSlug, Number(mock), section);
  if (!served) { fail("P6", `${k}: not served`); continue; }
  if (!["ascolto", "fascicolo-2"].includes(section)) continue;
  for (const p of served.parts) {
    const perItem = p.items.every((it: Any) => it.audio);
    const perText = p.texts.length > 0 && p.texts.every((t: Any) => t.audio);
    if (!perItem && !perText) fail("P6", `${k} "${p.head}": served without audio`);
  }
}

// ── P7 images ─────────────────────────────────────────────────────────────
const briefs: { id: string; brief: string }[] = D.allBriefs();
if (briefs.length < 15) fail("P7", `${briefs.length} part-2 briefs, expected 15`);
for (const b of briefs) {
  const im = C.IMAGES[b.id];
  if (!im) { fail("P7", `${b.id}: no drawing`); continue; }
  if (im.briefMd5 !== md5(b.brief)) fail("P7", `${b.id}: brief changed since its drawing was made`);
  const f = join(ROOT, "public", im.url);
  if (!existsSync(f)) fail("P7", `${b.id}: ${im.url} missing`);
  else if (!/^<svg[^>]*>/.test(readFileSync(f, "utf8")) || /<image\b|href="http/.test(readFileSync(f, "utf8"))) fail("P7", `${b.id}: not a self-contained original SVG`);
}

// ── P8 duplicates ─────────────────────────────────────────────────────────
const ids = new Map<string, number>();
const bump = (id: string) => ids.set(id, (ids.get(id) ?? 0) + 1);
for (const p of PARTS) for (const it of p.items) bump(it.id);
for (const m of CILS.mocks) bump(m.id);
for (const m of CELI.mocks) bump(m.id);
for (const t of EXT.cils_b1c.scrittura.tasks) bump(t.id);
for (const t of EXT.cils_b1c.parlato.tasks) bump(t.id);
for (const k of ["B1", "B2", "B3"]) for (const t of EXT.celi2i[k].tasks) bump(t.id);
for (const part of Object.values(EXT.celi2i.orale.parts) as Any[]) for (const t of part.tasks) bump(t.id);
for (const id of tasks.keys()) if (!/^CILS-B1C-M\d|^CELI2i-M\d/.test(id)) { /* ext ids counted above */ } else bump(id);
for (const [id, n] of ids) if (n > 1) fail("P8", `id ${id} used ${n} times`);
const existing = read("src/data/cils-v1/content-v1.json") + "\n" + read("src/data/items-batch1.json");
for (const id of ids.keys()) if (existing.includes(`"${id}"`)) fail("P8", `id ${id} already used by the existing bundle`);
const stems = new Map<string, string>();
for (const p of PARTS) for (const it of p.items) {
  const s = norm(it.stem ?? it.statement ?? it.written ?? "");
  if (!s || s.length < 12) continue;
  if (stems.has(s)) fail("P8", `${it.id} repeats ${stems.get(s)}: «${s.slice(0, 50)}»`);
  stems.set(s, it.id);
}
// near-copy: share of a pack passage's 8-word runs that also occur in the existing bundle
const runs = (t: string) => { const w = norm(t).split(" "); const out = new Set<string>(); for (let i = 0; i + 8 <= w.length; i++) out.add(w.slice(i, i + 8).join(" ")); return out; };
const existingRuns = runs(existing.replace(/\\n/g, " ").replace(/[{}[\]":,]/g, " "));
const passages: [string, string][] = [];
for (const m of CILS.mocks) passages.push([`${m.id} LET1`, m.lettura.parte1.text], [`${m.id} LET2`, m.lettura.parte2.text], [`${m.id} ASC2`, turns(m.ascolto.parte2.audio)]);
for (const m of CELI.mocks) passages.push([`${m.id} A1`, m.fascicolo1.A1.text], [`${m.id} A3`, m.fascicolo1.A3.text], [`${m.id} A4`, m.fascicolo1.A4.text], [`${m.id} C4`, turns(m.fascicolo2.C4.audio)]);
for (const [name, text] of passages) {
  const r = runs(text);
  const shared = [...r].filter((x) => existingRuns.has(x)).length;
  if (r.size && shared / r.size > 0.2) fail("P8", `${name}: ${Math.round((100 * shared) / r.size)}% of its 8-word runs are already in the existing bundle`);
}

// ── P9 reveal ─────────────────────────────────────────────────────────────
for (const [k] of sections) {
  const [examSlug, mock, section] = k.split("|");
  let served = C.servedP26Section(examSlug, Number(mock), section);
  if (servedTap) served = servedTap(served, C.p26Section(examSlug, Number(mock), section));
  const json = JSON.stringify(served);
  for (const key of ["why", "answer", "accept", "transcript", "models", "body\":\"Esaminat"]) if (json.includes(`"${key}`)) fail("P9", `${k}: served section has a "${key}" field`);
  for (const p of sections.get(k)!) for (const it of p.items) {
    if (it.reason_en && json.includes(JSON.stringify(it.reason_en).slice(1, -1))) fail("P9", `${it.id}: reason served before submit`);
    // C3 shows the written sentence by design; only a heard sentence that DIFFERS from it would be a leak
    if (["ascolto", "fascicolo-2"].includes(section) && it.audio?.text && norm(it.audio.text) !== norm(it.written ?? "") && json.includes(JSON.stringify(it.audio.text).slice(1, -1))) fail("P9", `${it.id}: audio script served before submit`);
  }
  if (["ascolto", "fascicolo-2"].includes(section)) for (const p of sections.get(k)!) if (p.source && json.includes(JSON.stringify(p.source.slice(0, 60)).slice(1, -1))) fail("P9", `${k} ${p.name}: transcript served before submit`);
}
for (const e of ["cils-b1-cittadinanza", "celi-2-i-cittadinanza"]) {
  const json = JSON.stringify([C.servedExtra(e), ...[1, 2, 3, 4].map((n) => C.servedSpeaking(e, n))]);
  for (const [id, t] of tasks) for (const m of t.reply.models) if (m.text && json.includes(JSON.stringify(m.text.slice(0, 80)).slice(1, -1))) fail("P9", `${id}: a model is served before the attempt`);
}

// ── P10 claims ────────────────────────────────────────────────────────────
const BANNED: [string, RegExp][] = [
  ["certificate validity", /certificate is valid|valid for \d|validit[àa] (?:di )?\d|never expires|does not expire/i],
  ["CELI 4–5 month certificate claim", /certificate up to ~?4/i],
  ["'played twice in the exam'", /played twice in the exam/i],
];
for (const [name, src] of Object.entries(files)) for (const [what, re] of BANNED) if (re.test(src)) fail("P10", `${name}: ${what} is back`);
for (const n of ["mocks", "section", "extra"] as const) if (!/estimate/i.test(files[n])) fail("P10", `${n} page does not say "estimate"`);
if (!/practice benchmark/.test(files.mocks) || !/no pass mark/i.test(files.mocks)) fail("P10", "the CILS B1C 7/12 line is not labelled as our benchmark (Siena publishes no pass mark)");
if (!/practice guidance/i.test(files.section) || !/practice guidance/i.test(files.tasks)) fail("P10", "speaking format / timers are not labelled practice guidance");
if (!/Native-speaker review of this material is still pending/.test(files.mocks)) fail("P10", "the mocks page no longer says native-speaker review is pending");
if (!/prefettura\.interno\.gov\.it/.test(files.guide)) fail("P10", "the citizenship guide does not cite the Ministry document");
if (/\b\d+\s*(?:years?|anni|months?|mesi)\b/i.test(files.guide.replace(/\/\/.*$/gm, ""))) fail("P10", "the citizenship guide states a time period");
if (!/not an official result/i.test(String(E.ESTIMATE_LABEL))) fail("P10", "the engine label no longer says 'not an official result'");

// ── P12 siena ─────────────────────────────────────────────────────────────
// The facts Siena itself publishes for B1 Cittadinanza, each with its official URL and read date.
const SIENA_WANT = ["scale", "writing", "timings", "oral", "no-capitalizzazione", "fee", "sessions-2027", "results", "certificate"];
const sf: Any[] = SF.SIENA_FACTS ?? [];
for (const id of SIENA_WANT) if (!sf.some((f) => f.id === id)) fail("P12", `Siena fact '${id}' is missing`);
for (const f of sf) {
  if (!/^https:\/\/cils\.unistrasi\.it\//.test(String(f.url))) fail("P12", `Siena fact '${f.id}': URL is not on cils.unistrasi.it (${f.url})`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(f.read))) fail("P12", `Siena fact '${f.id}': no read date`);
  if (!String(f.fact).trim()) fail("P12", `Siena fact '${f.id}': empty`);
}
const fact = (id: string) => String(sf.find((f) => f.id === id)?.fact ?? "");
if (!/80.120/.test(fact("writing"))) fail("P12", "the writing fact no longer says 80–120 words");
if (!/12 points each/.test(fact("scale")) || !/48/.test(fact("scale"))) fail("P12", "the scale fact no longer says 12 per skill, 48 in all");
if (!/presentation/.test(fact("oral")) || !/2.3 minutes/.test(fact("oral"))) fail("P12", "the oral fact no longer states Siena's sample format");
if (/pass mark/i.test(sf.map((f) => f.fact).join(" "))) fail("P12", "a Siena fact mentions a pass mark: Siena publishes none");
if (!(SF.SIENA_NOT_PUBLISHED ?? []).some((s: string) => /pass mark/.test(s) && /practice benchmark/.test(s))) fail("P12", "'no pass mark published' is no longer stated");
if (!/SIENA_FACTS\.map/.test(files.mocks) || !/SIENA_READ_ON_LABEL/.test(files.mocks)) fail("P12", "the CILS mocks page does not show the Siena facts with their read date");
if (!/SIENA_CERTIFICATE\.url/.test(files.guide) || !/attualmente non ha una scadenza/.test(files.guide)) fail("P12", "the citizenship guide does not quote Siena's FAQ with its URL");
for (const [name, src] of Object.entries(files)) {
  if (/Siena does not publish the task type/i.test(src)) fail("P12", `${name}: 'Siena does not publish the task type' is back (Siena's sample oral paper shows it)`);
  if (/No official page we read states a validity period/i.test(src)) fail("P12", `${name}: 'no official page states a validity period' is back (Siena's FAQ does)`);
}

// ── P11 engines ───────────────────────────────────────────────────────────
const eq = (got: unknown, want: unknown, what: string) => { if (JSON.stringify(got) !== JSON.stringify(want)) fail("P11", `${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };
eq(celiBConverted(47), 40, "CELI B raw 47 → 40");
eq(celiBConverted(0), 0, "CELI B raw 0 → 0");
eq(E.sectionPoints("CILS_B1C", { ASC1: 6, ASC2: 12 }), { value: 12, max: 12 }, "CILS ascolto full");
eq(E.sectionPoints("CILS_B1C", { LET1: 1, LET2: 0 }).value, 0.5, "CILS one true/false = 0.5");
eq(E.sectionPoints("CELI2I", { A1: 5, A2: 10, A3: 10, A4: 5 }), { value: 40, max: 40 }, "CELI prove A full");
eq(E.sectionPoints("CELI2I", { C3: 12, C4: 8, C1: 4, C2: 4 }), { value: 40, max: 40 }, "CELI prove C full");
const cOk = E.cilsB1cRetake({ ascolto: 7, lettura: 12, scrittura: 9, parlato: 8 });
const cLow = E.cilsB1cRetake({ ascolto: 6.5, lettura: 12, scrittura: 12, parlato: 12 });
if (!cLow.lines.some((l: Any) => l.status === "below") || cOk.lines.some((l: Any) => l.status === "below")) fail("P11", "CILS B1C retake: 7/12 boundary misread");
if (!/whole/i.test(cLow.verdict + cLow.rule)) fail("P11", "CILS B1C retake no longer says the whole exam is retaken (no capitalizzazione)");
const k1 = E.celi2iRetake({ partA: 40, partBRaw: null, partC: 40, oral: null });
if (!k1.lines.length || !/72/.test(JSON.stringify(k1))) fail("P11", "CELI 2 i retake does not state the written pass 72/120");
if (/oral[^"]{0,40}\b11\b/i.test(JSON.stringify(k1))) fail("P11", "CELI 2 i retake shows the oral '11' that does not fit CVCL's 8–40 scale");

// ── report ────────────────────────────────────────────────────────────────
const RULES = ["P1", "P2", "P3", "P4", "P5", "P6", "P7", "P8", "P9", "P10", "P11", "P12"];
const FAULT_RULE: Record<string, string> = { pin: "P1", count: "P2", weight: "P2", key: "P3", evidence: "P4", model: "P5", audio: "P6", image: "P7", dupe: "P8", reveal: "P9", claim: "P10", engine: "P11", siena: "P12", sienaurl: "P12" };
const counts = C.p26Counts();
if (!RED) {
  console.log(`pack2026 gate — CILS B1C ${counts.cils.mocks} mocks / ${counts.cils.items} items / ${counts.cils.writing} W / ${counts.cils.speaking} S · CELI 2 i ${counts.celi.mocks} mocks / ${counts.celi.items} items / ${counts.celi.writing} W / ${counts.celi.speaking} S · ${jobs.length} clips · ${briefs.length} drawings`);
  for (const r of RULES) console.log(`  ${fails[r] ? "FAIL" : "ok  "} ${r}${fails[r] ? `: ${fails[r].length} problem(s)` : ""}`);
  for (const r of RULES) for (const m of (fails[r] ?? []).slice(0, 12)) console.log(`    ${r} ${m}`);
  if (Object.keys(fails).length) { console.log("pack2026 gate: RED"); process.exit(1); }
  console.log("pack2026 gate: GREEN");
} else {
  const want = FAULT_RULE[RED];
  if (!want) { console.log(`unknown fault ${RED}; faults: ${Object.keys(FAULTS).join(", ")}`); process.exit(2); }
  const red = Object.keys(fails);
  console.log(`fault "${RED}" (${FAULTS[RED]}): RED rules [${red.join(", ")}]`);
  for (const r of red) for (const m of fails[r].slice(0, 3)) console.log(`    ${r} ${m}`);
  if (!red.includes(want)) { console.log(`PROOF FAILED: ${want} did not turn RED`); process.exit(1); }
  console.log(`proof ok: ${want} RED for its own reason`);
}

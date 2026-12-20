// RR-460 GATE — every item fixed in the RR-460 complete pass stays fixed.
//
//   npm run gate:rr460              the real code: must be GREEN
//   npm run gate:rr460 -- --red=all every injected fault, one at a time: each must turn its OWN rule RED
//   npm run gate:rr460 -- --red=<f> one fault
//
// Rules (each one fails by rule, never by a crash: a missing module is reported as that rule failing):
//   W1 word rule        a word must contain a letter or a digit; every counter reads the shared one
//   W2 AI floor         scritta + orale refuse under MIN_GRADE_CHARS of real words BEFORE evaluate();
//                       the composer shows the same floor; CILS model answers need MODEL_MIN_WORDS real words
//   S1 attempts save    both submit routes write the marked section (saveSectionResult → italianSession.create)
//   S2 record shape     B1 Cittadinanza is stored as CILS_B1C, other CILS levels as CILS_STANDARD, sections in caps
//   C1 clock rules      expired-while-away never auto-submits; zero while present does; deadline stored
//   C2 runner           localStorage deadline + answers, the time-up notice, the away choice, through clock.ts
//   C3 resume           the level page offers "Resume mock" / "Start a new mock" for an unfinished test
//   C4 minutes          every offered test section has minutes > 0
//   P1 claims           the tests are not called "full" / "complete" / "the sections ... of the real paper"
//   H1 header           signed in → Account (AuthNav asks /api/me)
//   O1 offer            the offer line is the network line, word for word
import { readFileSync, existsSync } from "node:fs";

type Ctx = {
  files: Record<string, string>;
  mods: Record<string, Record<string, unknown> | null>;
};

const FILES = {
  wordCount: "src/lib/text/word-count.ts",
  composer: "src/components/PracticeComposer.tsx",
  packTask: "src/components/CilsPackTask.tsx",
  modelRoute: "src/app/api/it/cils-v1/model/route.ts",
  scritta: "src/app/api/it/evaluate/scritta/route.ts",
  orale: "src/app/api/it/evaluate/orale/route.ts",
  bankSubmit: "src/app/api/it/submit/route.ts",
  cilsSubmit: "src/app/api/it/cils-v1/submit/route.ts",
  practiceLog: "src/lib/practice-log.ts",
  runner: "src/components/CilsTestRunner.tsx",
  levelPage: "src/app/(shell)/practice/tests/[level]/page.tsx",
  practicePage: "src/app/(shell)/practice/page.tsx",
  resumeBar: "src/components/CilsResumeBar.tsx",
  authNav: "src/components/AuthNav.tsx",
  signedIn: "src/components/useSignedIn.ts",
} as const;

const NETWORK_OFFER = "Try free for 48 hours, no card. Then $12/month. Cancel anytime.";

async function load(): Promise<Ctx> {
  const files: Record<string, string> = {};
  for (const [k, p] of Object.entries(FILES)) files[k] = existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : "";
  const mods: Ctx["mods"] = {};
  const tryImport = async (name: string, spec: string) => {
    try { mods[name] = (await import(spec)) as Record<string, unknown>; } catch { mods[name] = null; }
  };
  await tryImport("wc", "../../src/lib/text/word-count.ts");
  await tryImport("clock", "../../src/lib/cils-v1/clock.ts");
  await tryImport("record", "../../src/lib/practice-record.ts");
  await tryImport("content", "../../src/lib/cils-v1/content.ts");
  await tryImport("offer", "../../src/lib/offer.ts");
  return { files, mods };
}

type Rule = { id: string; name: string; check: (c: Ctx) => string[] };

const fn = <T,>(m: Record<string, unknown> | null, k: string) => (m && typeof m[k] === "function" ? (m[k] as T) : null);
const before = (src: string, a: string, b: string) => {
  const i = src.indexOf(a);
  const j = src.indexOf(b);
  return i >= 0 && j >= 0 && i < j;
};

const RULES: Rule[] = [
  {
    id: "W1",
    name: "word rule: a word must contain a letter or a digit, one shared counter",
    check: (c) => {
      const e: string[] = [];
      const wc = fn<(s: string) => number>(c.mods.wc, "wordCount");
      if (!wc) return ["wordCount missing"];
      const cases: [string, number][] = [["Vivo a Roma — è bella .", 5], ["2 gatti - 3 cani", 4], ["— – - . ...", 0], ["", 0], ["  ciao  ", 1]];
      for (const [s, n] of cases) if (wc(s) !== n) e.push(`wordCount(${JSON.stringify(s)}) = ${wc(s)}, expected ${n}`);
      for (const k of ["composer", "packTask", "modelRoute"] as const) {
        if (!/import\s*\{[^}]*\bwordCount\b[^}]*\}\s*from\s*"@\/lib\/text\/word-count"/.test(c.files[k])) e.push(`${FILES[k]} does not use the shared wordCount`);
        if (/split\(\/\\s\+\/\)/.test(c.files[k])) e.push(`${FILES[k]} has its own whitespace counter`);
      }
      return e;
    },
  },
  {
    id: "W2",
    name: "AI feedback and model answers need real words, on the server and on screen",
    check: (c) => {
      const e: string[] = [];
      const gl = fn<(s: string) => number>(c.mods.wc, "gradableLength");
      const min = c.mods.wc?.MIN_GRADE_CHARS;
      if (!gl || typeof min !== "number" || min < 1) return ["gradableLength / MIN_GRADE_CHARS missing"];
      if (gl("— — . . - -") !== 0) e.push("gradableLength counts punctuation");
      if (c.mods.wc?.MODEL_MIN_WORDS !== 5) e.push("MODEL_MIN_WORDS is not 5");
      for (const k of ["scritta", "orale"] as const) {
        if (!before(c.files[k], "gradableLength(", "await evaluate(")) e.push(`${FILES[k]}: no real-words floor before evaluate()`);
        if (!c.files[k].includes("MIN_GRADE_CHARS")) e.push(`${FILES[k]}: floor not MIN_GRADE_CHARS`);
      }
      if (!/gradableLength\(text\)\s*<\s*MIN_GRADE_CHARS/.test(c.files.composer) || !/disabled=\{s\.busy \|\| belowFloor\}/.test(c.files.composer))
        e.push("composer: submit is not held back by the real-words floor");
      if (!/wordCount\(b\.attempt\)/.test(c.files.modelRoute) || !/MIN_WORDS = MODEL_MIN_WORDS/.test(c.files.modelRoute)) e.push("model route: minimum not in real words");
      if (!/const MIN = MODEL_MIN_WORDS/.test(c.files.packTask)) e.push("pack task: on-screen minimum is not MODEL_MIN_WORDS");
      return e;
    },
  },
  {
    id: "S1",
    name: "a marked section is saved (ItalianSession) by both submit routes",
    check: (c) => {
      const e: string[] = [];
      if (!/prisma\.italianSession\.create\(/.test(c.files.practiceLog)) e.push("practice-log does not write ItalianSession");
      for (const k of ["bankSubmit", "cilsSubmit"] as const) {
        const s = c.files[k];
        if (!/saveSectionResult\(/.test(s)) e.push(`${FILES[k]}: never saves the marked section`);
        else if (!before(s, "saveSectionResult(", "...graded, saved")) e.push(`${FILES[k]}: reply is sent before the save`);
      }
      return e;
    },
  },
  {
    id: "S2",
    name: "saved record: right exam engine, section in caps",
    check: (c) => {
      const rec = fn<(i: Record<string, unknown>) => { exam: string; section: string; level: string; result: { score: number; total: number; test?: number } }>(c.mods.record, "cilsV1Record");
      const bank = fn<(i: Record<string, unknown>) => { exam: string; section: string; result: { score: number } }>(c.mods.record, "bankRecord");
      if (!rec || !bank) return ["practice-record builders missing"];
      const e: string[] = [];
      const base = { test: 2, score: 3, total: 4, items: { x: { correct: true, given: "a" } } };
      const b1c = rec({ ...base, levelCode: "B1C", sectionSlug: "lettura" });
      const a1 = rec({ ...base, levelCode: "A1", sectionSlug: "ascolto" });
      if (b1c.exam !== "CILS_B1C") e.push(`B1C stored as ${b1c.exam}`);
      if (a1.exam !== "CILS_STANDARD") e.push(`A1 stored as ${a1.exam}`);
      if (a1.section !== "ASCOLTO" || b1c.section !== "LETTURA") e.push("section not stored as ASCOLTO/LETTURA");
      if (a1.result.score !== 3 || a1.result.total !== 4 || a1.result.test !== 2) e.push("score/total/test not stored");
      const bk = bank({ exam: "CELI", level: "CELI2", section: "LETTURA", correct: 1, total: 2, marks: [] });
      if (bk.exam !== "CELI" || bk.result.score !== 1) e.push("bank record wrong");
      return e;
    },
  },
  {
    id: "C1",
    name: "clock: expired while away is never submitted silently; zero while present ends the section",
    check: (c) => {
      const m = c.mods.clock;
      const phase = fn<(s: unknown, now: number) => string>(m, "phaseOnLoad");
      const auto = fn<(p: string, left: number) => boolean>(m, "autoSubmitAtZero");
      const dl = fn<(now: number, min: number) => number>(m, "newDeadline");
      if (!phase || !auto || !dl) return ["clock module missing (no countdown standard)"];
      const e: string[] = [];
      if (phase(null, 1000) !== "fresh") e.push("nothing stored is not 'fresh'");
      if (phase({ deadline: 5000, answers: {} }, 1000) !== "running") e.push("time left is not 'running'");
      if (phase({ deadline: 5000, answers: {} }, 5000) !== "expired-away") e.push("passed deadline at load is not 'expired-away'");
      if (auto("expired-away", 0)) e.push("expired-away is auto-submitted without the learner's choice");
      if (!auto("running", 0) || !auto("fresh", 0)) e.push("zero while present does not end the section");
      if (auto("running", 1)) e.push("submits with time left");
      if (dl(0, 30) !== 30 * 60_000) e.push("deadline is not start + minutes");
      return e;
    },
  },
  {
    id: "C2",
    name: "runner: stored deadline + answers, time-up notice, away choice",
    check: (c) => {
      const s = c.files.runner;
      const e: string[] = [];
      if (!/from "@\/lib\/cils-v1\/clock"/.test(s)) e.push("runner does not use clock.ts");
      if (/sessionStorage/.test(s)) e.push("runner keeps the clock in sessionStorage (lost on a new visit)");
      if (!/localStorage\.setItem\(key, JSON\.stringify\(\{ deadline: d, answers: a \}\)\)/.test(s)) e.push("runner does not store deadline and answers");
      for (const k of ["TIME_UP_COPY", "AWAY_COPY", "SUBMIT_WHAT_I_HAD", "START_AGAIN", "autoSubmitAtZero(phase, left)"]) if (!s.includes(k)) e.push(`runner lacks ${k}`);
      const autos = s.match(/void submit(?:Ref\.current)?\(answersRef\.current\)/g) ?? [];
      if (!/const timeUp = [^\n]*autoSubmitAtZero\(phase, left\)/.test(s) || !/if \(timeUp && !result && !sent\.current\) void submitRef\.current\(answersRef\.current\)/.test(s))
        e.push("the automatic submit is not behind autoSubmitAtZero");
      if (autos.length !== 1) e.push(`runner has ${autos.length} automatic submits (expected exactly 1, behind autoSubmitAtZero)`);
      return e;
    },
  },
  {
    id: "C3",
    name: "unfinished test offers Resume mock / Start a new mock",
    check: (c) => {
      const e: string[] = [];
      if (!/<CilsResumeBar /.test(c.files.levelPage)) e.push("level page has no resume bar");
      for (const k of ["RESUME_MOCK", "START_NEW_MOCK"]) if (!c.files.resumeBar.includes(`{${k}}`)) e.push(`resume bar lacks ${k}`);
      if (c.mods.clock && (c.mods.clock.RESUME_MOCK !== "Resume mock" || c.mods.clock.START_NEW_MOCK !== "Start a new mock")) e.push("resume wording changed");
      if (!c.mods.clock) e.push("clock module missing");
      return e;
    },
  },
  {
    id: "C4",
    name: "every offered test section has minutes",
    check: (c) => {
      const levels = c.mods.content?.LEVELS as { code: string }[] | undefined;
      const ov = fn<(code: string) => { tests: { sections: { slug: string; minutes: number }[] }[] } | null>(c.mods.content, "levelOverview");
      if (!levels || !ov) return ["content module missing"];
      const e: string[] = [];
      for (const l of levels) {
        const o = ov(l.code);
        if (!o || o.tests.length === 0) e.push(`${l.code}: no tests`);
        for (const t of o?.tests ?? []) for (const s of t.sections) if (!(s.minutes > 0)) e.push(`${l.code} ${s.slug}: no minutes`);
      }
      return e;
    },
  },
  {
    id: "P1",
    name: "no false claims about the tests",
    check: (c) => {
      const e: string[] = [];
      const bad = [/full practice tests/i, /complete, timed/i, /Each test has the sections and parts of the real paper/];
      for (const k of ["levelPage", "practicePage"] as const) for (const re of bad) if (re.test(c.files[k])) e.push(`${FILES[k]} says ${re}`);
      return e;
    },
  },
  {
    id: "H1",
    name: "signed-in header shows Account",
    check: (c) => {
      const s = c.files.authNav;
      const e: string[] = [];
      // RR-490c: the header may ask through the one shared probe (useMe in useSignedIn.ts), which fetches /api/me
      const asks = /fetch\("\/api\/me"/.test(s) || (/useMe\(\)/.test(s) && /fetch\("\/api\/me"/.test(c.files.signedIn));
      if (!asks) e.push("header does not ask /api\/me");
      if (!/loggedIn \? \(\s*<Link href="\/account"/.test(s)) e.push("signed-in branch is not the Account link");
      return e;
    },
  },
  {
    id: "O1",
    name: "offer line is the network line",
    check: (c) => (c.mods.offer?.OFFER_LINE === NETWORK_OFFER ? [] : [`OFFER_LINE = ${JSON.stringify(c.mods.offer?.OFFER_LINE)}`]),
  },
];

// ── injected faults: each must turn its own rule RED ─────────────────────────
const sub = (c: Ctx, k: keyof typeof FILES, a: string | RegExp, b: string) => { c.files[k] = c.files[k].replace(a, b); };
const withMod = (c: Ctx, m: string, k: string, v: unknown) => { c.mods[m] = { ...(c.mods[m] ?? {}), [k]: v }; };
const FAULTS: Record<string, { rule: string; apply: (c: Ctx) => void }> = {
  "dash-is-a-word": { rule: "W1", apply: (c) => withMod(c, "wc", "wordCount", (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0)) },
  "own-counter": { rule: "W1", apply: (c) => sub(c, "packTask", "const countWords = wordCount;", "const countWords = (s: string) => s.trim().split(/\\s+/).filter(Boolean).length;") },
  "no-server-floor": { rule: "W2", apply: (c) => sub(c, "scritta", "gradableLength(text)", "text.length") },
  "no-orale-floor": { rule: "W2", apply: (c) => sub(c, "orale", "gradableLength(transcription.text)", "transcription.text.length") },
  "no-screen-floor": { rule: "W2", apply: (c) => sub(c, "composer", "disabled={s.busy || belowFloor}", "disabled={s.busy || n === 0}") },
  "bank-never-saves": { rule: "S1", apply: (c) => sub(c, "bankSubmit", /const saved = await saveSectionResult\([^\n]*\n/, "const saved = false;\n") },
  "cils-never-saves": { rule: "S1", apply: (c) => sub(c, "cilsSubmit", "saveSectionResult(", "Promise.resolve(") },
  "b1c-as-standard": { rule: "S2", apply: (c) => {
    const orig = fn<(i: Record<string, unknown>) => Record<string, unknown>>(c.mods.record, "cilsV1Record")!;
    withMod(c, "record", "cilsV1Record", (i: Record<string, unknown>) => ({ ...orig(i), exam: "CILS_STANDARD" }));
  } },
  "silent-away-submit": { rule: "C1", apply: (c) => withMod(c, "clock", "autoSubmitAtZero", (_p: string, left: number) => left === 0) },
  "session-storage": { rule: "C2", apply: (c) => { c.files.runner = c.files.runner.replace(/localStorage/g, "sessionStorage"); } },
  "second-auto-submit": { rule: "C2", apply: (c) => { c.files.runner += "\n// void submitRef.current(answersRef.current)\n"; } },
  "no-resume": { rule: "C3", apply: (c) => sub(c, "levelPage", "<CilsResumeBar ", "<span ") },
  "no-minutes": { rule: "C4", apply: (c) => {
    const orig = fn<(code: string) => { tests: { sections: { minutes: number }[] }[] }>(c.mods.content, "levelOverview")!;
    withMod(c, "content", "levelOverview", (code: string) => {
      const o = structuredClone(orig(code));
      if (code === "A2I") o.tests[0].sections[0].minutes = 0;
      return o;
    });
  } },
  "full-claim": { rule: "P1", apply: (c) => { c.files.levelPage += "\n5 full practice tests\n"; } },
  "static-header": { rule: "H1", apply: (c) => sub(c, "authNav", '<Link href="/account"', '<Link href="/login"') },
  "seven-day": { rule: "O1", apply: (c) => withMod(c, "offer", "OFFER_LINE", "Try free for 7 days. Then $12/month. Cancel anytime.") },
};

function run(c: Ctx, quiet = false): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const r of RULES) {
    let errs: string[];
    try { errs = r.check(c); } catch (e) { errs = [`rule threw: ${(e as Error).message}`]; }
    out.set(r.id, errs);
    if (!quiet) {
      if (errs.length === 0) console.log(`  ✓ ${r.id} ${r.name}`);
      else for (const x of errs) console.error(`  ✗ ${r.id} ${r.name}: ${x}`);
    }
  }
  return out;
}

const redArg = process.argv.find((a) => a.startsWith("--red="))?.slice(6);
console.log("RR-460 Italian gate — word rule, AI floor, attempts saved, countdown standard, claims, header, offer\n");

if (!redArg) {
  const res = run(await load());
  const bad = [...res.values()].filter((e) => e.length).length;
  console.log(bad ? `\nRR-460 gate: RED (${bad} rule(s))` : `\nRR-460 gate: GREEN (${RULES.length}/${RULES.length} rules)`);
  process.exit(bad ? 1 : 0);
}

const names = redArg === "all" ? Object.keys(FAULTS) : [redArg];
let wrong = 0;
for (const n of names) {
  const f = FAULTS[n];
  if (!f) { console.error(`unknown fault ${n}`); process.exit(2); }
  const c = await load();
  f.apply(c);
  const res = run(c, true);
  const reds = [...res.entries()].filter(([, e]) => e.length).map(([id]) => id);
  const own = reds.includes(f.rule);
  if (!own) wrong++;
  console.log(`  ${own ? "RED" : "MISSED"}  ${n.padEnd(20)} → ${reds.join(",") || "nothing"} (expected ${f.rule})${own ? `: ${res.get(f.rule)![0]}` : ""}`);
}
console.log(wrong ? `\n--red: ${wrong} fault(s) NOT caught` : `\n--red: ${names.length}/${names.length} faults caught, each by its own rule`);
process.exit(wrong ? 1 : 0);

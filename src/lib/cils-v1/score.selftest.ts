// RR-427 · CILS content-v1 marking selftest.   npm run selftest:cils-v1   (wired into `build`)
//
// Every item type, through the real route function (gradeSection) and real items of the pack:
//   known-right · known-wrong · boundary (case, spaces, apostrophe style, punctuation, "si")
//   · malformed (wrong type, out of range, other pair, too long, duplicate letter).
// Then the whole pack: all 3400 keys submitted → full marks in every one of the 40 × sections;
// a wrong answer for every item → 0; nothing answered → 0.
import { gradeSection, rawSectionFor, LEVELS, SECTIONS, itemId } from "@/lib/cils-v1/content";
import { normOpen } from "@/lib/cils-v1/score";
import type { SectionKey } from "@/lib/cils-v1/types";

let failed = 0;
let passed = 0;
const check = (cond: boolean, what: string) => {
  if (cond) passed++;
  else { failed++; console.error(`  ✗ ${what}`); }
};

const slugOf = (code: string) => LEVELS.find((l) => l.code === code)!.slug;
const secSlug = (k: SectionKey) => SECTIONS.find((s) => s.key === k)!.slug;

/** Grade ONE answer for one item and say whether it scored. */
function one(code: string, test: number, key: SectionKey, part: number, i: number, value: unknown, extra: Record<string, unknown> = {}) {
  const id = itemId(code, test, key, part, i);
  const r = gradeSection({ level: slugOf(code), test, section: secSlug(key), answers: { ...extra, [id]: value } });
  if (!r.ok) throw new Error(`grade refused: ${r.error}`);
  return r.items[id];
}
const item = (code: string, test: number, key: SectionKey, part: number, i: number) => rawSectionFor(code, test, key)!.teile[part].items[i];

console.log("CILS content-v1 marking selftest\n");

// ── MC3 ──────────────────────────────────────────────────────────────────────
{
  const it = item("A1", 1, "asc", 0, 0); // key b, 3 options
  const wrong = "abc".replace(it.answer, "")[0];
  check(one("A1", 1, "asc", 0, 0, it.answer).correct, "MC3 known-right");
  check(!one("A1", 1, "asc", 0, 0, wrong).correct, "MC3 known-wrong");
  check(one("A1", 1, "asc", 0, 0, ` ${it.answer.toUpperCase()} `).correct, "MC3 boundary: upper case + spaces");
  check(!one("A1", 1, "asc", 0, 0, "d").correct, "MC3 malformed: 'd' on a 3-option item");
  for (const bad of [null, 2, ["b"], "", "bb", "b)"]) check(!one("A1", 1, "asc", 0, 0, bad).correct, `MC3 malformed: ${JSON.stringify(bad)}`);
}
// ── MC4 ──────────────────────────────────────────────────────────────────────
{
  const it = item("B1", 1, "asc", 0, 0);
  check(one("B1", 1, "asc", 0, 0, it.answer).correct, "MC4 known-right");
  check(!one("B1", 1, "asc", 0, 0, "abcd".replace(it.answer, "")[0]).correct, "MC4 known-wrong");
  check(it.answer === "d" ? one("B1", 1, "asc", 0, 0, "d").correct : !one("B1", 1, "asc", 0, 0, "d").correct, "MC4 boundary: 'd' is a valid letter");
  check(!one("B1", 1, "asc", 0, 0, "e").correct, "MC4 malformed: 'e'");
}
// ── SÌ / NO ──────────────────────────────────────────────────────────────────
{
  const p = rawSectionFor("A1", 1, "let")!.teile[1];
  const iSi = p.items.findIndex((x) => x.answer === "SÌ");
  const iNo = p.items.findIndex((x) => x.answer === "NO");
  check(one("A1", 1, "let", 1, iSi, "SÌ").correct && one("A1", 1, "let", 1, iNo, "NO").correct, "SÌ/NO known-right (both keys)");
  check(!one("A1", 1, "let", 1, iSi, "NO").correct && !one("A1", 1, "let", 1, iNo, "SÌ").correct, "SÌ/NO known-wrong");
  check(one("A1", 1, "let", 1, iSi, "si").correct && one("A1", 1, "let", 1, iSi, " Sì ").correct, "SÌ/NO boundary: 'si', ' Sì '");
  check(!one("A1", 1, "let", 1, iSi, "V").correct && !one("A1", 1, "let", 1, iSi, "S").correct && !one("A1", 1, "let", 1, iSi, true).correct, "SÌ/NO malformed: other pair, 'S', boolean");
}
// ── VERO / FALSO ─────────────────────────────────────────────────────────────
{
  const p = rawSectionFor("B1", 1, "asc")!.teile[2];
  const iV = p.items.findIndex((x) => x.answer === "V");
  const iF = p.items.findIndex((x) => x.answer === "F");
  check(one("B1", 1, "asc", 2, iV, "V").correct && one("B1", 1, "asc", 2, iF, "F").correct, "V/F known-right (both keys)");
  check(!one("B1", 1, "asc", 2, iV, "F").correct, "V/F known-wrong");
  check(one("B1", 1, "asc", 2, iF, " f ").correct, "V/F boundary: ' f '");
  check(!one("B1", 1, "asc", 2, iV, "SÌ").correct && !one("B1", 1, "asc", 2, iV, "Vero").correct, "V/F malformed: other pair, 'Vero'");
}
// ── RICOSTRUZIONE (S, letter per position, no repeats) and MATCHING ─────────
for (const [code, part, label] of [["C1", 2, "RIC"], ["A1", 2, "ABB"]] as const) {
  const p = rawSectionFor(code, 1, "let")!.teile[part];
  const all: Record<string, string> = {};
  p.items.forEach((x, i) => (all[itemId(code, 1, "let", part, i)] = x.answer));
  const full = gradeSection({ level: slugOf(code), test: 1, section: "lettura", answers: all });
  const partIds = Object.keys(all);
  check(full.ok && partIds.every((id) => full.items[id].correct), `${label} known-right: every position`);
  // duplicate: give position 1's right letter to position 2 as well
  const dup = { ...all, [partIds[1]]: all[partIds[0]] };
  const d = gradeSection({ level: slugOf(code), test: 1, section: "lettura", answers: dup });
  check(d.ok && !d.items[partIds[0]].correct && !d.items[partIds[1]].correct && d.items[partIds[0]].duplicate === true, `${label} malformed: a repeated letter scores 0 at BOTH positions (even the right one)`);
  check(d.ok && partIds.slice(2).every((id) => d.items[id].correct), `${label} a repeat does not touch the other positions`);
  check(!one(code, 1, "let", part, 0, "z").correct && !one(code, 1, "let", part, 0, 3).correct, `${label} malformed: 'z', number`);
  check(one(code, 1, "let", part, 0, ` ${p.items[0].answer.toUpperCase()} `).correct, `${label} boundary: upper case + spaces`);
  const wrongLetter = p.ads.map((a) => a.id).find((l) => l !== p.items[0].answer)!;
  check(!one(code, 1, "let", part, 0, wrongLetter).correct, `${label} known-wrong`);
}
// ── COMP (one-gap open answer) ───────────────────────────────────────────────
{
  // C1 T1 ana P1 #1: accept ["tra", "fra"]
  const it = item("C1", 1, "ana", 0, 0);
  check(it.accept!.length >= 2, "fixture: C1 T1 ana P1 #1 has two accept forms");
  for (const a of it.accept!) check(one("C1", 1, "ana", 0, 0, a).correct, `COMP known-right: every accept form ("${a}")`);
  check(!one("C1", 1, "ana", 0, 0, "di").correct, "COMP known-wrong");
  check(one("C1", 1, "ana", 0, 0, "  TRA. ").correct && one("C1", 1, "ana", 0, 0, "«Fra»").correct, "COMP boundary: case, spaces, punctuation, quotes");
  for (const bad of [null, 7, ["tra"], "", "   ", "tra".padEnd(401, "a")]) check(!one("C1", 1, "ana", 0, 0, bad).correct, `COMP malformed: ${JSON.stringify(bad)?.slice(0, 20)}`);
  // apostrophe style: find a one-gap key with an apostrophe
  let apos: { code: string; t: number; p: number; i: number; a: string } | null = null;
  outer: for (const l of LEVELS) for (let t = 1; t <= 5; t++) {
    const s = rawSectionFor(l.code, t, "ana");
    if (!s) continue;
    for (let p = 0; p < 2; p++) s.teile[p].items.forEach((x, i) => { if (!apos && x.accept?.some((a) => a.includes("'"))) apos = { code: l.code, t, p, i, a: x.accept!.find((a) => a.includes("'"))! }; });
    if (apos) break outer;
  }
  check(apos !== null, "fixture: a one-gap key with an apostrophe exists");
  if (apos) {
    const A = apos as { code: string; t: number; p: number; i: number; a: string };
    check(one(A.code, A.t, "ana", A.p, A.i, A.a.replace(/'/g, "’")).correct, `COMP boundary: curly apostrophe ("${A.a.replace(/'/g, "’")}")`);
    check(one(A.code, A.t, "ana", A.p, A.i, A.a.replace(/'/g, " ' ")).correct, "COMP boundary: spaces around the apostrophe");
  }
  // accents are NOT folded: "e" must not pass for "è"
  check(normOpen("è") !== normOpen("e"), "COMP: è and e stay different (no accent folding)");
}
// ── TRASF (whole-sentence transformation) ───────────────────────────────────
{
  const it = item("C1", 3, "ana", 3, 2); // accept forms with and without a comma
  for (const a of it.accept!) check(one("C1", 3, "ana", 3, 2, a).correct, `TRASF known-right: "${a.slice(0, 40)}…"`);
  const f0 = it.accept![0];
  check(one("C1", 3, "ana", 3, 2, `  ${f0.toUpperCase().replace(/\.$/, "")}   `).correct, "TRASF boundary: upper case, no full stop, extra spaces");
  check(one("C1", 3, "ana", 3, 2, f0.replace(/ /g, "  ").replace(/'/g, "’")).correct, "TRASF boundary: double spaces, curly apostrophe");
  check(!one("C1", 3, "ana", 3, 2, "Ti presento la mia amica.").correct, "TRASF known-wrong");
  check(!one("C1", 3, "ana", 3, 2, f0.replace("di cui", "che")).correct, "TRASF known-wrong: one word changed");
}
// ── request-level malformed ─────────────────────────────────────────────────
{
  const bad = [
    gradeSection({ level: "z9", test: 1, section: "ascolto", answers: {} }),
    gradeSection({ level: "a1", test: 6, section: "ascolto", answers: {} }),
    gradeSection({ level: "a1", test: "1", section: "ascolto", answers: {} }),
    gradeSection({ level: "a1", test: 1, section: "analisi", answers: [] }),
    gradeSection({ level: "a2-integrazione", test: 1, section: "analisi", answers: {} }),
    gradeSection({ level: "a1", test: 1, section: "ascolto" }),
  ];
  check(bad.every((r) => !r.ok), "request malformed: unknown level, test 6, test as string, answers as array, a section the level has not, no answers → refused");
}
// ── the whole pack ──────────────────────────────────────────────────────────
{
  let items = 0, sections = 0, fullOk = 0, zeroOk = 0, emptyOk = 0;
  for (const l of LEVELS) for (let t = 1; t <= 5; t++) for (const s of SECTIONS) {
    const sec = rawSectionFor(l.code, t, s.key);
    if (!sec) continue;
    sections++;
    const right: Record<string, string> = {};
    const wrong: Record<string, string> = {};
    sec.teile.forEach((p, pi) => p.items.forEach((x, i) => {
      const id = itemId(l.code, t, s.key, pi, i);
      items++;
      right[id] = x.kind === "C" ? x.accept![0] : x.answer;
      if (x.kind === "Q") wrong[id] = "abcd".slice(0, x.options!.length).replace(x.answer, "")[0];
      else if (x.kind === "J") wrong[id] = { "SÌ": "NO", NO: "SÌ", V: "F", F: "V" }[x.answer]!;
      else if (x.kind === "S") wrong[id] = p.ads.map((a) => a.id).find((a) => a !== x.answer)!;
      else wrong[id] = "zzz";
    }));
    const r = gradeSection({ level: l.slug, test: t, section: s.slug, answers: right });
    const w = gradeSection({ level: l.slug, test: t, section: s.slug, answers: wrong });
    const e = gradeSection({ level: l.slug, test: t, section: s.slug, answers: {} });
    if (r.ok && r.score === r.total && r.total === Object.keys(right).length && r.label === "Punteggio AlmiItalian") fullOk++;
    else console.error(`  ✗ ${l.code} T${t} ${s.slug}: keys scored ${r.ok ? `${r.score}/${r.total}` : r.error}`);
    if (w.ok && w.score === 0) zeroOk++; else console.error(`  ✗ ${l.code} T${t} ${s.slug}: wrong answers scored ${w.ok ? w.score : w.error}`);
    if (e.ok && e.score === 0 && e.total === Object.keys(right).length) emptyOk++;
  }
  check(items === 3400, `whole pack: ${items} items walked`);
  check(fullOk === sections, `whole pack: every key → full marks in ${fullOk}/${sections} sections`);
  check(zeroOk === sections, `whole pack: a wrong answer for every item → 0 in ${zeroOk}/${sections} sections`);
  check(emptyOk === sections, `whole pack: nothing answered → 0 in ${emptyOk}/${sections} sections`);
  console.log(`  whole pack: ${items} items, ${sections} sections — keys ${fullOk}/${sections} full, wrong ${zeroOk}/${sections} zero, empty ${emptyOk}/${sections} zero`);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.error("CILS content-v1 marking selftest FAILED"); process.exit(1); }
console.log("CILS content-v1 marking selftest passed");

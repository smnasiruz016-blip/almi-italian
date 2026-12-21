// RR-427 · CILS content-v1 — the server-side loader. THIS MODULE HOLDS THE ANSWER KEYS.
//
// Source: src/data/cils-v1/content-v1.json, a byte-identical copy of the canonical pack
// (C:\Projects\_handoffs\factory\AlmiItalian\build\AlmiItalian_content_v1.json, md5 pinned in
// CONTENT_MD5 and re-hashed on every build by scripts/gates/cils-v1-gate.mts).
//
// WHY A FILE AND NOT THE DATABASE. This product already serves its 270-item bank from a bundled
// JSON and grades it on the server (src/lib/items.ts, src/lib/it/grade.ts); /api/status says
// why: a database copy is a second source of truth that lies the moment the file outruns the
// seeder. The tests follow the same rule. There is no seed, no migration and no production
// write: what is committed is what is served, and the md5 gate proves it.
//
// Client components import @/lib/cils-v1/types only. Everything a browser receives is built by
// servedSection() / servedPack(), whose types carry no key, no accept list and no explanation.
import pack from "@/data/cils-v1/content-v1.json";
import audioManifest from "@/data/cils-v1/audio.json";
import type { RawItem, RawPart } from "@/lib/cils-v1/score";
import { displayAnswer, duplicateLetters, jChoices, markOne } from "@/lib/cils-v1/score";
import type { MarkedItem, SectionKey, SectionResult, ServedPart, ServedSection } from "@/lib/cils-v1/types";

/** md5 of src/data/cils-v1/content-v1.json as delivered by the content pass (1 Dec 2026). */
export const CONTENT_MD5 = "c10c1caf817ed42b7e3708387a5ef2a4"; // RR-495: 8 accept forms, 7 explanations, 1 distractor, 1 sentence (full re-solve of ana P2/P3)

type RawSection = { title: string; section: string; words: number; teile: RawPart[] };
type RawPackEntry = {
  skill: "writing" | "speaking";
  n: number;
  task: string;
  words: [number, number];
  fields: Record<string, string>;
};
type RawLevel = {
  level: string;
  name: string;
  minutes: { ascolto: number | null; lettura: number | null; analisi: number | null; scritta: number | null };
  tests: { n: number; sections: Partial<Record<SectionKey, RawSection | null>> }[];
  pack: RawPackEntry[] | null;
};
type RawPack = {
  version: string;
  scoring_note: string;
  levels: RawLevel[];
  n_items: number;
  items_per_level: Record<string, number>;
};

export const PACK = pack as unknown as RawPack;

export type AudioEntry = { url: string; bytes: number; sec: number; voices: string[]; labels: string[]; scriptMd5: string };
export const AUDIO = audioManifest as unknown as Record<string, AudioEntry>;

/** The label every results page prints. Never an official CILS score. */
export const SCORE_LABEL = "Punteggio AlmiItalian";
export const SCORE_NOTE = PACK.scoring_note;

// ── levels and sections ────────────────────────────────────────────────────
export type LevelMeta = { code: string; slug: string; label: string; cefr: string };
export const LEVELS: LevelMeta[] = [
  { code: "A1", slug: "a1", label: "CILS A1", cefr: "A1" },
  { code: "A2", slug: "a2", label: "CILS A2", cefr: "A2" },
  { code: "A2I", slug: "a2-integrazione", label: "CILS A2 Integrazione", cefr: "A2" },
  { code: "B1", slug: "uno-b1", label: "CILS UNO-B1", cefr: "B1" },
  { code: "B1C", slug: "b1-cittadinanza", label: "CILS B1 Cittadinanza", cefr: "B1" },
  { code: "B2", slug: "due-b2", label: "CILS DUE-B2", cefr: "B2" },
  { code: "C1", slug: "tre-c1", label: "CILS TRE-C1", cefr: "C1" },
  { code: "C2", slug: "quattro-c2", label: "CILS QUATTRO-C2", cefr: "C2" },
];

export const SECTIONS: { key: SectionKey; slug: string; label: string; minutesKey: "ascolto" | "lettura" | "analisi" }[] = [
  { key: "asc", slug: "ascolto", label: "Ascolto", minutesKey: "ascolto" },
  { key: "let", slug: "lettura", label: "Lettura", minutesKey: "lettura" },
  { key: "ana", slug: "analisi", label: "Analisi delle strutture", minutesKey: "analisi" },
];

export const levelBySlug = (slug: string) => LEVELS.find((l) => l.slug === slug);
export const sectionBySlug = (slug: string) => SECTIONS.find((s) => s.slug === slug);
const rawLevel = (code: string) => PACK.levels.find((l) => l.level === code);

export const itemId = (code: string, test: number, key: SectionKey, part: number, i: number) =>
  `${code}-T${test}-${key}-P${part + 1}-${i + 1}`;
export const audioKey = (code: string, test: number, part: number, text: number) => `${code}/t${test}/p${part + 1}-x${text + 1}`;

function rawSection(code: string, test: number, key: SectionKey): RawSection | null {
  const t = rawLevel(code)?.tests.find((x) => x.n === test);
  return (t?.sections[key] as RawSection | null | undefined) ?? null;
}

/** Listing data only (counts, minutes): safe for public pages. */
export function levelOverview(code: string) {
  const l = rawLevel(code);
  if (!l) return null;
  return {
    tests: l.tests.map((t) => ({
      n: t.n,
      sections: SECTIONS.filter((s) => t.sections[s.key]).map((s) => {
        const sec = t.sections[s.key] as RawSection;
        return {
          slug: s.slug,
          label: s.label,
          minutes: l.minutes[s.minutesKey] ?? 0,
          items: sec.teile.reduce((n, p) => n + p.items.length, 0),
          parts: sec.teile.length,
        };
      }),
    })),
    pack: l.pack ? { writing: l.pack.filter((p) => p.skill === "writing").length, speaking: l.pack.filter((p) => p.skill === "speaking").length } : null,
    total: l.tests.reduce((n, t) => n + Object.values(t.sections).reduce((m, s) => m + (s ? s.teile.reduce((k, p) => k + p.items.length, 0) : 0), 0), 0),
  };
}

// ── serving (no key leaves this function) ──────────────────────────────────
export function servedSection(levelSlug: string, test: number, sectionSlug: string): ServedSection | null {
  const lv = levelBySlug(levelSlug);
  const sm = sectionBySlug(sectionSlug);
  if (!lv || !sm) return null;
  const sec = rawSection(lv.code, test, sm.key);
  if (!sec) return null;
  const minutes = rawLevel(lv.code)!.minutes[sm.minutesKey] ?? 0;
  const parts: ServedPart[] = sec.teile.map((p, pi) => ({
    head: p.head,
    anweisung: p.anweisung,
    texts: p.texts.map((x, xi) => {
      if (sm.key !== "asc") return { id: x.id, title: x.title, body: x.body };
      const a = AUDIO[audioKey(lv.code, test, pi, xi)];
      return { id: x.id, title: x.title, audio: a ? { url: a.url, sec: a.sec } : undefined };
    }),
    ads: p.ads.map((a) => ({ id: a.id, text: a.text })),
    items: p.items.map((it, i) => ({
      id: itemId(lv.code, test, sm.key, pi, i),
      kind: it.kind,
      stem: it.stem,
      text: it.text,
      ...(it.kind === "Q" ? { options: [...(it.options ?? [])] } : {}),
      ...(it.kind === "J" ? { choices: jChoices(it.answer) } : {}),
      ...(it.kind === "C" ? { sentence: sm.key === "ana" && /trasform/i.test(p.anweisung) } : {}),
    })),
  }));
  return {
    levelSlug: lv.slug,
    levelLabel: lv.label,
    test,
    key: sm.key,
    slug: sm.slug,
    title: sec.title,
    minutes,
    parts,
    total: parts.reduce((n, p) => n + p.items.length, 0),
  };
}

// ── marking ────────────────────────────────────────────────────────────────
export type GradeBody = { level?: unknown; test?: unknown; section?: unknown; answers?: unknown };

/** Mark one whole section. Unknown answer keys are ignored; a missing answer is wrong. */
export function gradeSection(body: GradeBody): { ok: false; status: number; error: string } | SectionResult {
  const lv = typeof body.level === "string" ? levelBySlug(body.level) : undefined;
  const sm = typeof body.section === "string" ? sectionBySlug(body.section) : undefined;
  const test = typeof body.test === "number" && Number.isInteger(body.test) ? body.test : NaN;
  if (!lv || !sm || !Number.isFinite(test)) return { ok: false, status: 400, error: "Unknown level, test or section" };
  const sec = rawSection(lv.code, test, sm.key);
  if (!sec) return { ok: false, status: 404, error: "No such test section" };
  const answers = body.answers && typeof body.answers === "object" && !Array.isArray(body.answers)
    ? (body.answers as Record<string, unknown>)
    : null;
  if (!answers) return { ok: false, status: 400, error: "Missing answers" };

  const items: Record<string, MarkedItem> = {};
  let score = 0;
  let total = 0;
  sec.teile.forEach((p, pi) => {
    const idOf = (i: number) => itemId(lv.code, test, sm.key, pi, i);
    const dups = duplicateLetters(p, answers, idOf);
    p.items.forEach((it: RawItem, i) => {
      const id = idOf(i);
      const m = markOne(it, answers[id], dups);
      total++;
      if (m.correct) score++;
      items[id] = {
        correct: m.correct,
        given: m.given,
        answer: displayAnswer(it, p),
        ...(it.kind === "C" && (it.accept ?? []).length > 1 ? { alsoAccepted: (it.accept ?? []).filter((a) => a !== it.answer) } : {}),
        why: it.why,
        ...(m.duplicate ? { duplicate: true } : {}),
      };
    });
  });
  return {
    ok: true,
    label: SCORE_LABEL,
    note: SCORE_NOTE,
    score,
    total,
    items,
    ...(sm.key === "asc" ? { transcripts: sec.teile.map((p) => p.texts.map((x) => ({ title: x.title, body: x.body }))) } : {}),
  };
}

/** Raw access for the gates, the audio renderer and the selftest. Never for serving. */
export function rawSectionFor(code: string, test: number, key: SectionKey) {
  return rawSection(code, test, key);
}

// ── writing / speaking packs ───────────────────────────────────────────────
export type ServedPackEntry = { skill: "writing" | "speaking"; n: number; task: string; words: [number, number]; prompt: string };

export function servedPack(levelSlug: string): ServedPackEntry[] | null {
  const lv = levelBySlug(levelSlug);
  const l = lv && rawLevel(lv.code);
  if (!l?.pack) return null;
  return l.pack.map((p) => ({ skill: p.skill, n: p.n, task: p.task, words: p.words, prompt: p.fields.PROMPT ?? "" }));
}

/** Model answers and notes for one pack task: the route hands them over only after an attempt. */
export function packModel(levelSlug: string, skill: string, n: number): { models: string[]; note: string } | null {
  const lv = levelBySlug(levelSlug);
  const l = lv && rawLevel(lv.code);
  const e = l?.pack?.find((p) => p.skill === skill && p.n === n);
  if (!e) return null;
  const models = Object.keys(e.fields)
    .filter((k) => /^MODELLO\d*$/.test(k))
    .sort()
    .map((k) => e.fields[k]);
  return { models, note: e.fields.NOTE ?? "" };
}

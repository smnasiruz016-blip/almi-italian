// RR-490 · pack2026 — the CILS B1 Cittadinanza and CELI 2 i Cittadinanza practice mocks, plus the
// writing/speaking extension bank. THIS MODULE HOLDS THE ANSWER KEYS AND THE MODELS: server only.
//
// Source: src/data/pack2026/*.json, byte-identical copies of the validated packs in
// C:\Projects\_handoffs\factory\AlmiItalian\pack2026\ (md5 pinned below and re-hashed on every
// build by scripts/gates/pack2026-gate.mts). Same rule as content-v1 (src/lib/cils-v1/content.ts):
// production serves the bundled files; nothing is read from the database, so "what is committed
// is what is served". The production DB holds 100 legacy seed rows that no request path reads
// (RR-490 STEP 0 read-only inventory).
//
// Everything a browser receives is built by servedP26Section() / servedSpeaking() / servedExtra(),
// whose types carry no key, no accept list, no reason, no transcript and no model. Reasons,
// evidence, transcripts and models come only from gradeP26Section() and p26Models(), i.e. after
// the learner has submitted or attempted.
import cilsPack from "@/data/pack2026/ITALIAN_pack_CILS_B1C.json";
import celiPack from "@/data/pack2026/ITALIAN_pack_CELI2i.json";
import extPack from "@/data/pack2026/ITALIAN_pack_WS_EXT.json";
import audioManifest from "@/data/pack2026/audio.json";
import imageManifest from "@/data/pack2026/images.json";
import { markOne, displayAnswer, type RawItem, type RawPart } from "@/lib/cils-v1/score";
import type { MarkedItem, SectionResult, ServedItem, ServedPart, ServedSection } from "@/lib/cils-v1/types";
import { wordCount } from "@/lib/text/word-count";
import { ITEM_POINTS, type P26Exam } from "@/lib/pack2026/engines";

export const PACK_MD5 = {
  "ITALIAN_pack_CILS_B1C.json": "12789c35d049af3bb9616f2c37121cb0",
  "ITALIAN_pack_CELI2i.json": "f684939e95f9b1be492c0c20e3f8dade",
  "ITALIAN_pack_WS_EXT.json": "0ac31495bafc86e995b847e9cb872825",
} as const;

// ── raw pack shapes (only what this module reads) ─────────────────────────
type Turn = { speaker: string; voice: string; text: string };
type Audio = { title?: string; turns: Turn[] };
type Opts = Record<string, string>;
type PItem = {
  id: string; type: string; stem?: string | null; statement?: string; options?: Opts; key: string | boolean;
  reason_en: string; evidence: string; audio?: Audio | { voice: string; text: string }; gap?: number;
  accept?: string[]; written?: string; minimal_pair?: string[];
};
type Model = { text?: string; dialogue?: { speaker: string; text: string }[]; criterion_notes?: string[] };
type Models = { just_pass: Model; strong: Model };
type CilsMock = {
  id: string;
  ascolto: { parte1: { items: PItem[]; instructions: string }; parte2: { audio: Audio; items: PItem[]; instructions: string }; timing_min: number };
  lettura: { parte1: { title: string; text: string; items: PItem[]; instructions: string }; parte2: { text: string; items: PItem[]; instructions: string }; timing_min: number };
  scrittura: { task: string; models: Models; timing_min: number; word_range: [number, number] };
  parlato: { task: string; examiner_questions: string[]; models: Models; timing_min: number; practice_format: string };
};
type CeliMock = {
  id: string;
  fascicolo1: {
    A1: { title: string; text: string; items: PItem[] }; A2: { title: string; sections: Record<string, string>; items: PItem[] };
    A3: { title: string; text: string; items: PItem[] }; A4: { title: string; text: string; items: PItem[] };
    B1: { blog: string; questions: { q: string; models: { just_pass: string; strong: string } }[]; criterion_notes: string[]; word_range_per_answer: [number, number] };
    B2: { task: string; models: Models; word_range: [number, number] }; B3: { task: string; models: Models; word_range: [number, number] };
    instructions: Record<string, string>; timing_min: number;
  };
  fascicolo2: { C1: { audio: Audio; items: PItem[] }; C2: { audio: Audio; items: PItem[] }; C3: { instructions_note: string; items: PItem[] }; C4: { audio: Audio; items: PItem[] }; instructions: Record<string, string>; timing_min: number };
  orale: { parts: { part: number; type: string; prompt: string; image_brief?: string; model?: string; model_dialogue?: { speaker: string; text: string }[]; civic_fact_ids?: string[] }[]; timing_min: string };
};

export const CILS = cilsPack as unknown as { mocks: CilsMock[]; timings_min: Record<string, unknown>; exam_shape: Record<string, string>; scoring: Record<string, string> };
export const CELI = celiPack as unknown as { mocks: CeliMock[]; structure: Record<string, string>; scoring: Record<string, unknown> };
type ExtTask = { id: string; task?: string; prompt?: string; examiner_questions?: string[]; image_brief?: string; civic_fact_ids?: string[]; blog?: string; questions?: { q: string; models: { just_pass: string; strong: string } }[]; criterion_notes?: string[]; models?: Models };
export const EXT = extPack as unknown as {
  cils_b1c: { scrittura: { word_range: [number, number]; instructions: string; tasks: ExtTask[]; timing_min: number }; parlato: { practice_format: string; tasks: ExtTask[] } };
  celi2i: {
    B1: { word_range_per_answer: [number, number]; instructions: string; tasks: ExtTask[] }; B2: { word_range: [number, number]; instructions: string; tasks: ExtTask[] };
    B3: { word_range: [number, number]; instructions: string; tasks: ExtTask[] };
    orale: { parts: Record<string, { type: string; tasks: ExtTask[]; examiner_role_note?: string }> };
  };
  civic_facts: Record<string, { key_phrase: string; fact_en: string; source: string }>;
};

export type AudioEntry = { url: string; bytes: number; sec: number; voices: string[]; scriptMd5: string };
export const AUDIO = audioManifest as unknown as Record<string, AudioEntry>;
export const IMAGES = imageManifest as unknown as Record<string, { url: string; alt: string; briefMd5: string }>;

// ── exams and sections ─────────────────────────────────────────────────────
export type P26SectionKind = "objective" | "speaking";
export type P26SectionMeta = { slug: string; label: string; minutes: number; kind: P26SectionKind; minutesNote?: string };
export type P26ExamMeta = { code: P26Exam; slug: string; label: string; body: string; mocks: number; sections: P26SectionMeta[]; officialNote: string };

export const P26_EXAMS: P26ExamMeta[] = [
  {
    code: "CILS_B1C",
    slug: "cils-b1-cittadinanza",
    label: "CILS B1 Cittadinanza",
    body: "Università per Stranieri di Siena",
    mocks: CILS.mocks.length,
    sections: [
      { slug: "ascolto", label: "Ascolto", minutes: 30, kind: "objective" },
      { slug: "lettura", label: "Lettura e riflessione grammaticale", minutes: 40, kind: "objective" },
      { slug: "scrittura", label: "Produzione scritta", minutes: 40, kind: "objective" },
      { slug: "parlato", label: "Produzione orale", minutes: 10, kind: "speaking" },
    ],
    officialNote: "Practice score only: an official CILS result comes only from the Università per Stranieri di Siena.",
  },
  {
    code: "CELI2I",
    slug: "celi-2-i-cittadinanza",
    label: "CELI 2 i Cittadinanza (B1)",
    body: "Università per Stranieri di Perugia (CVCL)",
    mocks: CELI.mocks.length,
    sections: [
      { slug: "fascicolo-1", label: "Fascicolo 1 — Prove A (lettura) e B (scrittura)", minutes: 120, kind: "objective" },
      { slug: "fascicolo-2", label: "Fascicolo 2 — Prove C (ascolto)", minutes: 20, kind: "objective" },
      { slug: "orale", label: "Prova orale", minutes: 12, kind: "speaking", minutesNote: "10–12 minutes in the exam" },
    ],
    officialNote: "Practice score only: an official CELI result comes only from the Università per Stranieri di Perugia (CVCL).",
  },
];

export const p26ExamBySlug = (slug: string) => P26_EXAMS.find((e) => e.slug === slug);
export const p26ExamByCode = (code: P26Exam) => P26_EXAMS.find((e) => e.code === code)!;

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

// Audio keys. One pre-rendered file per key; scripts/pack2026/render-audio.mts writes them.
export const audioKeys = {
  cilsAsc1: (m: number, i: number) => `cils/m${m}/asc1-${i + 1}`,
  cilsAsc2: (m: number) => `cils/m${m}/asc2`,
  celiC: (m: number, part: "c1" | "c2" | "c4") => `celi/m${m}/${part}`,
  celiC3: (m: number, i: number) => `celi/m${m}/c3-${i + 1}`,
  model: (taskId: string, level: "just_pass" | "strong" | "model") => `models/${taskId}-${level}`,
};

const clip = (key: string) => {
  const a = AUDIO[key];
  return a ? { url: a.url, sec: a.sec } : undefined;
};

// ── internal section representation: cils-v1 RawPart + what pack2026 adds ──
export type P26Part = RawPart & {
  /** pack part name: ASC1, LET2, A3, C3, B1 … */
  name: string;
  /** item ids, in order (pack ids, stable) */
  ids: string[];
  /** A2: each section letter may be the answer to several statements. */
  repeatLetters?: boolean;
  /** per-item audio (CILS ascolto prova 1, CELI C3) */
  itemAudio?: (string | null)[];
  /** per-item transcript, revealed after submission */
  itemScript?: (string | null)[];
  /** audio key per text, for listening parts */
  textAudio?: (string | null)[];
  /** plays allowed per clip */
  plays?: number;
  /** W items: word range and models */
  written?: { range: [number, number]; models: { label: string; text: string }[]; notes: string[] }[];
};
export type P26Section = { exam: P26ExamMeta; mock: number; meta: P26SectionMeta; title: string; parts: P26Part[]; listening: boolean };

const turnsText = (a: Audio) => a.turns.map((t) => `${t.speaker}: ${t.text}`).join("\n");
const why = (it: PItem) => `${it.reason_en}\nEvidence: «${it.evidence}»`;
const qItem = (it: PItem, text = -1, stem?: string): RawItem => ({
  kind: "Q",
  why: why(it),
  text,
  stem: stem ?? it.stem ?? (it.gap ? `Spazio (${it.gap})` : ""),
  options: Object.keys(it.options ?? {}).sort().map((k) => it.options![k]),
  answer: String(it.key).toLowerCase(),
});
const jItem = (it: PItem, text = -1, stem?: string): RawItem => ({
  kind: "J",
  why: why(it),
  text,
  stem: stem ?? it.statement ?? "",
  answer: it.key === true ? "V" : "F",
});
const wModels = (m: Models) => [
  { label: "Model — just pass", text: m.just_pass.text ?? "" },
  { label: "Model — strong", text: m.strong.text ?? "" },
];
const wNotes = (m: Models) => [
  ...(m.just_pass.criterion_notes ?? []).map((n) => `Just pass · ${n}`),
  ...(m.strong.criterion_notes ?? []).map((n) => `Strong · ${n}`),
];
const wItem = (stem: string): RawItem => ({ kind: "C", why: "", text: -1, stem, accept: [], answer: "" });

function cilsSection(mock: number, slug: string): P26Section | null {
  const m = CILS.mocks[mock - 1];
  const exam = p26ExamByCode("CILS_B1C");
  const meta = exam.sections.find((s) => s.slug === slug);
  if (!m || !meta) return null;
  if (slug === "ascolto") {
    const p1 = m.ascolto.parte1;
    const p2 = m.ascolto.parte2;
    return {
      exam, mock, meta, listening: true, title: "Test di ascolto",
      parts: [
        {
          name: "ASC1", head: "Prova 1 — scelta multipla (6 item)", anweisung: p1.instructions, texts: [], ads: [],
          items: p1.items.map((it) => qItem(it)), ids: p1.items.map((it) => it.id),
          itemAudio: p1.items.map((_, i) => audioKeys.cilsAsc1(mock, i)),
          itemScript: p1.items.map((it) => (it.audio && "turns" in it.audio ? turnsText(it.audio) : null)),
          plays: 2,
        },
        {
          name: "ASC2", head: "Prova 2 — vero / falso (12 item)", anweisung: p2.instructions,
          texts: [{ id: "t1", title: p2.audio.title ?? "Ascolto", body: turnsText(p2.audio) }], ads: [],
          items: p2.items.map((it) => jItem(it, 0)), ids: p2.items.map((it) => it.id), textAudio: [audioKeys.cilsAsc2(mock)], plays: 2,
        },
      ],
    };
  }
  if (slug === "lettura") {
    const p1 = m.lettura.parte1;
    const p2 = m.lettura.parte2;
    return {
      exam, mock, meta, listening: false, title: "Test di comprensione della lettura e riflessione grammaticale",
      parts: [
        { name: "LET1", head: "Prova 1 — vero / falso (12 item)", anweisung: p1.instructions, texts: [{ id: "t1", title: p1.title, body: p1.text }], ads: [], items: p1.items.map((it) => jItem(it, 0)), ids: p1.items.map((it) => it.id) },
        { name: "LET2", head: "Prova 2 — completamento a scelta multipla (6 item)", anweisung: p2.instructions, texts: [{ id: "t1", title: "Testo", body: p2.text }], ads: [], items: p2.items.map((it) => qItem(it, 0)), ids: p2.items.map((it) => it.id) },
      ],
    };
  }
  if (slug === "scrittura") {
    const s = m.scrittura;
    return {
      exam, mock, meta, listening: false, title: "Test di produzione scritta",
      parts: [{
        name: "W", head: "Prova a tema", anweisung: `Write ${s.word_range[0]}–${s.word_range[1]} words. Your draft and the clock are kept if you reload. After you submit, you see your word count, two model answers and their notes; the AI feedback is optional.`,
        texts: [], ads: [], items: [wItem(s.task)], ids: [`${m.id}-W`],
        written: [{ range: s.word_range, models: wModels(s.models), notes: wNotes(s.models) }],
      }],
    };
  }
  return null;
}

function celiSection(mock: number, slug: string): P26Section | null {
  const m = CELI.mocks[mock - 1];
  const exam = p26ExamByCode("CELI2I");
  const meta = exam.sections.find((s) => s.slug === slug);
  if (!m || !meta) return null;
  if (slug === "fascicolo-1") {
    const f = m.fascicolo1;
    const secLetters = Object.keys(f.A2.sections).sort();
    const b1Range = f.B1.word_range_per_answer;
    const b1Notes = f.B1.criterion_notes;
    return {
      exam, mock, meta, listening: false, title: "Primo fascicolo — prove A e B",
      parts: [
        { name: "A1", head: "A1 — scelta multipla (5 item)", anweisung: f.instructions.A1, texts: [{ id: "t1", title: f.A1.title, body: f.A1.text }], ads: [], items: f.A1.items.map((it) => qItem(it, 0)), ids: f.A1.items.map((it) => it.id) },
        {
          name: "A2", head: "A2 — individuazione di informazioni (10 item)", anweisung: `${f.instructions.A2} A section can be the answer to more than one statement.`,
          texts: [{ id: "t1", title: f.A2.title, body: "" }],
          ads: secLetters.map((l) => ({ id: l.toLowerCase(), text: f.A2.sections[l] })),
          items: f.A2.items.map((it) => ({ kind: "S" as const, why: why(it), text: -1, stem: it.statement ?? "", answer: String(it.key).toLowerCase() })),
          ids: f.A2.items.map((it) => it.id), repeatLetters: true,
        },
        { name: "A3", head: "A3 — completamento a scelta multipla (10 item)", anweisung: f.instructions.A3, texts: [{ id: "t1", title: f.A3.title, body: f.A3.text }], ads: [], items: f.A3.items.map((it) => qItem(it, 0)), ids: f.A3.items.map((it) => it.id) },
        {
          name: "A4", head: "A4 — completamento (5 item)", anweisung: f.instructions.A4, texts: [{ id: "t1", title: f.A4.title, body: f.A4.text }], ads: [],
          items: f.A4.items.map((it) => ({ kind: "C" as const, why: why(it), text: 0, stem: `Spazio (${it.gap})`, accept: it.accept ?? [String(it.key)], answer: String(it.key) })),
          ids: f.A4.items.map((it) => it.id),
        },
        {
          name: "B1", head: "B1 — risposte aperte (4 domande)", anweisung: f.instructions.B1, texts: [{ id: "t1", title: "Il blog", body: f.B1.blog }], ads: [],
          items: f.B1.questions.map((q) => wItem(q.q)), ids: f.B1.questions.map((_, i) => `${m.id}-B1-${i + 1}`),
          written: f.B1.questions.map((q) => ({ range: b1Range, models: [{ label: "Model — just pass", text: q.models.just_pass }, { label: "Model — strong", text: q.models.strong }], notes: b1Notes })),
        },
        { name: "B2", head: "B2 — mail formale", anweisung: f.instructions.B2, texts: [], ads: [], items: [wItem(f.B2.task)], ids: [`${m.id}-B2`], written: [{ range: f.B2.word_range, models: wModels(f.B2.models), notes: wNotes(f.B2.models) }] },
        { name: "B3", head: "B3 — messaggio informale", anweisung: f.instructions.B3, texts: [], ads: [], items: [wItem(f.B3.task)], ids: [`${m.id}-B3`], written: [{ range: f.B3.word_range, models: wModels(f.B3.models), notes: wNotes(f.B3.models) }] },
      ],
    };
  }
  if (slug === "fascicolo-2") {
    const g = m.fascicolo2;
    const listen = (name: "C1" | "C2" | "C4", head: string, part: { audio: Audio; items: PItem[] }, kind: "Q" | "J"): P26Part => ({
      name, head, anweisung: g.instructions[name], texts: [{ id: "t1", title: part.audio.title ?? name, body: turnsText(part.audio) }], ads: [],
      items: part.items.map((it) => (kind === "Q" ? qItem(it, 0) : jItem(it, 0))), ids: part.items.map((it) => it.id),
      textAudio: [audioKeys.celiC(mock, name.toLowerCase() as "c1" | "c2" | "c4")], plays: 2,
    });
    return {
      exam, mock, meta, listening: true, title: "Secondo fascicolo — prove C",
      parts: [
        listen("C1", "C1 — scelta multipla (4 item)", g.C1, "Q"),
        listen("C2", "C2 — scelta multipla (4 item)", g.C2, "Q"),
        {
          name: "C3", head: "C3 — discriminazione di suoni (12 item)", anweisung: `${g.instructions.C3} Each sentence is played once.`, texts: [], ads: [],
          items: g.C3.items.map((it) => jItem(it, -1, it.written ?? "")), ids: g.C3.items.map((it) => it.id),
          itemAudio: g.C3.items.map((_, i) => audioKeys.celiC3(mock, i)),
          itemScript: g.C3.items.map((it) => (it.audio && "text" in it.audio ? `Heard: ${it.audio.text}${it.minimal_pair ? `\nMinimal pair: ${it.minimal_pair.join(" / ")}` : ""}` : null)),
          plays: 1,
        },
        listen("C4", "C4 — vero / falso (8 item)", g.C4, "J"),
      ],
    };
  }
  return null;
}

export function p26Section(examSlug: string, mock: number, sectionSlug: string): P26Section | null {
  const exam = p26ExamBySlug(examSlug);
  if (!exam || !Number.isInteger(mock) || mock < 1 || mock > exam.mocks) return null;
  return exam.code === "CILS_B1C" ? cilsSection(mock, sectionSlug) : celiSection(mock, sectionSlug);
}

/** The objective item count of one section (W items excluded). */
export const objectiveCount = (s: P26Section) => s.parts.reduce((n, p) => n + (p.written ? 0 : p.items.length), 0);

// ── serving: no key, no reason, no script, no model leaves this function ───
export function servedP26Section(examSlug: string, mock: number, sectionSlug: string): ServedSection | null {
  const s = p26Section(examSlug, mock, sectionSlug);
  if (!s) return null;
  const parts: ServedPart[] = s.parts.map((p) => ({
    head: p.head,
    anweisung: p.anweisung,
    texts: p.texts.map((x, xi) => {
      if (s.listening) return { id: x.id, title: x.title, audio: p.textAudio?.[xi] ? clip(p.textAudio[xi]!) : undefined };
      return { id: x.id, title: x.title, body: x.body };
    }),
    ads: p.ads.map((a) => ({ id: a.id, text: a.text })),
    ...(p.repeatLetters ? { repeatLetters: true } : {}),
    ...(p.plays ? { plays: p.plays } : {}),
    items: p.items.map((it, i): ServedItem => {
      const id = p.ids[i];
      if (p.written) return { id, kind: "W", stem: it.stem, text: -1, words: p.written[i].range };
      const audio = p.itemAudio?.[i] ? clip(p.itemAudio[i]!) : undefined;
      return {
        id,
        kind: it.kind,
        stem: it.stem,
        text: it.text,
        ...(it.kind === "Q" ? { options: [...(it.options ?? [])] } : {}),
        ...(it.kind === "J" ? { choices: ["V", "F"] as [string, string] } : {}),
        ...(it.kind === "C" ? { sentence: false } : {}),
        ...(p.itemAudio ? { audio, audioTitle: `${p.head.split(" — ")[0]} · ${i + 1}` } : {}),
      };
    }),
  }));
  return {
    levelSlug: s.exam.slug,
    levelLabel: s.exam.label,
    test: mock,
    key: s.listening ? "asc" : "let",
    slug: s.meta.slug,
    title: s.title,
    minutes: s.meta.minutes,
    parts,
    total: parts.reduce((n, p) => n + p.items.filter((i) => i.kind !== "W").length, 0),
    endpoint: "/api/it/p26/submit",
    officialNote: s.exam.officialNote,
    exam: s.exam.code,
  };
}

// ── marking ────────────────────────────────────────────────────────────────
export type P26GradeBody = { level?: unknown; test?: unknown; section?: unknown; answers?: unknown };

export function gradeP26Section(body: P26GradeBody): { ok: false; status: number; error: string } | (SectionResult & { rightByPart: Record<string, number> }) {
  const s = typeof body.level === "string" && typeof body.test === "number" && typeof body.section === "string"
    ? p26Section(body.level, body.test, body.section)
    : null;
  if (!s) return { ok: false, status: 404, error: "No such mock section" };
  const answers = body.answers && typeof body.answers === "object" && !Array.isArray(body.answers) ? (body.answers as Record<string, unknown>) : null;
  if (!answers) return { ok: false, status: 400, error: "Missing answers" };

  const items: Record<string, MarkedItem> = {};
  const written: NonNullable<SectionResult["written"]> = {};
  const rightByPart: Record<string, number> = {};
  let score = 0;
  let total = 0;
  for (const p of s.parts) {
    if (p.written) {
      p.items.forEach((it, i) => {
        const raw = answers[p.ids[i]];
        const text = typeof raw === "string" ? raw.slice(0, 6000) : "";
        const w = wordCount(text);
        const [lo, hi] = p.written![i].range;
        written[p.ids[i]] = { words: w, range: [lo, hi], inRange: w >= lo && w <= hi, models: p.written![i].models, notes: p.written![i].notes };
      });
      continue;
    }
    rightByPart[p.name] = 0;
    p.items.forEach((it, i) => {
      const id = p.ids[i];
      const m = markOne(it, answers[id]); // A2 allows a letter more than once: no duplicate rule
      total++;
      if (m.correct) { score++; rightByPart[p.name]++; }
      items[id] = {
        correct: m.correct,
        given: m.given,
        answer: it.kind === "S" ? (displayAnswer(it, p).replace(/^(\w)\)/, (_, l: string) => `${l.toUpperCase()})`)) : displayAnswer(it, p),
        ...(it.kind === "C" && (it.accept ?? []).length > 1 ? { alsoAccepted: (it.accept ?? []).filter((a) => a !== it.answer) } : {}),
        why: it.why,
        ...(p.itemScript?.[i] ? { transcript: p.itemScript[i]! } : {}),
      };
    });
  }
  const weights = ITEM_POINTS[s.exam.code];
  let pts = 0;
  let max = 0;
  for (const [part, n] of Object.entries(rightByPart)) {
    const w = weights[part];
    const count = s.parts.find((p) => p.name === part)!.items.length;
    pts += n * w;
    max += count * w;
  }
  pts = Math.round(pts * 2) / 2;
  const pointsLabel = s.exam.code === "CILS_B1C"
    ? "Points on Siena's published scale for this section (AlmiItalian estimate)"
    : s.meta.slug === "fascicolo-1" ? "Prove A points on CVCL's published weights (AlmiItalian estimate)" : "Prove C points on CVCL's published weights (AlmiItalian estimate)";
  return {
    ok: true,
    label: `${s.exam.label} · practice mock ${s.mock} · AlmiItalian estimate`,
    note: s.exam.code === "CILS_B1C"
      ? "Right answers out of the items, and the same answers on Siena's published points for this module (multiple choice 1 point, true/false 0.5)."
      : "Right answers out of the items, and the same answers on CVCL's published weights for CELI 2 i.",
    score,
    total,
    items,
    ...(max > 0 ? { points: { value: pts, max, label: pointsLabel } } : {}),
    ...(Object.keys(written).length ? { written } : {}),
    ...(s.listening ? { transcripts: s.parts.map((p) => p.texts.map((x) => ({ title: x.title, body: x.body }))) } : {}),
    rightByPart,
  };
}

// ── speaking (mock parts and the extension bank) ───────────────────────────
export type P26SpeakingTask = {
  id: string;
  title: string;
  prompt: string;
  questions?: string[];
  image?: { url: string; alt: string };
  prepSeconds: number;
  speakSeconds: number;
  roleNote?: string;
};

/** Practice timers. The exams do not publish per-task preparation times: AlmiItalian practice guidance. */
const TIMERS = { cils: { prep: 60, speak: 180 }, celi: { prep: 30, speak: 90 }, celiRole: { prep: 60, speak: 120 } };

const imageFor = (taskId: string) => {
  const i = IMAGES[taskId];
  return i ? { url: i.url, alt: i.alt } : undefined;
};

export function servedSpeaking(examSlug: string, mock: number): P26SpeakingTask[] | null {
  const exam = p26ExamBySlug(examSlug);
  if (!exam || mock < 1 || mock > exam.mocks) return null;
  if (exam.code === "CILS_B1C") {
    const m = CILS.mocks[mock - 1];
    return [{ id: `${m.id}-S`, title: "Produzione orale", prompt: m.parlato.task, questions: m.parlato.examiner_questions, prepSeconds: TIMERS.cils.prep, speakSeconds: TIMERS.cils.speak }];
  }
  const m = CELI.mocks[mock - 1];
  return m.orale.parts.map((p) => ({
    id: `${m.id}-OR${p.part}`,
    title: `Parte ${p.part} — ${p.type}`,
    prompt: p.prompt,
    image: p.part === 2 ? imageFor(`${m.id}-OR2`) : undefined,
    prepSeconds: p.part === 5 ? TIMERS.celiRole.prep : TIMERS.celi.prep,
    speakSeconds: p.part === 5 ? TIMERS.celiRole.speak : TIMERS.celi.speak,
    ...(p.part === 5 ? { roleNote: "Role-play: say your lines aloud; the examiner's lines are in the model, shown after your attempt." } : {}),
  }));
}

export type P26ExtraWriting = { id: string; group: string; prompt: string; context?: string; range: [number, number]; items?: string[] };
export type P26Extra = { writing: P26ExtraWriting[]; speaking: (P26SpeakingTask & { group: string })[] };

export function servedExtra(examSlug: string): P26Extra | null {
  const exam = p26ExamBySlug(examSlug);
  if (!exam) return null;
  if (exam.code === "CILS_B1C") {
    const w = EXT.cils_b1c.scrittura;
    return {
      writing: w.tasks.map((t) => ({ id: t.id, group: "Produzione scritta", prompt: t.task ?? "", range: w.word_range })),
      speaking: EXT.cils_b1c.parlato.tasks.map((t) => ({ id: t.id, group: "Produzione orale", title: "Produzione orale", prompt: t.task ?? "", questions: t.examiner_questions, prepSeconds: TIMERS.cils.prep, speakSeconds: TIMERS.cils.speak })),
    };
  }
  const c = EXT.celi2i;
  const writing: P26ExtraWriting[] = [
    ...c.B1.tasks.map((t) => ({ id: t.id, group: "B1 — risposte aperte", prompt: c.B1.instructions, context: t.blog, range: c.B1.word_range_per_answer, items: (t.questions ?? []).map((q) => q.q) })),
    ...c.B2.tasks.map((t) => ({ id: t.id, group: "B2 — mail formale", prompt: t.task ?? "", range: c.B2.word_range })),
    ...c.B3.tasks.map((t) => ({ id: t.id, group: "B3 — messaggio informale", prompt: t.task ?? "", range: c.B3.word_range })),
  ];
  const speaking = Object.entries(c.orale.parts).flatMap(([n, part]) =>
    part.tasks.map((t) => ({
      id: t.id,
      group: `Parte ${n} — ${part.type}`,
      title: `Parte ${n} — ${part.type}`,
      prompt: t.prompt ?? "",
      image: n === "2" ? imageFor(t.id) : undefined,
      prepSeconds: n === "5" ? TIMERS.celiRole.prep : TIMERS.celi.prep,
      speakSeconds: n === "5" ? TIMERS.celiRole.speak : TIMERS.celi.speak,
      ...(n === "5" ? { roleNote: part.examiner_role_note ?? "Role-play: say your lines aloud." } : {}),
    })),
  );
  return { writing, speaking };
}

// ── models, after the attempt ──────────────────────────────────────────────
export type P26Model = { label: string; text: string; audio?: { url: string; sec: number } };
export type P26ModelReply = { models: P26Model[]; notes: string[] };

const dialogueText = (d: { speaker: string; text: string }[]) => d.map((t) => `${t.speaker}: ${t.text}`).join("\n");
const fromModels = (taskId: string, m: Models): P26Model[] => (["just_pass", "strong"] as const).map((lv) => ({
  label: lv === "just_pass" ? "Model — just pass" : "Model — strong",
  text: m[lv].text ?? (m[lv].dialogue ? dialogueText(m[lv].dialogue!) : ""),
  audio: clip(audioKeys.model(taskId, lv)),
}));

/** Every task with models, keyed by its public id. Built once. */
type TaskRecord = { skill: "writing" | "speaking"; exam: P26Exam; prompt: string; range?: [number, number]; reply: P26ModelReply; criteria: string[] };
let TASKS: Map<string, TaskRecord> | null = null;

export function p26Tasks(): Map<string, TaskRecord> {
  if (TASKS) return TASKS;
  const t = new Map<string, TaskRecord>();
  const notesOf = (m: Models) => wNotes(m);
  for (const m of CILS.mocks) {
    t.set(`${m.id}-W`, { skill: "writing", exam: "CILS_B1C", prompt: m.scrittura.task, range: m.scrittura.word_range, reply: { models: wModels(m.scrittura.models), notes: notesOf(m.scrittura.models) }, criteria: [] });
    t.set(`${m.id}-S`, { skill: "speaking", exam: "CILS_B1C", prompt: `${m.parlato.task}\n${m.parlato.examiner_questions.join("\n")}`, reply: { models: fromModels(`${m.id}-S`, m.parlato.models), notes: notesOf(m.parlato.models) }, criteria: [] });
  }
  for (const x of EXT.cils_b1c.scrittura.tasks) t.set(x.id, { skill: "writing", exam: "CILS_B1C", prompt: x.task ?? "", range: EXT.cils_b1c.scrittura.word_range, reply: { models: wModels(x.models!), notes: notesOf(x.models!) }, criteria: [] });
  for (const x of EXT.cils_b1c.parlato.tasks) t.set(x.id, { skill: "speaking", exam: "CILS_B1C", prompt: `${x.task}\n${(x.examiner_questions ?? []).join("\n")}`, reply: { models: fromModels(x.id, x.models!), notes: notesOf(x.models!) }, criteria: [] });
  const celiCriteria = ["Adeguatezza al compito", "Competenza lessicale", "Competenza grammaticale", "Coerenza e coesione"];
  for (const m of CELI.mocks) {
    const f = m.fascicolo1;
    f.B1.questions.forEach((q, i) => t.set(`${m.id}-B1-${i + 1}`, { skill: "writing", exam: "CELI2I", prompt: q.q, range: f.B1.word_range_per_answer, reply: { models: [{ label: "Model — just pass", text: q.models.just_pass }, { label: "Model — strong", text: q.models.strong }], notes: f.B1.criterion_notes }, criteria: celiCriteria }));
    t.set(`${m.id}-B2`, { skill: "writing", exam: "CELI2I", prompt: f.B2.task, range: f.B2.word_range, reply: { models: wModels(f.B2.models), notes: notesOf(f.B2.models) }, criteria: celiCriteria });
    t.set(`${m.id}-B3`, { skill: "writing", exam: "CELI2I", prompt: f.B3.task, range: f.B3.word_range, reply: { models: wModels(f.B3.models), notes: notesOf(f.B3.models) }, criteria: celiCriteria });
    for (const p of m.orale.parts) {
      const id = `${m.id}-OR${p.part}`;
      const text = p.model ?? (p.model_dialogue ? dialogueText(p.model_dialogue) : "");
      t.set(id, { skill: "speaking", exam: "CELI2I", prompt: p.prompt, reply: { models: [{ label: "Model answer", text, audio: clip(audioKeys.model(id, "model")) }], notes: p.civic_fact_ids?.length ? civicNotes(p.civic_fact_ids) : [] }, criteria: celiCriteria });
    }
  }
  for (const x of EXT.celi2i.B1.tasks) t.set(x.id, { skill: "writing", exam: "CELI2I", prompt: `${x.blog}\n\n${(x.questions ?? []).map((q, i) => `${i + 1}. ${q.q}`).join("\n")}`, range: [EXT.celi2i.B1.word_range_per_answer[0] * 4, EXT.celi2i.B1.word_range_per_answer[1] * 4], reply: { models: (x.questions ?? []).flatMap((q, i) => [{ label: `${i + 1} — just pass`, text: q.models.just_pass }, { label: `${i + 1} — strong`, text: q.models.strong }]), notes: x.criterion_notes ?? [] }, criteria: celiCriteria });
  for (const key of ["B2", "B3"] as const) for (const x of EXT.celi2i[key].tasks) t.set(x.id, { skill: "writing", exam: "CELI2I", prompt: x.task ?? "", range: EXT.celi2i[key].word_range, reply: { models: wModels(x.models!), notes: notesOf(x.models!) }, criteria: celiCriteria });
  for (const part of Object.values(EXT.celi2i.orale.parts)) for (const x of part.tasks) {
    t.set(x.id, { skill: "speaking", exam: "CELI2I", prompt: x.prompt ?? "", reply: { models: fromModels(x.id, x.models!), notes: [...notesOf(x.models!), ...(x.civic_fact_ids?.length ? civicNotes(x.civic_fact_ids) : [])] }, criteria: celiCriteria });
  }
  TASKS = t;
  return t;
}

/** F1–F9, used by the three CELI mocks' oral part 4: the pack's check file (ITALIAN_pack_check.md §3), each read on an official page. */
const MAIN_FACTS: Record<string, { fact_en: string; source: string }> = {
  F1: { fact_en: 'Art. 1: Italy is a democratic Republic founded on work.', source: 'https://www.quirinale.it/allegati_statici/costituzione/costituzione.pdf' },
  F2: { fact_en: 'Art. 12: the flag is the tricolour, green, white and red, in three vertical bands of equal size.', source: 'https://www.quirinale.it/allegati_statici/costituzione/costituzione.pdf' },
  F3: { fact_en: 'Art. 34: school is open to all; lower education, for at least eight years, is compulsory and free.', source: 'https://www.quirinale.it/allegati_statici/costituzione/costituzione.pdf' },
  F4: { fact_en: 'Art. 48: all citizens, men and women, who have come of age are voters.', source: 'https://www.quirinale.it/allegati_statici/costituzione/costituzione.pdf' },
  F5: { fact_en: 'Art. 55: Parliament is the Camera dei deputati and the Senato della Repubblica.', source: 'https://www.quirinale.it/allegati_statici/costituzione/costituzione.pdf' },
  F6: { fact_en: 'Arts. 83, 85, 87: the President is elected by Parliament in joint session for seven years, is head of State and represents national unity.', source: 'https://www.quirinale.it/allegati_statici/costituzione/costituzione.pdf' },
  F7: { fact_en: 'The Constitution came into force on 1 January 1948 (final provision XVIII).', source: 'https://www.quirinale.it/allegati_statici/costituzione/costituzione.pdf' },
  F8: { fact_en: '2 June 1946: by referendum Italians chose the Republic; women voted for the first time in a national vote; the Constituent Assembly was elected the same day.', source: 'https://www.quirinale.it/allegati_statici/2giugno1946-2016/2_giugno_La_scelta_degli_Italiani.pdf' },
  F9: { fact_en: '2 June is the Festa della Repubblica.', source: 'https://www.quirinale.it/it/notizie/2-giugno-mattarella-buona-repubblica-tutti' },
};

function civicNotes(ids: string[]): string[] {
  const celiFacts = MAIN_FACTS;
  return ids.map((id) => {
    const f = EXT.civic_facts[id] ?? celiFacts[id];
    if (!f) throw new Error(`civic fact ${id} has no source in the pack`);
    return `Fact used: ${f.fact_en} (source: ${f.source})`;
  });
}

export function p26Models(id: string): P26ModelReply | null {
  return p26Tasks().get(id)?.reply ?? null;
}

/** A pack task as the AI evaluator needs it (server-side only). */
export function p26EvaluableItem(id: string) {
  const t = p26Tasks().get(id);
  if (!t) return undefined;
  return {
    exam: t.exam === "CILS_B1C" ? ("CILS_B1C" as const) : ("CELI" as const),
    level: t.exam === "CILS_B1C" ? "B1C" : "DUE_I",
    section: t.skill === "writing" ? "SCRITTA" : "ORALE",
    title: id,
    payload: { task: t.prompt, criteria: t.criteria, ...(t.range ? { minWords: t.range[0], maxWords: t.range[1] } : {}) },
  };
}

// ── counts (public) ────────────────────────────────────────────────────────
export function p26Counts() {
  const cilsItems = CILS.mocks.reduce((n, m) => n + m.ascolto.parte1.items.length + m.ascolto.parte2.items.length + m.lettura.parte1.items.length + m.lettura.parte2.items.length, 0);
  const celiItems = CELI.mocks.reduce((n, m) => {
    const f = m.fascicolo1; const g = m.fascicolo2;
    return n + f.A1.items.length + f.A2.items.length + f.A3.items.length + f.A4.items.length + g.C1.items.length + g.C2.items.length + g.C3.items.length + g.C4.items.length;
  }, 0);
  const tasks = [...p26Tasks().values()];
  const count = (exam: P26Exam, skill: "writing" | "speaking") => tasks.filter((t) => t.exam === exam && t.skill === skill).length;
  return {
    cils: { mocks: CILS.mocks.length, items: cilsItems, writing: count("CILS_B1C", "writing"), speaking: count("CILS_B1C", "speaking") },
    celi: { mocks: CELI.mocks.length, items: celiItems, writing: count("CELI2I", "writing"), speaking: count("CELI2I", "speaking") },
  };
}

export { LETTERS as P26_LETTERS };

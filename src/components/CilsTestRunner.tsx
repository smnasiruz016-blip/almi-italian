"use client";

// RR-427 · one section of a CILS content-v1 practice test.
//
// Receives a ServedSection (@/lib/cils-v1/types): questions, options and texts, never a key.
// Ascolto scripts are not in it at all — only the audio URL — and come back from the marking
// route as `transcripts` after submission. Marking is done by /api/it/cils-v1/submit on the
// server; everything this component shows after submission comes from that reply, and the
// explanations and transcripts go through RevealAfterSubmit.
//
// RR-460 · the section clock follows the network mock countdown standard (@/lib/cils-v1/clock):
// - the deadline and the answers are kept in localStorage, keyed by level, test and section, so
//   a reload or a new visit keeps the same deadline and the same answers;
// - at zero while the learner is here, the inputs lock, "Time is up for this section" shows,
//   and what was answered is marked;
// - if the deadline passed while the learner was away, nothing is submitted until the learner
//   chooses "Submit what I had" or "Start this section again".

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { SectionResult, ServedItem, ServedPart, ServedSection } from "@/lib/cils-v1/types";
import {
  AWAY_COPY,
  START_AGAIN,
  SUBMIT_WHAT_I_HAD,
  TIME_UP_COPY,
  autoSubmitAtZero,
  newDeadline,
  parseStored,
  phaseOnLoad,
  secondsLeft,
  storageKey,
  type ClockPhase,
} from "@/lib/cils-v1/clock";
import { RevealAfterSubmit } from "@/components/RevealAfterSubmit";
import { AudioPlay } from "@/components/PracticeRunner";
import { wordCount } from "@/lib/text/word-count";
import { WritingFeedback } from "@/components/P26Tasks";

const LETTERS = "abcdefghijklmnopqrstuvwxyz";
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

type Next = { href: string; label: string } | null;

export function CilsTestRunner({ section, next = null }: { section: ServedSection; next?: Next }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<(SectionResult & { saved?: boolean }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(section.minutes * 60);
  const [deadline, setDeadline] = useState<number | null>(null);
  // null until the stored state has been read in the browser (no clock is shown before that).
  const [phase, setPhase] = useState<ClockPhase | null>(null);
  const key = storageKey(section.levelSlug, section.test, section.slug);
  const sent = useRef(false);

  const persist = useCallback(
    (d: number, a: Record<string, string>) => {
      try { localStorage.setItem(key, JSON.stringify({ deadline: d, answers: a })); } catch { /* storage unavailable */ }
    },
    [key],
  );

  const set = (id: string, v: string) =>
    setAnswers((a) => {
      const nextAnswers = { ...a, [id]: v };
      if (deadline !== null) persist(deadline, nextAnswers);
      return nextAnswers;
    });
  const answered = Object.values(answers).filter((v) => v.trim()).length;
  // RR-490: pack2026 sections can hold free writing answers (kind W) that are not keyed.
  const itemCount = section.parts.reduce((n, p) => n + p.items.length, 0);
  const endpoint = section.endpoint ?? "/api/it/cils-v1/submit";

  const submit = useCallback(async (given: Record<string, string>) => {
    if (sent.current) return;
    sent.current = true;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ level: section.levelSlug, test: section.test, section: section.slug, answers: given }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) {
        sent.current = false;
        setError(j.error ?? "The section could not be marked. Try again.");
      } else {
        setResult(j as SectionResult & { saved?: boolean });
        try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
        // RR-490: the mock overview reads this to build its "which part to retake" screen.
        if (section.exam && (j as SectionResult).points) {
          try { localStorage.setItem(`p26res:${section.levelSlug}:${section.test}:${section.slug}`, JSON.stringify({ ...(j as SectionResult).points, rightByPart: (j as { rightByPart?: unknown }).rightByPart ?? null, at: Date.now() })); } catch { /* storage unavailable */ }
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch {
      sent.current = false;
      setError("Network error: the section was not marked. Try again.");
    } finally {
      setBusy(false);
    }
  }, [endpoint, key, section.exam, section.levelSlug, section.test, section.slug]);

  // Start a new clock for this section (first visit, or "Start this section again").
  const startFresh = useCallback(() => {
    const d = newDeadline(Date.now(), section.minutes);
    setAnswers({});
    setDeadline(d);
    setLeft(section.minutes * 60);
    setPhase("fresh");
    persist(d, {});
  }, [persist, section.minutes]);

  // Read the stored state once, in the browser (after the first paint, so the server markup and
  // the first client render agree).
  useEffect(() => {
    const id = setTimeout(() => {
      let raw: string | null = null;
      try { raw = localStorage.getItem(key); } catch { /* storage unavailable */ }
      const stored = parseStored(raw);
      const now = Date.now();
      const p = phaseOnLoad(stored, now);
      if (p === "fresh") {
        startFresh();
        return;
      }
      setAnswers(stored!.answers);
      setDeadline(stored!.deadline);
      setLeft(secondsLeft(stored!.deadline, now));
      setPhase(p);
    }, 0);
    return () => clearTimeout(id);
  }, [key, startFresh]);

  // The section clock, while the learner is here.
  useEffect(() => {
    if (result || deadline === null || phase === null || phase === "expired-away") return;
    const t = setInterval(() => setLeft(secondsLeft(deadline, Date.now())), 1000);
    return () => clearInterval(t);
  }, [result, deadline, phase]);

  // Zero while present: lock, say so, mark what was answered. Never for "expired-away".
  const timeUp = phase !== null && deadline !== null && autoSubmitAtZero(phase, left);
  const answersRef = useRef(answers);
  useEffect(() => { answersRef.current = answers; }, [answers]);
  const submitRef = useRef(submit);
  useEffect(() => { submitRef.current = submit; }, [submit]);
  useEffect(() => {
    if (timeUp && !result && !sent.current) void submitRef.current(answersRef.current);
  }, [timeUp, result]);

  const done = result !== null;
  const away = phase === "expired-away" && !done;
  const locked = done || timeUp || away || phase === null;

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-almi-line bg-almi-paper px-4 py-2 text-sm">
        <span className="font-medium text-almi-ink" role="timer" aria-live="off">
          {done ? "Section closed" : phase === null ? "Loading the clock…" : `Time left ${fmt(left)}`}
        </span>
        <span className="text-almi-text-muted">
          {section.minutes} min · {answered}/{itemCount} answered
        </span>
      </div>

      {timeUp && !away && (
        <p className="rounded-xl border-2 border-almi-coral bg-almi-paper p-4 text-sm font-medium text-almi-ink" role="alert">
          {TIME_UP_COPY}. Your answers so far are being marked.
        </p>
      )}

      {away && (
        <div className="rounded-2xl border-2 border-almi-coral bg-almi-paper p-5" role="alert">
          <p className="font-semibold text-almi-ink">{AWAY_COPY}.</p>
          <p className="mt-1 text-sm text-almi-text">
            You answered {answered} of {itemCount} questions before the time ran out. Nothing has been submitted.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void submit(answers)}
              disabled={busy}
              className="rounded-full bg-almi-coral px-5 py-2 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-50"
            >
              {busy ? "Marking…" : SUBMIT_WHAT_I_HAD}
            </button>
            <button
              type="button"
              onClick={startFresh}
              disabled={busy}
              className="rounded-full border border-almi-line px-5 py-2 text-sm font-medium text-almi-ink hover:border-almi-coral disabled:opacity-50"
            >
              {START_AGAIN}
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="rounded-2xl border-2 border-almi-coral bg-almi-paper p-5" role="status">
          <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">{result.label}</p>
          {result.total > 0 && (
            <p className="mt-2 text-3xl font-bold text-almi-ink">
              {result.score} / {result.total}
            </p>
          )}
          {result.points && (
            <p className="mt-1 text-lg font-semibold text-almi-ink">
              {result.points.value} / {result.points.max} points <span className="text-sm font-normal text-almi-text">· {result.points.label}</span>
            </p>
          )}
          {result.written && (
            <p className="mt-2 text-sm text-almi-text">
              Writing: {Object.values(result.written).map((w) => `${w.words} words (${w.range[0]}–${w.range[1]}${w.inRange ? ", inside the range" : ", outside the range"})`).join(" · ")}. Not auto-marked: open the models below each task.
            </p>
          )}
          <p className="mt-2 text-sm text-almi-text">{result.note}</p>
          <p className="mt-1 text-sm text-almi-text">{section.officialNote ?? "Practice score only: the official CILS result comes only from the Università per Stranieri di Siena."}</p>
          {result.saved === false && (
            <p className="mt-1 text-sm text-almi-text-muted">This result could not be saved to your account; your marks are shown here.</p>
          )}
          {next && (
            <Link href={next.href} className="mt-4 inline-flex rounded-full bg-almi-coral px-5 py-2 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep">
              {next.label}
            </Link>
          )}
        </div>
      )}

      {section.parts.map((p, pi) => (
        <PartView
          key={pi}
          part={p}
          partIndex={pi}
          isListening={section.key === "asc"}
          answers={answers}
          set={set}
          result={result}
          done={locked}
        />
      ))}

      {error && <p className="rounded-lg border border-almi-line bg-almi-bg-peach/40 p-3 text-sm text-almi-text">{error}</p>}

      {!locked && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void submit(answers)}
            disabled={busy}
            className="rounded-full bg-almi-coral px-6 py-2.5 font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-50"
          >
            {busy ? "Marking…" : "Submit section"}
          </button>
          <span className="text-sm text-almi-text-muted">{Math.max(0, itemCount - answered)} not answered yet</span>
        </div>
      )}
      {timeUp && error && !done && (
        <button
          type="button"
          onClick={() => void submit(answers)}
          disabled={busy}
          className="rounded-full bg-almi-coral px-6 py-2.5 font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-50"
        >
          {busy ? "Marking…" : "Try marking again"}
        </button>
      )}
    </div>
  );
}

  function PartView({ part, partIndex, isListening, answers, set, result, done }: {
    part: ServedPart; partIndex: number; isListening: boolean; done: boolean;
    answers: Record<string, string>; set: (id: string, v: string) => void; result: SectionResult | null;
  }) {
    const used = useMemo(() => new Set(part.repeatLetters ? [] : part.items.filter((i) => i.kind === "S").map((i) => answers[i.id]).filter(Boolean)), [part, answers]);
    const transcripts = result?.transcripts?.[partIndex];
    return (
      <section className="rounded-2xl border border-almi-line bg-almi-paper p-5">
        <h2 className="text-lg font-semibold text-almi-ink">{part.head}</h2>
        <p className="mt-1 text-sm text-almi-text">{part.anweisung}</p>

        {part.texts.map((x, xi) => (
          <div key={xi} className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{x.title}</p>
            {isListening ? (
              // The section bank's two-play player (no scrubbing, no caption track: the caption
              // would be the answer — see the note in PracticeRunner). The script is revealed
              // below after submission.
              <div className="mt-2"><AudioPlay url={x.audio?.url} title={x.title} plays={part.plays} /></div>
            ) : (
              <p className="mt-2 whitespace-pre-line rounded-lg bg-almi-bg-peach/30 p-3 text-sm text-almi-text">{x.body}</p>
            )}
            {transcripts?.[xi] && (
              <RevealAfterSubmit submitted={done} label="Show the transcript">
                {transcripts[xi].body}
              </RevealAfterSubmit>
            )}
          </div>
        ))}

        {part.ads.length > 0 && (
          <ul className="mt-4 space-y-2 text-sm text-almi-text">
            {part.ads.map((a) => (
              <li key={a.id} className="rounded-lg bg-almi-bg-peach/30 p-2">
                <span className="font-semibold text-almi-ink">{a.id})</span> {a.text}
              </li>
            ))}
          </ul>
        )}

        <ol className="mt-4 space-y-4">
          {part.items.map((it) => (
            <li key={it.id}>
              <ItemView item={it} part={part} value={answers[it.id] ?? ""} onChange={(v) => set(it.id, v)} used={used} result={result} done={done} plays={part.plays} />
            </li>
          ))}
        </ol>
      </section>
    );
  }

  function ItemView({ item, part, value, onChange, used, result, done, plays }: {
    item: ServedItem; part: ServedPart; value: string; onChange: (v: string) => void; used: Set<string>; result: SectionResult | null; done: boolean; plays?: number;
  }) {
    const m = result?.items[item.id];
    const mark = m ? (m.correct ? "✓" : "✗") : null;
    if (item.kind === "W") return <WritingItem item={item} value={value} onChange={onChange} done={done} result={result} />;
    return (
      <div>
        {item.audioTitle !== undefined && <AudioPlay url={item.audio?.url} title={item.audioTitle} plays={plays} />}
        <p className="text-sm font-medium text-almi-ink">
          {mark && <span aria-label={m!.correct ? "correct" : "wrong"} className="mr-2">{mark}</span>}
          {item.stem}
        </p>
        {item.kind === "Q" && (
          <div className="mt-2 grid gap-1.5">
            {item.options!.map((o, oi) => (
              <label key={oi} className="flex items-start gap-2 text-sm text-almi-text">
                <input type="radio" name={item.id} value={LETTERS[oi]} checked={value === LETTERS[oi]} disabled={done} onChange={() => onChange(LETTERS[oi])} className="mt-1" />
                <span>{LETTERS[oi]}) {o}</span>
              </label>
            ))}
          </div>
        )}
        {item.kind === "J" && (
          <div className="mt-2 flex gap-4">
            {item.choices!.map((c) => (
              <label key={c} className="flex items-center gap-2 text-sm text-almi-text">
                <input type="radio" name={item.id} value={c} checked={value === c} disabled={done} onChange={() => onChange(c)} />
                <span>{c}</span>
              </label>
            ))}
          </div>
        )}
        {item.kind === "S" && (
          <select
            value={value}
            disabled={done}
            onChange={(e) => onChange(e.target.value)}
            aria-label={item.stem}
            className="mt-2 rounded-lg border border-almi-line bg-almi-paper px-3 py-1.5 text-sm text-almi-ink"
          >
            <option value="">—</option>
            {part.ads.map((a) => (
              <option key={a.id} value={a.id} disabled={a.id !== value && used.has(a.id)}>
                {a.id}
              </option>
            ))}
          </select>
        )}
        {item.kind === "C" && (
          item.sentence ? (
            <textarea
              value={value}
              disabled={done}
              onChange={(e) => onChange(e.target.value)}
              rows={2}
              maxLength={400}
              aria-label={item.stem}
              className="mt-2 w-full rounded-lg border border-almi-line bg-almi-paper px-3 py-1.5 text-sm text-almi-ink"
            />
          ) : (
            <input
              type="text"
              value={value}
              disabled={done}
              onChange={(e) => onChange(e.target.value)}
              maxLength={400}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label={item.stem}
              className="mt-2 w-full max-w-xs rounded-lg border border-almi-line bg-almi-paper px-3 py-1.5 text-sm text-almi-ink"
            />
          )
        )}
        {m && (
          <RevealAfterSubmit submitted={done} label={m.correct ? "Why" : "Right answer and why"}>
            {`${m.duplicate ? "This letter was used for more than one position, so it scores 0 here.\n" : ""}Answer: ${m.answer}${m.alsoAccepted?.length ? `\nAlso accepted: ${m.alsoAccepted.join(" · ")}` : ""}${m.given ? `\nYour answer: ${m.given}` : "\nNo answer given."}\n${m.why}`}
          </RevealAfterSubmit>
        )}
        {m?.transcript && (
          <RevealAfterSubmit submitted={done} label="Show the transcript">
            {m.transcript}
          </RevealAfterSubmit>
        )}
      </div>
    );
  }

  // RR-490 · a free writing answer inside a timed section. The draft is part of `answers`, so it is
  // saved with the deadline on every keystroke and survives a reload. Live counter: a word must
  // contain a letter or a digit (@/lib/text/word-count, the product's one counter).
  function WritingItem({ item, value, onChange, done, result }: {
    item: ServedItem; value: string; onChange: (v: string) => void; done: boolean; result: SectionResult | null;
  }) {
    const wc = wordCount(value);
    const [lo, hi] = item.words ?? [0, 0];
    const w = result?.written?.[item.id];
    return (
      <div>
        <p className="whitespace-pre-line text-sm font-medium text-almi-ink">{item.stem}</p>
        <textarea
          value={value}
          disabled={done}
          onChange={(e) => onChange(e.target.value)}
          rows={hi > 40 ? 8 : 2}
          maxLength={6000}
          aria-label={`Your answer: ${item.stem.slice(0, 60)}`}
          className="mt-2 w-full rounded-lg border border-almi-line bg-almi-paper px-3 py-2 text-sm text-almi-ink"
        />
        <p className={`mt-1 text-xs ${wc > 0 && (wc < lo || wc > hi) ? "font-semibold text-almi-coral-text" : "text-almi-text-muted"}`} aria-live="polite">
          {wc} {wc === 1 ? "word" : "words"} · task range {lo}–{hi}
        </p>
        {w && (
          <RevealAfterSubmit submitted={done} label="Model answers and notes">
            {`Your text: ${w.words} words (${w.inRange ? "inside" : "outside"} ${w.range[0]}–${w.range[1]}).\n\n${w.models.map((x) => `${x.label}\n${x.text}`).join("\n\n")}${w.notes.length ? `\n\nNotes\n${w.notes.join("\n")}` : ""}\n\nThese are example answers, not a mark.`}
          </RevealAfterSubmit>
        )}
        {done && value.trim() && <WritingFeedback taskId={item.id} text={value} />}
      </div>
    );
  }

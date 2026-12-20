"use client";

// RR-490 · pack2026 writing and speaking tasks (CILS B1 Cittadinanza and CELI 2 i Cittadinanza).
//
// Writing: a live word counter (a word must contain a letter or a digit — the product's one counter),
// the draft kept in this browser on every keystroke (a reload keeps it), the EXISTING AI feedback
// (/api/it/evaluate/scritta, the same entitlement, trial cap and cost ledger as every other task),
// and the models + notes only after the attempt (/api/it/p26/model).
//
// Speaking: a preparation countdown, then an answer countdown with browser recording (MediaRecorder,
// nothing leaves the browser until the learner asks for feedback), the EXISTING AI feedback
// (/api/it/evaluate/orale), and the models — text and the pre-rendered Edge voice — only after the
// learner confirms they answered aloud.
//
// Nothing on this page is a mark. Every number that comes back is rendered by EstimateReport, which
// always prints the estimate label.

import { useEffect, useRef, useState } from "react";
import { AudioRecorder, type Recording } from "@/components/AudioRecorder";
import { EstimateReport } from "@/components/EstimateReport";
import { RevealAfterSubmit } from "@/components/RevealAfterSubmit";
import type { LabelledEstimate } from "@/lib/ai/schemas";
import { gradableLength, MIN_GRADE_CHARS, MODEL_MIN_WORDS, UNDER_FLOOR_COPY, wordCount } from "@/lib/text/word-count";

type ModelReply = { models: { label: string; text: string; audio?: { url: string; sec: number } }[]; notes: string[] };

/** Where the mock overview finds an AI estimate for its "which part to retake" screen. */
export const aiStoreKey = (taskId: string) => `p26ai:${taskId}`;

async function fetchModels(id: string, attempt: string, spoken: boolean): Promise<ModelReply | string> {
  try {
    const r = await fetch("/api/it/p26/model", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, attempt, spoken }) });
    const j = await r.json();
    if (!r.ok || !j.ok) return j.error ?? "Could not load the models.";
    return { models: j.models, notes: j.notes };
  } catch {
    return "Network error. Try again.";
  }
}

function Models({ reply }: { reply: ModelReply }) {
  return (
    <div className="mt-4 space-y-3 rounded-xl border border-almi-line bg-almi-bg-peach/30 p-4">
      {reply.models.map((m) => (
        <div key={m.label}>
          <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{m.label}</p>
          {m.audio && (
            // Pre-rendered model answer (free Edge voice). The text is right below it, so the clip is
            // never the only way to read the model.
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <audio className="mt-1 w-full" src={m.audio.url} controls preload="none" aria-label={`${m.label}, read aloud`} />
          )}
          <p className="mt-1 whitespace-pre-line text-sm text-almi-text">{m.text}</p>
        </div>
      ))}
      {reply.notes.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-xs text-almi-text-muted">
          {reply.notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      )}
      <p className="text-xs text-almi-text-muted">These are example answers written by AlmiItalian (AlmiItalian practice guidance), not a mark.</p>
    </div>
  );
}

/** The optional AI feedback on a writing answer that already exists (used after a timed section). */
export function WritingFeedback({ taskId, text }: { taskId: string; text: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<LabelledEstimate | null>(null);
  const belowFloor = gradableLength(text) < MIN_GRADE_CHARS;
  const ask = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/it/evaluate/scritta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ itemId: taskId, response: text }) });
      const data = await res.json();
      if (!res.ok || !data.ok) { setError(data.error ?? "Feedback is unavailable right now."); return; }
      const est = data.estimate as LabelledEstimate;
      setEstimate(est);
      if (est.score) { try { localStorage.setItem(aiStoreKey(taskId), JSON.stringify({ value: est.score.value, max: est.score.max, at: Date.now() })); } catch { /* storage unavailable */ } }
    } catch {
      setError("Feedback is unavailable right now.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-2">
      {!estimate && (
        <button type="button" onClick={() => void ask()} disabled={busy || belowFloor} className="rounded-full border border-almi-line px-4 py-1.5 text-sm font-medium text-almi-ink hover:border-almi-coral disabled:opacity-50">
          {busy ? "Feedback in progress…" : "Get AI feedback on this answer (optional)"}
        </button>
      )}
      {belowFloor && <p className="mt-1 text-xs text-almi-text-muted">{UNDER_FLOOR_COPY}</p>}
      {error && <p className="mt-1 text-sm text-almi-coral-text">{error}</p>}
      {estimate && <EstimateReport estimate={estimate} />}
    </div>
  );
}

export function P26WritingTask({ id, title, prompt, context, range, questions }: { id: string; title: string; prompt: string; context?: string; range: [number, number]; questions?: string[] }) {
  const draftKey = `p26draft:${id}`;
  const [text, setText] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [reply, setReply] = useState<ModelReply | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      try { setText(localStorage.getItem(draftKey) ?? ""); } catch { /* storage unavailable */ }
      setLoaded(true);
    }, 0);
    return () => clearTimeout(t);
  }, [draftKey]);
  const change = (v: string) => {
    setText(v);
    try { localStorage.setItem(draftKey, v); } catch { /* storage unavailable */ }
  };
  const n = wordCount(text);
  const [lo, hi] = range;
  const show = async () => {
    setBusy(true);
    const r = await fetchModels(id, text, false);
    if (typeof r === "string") setError(r); else { setReply(r); setError(null); }
    setBusy(false);
  };
  return (
    <div className="rounded-2xl border border-almi-line bg-almi-paper p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{title}</p>
      {context && <p className="mt-2 whitespace-pre-line rounded-lg bg-almi-bg-peach/30 p-3 text-sm text-almi-text">{context}</p>}
      <p className="mt-2 whitespace-pre-line text-sm font-medium text-almi-ink">{prompt}</p>
      {questions && (
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-almi-text">
          {questions.map((q) => <li key={q}>{q}</li>)}
        </ol>
      )}
      <textarea
        value={text}
        onChange={(e) => change(e.target.value)}
        disabled={!loaded}
        rows={questions ? 6 : hi > 40 ? 8 : 4}
        maxLength={6000}
        aria-label={`Your answer: ${title}`}
        className="mt-3 w-full rounded-lg border border-almi-line bg-white p-3 text-sm text-almi-text"
      />
      <p className={`mt-1 text-xs ${n > 0 && (n < lo || n > hi) ? "font-semibold text-almi-coral-text" : "text-almi-text-muted"}`} aria-live="polite">
        {n} {n === 1 ? "word" : "words"} · range {lo}–{hi}{questions ? ` in all (${range[0] / questions.length}–${range[1] / questions.length} per answer)` : ""} · draft kept in this browser
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {!reply && (
          <button type="button" onClick={() => void show()} disabled={busy || n < MODEL_MIN_WORDS} className="rounded-full bg-almi-coral px-4 py-1.5 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-50">
            {busy ? "Loading…" : "Show the models"}
          </button>
        )}
      </div>
      {!reply && n < MODEL_MIN_WORDS && <p className="mt-1 text-xs text-almi-text-muted">Write at least {MODEL_MIN_WORDS} words first: the models come after your attempt.</p>}
      {error && <p className="mt-1 text-sm text-almi-coral-text">{error}</p>}
      <WritingFeedback taskId={id} text={text} />
      <RevealAfterSubmit submitted={reply !== null} label="Model answers and notes">{reply && <Models reply={reply} />}</RevealAfterSubmit>
    </div>
  );
}

type Phase = "idle" | "prep" | "speak" | "done";

export function P26SpeakingTask({ id, title, prompt, questions, image, prepSeconds, speakSeconds, roleNote }: {
  id: string; title: string; prompt: string; questions?: string[]; image?: { url: string; alt: string }; prepSeconds: number; speakSeconds: number; roleNote?: string;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [left, setLeft] = useState(prepSeconds);
  const [rec, setRec] = useState<Recording | null>(null);
  const [spoken, setSpoken] = useState(false);
  const [reply, setReply] = useState<ModelReply | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [estimate, setEstimate] = useState<LabelledEstimate | null>(null);
  const [transcript, setTranscript] = useState<string | undefined>();
  const [needsReview, setNeedsReview] = useState(false);
  const endAt = useRef(0);

  useEffect(() => {
    if (phase !== "prep" && phase !== "speak") return;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        if (phase === "prep") { endAt.current = Date.now() + speakSeconds * 1000; setLeft(speakSeconds); setPhase("speak"); }
        else setPhase("done");
      }
    }, 250);
    return () => clearInterval(t);
  }, [phase, speakSeconds]);

  const startPrep = () => { endAt.current = Date.now() + prepSeconds * 1000; setLeft(prepSeconds); setPhase("prep"); };
  const skipPrep = () => { endAt.current = Date.now() + speakSeconds * 1000; setLeft(speakSeconds); setPhase("speak"); };

  const feedback = async () => {
    if (!rec) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("itemId", id);
      form.append("audio", rec.blob, rec.mimeType.includes("mp4") ? "clip.mp4" : "clip.webm");
      form.append("durationSeconds", String(rec.seconds));
      const res = await fetch("/api/it/evaluate/orale", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok || !data.ok) { setError(data.error ?? "Feedback is unavailable right now."); return; }
      const est = data.estimate as LabelledEstimate;
      setEstimate(est);
      setTranscript(data.transcript as string | undefined);
      setNeedsReview(Boolean(data.needsReview));
      if (est.score) { try { localStorage.setItem(aiStoreKey(id), JSON.stringify({ value: est.score.value, max: est.score.max, at: Date.now() })); } catch { /* storage unavailable */ } }
    } catch {
      setError("Feedback is unavailable right now.");
    } finally {
      setBusy(false);
    }
  };

  const showModels = async () => {
    setBusy(true);
    const r = await fetchModels(id, "", true);
    if (typeof r === "string") setError(r); else { setReply(r); setError(null); }
    setBusy(false);
  };

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="rounded-2xl border border-almi-line bg-almi-paper p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">{title}</p>
      <p className="mt-2 whitespace-pre-line text-sm font-medium text-almi-ink">{prompt}</p>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image.url} alt={image.alt} className="mt-3 w-full max-w-xl rounded-lg border border-almi-line" />
      )}
      {questions && questions.length > 0 && (
        <div className="mt-2">
          <p className="text-xs text-almi-text-muted">The examiner then asks:</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-almi-text">
            {questions.map((q) => <li key={q}>{q}</li>)}
          </ol>
        </div>
      )}
      {roleNote && <p className="mt-2 text-xs text-almi-text-muted">{roleNote}</p>}
      <p className="mt-2 text-xs text-almi-text-muted">
        Timers: {prepSeconds}s to prepare, {speakSeconds}s to answer — AlmiItalian practice guidance, not an official timing.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        {phase === "idle" && (
          <>
            <button type="button" onClick={startPrep} className="rounded-full bg-almi-coral px-4 py-1.5 font-semibold text-almi-ink hover:bg-almi-coral-deep">Start preparation ({prepSeconds}s)</button>
            <button type="button" onClick={skipPrep} className="rounded-full border border-almi-line px-4 py-1.5 font-medium text-almi-ink hover:border-almi-coral">Skip to answering</button>
          </>
        )}
        {phase === "prep" && <span role="timer" className="font-semibold text-almi-ink">Preparation: {fmt(left)}</span>}
        {phase === "speak" && <span role="timer" className="font-semibold text-almi-coral-text">Answer now — press Record: {fmt(left)}</span>}
        {phase === "done" && <span className="font-semibold text-almi-ink">Answer time is over.</span>}
      </div>

      {(phase === "speak" || phase === "done") && (
        <>
          <AudioRecorder maxSeconds={speakSeconds} disabled={busy} onRecorded={setRec} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void feedback()} disabled={busy || !rec || !!estimate} className="rounded-full bg-almi-coral px-4 py-1.5 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-50">
              {busy ? "Working…" : "Get AI feedback on my recording"}
            </button>
          </div>
          <p className="mt-2 text-xs text-almi-text-muted">The feedback reads an automatic transcript of your recording, so it cannot judge your real pronunciation.</p>
          {!reply && (
            <div className="mt-3">
              <label className="flex items-center gap-2 text-sm text-almi-text">
                <input type="checkbox" checked={spoken} onChange={(e) => setSpoken(e.target.checked)} />
                <span>I have answered aloud</span>
              </label>
              <button type="button" onClick={() => void showModels()} disabled={busy || !spoken} className="mt-2 rounded-full border border-almi-line px-4 py-1.5 text-sm font-medium text-almi-ink hover:border-almi-coral disabled:opacity-50">
                Play and read the model answers
              </button>
            </div>
          )}
        </>
      )}
      {error && <p className="mt-2 text-sm text-almi-coral-text">{error}</p>}
      {estimate && <EstimateReport estimate={estimate} transcript={transcript} needsReview={needsReview} />}
      <RevealAfterSubmit submitted={reply !== null} label="Model answers and notes">{reply && <Models reply={reply} />}</RevealAfterSubmit>
    </div>
  );
}

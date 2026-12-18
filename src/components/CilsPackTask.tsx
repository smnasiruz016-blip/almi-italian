"use client";

// RR-427 · one writing or speaking task of a CILS content-v1 pack.
//
// The prompt comes first. The model answer(s) and the notes are not on the page: they come from
// /api/it/cils-v1/model only after the learner's attempt — the text they wrote (writing), or
// their confirmation that they answered aloud (speaking) — and are shown through
// RevealAfterSubmit. Nothing is scored: the models are examples, not a mark.

import { useState } from "react";
import { RevealAfterSubmit } from "@/components/RevealAfterSubmit";
import { MODEL_MIN_WORDS, wordCount } from "@/lib/text/word-count";

export type PackTaskProps = {
  levelSlug: string;
  skill: "writing" | "speaking";
  n: number;
  task: string;
  words: [number, number];
  prompt: string;
};

// RR-460: the shared counter (a word must contain a letter or a digit) and the same minimum the
// model route checks on the server.
const countWords = wordCount;
const MIN = MODEL_MIN_WORDS;

export function CilsPackTask({ levelSlug, skill, n, task, words, prompt }: PackTaskProps) {
  const [attempt, setAttempt] = useState("");
  const [spoken, setSpoken] = useState(false);
  const [modello, setModello] = useState<{ models: string[]; note: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const wc = countWords(attempt);

  async function reveal() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/it/cils-v1/model", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ level: levelSlug, skill, n, attempt, spoken }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) setError(j.error ?? "Could not load the model answer.");
      else setModello({ models: j.models, note: j.note });
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const canReveal = skill === "writing" ? wc >= MIN : spoken || wc >= MIN;

  return (
    <div className="rounded-2xl border border-almi-line bg-almi-paper p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-text-muted">
        {skill === "writing" ? "Produzione scritta" : "Produzione orale"} {n} · {task}
      </p>
      <p className="mt-2 whitespace-pre-line text-sm text-almi-ink">{prompt}</p>
      <p className="mt-1 text-xs text-almi-text-muted">
        {skill === "writing" ? `${words[0]}–${words[1]} words` : `about ${words[0]}–${words[1]} words when spoken`}
      </p>

      <textarea
        value={attempt}
        onChange={(e) => setAttempt(e.target.value)}
        disabled={modello !== null}
        rows={skill === "writing" ? 6 : 3}
        aria-label={skill === "writing" ? "Your answer" : "Your notes (optional)"}
        placeholder={skill === "writing" ? "Write your answer here." : "Optional: notes for your spoken answer."}
        className="mt-3 w-full rounded-lg border border-almi-line bg-almi-paper px-3 py-2 text-sm text-almi-ink"
      />
      <p className="mt-1 text-xs text-almi-text-muted">{wc} {wc === 1 ? "word" : "words"}</p>

      {skill === "speaking" && !modello && (
        <label className="mt-2 flex items-center gap-2 text-sm text-almi-text">
          <input type="checkbox" checked={spoken} onChange={(e) => setSpoken(e.target.checked)} />
          <span>I have answered aloud</span>
        </label>
      )}

      {!modello && (
        <button
          type="button"
          onClick={() => void reveal()}
          disabled={!canReveal || busy}
          className="mt-3 rounded-full bg-almi-coral px-5 py-2 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep disabled:opacity-50"
        >
          {busy ? "Loading…" : "Show the model answer"}
        </button>
      )}
      {!modello && !canReveal && (
        <p className="mt-2 text-xs text-almi-text-muted">
          {skill === "writing" ? `Write at least ${MIN} words first: the model answer comes after your attempt.` : "Answer aloud first, then tick the box."}
        </p>
      )}
      {error && <p className="mt-2 text-sm text-almi-text">{error}</p>}

      {modello && (
        <RevealAfterSubmit submitted={modello !== null} label={modello.models.length > 1 ? "Model answers and notes" : "Model answer and notes"}>
          {`${modello.models.map((m, i) => (modello.models.length > 1 ? `Modello ${i + 1}\n${m}` : m)).join("\n\n")}\n\nNote: ${modello.note}\n\nThis is an example answer, not a mark. AlmiItalian does not score this task.`}
        </RevealAfterSubmit>
      )}
    </div>
  );
}

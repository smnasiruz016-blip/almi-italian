// ONE word-count implementation, shared by the composer and the evaluator.
//
// ── WHY THIS FILE EXISTS ────────────────────────────────────────────────────
// On the first live Writing attempt the UI counted 96 words and the model's feedback said
// "circa 110 parole". Two numbers for one text, and the wrong one was the one the learner was
// told. The model was never given the count, so it estimated — and a model inventing a number
// it was not handed is the same defect class as the fabricated statistics stripped elsewhere
// in the network.
//
// The app already knew the answer. So the count is computed ONCE, here, and passed into the
// prompt as a fact. If the composer and the server counted separately they would eventually
// disagree by a space or a hyphen, and the disagreement would be invisible.

// RR-460 · a word must contain a letter or a digit (the Goethe #38 / RR-456 rule). Before, every
// run of non-space characters counted, so a lone dash was a word: "Vivo a Roma — è bella." showed
// 6 words for 5. Every counter in the product (the composer, the CILS pack tasks, the model-answer
// route and the evaluator's prompt) now reads this one function.
const IS_WORD = /[\p{L}\p{N}]/u;
const realWords = (s: string) => s.split(/\s+/).filter((t) => IS_WORD.test(t));

/** Words as a learner counts them: whitespace-separated pieces that contain a letter or a digit.
 *  The composer's live counter and the number in the prompt are this same number. */
export function wordCount(s: string): number {
  return realWords(s).length;
}

/** The AI feedback floor: at least this many characters of real words (dashes, dots and extra
 *  spaces do not count). Checked on the server before any provider is called, and on screen. */
export const MIN_GRADE_CHARS = 20;

/** Characters of the answer's real words, joined by one space: what the AI floor measures. */
export function gradableLength(s: string): number {
  return realWords(s).join(" ").length;
}

/** A CILS pack model answer is handed over only after an attempt of at least this many real
 *  words (checked by /api/it/cils-v1/model and on screen by CilsPackTask). */
export const MODEL_MIN_WORDS = 5;

/** The refusal a learner reads when an answer is under the floor. */
export const UNDER_FLOOR_COPY = `Write a little more first: feedback needs at least ${MIN_GRADE_CHARS} letters of real words.`;

/**
 * Numbers the model claimed about the text's LENGTH that contradict the real count.
 *
 * Returns the offending values, so a caller can refuse rather than pass a second wrong number
 * to the learner. Empty means the output makes no contradicting claim.
 *
 * ⚠️ `allowed` is what stops this firing on legitimate prose. The model may quite properly
 * mention the TASK's limits ("il compito chiede 80-120 parole") or restate the true count, and
 * flagging those would make the check a nuisance that gets switched off. So a number counts as
 * a contradiction only when it is neither the actual count nor one of the task's own bounds.
 */
export function contradictingWordCounts(text: string, actual: number, allowed: number[] = []): number[] {
  const ok = new Set<number>([actual, ...allowed]);
  const out: number[] = [];
  // "96 parole", "circa 110 parole", "110 parole circa", "~110 parole"
  const re = /(\d{1,4})\s*(?:parole|words)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const n = Number(m[1]);
    if (!ok.has(n)) out.push(n);
  }
  return out;
}

/**
 * Durations the model asserted that it was never given.
 *
 * The sibling of contradictingWordCounts, and it exists for the same reason one step further on.
 * That guard stopped the model inventing "circa 110 parole" when the app already knew the count.
 * This one stops a duration reaching the learner at all, because for the spoken task there is no
 * count to check against: no official document publishes an expected length in seconds, so ANY
 * number the model states is unsourced by construction.
 *
 * `allowed` therefore defaults to empty and is expected to stay empty. It is a parameter rather
 * than a hardcoded rule so that the day an awarding body does publish a duration, the value can
 * be passed in from the same place it is sourced — not written into this function.
 *
 * Matches "90 secondi", "circa 90 secondi", "~90 secondi", "2 minuti", "90 seconds". Ordinary
 * clock references a learner might legitimately be told, like "alle 15:10", carry no unit word
 * and are not matched.
 */
export function contradictingDurations(text: string, allowed: number[] = []): string[] {
  const ok = new Set<number>(allowed);
  const out: string[] = [];
  const re = /(\d{1,4})\s*(secondi|secondo|minuti|minuto|seconds|minutes)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const n = Number(m[1]);
    const unit = m[2].toLowerCase();
    const seconds = unit.startsWith("min") ? n * 60 : n;
    if (!ok.has(seconds) && !ok.has(n)) out.push(`${n} ${unit}`);
  }
  return out;
}

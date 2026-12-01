// RR-427 · CILS content-v1 — marking. Pure: no I/O, no clock, no imports of the pack.
//
// One point per item (Punteggio AlmiItalian). Every rule below is a fact about the ITEM, read
// from the server-loaded pack; the request says only which item and what the learner chose.
//
//   Q  (MC3 / MC4)   one letter, a–c or a–d by the item's own option count.
//   J  (SÌ/NO, V/F)  one of the part's two labels. "SI" is read as "SÌ" (a keyboard without
//                    accents); anything else, including a label from the other pair, is wrong.
//   S  (matching / ricostruzione)  one letter from the part's own list. A letter given to two
//                    or more positions of the same part scores 0 at every one of them: each
//                    fragment has exactly one place, so a repeated letter is never right twice.
//   C  (COMP / TRASF) free text, 1/0 against the item's `accept` list after normOpen().
//
// Malformed input (not a string, empty, too long, a letter out of range) is simply wrong:
// it never throws and never earns a point.

export type RawItem = {
  kind: "Q" | "J" | "S" | "C";
  why: string;
  text: number;
  stem: string;
  options?: string[];
  accept?: string[];
  answer: string;
};
export type RawPart = {
  head: string;
  anweisung: string;
  texts: { id: string; title: string; body: string }[];
  items: RawItem[];
  ads: { id: string; text: string }[];
};

/** Longest free-text answer read. A TRASF sentence is under 200 characters; anything far past
 *  that is not an answer, and is not worth normalising. */
export const MAX_ANSWER_CHARS = 400;

/**
 * Free-text normalisation for COMP and TRASF, exactly the four things RR-427 lists:
 *   case                 → lower case
 *   punctuation          → removed (. , ; : ! ? « » " “ ” ( ) [ ] … and a free-standing dash)
 *   apostrophe style     → ’ ‘ ` ´ ʼ all read as ' ; spaces around an apostrophe are dropped
 *   extra spaces         → trimmed and collapsed
 * Accents are NOT folded: "è" and "e" are different words in Italian, and a gap that asks for
 * the verb must not accept the conjunction.
 */
export function normOpen(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[’‘`´ʼ]/g, "'")
    .replace(/[.,;:!?¡¿«»"“”„()[\]{}…]/g, " ")
    .replace(/(^|\s)[-–—]+(?=\s|$)/g, " ")
    .replace(/\s*'\s*/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const LETTERS = "abcdefghijklmnopqrstuvwxyz";

/** The two labels of a J item's pair, from its own key. */
export function jChoices(answer: string): [string, string] {
  return answer === "V" || answer === "F" ? ["V", "F"] : ["SÌ", "NO"];
}

/** Read a raw answer as a string, or "" if it is not a usable one. */
function asText(v: unknown): string {
  if (typeof v !== "string") return "";
  if (v.length > MAX_ANSWER_CHARS) return "";
  return v;
}

export type Mark = { correct: boolean; given: string; duplicate?: boolean };

/** Mark one item. `dupLetters` = the S letters this part's submission used more than once. */
export function markOne(item: RawItem, raw: unknown, dupLetters: Set<string> = new Set()): Mark {
  const given = asText(raw);
  switch (item.kind) {
    case "Q": {
      const g = given.trim().toLowerCase();
      const n = item.options?.length ?? 0;
      const valid = g.length === 1 && LETTERS.slice(0, n).includes(g);
      return { correct: valid && g === item.answer, given: valid ? g : given.trim() };
    }
    case "J": {
      const g = given.trim().toUpperCase().replace(/^SI$/, "SÌ");
      const valid = jChoices(item.answer).includes(g);
      return { correct: valid && g === item.answer, given: valid ? g : given.trim() };
    }
    case "S": {
      const g = given.trim().toLowerCase();
      if (g && dupLetters.has(g)) return { correct: false, given: g, duplicate: true };
      return { correct: g.length > 0 && g === item.answer, given: g };
    }
    case "C": {
      const g = normOpen(given);
      if (!g) return { correct: false, given: given.trim() };
      const ok = (item.accept ?? []).some((a) => normOpen(a) === g);
      return { correct: ok, given: given.trim() };
    }
  }
}

/**
 * The S letters a submission gives to more than one position of one part. Only letters that
 * exist in the part's own list count — a stray value is already wrong on its own.
 */
export function duplicateLetters(part: RawPart, answers: Record<string, unknown>, idOf: (i: number) => string): Set<string> {
  const seen = new Map<string, number>();
  const valid = new Set(part.ads.map((a) => a.id));
  part.items.forEach((it, i) => {
    if (it.kind !== "S") return;
    const g = asText(answers[idOf(i)]).trim().toLowerCase();
    if (valid.has(g)) seen.set(g, (seen.get(g) ?? 0) + 1);
  });
  return new Set([...seen].filter(([, n]) => n > 1).map(([l]) => l));
}

/** The right answer, written the way a learner reads it. */
export function displayAnswer(item: RawItem, part: RawPart): string {
  switch (item.kind) {
    case "Q": {
      const k = LETTERS.indexOf(item.answer);
      return `${item.answer}) ${item.options?.[k] ?? ""}`.trim();
    }
    case "J":
      return item.answer;
    case "S": {
      const ad = part.ads.find((a) => a.id === item.answer);
      return ad ? `${ad.id}) ${ad.text}` : item.answer;
    }
    case "C":
      return item.answer;
  }
}

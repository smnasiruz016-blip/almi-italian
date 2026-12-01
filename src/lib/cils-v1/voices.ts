// RR-427 · CILS content-v1 — who speaks each Ascolto line, and in which voice. Pure.
//
// Script format (content-v1): a line that starts with an upper-case label and a colon
// ("UOMO:", "SIGNORA BIANCHI:", "GIORNALISTA:") opens a turn; a line with no label continues
// the previous speaker (a monologue in paragraphs). The label itself is NEVER sent to the
// voice: only the words after it are spoken. The script text is not changed in any other way.
//
// Voices: the four free Italian neural voices edge-tts offers (see IT_VOICES in
// src/lib/audio/voices.ts). Inside one script each label keeps one voice; the first speaker of
// a gender takes that gender's first voice and a second speaker of the same gender takes the
// second, so every label in a script has its own voice and UOMO / DONNA sound the same in every
// test.
//
// Gender. Every label is listed below — a label that is not listed throws, so a new speaker
// cannot be voiced by a guess. Named and gendered labels carry their own gender, and each was
// checked against the speaker's own first-person agreement in the pack (e.g. LUCIA "laureata",
// KARIM "arrivato"): no contradiction. Labels that are the same word for a woman or a man
// (GIORNALISTA, VOCE, SPEAKER, AGENTE, CLIENTE, CAPO, AUTISTA) take the gender opposite to
// the other speaker of the script, so the two are easy to tell apart; when the script itself
// says who the speaker is, that wins (EPICENE_PINS).
import { IT_VOICES } from "@/lib/audio/voices";

export type Gender = "F" | "M";
export type Run = { label: string; voice: string; text: string };

export const LABEL_GENDER: Record<string, Gender | "EITHER"> = {
  // women
  DONNA: "F", RAGAZZA: "F", "SIGNORA BIANCHI": "F", "SIGNORA GALLI": "F", "SIGNORA RUSSO": "F",
  COMMESSA: "F", MADRE: "F", SEGRETARIA: "F", IMPIEGATA: "F", DIRETTRICE: "F", CONDUTTRICE: "F",
  DOTTORESSA: "F", RELATRICE: "F", PROFESSORESSA: "F", SOCIOLOGA: "F", NARRATRICE: "F",
  FATIMA: "F", CHIARA: "F", NADIA: "F", IRINA: "F", VALENTINA: "F", SILVIA: "F", LUCIA: "F",
  PRIYA: "F", MARIAM: "F", FEDERICA: "F", GIORGIA: "F", FRANCESCA: "F", ELENA: "F", MARTINA: "F",
  LAURA: "F", SARA: "F",
  // men
  UOMO: "M", RAGAZZO: "M", CAMERIERE: "M", FIGLIO: "M", IMPIEGATO: "M", COMMESSO: "M",
  INFERMIERE: "M", CONDUTTORE: "M", DOTTORE: "M", PROFESSORE: "M", RELATORE: "M",
  AMMINISTRATORE: "M", ASSESSORE: "M", "SIGNOR DIALLO": "M", "SIGNOR VIOLA": "M", "SIGNOR ALI": "M",
  LUCA: "M", SANDRO: "M", HASSAN: "M", BOGDAN: "M", JORGE: "M", AMIR: "M", DAVIDE: "M",
  ROBERTO: "M", KWAME: "M", STEFANO: "M", KARIM: "M", ANDREA: "M", MARCO: "M",
  // the script names them: MEDICO is greeted "dottore"; FABBRI is "Marco Fabbri"
  MEDICO: "M", FABBRI: "M",
  // either: decided per script (see voicePlan)
  GIORNALISTA: "EITHER", VOCE: "EITHER", SPEAKER: "EITHER", AGENTE: "EITHER", CLIENTE: "EITHER",
  CAPO: "EITHER", AUTISTA: "EITHER", GUIDA: "EITHER",
};

/** Where the script itself says who an either-gender speaker is. Matched on the speaker's own
 *  lines, so it is the text that decides, not the label. */
export const EPICENE_PINS: { label: string; when: RegExp; gender: Gender; why: string }[] = [
  { label: "GUIDA", when: /\b(Io sono Chiara|Mi chiamo Paola)\b/, gender: "F", why: "the guide gives her own name" },
  { label: "CLIENTE", when: /\bmio marito\b/, gender: "F", why: "the client speaks of 'mio marito'" },
];

const LABEL_RE = /^([A-ZÀ-Ü][A-ZÀ-Ü .']{1,30}):\s*/;

/** Split a script into turns. The label is removed from the spoken text. */
export function splitTurns(body: string): { label: string; text: string }[] {
  const turns: { label: string; text: string }[] = [];
  for (const line of body.split("\n")) {
    if (!line.trim()) continue;
    const m = line.match(LABEL_RE);
    if (m) turns.push({ label: m[1].trim(), text: line.slice(m[0].length).trim() });
    else if (turns.length) turns[turns.length - 1].text += "\n" + line.trim();
    else throw new Error(`script starts without a speaker label: "${line.slice(0, 40)}"`);
  }
  return turns.filter((t) => t.text.trim());
}

/** Gender for each label of one script. `seed` breaks the tie for a solo either-gender voice. */
export function gendersFor(turns: { label: string; text: string }[], seed: number): Map<string, Gender> {
  const labels = [...new Set(turns.map((t) => t.label))];
  const out = new Map<string, Gender>();
  for (const l of labels) {
    const g = LABEL_GENDER[l];
    if (!g) throw new Error(`unknown speaker label "${l}" — add it to LABEL_GENDER after reading the script`);
    if (g !== "EITHER") out.set(l, g);
  }
  // Pins first, so an either-gender speaker opposite a pinned one sees the pinned gender.
  for (const l of labels) {
    if (out.has(l)) continue;
    const own = turns.filter((t) => t.label === l).map((t) => t.text).join("\n");
    const pin = EPICENE_PINS.find((p) => p.label === l && p.when.test(own));
    if (pin) out.set(l, pin.gender);
  }
  for (const l of labels) {
    if (out.has(l)) continue;
    const others = labels.filter((x) => x !== l).map((x) => out.get(x)).filter(Boolean) as Gender[];
    if (others.length) out.set(l, others.includes("M") && !others.includes("F") ? "F" : "M");
    else out.set(l, seed % 2 === 0 ? "F" : "M");
  }
  return out;
}

/** The full plan for one script: every turn, its label and its voice. */
export function voicePlan(body: string, seed: number): Run[] {
  const turns = splitTurns(body);
  const genders = gendersFor(turns, seed);
  const voiceOf = new Map<string, string>();
  const used = { F: 0, M: 0 };
  for (const t of turns) {
    if (voiceOf.has(t.label)) continue;
    const g = genders.get(t.label)!;
    const pool = g === "F" ? IT_VOICES.FEMALE : IT_VOICES.MALE;
    if (used[g] >= pool.length) throw new Error(`script needs more than ${pool.length} ${g} voices`);
    voiceOf.set(t.label, pool[used[g]++]);
  }
  return turns.map((t) => ({ label: t.label, voice: voiceOf.get(t.label)!, text: t.text }));
}

// RR-490 · the two citizenship-B1 score engines for the pack2026 mocks. PURE: no I/O, no pack.
//
// Each engine works on its OWN published scale and the two are never mixed.
//
//   CILS B1 Cittadinanza (Siena). The scale is the one in Siena's own scoring-criteria PDF for this
//   module (docs/sources/Criteri di valutazione B1 cittadinanza_nuovi.pdf, cils.unistrasi.it
//   articoli/382; also pinned by src/lib/scoring/cils-b1c.ts):
//     Ascolto  prova 1  6 multiple choice × 1    = 6   prova 2  12 true/false × 0.5 = 6   → /12
//     Lettura  prova 1  12 true/false   × 0.5    = 6   prova 2  6 cloze MC     × 1   = 6   → /12
//     Scritta /12 and Orale /12 are examiner-marked (here: the existing AI estimate, labelled).
//   Siena publishes NO pass mark for this module. The 7/12 used below is the product's own
//   practice benchmark (CILS_B1C_FLOOR, derived from standard CILS 11/20) and is always labelled
//   that way. Siena's module page states there is no capitalizzazione: a failed sitting is retaken
//   in full (https://cils.unistrasi.it/1/89/382/Prove_Liv._B1_cittadinanza.htm, read 2026-12-19).
//
//   CELI 2 i Cittadinanza (Perugia, CVCL). From celi-i-b1-criteri-valutazione.pdf (docs/sources/):
//     A  A1 5 × 2 · A2 10 × 1.5 · A3 10 × 1 · A4 5 × 1            = 40
//     B  B1 0–12 · B2 0–15 · B3 0–20 = raw 47, converted to 40     (examiner-marked)
//     C  C1 4 × 2 · C2 4 × 2 · C3 12 × 1 · C4 8 × 1.5              = 40
//     written part (A + B + C) /120, published pass 72
//     oral 4–20 × 2 = 8–40; total 8–160, published pass 92
//   The oral pass mark in that PDF reads "11" on an 8–40 scale, which does not fit the scale, so it
//   is NOT used: the engine never says whether the oral is passed.

import { CILS_B1C_FLOOR, CILS_B1C_SECTION_MAX } from "@/lib/scoring/cils-b1c";

export type P26Exam = "CILS_B1C" | "CELI2I";

/** Points per objective item, by pack part. The keys are the pack's own part names. */
export const ITEM_POINTS: Record<P26Exam, Record<string, number>> = {
  CILS_B1C: { ASC1: 1, ASC2: 0.5, LET1: 0.5, LET2: 1 },
  CELI2I: { A1: 2, A2: 1.5, A3: 1, A4: 1, C1: 2, C2: 2, C3: 1, C4: 1.5 },
};

/** Item counts per part, as published (Siena criteria PDF / CVCL descrizione + criteri PDFs). */
export const PART_COUNTS: Record<P26Exam, Record<string, number>> = {
  CILS_B1C: { ASC1: 6, ASC2: 12, LET1: 12, LET2: 6 },
  CELI2I: { A1: 5, A2: 10, A3: 10, A4: 5, C1: 4, C2: 4, C3: 12, C4: 8 },
};

export const SECTION_MAX = { CILS_B1C: 12, CELI2I_A: 40, CELI2I_C: 40 } as const;

/** Section points from part-level raw counts of right answers. Rounded to 0.5 (no float dust). */
export function sectionPoints(exam: P26Exam, rightByPart: Record<string, number>): { value: number; max: number } {
  let value = 0;
  let max = 0;
  for (const [part, n] of Object.entries(rightByPart)) {
    const w = ITEM_POINTS[exam][part];
    if (w === undefined) throw new Error(`unknown part ${part} for ${exam}`);
    const cap = PART_COUNTS[exam][part];
    value += Math.max(0, Math.min(cap, Math.floor(n))) * w;
    max += cap * w;
  }
  return { value: Math.round(value * 2) / 2, max };
}

/** CELI 2 i part B: raw 0–47 converted to 0–40 (CVCL: "convertire in quarantesimi"). */
export function celiBConverted(raw: number): number {
  const r = Math.max(0, Math.min(47, raw));
  return Math.round((r * 40 / 47) * 10) / 10;
}

// ── the "which part to retake" screen ──────────────────────────────────────

export type Known = number | null; // null = not attempted yet

export type CilsB1cMockInput = { ascolto: Known; lettura: Known; scrittura: Known; parlato: Known };
export type RetakeLine = { part: string; score: string; status: "ok" | "below" | "missing"; note: string };
export type RetakeView = { exam: P26Exam; lines: RetakeLine[]; verdict: string; rule: string; label: string };

export const ESTIMATE_LABEL = "AlmiItalian estimate — not an official result";

export function cilsB1cRetake(i: CilsB1cMockInput): RetakeView {
  const parts: [string, Known, boolean][] = [
    ["Ascolto", i.ascolto, false],
    ["Lettura e riflessione grammaticale", i.lettura, false],
    ["Produzione scritta", i.scrittura, true],
    ["Produzione orale", i.parlato, true],
  ];
  const lines: RetakeLine[] = parts.map(([part, v, est]) => {
    if (v === null) return { part, score: "—", status: "missing", note: "Not attempted yet in this mock." };
    const below = v < CILS_B1C_FLOOR;
    return {
      part,
      score: `${v}/${CILS_B1C_SECTION_MAX}${est ? " (AI estimate)" : ""}`,
      status: below ? "below" : "ok",
      note: below
        ? `Under ${CILS_B1C_FLOOR}/${CILS_B1C_SECTION_MAX}, the AlmiItalian practice benchmark (Siena publishes no pass mark).`
        : `At or over the ${CILS_B1C_FLOOR}/${CILS_B1C_SECTION_MAX} AlmiItalian practice benchmark.`,
    };
  });
  const missing = lines.filter((l) => l.status === "missing").length;
  const below = lines.filter((l) => l.status === "below").map((l) => l.part);
  const verdict = missing === 4
    ? "No section of this mock is done yet."
    : below.length
      ? `Below the benchmark in: ${below.join(", ")}. In the real exam this would mean retaking the WHOLE exam, not only these parts.`
      : missing
        ? `No section below the benchmark so far; ${missing} section(s) still to do.`
        : "Every section is at or over the practice benchmark.";
  return {
    exam: "CILS_B1C",
    lines,
    verdict,
    rule: "Siena's B1 Cittadinanza page: no capitalizzazione at this level — if one skill is not passed, the whole exam is taken again at the next session. So there is no single part to retake: practise the weakest part, then sit everything again.",
    label: ESTIMATE_LABEL,
  };
}

export type Celi2iMockInput = { partA: Known; partBRaw: Known; partC: Known; oral: Known };

export const CELI2I = { writtenMax: 120, writtenPass: 72, oralMin: 8, oralMax: 40, totalMax: 160, totalPass: 92 } as const;

export function celi2iRetake(i: Celi2iMockInput): RetakeView {
  const b = i.partBRaw === null ? null : celiBConverted(i.partBRaw);
  const written = i.partA === null || b === null || i.partC === null ? null : Math.round((i.partA + b + i.partC) * 10) / 10;
  const lines: RetakeLine[] = [
    { part: "Prove A — reading", score: i.partA === null ? "—" : `${i.partA}/40`, status: i.partA === null ? "missing" : "ok", note: "Auto-marked on CVCL's published item weights." },
    { part: "Prove B — writing", score: b === null ? "—" : `${b}/40 (AI estimate)`, status: b === null ? "missing" : "ok", note: "Examiner-marked in the real exam (raw 0–47, converted to 40). AlmiItalian gives AI feedback on each answer, not B points." },
    { part: "Prove C — listening", score: i.partC === null ? "—" : `${i.partC}/40`, status: i.partC === null ? "missing" : "ok", note: "Auto-marked on CVCL's published item weights." },
  ];
  const writtenLine: RetakeLine = written === null
    ? { part: "Written part (A + B + C)", score: "—", status: "missing", note: `Published pass: ${CELI2I.writtenPass}/${CELI2I.writtenMax}. Needs the examiner-marked Prove B, so it is not computed here.` }
    : { part: "Written part (A + B + C)", score: `${written}/${CELI2I.writtenMax}`, status: written >= CELI2I.writtenPass ? "ok" : "below", note: `Published pass: ${CELI2I.writtenPass}/${CELI2I.writtenMax}.` };
  const oralLine: RetakeLine = i.oral === null
    ? { part: "Oral part", score: "—", status: "missing", note: "Examiner-marked 8–40. CVCL's published oral minimum does not fit its own scale, so no oral pass line is shown." }
    : { part: "Oral part", score: `${i.oral}/40 (AI estimate)`, status: "ok", note: "No oral pass line is shown: CVCL's published figure does not fit the 8–40 scale." };
  lines.push(writtenLine, oralLine);
  const total = written !== null && i.oral !== null ? Math.round((written + i.oral) * 10) / 10 : null;
  const verdict = written === null
    ? (i.partA !== null && i.partC !== null ? "Prove A and C are marked. The written part also needs Prove B, which an examiner marks — see the line below." : "Do Fascicolo 1 and Fascicolo 2 of this mock to see where the written part stands.")
    : written < CELI2I.writtenPass
      ? `The written part is under ${CELI2I.writtenPass}/${CELI2I.writtenMax}: that is the part to work on and resit.`
      : total !== null
        ? `Written part at or over ${CELI2I.writtenPass}. Total ${total}/${CELI2I.totalMax} against the published ${CELI2I.totalPass}.`
        : `Written part at or over ${CELI2I.writtenPass}/${CELI2I.writtenMax}. Do the oral to see the total.`;
  return {
    exam: "CELI2I",
    lines,
    verdict,
    rule: "In CELI the written and the oral are separate parts. The CELI regulation lets a candidate keep a passed part for one year and resit only the other; whether that applies inside the CELI i (citizenship) series is not stated on a page we could read — AlmiItalian practice guidance: ask your exam centre.",
    label: ESTIMATE_LABEL,
  };
}

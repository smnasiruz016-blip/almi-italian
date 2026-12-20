"use client";

// RR-490 · the "which part to retake" screen of one citizenship mock. Reads only what THIS browser
// stored after each marked section (p26res:…, written by CilsTestRunner from the server's marking)
// and after an AI estimate (p26ai:…, written by P26Tasks). It computes nothing new: the two pure
// engines in @/lib/pack2026/engines decide, each on its own exam's published scale.

import { useEffect, useState } from "react";
import { cilsB1cRetake, celi2iRetake, CELI2I, type RetakeView } from "@/lib/pack2026/engines";

type Stored = { value: number; max: number } | null;

function read(key: string): Stored {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as { value?: unknown; max?: unknown };
    return typeof v.value === "number" && typeof v.max === "number" ? { value: v.value, max: v.max } : null;
  } catch {
    return null;
  }
}

export function P26RetakeScreen({ exam, examSlug, mock, mockId }: { exam: "CILS_B1C" | "CELI2I"; examSlug: string; mock: number; mockId: string }) {
  const [view, setView] = useState<RetakeView | null>(null);
  const [bNeeded, setBNeeded] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const r = (section: string) => read(`p26res:${examSlug}:${mock}:${section}`);
      if (exam === "CILS_B1C") {
        // Scritta / Orale come from the existing AI estimate on Siena's 12-point criteria, when the
        // learner asked for one; otherwise they stay "not attempted".
        const w = read(`p26ai:${mockId}-W`);
        const s = read(`p26ai:${mockId}-S`);
        setView(cilsB1cRetake({
          ascolto: r("ascolto")?.value ?? null,
          lettura: r("lettura")?.value ?? null,
          // The estimate is already on the 12-point official criteria (a lower bound when a criterion cannot be assessed from a transcript).
          scrittura: w ? w.value : null,
          parlato: s ? s.value : null,
        }));
      } else {
        const a = r("fascicolo-1")?.value ?? null;
        const c = r("fascicolo-2")?.value ?? null;
        setView(celi2iRetake({ partA: a, partBRaw: null, partC: c, oral: null }));
        if (a !== null && c !== null) {
          const need = Math.max(0, CELI2I.writtenPass - a - c);
          setBNeeded(need > 40
            ? `With A ${a}/40 and C ${c}/40, even a full 40/40 in Prove B would not reach ${CELI2I.writtenPass}/${CELI2I.writtenMax}: the written part is the one to rebuild.`
            : `With A ${a}/40 and C ${c}/40, Prove B (writing, examiner-marked) would need at least ${need}/40 for the written part to reach the published ${CELI2I.writtenPass}/${CELI2I.writtenMax}.`);
        }
      }
    }, 0);
    return () => clearTimeout(t);
  }, [exam, examSlug, mock, mockId]);

  if (!view) return null;
  return (
    <div className="mt-4 rounded-xl border border-almi-line bg-almi-bg-peach/20 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-almi-coral-text">Which part to retake · {view.label}</p>
      <table className="mt-2 w-full text-left text-sm">
        <tbody>
          {view.lines.map((l) => (
            <tr key={l.part} className="border-t border-almi-line/60 align-top">
              <td className="py-1.5 pr-2 text-almi-ink">{l.part}</td>
              <td className={`py-1.5 pr-2 font-semibold ${l.status === "below" ? "text-almi-coral-text" : l.status === "ok" ? "text-almi-teal-text" : "text-almi-text-muted"}`}>{l.score}</td>
              <td className="hidden py-1.5 text-xs text-almi-text-muted sm:table-cell">{l.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-sm font-medium text-almi-ink">{view.verdict}</p>
      {bNeeded && <p className="mt-1 text-sm text-almi-text">{bNeeded}</p>}
      <p className="mt-2 text-xs text-almi-text-muted">{view.rule}</p>
      <p className="mt-1 text-xs text-almi-text-muted">Saved in this browser only, from the sections you submitted here.</p>
    </div>
  );
}

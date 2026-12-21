// RR-490 · one citizenship exam's practice mocks (CILS B1 Cittadinanza or CELI 2 i Cittadinanza).
// A LIST: counts, minutes and links only — no item, no key — so it is public, like /practice. The
// mock sections themselves are behind refuseSection().
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { P26_EXAMS, p26ExamBySlug, p26Section, objectiveCount, p26Counts, CILS, CELI } from "@/lib/pack2026/content";
import { P26RetakeScreen } from "@/components/P26RetakeScreen";
import { SIENA_FACTS, SIENA_NOT_PUBLISHED, SIENA_READ_ON_LABEL } from "@/lib/pack2026/siena-facts";
import { canonical } from "@/lib/site";

export function generateStaticParams() {
  return P26_EXAMS.map((e) => ({ exam: e.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ exam: string }> }): Promise<Metadata> {
  const { exam } = await params;
  const e = p26ExamBySlug(exam);
  if (!e) return {};
  return {
    title: `${e.label} — ${e.mocks} timed practice mocks`,
    description: `${e.mocks} original ${e.label} practice mocks in the exam's own shape, timed, marked on the server on the exam's own scale. AlmiItalian estimate, not an official result.`,
    alternates: { canonical: canonical(`/practice/mocks/${e.slug}`) },
  };
}

export default async function Page({ params }: { params: Promise<{ exam: string }> }) {
  const { exam } = await params;
  const e = p26ExamBySlug(exam);
  if (!e) notFound();
  const counts = p26Counts()[e.code === "CILS_B1C" ? "cils" : "celi"];
  const ids = e.code === "CILS_B1C" ? CILS.mocks.map((m) => m.id) : CELI.mocks.map((m) => m.id);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">
        <Link href="/practice" className="hover:underline">Practice</Link> · Citizenship B1 mocks
      </p>
      <h1 className="mt-3 text-3xl font-bold text-almi-ink">{e.label}: {e.mocks} practice mocks</h1>
      {e.code === "CILS_B1C" ? (
        <div className="mt-4 space-y-2 text-sm text-almi-text">
          <p>
            Each mock follows the parts Siena lists in its scoring criteria for this module: Ascolto (6 multiple choice + 12 true/false), Lettura e
            riflessione grammaticale (12 true/false + a 6-gap cloze), one writing task and one speaking task, each timed with Siena&apos;s minutes (30 · 40 · 40 · 10).
            {" "}{counts.items}{" "}auto-marked questions in all, marked on Siena&apos;s published points (multiple choice 1, true/false 0.5: 12 per skill).
          </p>
          <p className="rounded-lg border border-almi-line bg-almi-bg-peach/30 p-3 text-xs">
            <strong>What is ours, not Siena&apos;s:</strong> Siena publishes no pass mark for B1 Cittadinanza, so the 7/12 line on the results screen is the{" "}
            AlmiItalian practice benchmark. Siena&apos;s sample oral is a 1-minute presentation, then a 2–3-minute conversation on a topic you pick; our
            speaking tasks (a short talk, then 3 questions) and the preparation timers are AlmiItalian practice guidance shaped after it.
            Every score here is an AlmiItalian estimate, never an official result.
          </p>
          <details className="rounded-lg border border-almi-line p-3 text-xs" data-siena-facts>
            <summary className="cursor-pointer font-semibold text-almi-ink">What Siena itself publishes for this module (pages read {SIENA_READ_ON_LABEL})</summary>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              {SIENA_FACTS.map((f) => (
                <li key={f.id}>
                  {f.fact} <span className="text-almi-text-muted">Source: <a href={f.url} className="underline" rel="noopener">{f.source}</a>, read {SIENA_READ_ON_LABEL}.</span>
                </li>
              ))}
            </ul>
            <p className="mt-2">Not published by Siena on any page we read that day: {SIENA_NOT_PUBLISHED.join("; ")}.</p>
          </details>
        </div>
      ) : (
        <div className="mt-4 space-y-2 text-sm text-almi-text">
          <p>
            Each mock follows CVCL&apos;s description of CELI 2 i Cittadinanza: Fascicolo 1 (Prove A reading, 30 items, and Prove B writing, 3 tasks) in 2 hours;
            Fascicolo 2 (Prove C listening, 28 items, including 12 sound-discrimination items) in 20 minutes; a 5-part oral of 10–12 minutes.
            {" "}{counts.items}{" "}auto-marked questions in all, marked on CVCL&apos;s published weights (A /40, C /40).
          </p>
          <p className="rounded-lg border border-almi-line bg-almi-bg-peach/30 p-3 text-xs">
            <strong>What is ours, not Perugia&apos;s:</strong> Prove B and the oral are marked by examiners; here you get AI feedback, not points. CVCL&apos;s printed{" "}
            oral minimum does not fit its own 8–40 scale, so no oral pass line is shown. The preparation timers are AlmiItalian practice guidance.
            Every score here is an AlmiItalian estimate, never an official result.
          </p>
        </div>
      )}

      <div className="mt-8 space-y-4">
        {Array.from({ length: e.mocks }, (_, i) => i + 1).map((n) => (
          <div key={n} className="rounded-2xl border border-almi-line bg-almi-paper p-5">
            <h2 className="font-semibold text-almi-ink">Practice mock {n}</h2>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {e.sections.map((s) => {
                const sec = s.kind === "objective" ? p26Section(e.slug, n, s.slug) : null;
                const q = sec ? objectiveCount(sec) : 0;
                return (
                  <Link key={s.slug} href={`/practice/mocks/${e.slug}/${n}/${s.slug}`} className="rounded-full bg-almi-coral px-4 py-1.5 font-medium text-almi-ink hover:bg-almi-coral-deep">
                    {s.label.replace(/ — .*/, "")} · {q ? `${q} q · ` : ""}{s.minutesNote ?? `${s.minutes} min`}
                  </Link>
                );
              })}
            </div>
            <P26RetakeScreen exam={e.code} examSlug={e.slug} mock={n} mockId={ids[n - 1]} />
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-2xl border border-almi-line bg-almi-paper p-5">
        <h2 className="font-semibold text-almi-ink">More writing and speaking practice</h2>
        <p className="mt-1 text-sm text-almi-text">
          {counts.writing} writing and {counts.speaking} speaking tasks for {e.label} in all (mocks + extra bank), each with two model answers after your
          attempt. Same labels as the mocks: AlmiItalian practice guidance.
        </p>
        <Link href={`/practice/mocks/${e.slug}/extra`} className="mt-3 inline-flex rounded-full bg-almi-coral px-4 py-1.5 text-sm font-medium text-almi-ink hover:bg-almi-coral-deep">
          Open the extra tasks
        </Link>
      </div>

      <p className="mt-8 text-sm text-almi-text-muted">
        Original AlmiItalian practice material, not official papers; not affiliated with Siena or Perugia. Native-speaker review of this material is still pending.{" "}
        <Link href="/citizenship-b1" className="text-almi-link underline">The citizenship B1 rule, from the Ministry&apos;s own pages</Link>
      </p>
    </main>
  );
}

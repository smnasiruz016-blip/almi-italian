// RR-427 · one CILS level: its 5 practice tests and, where the pack has one, its writing /
// speaking models. A LIST: counts, minutes and links only — no item, no key — so it is public,
// like /practice. The tests themselves are behind refuseSection().
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LEVELS, levelBySlug, levelOverview, SCORE_LABEL } from "@/lib/cils-v1/content";
import { canonical } from "@/lib/site";
import { CilsResumeBar } from "@/components/CilsResumeBar";

export function generateStaticParams() {
  return LEVELS.map((l) => ({ level: l.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ level: string }> }): Promise<Metadata> {
  const { level } = await params;
  const lv = levelBySlug(level);
  if (!lv) return {};
  return {
    title: `${lv.label} — 5 practice tests`,
    description: `Five original ${lv.label} practice tests with timed Ascolto, Lettura and Analisi sections, marked on the server. Practice score only, not an official CILS result.`,
    alternates: { canonical: canonical(`/practice/tests/${lv.slug}`) },
  };
}

export default async function Page({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  const lv = levelBySlug(level);
  const ov = lv && levelOverview(lv.code);
  if (!lv || !ov) notFound();

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">Practice · {lv.label}</p>
      <h1 className="mt-3 text-3xl font-bold text-almi-ink">{lv.label}: 5 practice tests</h1>
      <p className="mt-4 text-almi-text">
        {/* RR-460: the tests hold the listening, reading and structures sections only, so they are not called "full". */}
        Each test has the {ov.tests[0].sections.map((s) => s.label).join(", ")} sections of the real paper, with its parts, each timed with the minutes of the real paper. Produzione scritta and orale are not part of these tests. {ov.total} questions in all, marked on the server.
        The score is the {SCORE_LABEL} (1 point per right answer). It is not an official CILS score: only the Università per Stranieri di Siena awards one.
        These are original AlmiItalian tests, not official papers.
      </p>

      <div className="mt-8 space-y-4">
        {ov.tests.map((t) => (
          <div key={t.n} className="rounded-2xl border border-almi-line bg-almi-paper p-5">
            <h2 className="font-semibold text-almi-ink">Prova di pratica {t.n}</h2>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {t.sections.map((s) => (
                <Link
                  key={s.slug}
                  href={`/practice/tests/${lv.slug}/${t.n}/${s.slug}`}
                  className="rounded-full bg-almi-coral px-4 py-1.5 font-medium text-almi-ink hover:bg-almi-coral-deep"
                >
                  {s.label} · {s.items} q · {s.minutes} min
                </Link>
              ))}
            </div>
            <CilsResumeBar levelSlug={lv.slug} test={t.n} sections={t.sections.map((s) => ({ slug: s.slug, label: s.label }))} />
          </div>
        ))}
      </div>

      {ov.pack && (
        <div className="mt-8 rounded-2xl border border-almi-line bg-almi-paper p-5">
          <h2 className="font-semibold text-almi-ink">Produzione scritta e orale</h2>
          <p className="mt-1 text-sm text-almi-text">
            {ov.pack.writing} writing and {ov.pack.speaking} speaking tasks. Do the task first; the model answer and notes appear after your attempt. Not scored.
          </p>
          <Link href={`/practice/tests/${lv.slug}/produzione`} className="mt-3 inline-flex rounded-full bg-almi-coral px-4 py-1.5 text-sm font-medium text-almi-ink hover:bg-almi-coral-deep">
            Open the tasks
          </Link>
        </div>
      )}

      <p className="mt-8 text-sm text-almi-text-muted">
        <Link href="/practice" className="text-almi-link underline">All exams and levels</Link>
      </p>
    </main>
  );
}

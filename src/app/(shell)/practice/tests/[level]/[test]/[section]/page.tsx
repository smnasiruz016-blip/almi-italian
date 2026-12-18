// RR-427 · one timed section of a CILS content-v1 practice test.
// The served section carries no key (see servedSection in @/lib/cils-v1/content); marking is
// /api/it/cils-v1/submit. Both ask refuseSection() — the same door as the section bank.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { refuseSection } from "@/lib/section-access";
import { LEVELS, SECTIONS, levelBySlug, levelOverview, sectionBySlug, servedSection } from "@/lib/cils-v1/content";
import { CilsTestRunner } from "@/components/CilsTestRunner";
import { CilsRefusal } from "@/components/CilsRefusal";
import { FreeTimeBanner } from "@/components/FreeTimeBanner";
import { canonical } from "@/lib/site";

export function generateStaticParams() {
  return LEVELS.flatMap((l) =>
    (levelOverview(l.code)?.tests ?? []).flatMap((t) => t.sections.map((s) => ({ level: l.slug, test: String(t.n), section: s.slug }))),
  );
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ level: string; test: string; section: string }> }): Promise<Metadata> {
  const { level, test, section } = await params;
  const lv = levelBySlug(level);
  const sm = sectionBySlug(section);
  if (!lv || !sm) return {};
  return {
    title: `${lv.label} — Prova di pratica ${test} — ${sm.label}`,
    description: `${lv.label} practice test ${test}, ${sm.label}: timed, marked on the server. Practice score only, not an official CILS result.`,
    alternates: { canonical: canonical(`/practice/tests/${level}/${test}/${section}`) },
  };
}

export default async function Page({ params }: { params: Promise<{ level: string; test: string; section: string }> }) {
  const { level, test, section } = await params;
  const lv = levelBySlug(level);
  const n = Number(test);
  if (!lv || !Number.isInteger(n) || !SECTIONS.some((s) => s.slug === section)) notFound();

  const user = await getCurrentUser();
  const refusal = refuseSection(user);
  const served = refusal ? null : servedSection(level, n, section);
  if (!refusal && !served) notFound();
  const sm = sectionBySlug(section)!;
  // RR-460: when a section ends (submitted, or time up), the test moves on to its next section.
  const order = levelOverview(lv.code)?.tests.find((t) => t.n === n)?.sections ?? [];
  const after = order[order.findIndex((s) => s.slug === section) + 1];
  const next = after
    ? { href: `/practice/tests/${lv.slug}/${n}/${after.slug}`, label: `Next section: ${after.label}` }
    : { href: `/practice/tests/${lv.slug}`, label: `Back to the ${lv.label} tests` };

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">
        <Link href={`/practice/tests/${lv.slug}`} className="hover:underline">{lv.label}</Link> · Prova di pratica {n}
      </p>
      <h1 className="mt-3 text-3xl font-bold text-almi-ink">{sm.label}</h1>
      <p className="mt-3 text-sm text-almi-text">
        Original AlmiItalian practice test, not an official paper. The score is a practice score, not an official CILS result.
      </p>
      {refusal ? (
        <CilsRefusal refusal={refusal} user={user} />
      ) : (
        <div className="mt-6 space-y-4">
          {user && <FreeTimeBanner user={user} />}
          <CilsTestRunner section={served!} next={next} />
        </div>
      )}
    </main>
  );
}

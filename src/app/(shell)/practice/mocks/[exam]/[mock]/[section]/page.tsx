// RR-490 · one section of a citizenship practice mock. Objective sections (and the timed writing
// sections) run in CilsTestRunner and are marked by /api/it/p26/submit; speaking sections list the
// oral tasks. Both ask refuseSection() — the same door as every practice section.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { refuseSection } from "@/lib/section-access";
import { P26_EXAMS, p26ExamBySlug, servedP26Section, servedSpeaking } from "@/lib/pack2026/content";
import { CilsTestRunner } from "@/components/CilsTestRunner";
import { CilsRefusal } from "@/components/CilsRefusal";
import { FreeTimeBanner } from "@/components/FreeTimeBanner";
import { P26SpeakingTask } from "@/components/P26Tasks";
import { canonical } from "@/lib/site";

export function generateStaticParams() {
  return P26_EXAMS.flatMap((e) =>
    Array.from({ length: e.mocks }, (_, i) => i + 1).flatMap((n) => e.sections.map((s) => ({ exam: e.slug, mock: String(n), section: s.slug }))),
  );
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ exam: string; mock: string; section: string }> }): Promise<Metadata> {
  const { exam, mock, section } = await params;
  const e = p26ExamBySlug(exam);
  const s = e?.sections.find((x) => x.slug === section);
  if (!e || !s) return {};
  return {
    title: `${e.label} — practice mock ${mock} — ${s.label.replace(/ — .*/, "")}`,
    description: `${e.label} practice mock ${mock}, ${s.label}: timed, marked on the server. AlmiItalian estimate, not an official result.`,
    alternates: { canonical: canonical(`/practice/mocks/${exam}/${mock}/${section}`) },
  };
}

export default async function Page({ params }: { params: Promise<{ exam: string; mock: string; section: string }> }) {
  const { exam, mock, section } = await params;
  const e = p26ExamBySlug(exam);
  const n = Number(mock);
  const meta = e?.sections.find((s) => s.slug === section);
  if (!e || !meta || !Number.isInteger(n) || n < 1 || n > e.mocks) notFound();

  const user = await getCurrentUser();
  const refusal = refuseSection(user);
  const order = e.sections;
  const after = order[order.findIndex((s) => s.slug === section) + 1];
  const next = after
    ? { href: `/practice/mocks/${e.slug}/${n}/${after.slug}`, label: `Next: ${after.label.replace(/ — .*/, "")}` }
    : { href: `/practice/mocks/${e.slug}`, label: "Back to the mocks and the results screen" };

  const served = !refusal && meta.kind === "objective" ? servedP26Section(e.slug, n, section) : null;
  const speaking = !refusal && meta.kind === "speaking" ? servedSpeaking(e.slug, n) : null;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">
        <Link href={`/practice/mocks/${e.slug}`} className="hover:underline">{e.label}</Link> · Practice mock {n}
      </p>
      <h1 className="mt-3 text-3xl font-bold text-almi-ink">{meta.label}</h1>
      <p className="mt-3 text-sm text-almi-text">
        Original AlmiItalian practice mock, not an official paper. Any score is an AlmiItalian estimate, not an official {e.code === "CILS_B1C" ? "CILS" : "CELI"} result.
      </p>
      {refusal ? (
        <CilsRefusal refusal={refusal} user={user} />
      ) : meta.kind === "objective" ? (
        <div className="mt-6 space-y-4">
          {user && <FreeTimeBanner user={user} />}
          <CilsTestRunner section={served!} next={next} />
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {user && <FreeTimeBanner user={user} />}
          <p className="text-sm text-almi-text">
            {e.code === "CILS_B1C"
              ? "In Siena's sample oral you give a short personal presentation (about 1 minute), then talk with the examiner for 2–3 minutes on a topic you choose. Practice format here (AlmiItalian practice guidance, shaped after it): talk about the topic for 2–3 minutes, then answer the examiner's 3 questions."
              : "The CELI 2 i oral has 5 parts (CVCL): presentation, image description, intercultural comparison, civic topics, role-play. About 10–12 minutes in all."}
          </p>
          {speaking!.map((t) => <P26SpeakingTask key={t.id} {...t} />)}
          <Link href={next.href} className="inline-flex rounded-full bg-almi-coral px-5 py-2 text-sm font-semibold text-almi-ink hover:bg-almi-coral-deep">{next.label}</Link>
        </div>
      )}
    </main>
  );
}

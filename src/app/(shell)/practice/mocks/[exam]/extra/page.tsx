// RR-490 · the writing and speaking extension bank (ITALIAN_pack_WS_EXT.json) for one citizenship
// exam: extra stand-alone tasks, not full mocks. Prompts only; models after the attempt.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { refuseSection } from "@/lib/section-access";
import { P26_EXAMS, p26ExamBySlug, servedExtra } from "@/lib/pack2026/content";
import { CilsRefusal } from "@/components/CilsRefusal";
import { P26SpeakingTask, P26WritingTask } from "@/components/P26Tasks";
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
    title: `${e.label} — extra writing and speaking practice`,
    description: `Extra ${e.label} writing and speaking tasks with a live word counter, recording, optional AI feedback and model answers after your attempt.`,
    alternates: { canonical: canonical(`/practice/mocks/${e.slug}/extra`) },
  };
}

export default async function Page({ params }: { params: Promise<{ exam: string }> }) {
  const { exam } = await params;
  const e = p26ExamBySlug(exam);
  if (!e) notFound();
  const user = await getCurrentUser();
  const refusal = refuseSection(user);
  const extra = refusal ? null : servedExtra(e.slug);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">
        <Link href={`/practice/mocks/${e.slug}`} className="hover:underline">{e.label}</Link> · Extra practice
      </p>
      <h1 className="mt-3 text-3xl font-bold text-almi-ink">More writing and speaking</h1>
      <p className="mt-3 text-sm text-almi-text">
        Extra tasks in the shape of the {e.label} writing and speaking parts — AlmiItalian practice guidance, not full mocks. Write or speak first; the
        two model answers (just pass and strong) and their notes come after your attempt. Any feedback is an AlmiItalian estimate, never a mark.
      </p>
      {refusal ? (
        <CilsRefusal refusal={refusal} user={user} />
      ) : (
        <div className="mt-6 space-y-8">
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-almi-ink">Writing</h2>
            {extra!.writing.map((w) => (
              <P26WritingTask key={w.id} id={w.id} title={w.group} prompt={w.prompt} context={w.context} range={w.items ? [w.range[0] * w.items.length, w.range[1] * w.items.length] : w.range} questions={w.items} />
            ))}
          </section>
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-almi-ink">Speaking</h2>
            {extra!.speaking.map((s) => <P26SpeakingTask key={s.id} {...s} />)}
          </section>
        </div>
      )}
    </main>
  );
}

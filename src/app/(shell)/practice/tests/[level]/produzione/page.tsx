// RR-427 · the writing and speaking models of a CILS content-v1 level (A1, A2, A2 Integrazione,
// TRE-C1, QUATTRO-C2). Prompts only on the page; the models come after the attempt from
// /api/it/cils-v1/model. Both ask refuseSection().
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { refuseSection } from "@/lib/section-access";
import { LEVELS, levelBySlug, levelOverview, servedPack } from "@/lib/cils-v1/content";
import { CilsPackTask } from "@/components/CilsPackTask";
import { CilsRefusal } from "@/components/CilsRefusal";
import { canonical } from "@/lib/site";

export function generateStaticParams() {
  return LEVELS.filter((l) => levelOverview(l.code)?.pack).map((l) => ({ level: l.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ level: string }> }): Promise<Metadata> {
  const { level } = await params;
  const lv = levelBySlug(level);
  if (!lv) return {};
  return {
    title: `${lv.label} — writing and speaking models`,
    description: `${lv.label} writing and speaking tasks with model answers shown after your attempt. Not scored.`,
    alternates: { canonical: canonical(`/practice/tests/${level}/produzione`) },
  };
}

export default async function Page({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  const lv = levelBySlug(level);
  if (!lv || !levelOverview(lv.code)?.pack) notFound();

  const user = await getCurrentUser();
  const refusal = refuseSection(user);
  const tasks = refusal ? null : servedPack(level);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">
        <Link href={`/practice/tests/${lv.slug}`} className="hover:underline">{lv.label}</Link> · Produzione scritta e orale
      </p>
      <h1 className="mt-3 text-3xl font-bold text-almi-ink">Writing and speaking</h1>
      <p className="mt-3 text-sm text-almi-text">
        Read the task, write or say your answer, then open the model answer and the notes. These tasks are not scored.
      </p>
      {refusal ? (
        <CilsRefusal refusal={refusal} user={user} />
      ) : (
        <div className="mt-6 space-y-8">
          {(["writing", "speaking"] as const).map((skill) => (
            <section key={skill} className="space-y-4">
              <h2 className="text-xl font-semibold text-almi-ink">{skill === "writing" ? "Produzione scritta" : "Produzione orale"}</h2>
              {tasks!.filter((t) => t.skill === skill).map((t) => (
                <CilsPackTask key={`${skill}-${t.n}`} levelSlug={lv.slug} skill={skill} n={t.n} task={t.task} words={t.words} prompt={t.prompt} />
              ))}
            </section>
          ))}
        </div>
      )}
    </main>
  );
}

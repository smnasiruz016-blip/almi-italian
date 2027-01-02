import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getAccessLevel } from "@/lib/access";
import { FreeTimeBanner } from "@/components/FreeTimeBanner";
import { isTasteActive } from "@/lib/taste";
import { TRACKS, sectionCount } from "@/lib/practice";
import { canonical } from "@/lib/site";
import { LEVELS, levelOverview, SCORE_LABEL } from "@/lib/cils-v1/content";
import { p26Counts } from "@/lib/pack2026/content";
import { CourseLink } from "@/components/CourseLink";

export const metadata: Metadata = {
  title: "Practice — AlmiItalian",
  description: "Practise CILS and CELI, each on its own real scale, with instant auto-marking and an honest, engine-scaled read-out. CILS B1 Cittadinanza, CILS standard, and CELI.",
  alternates: { canonical: canonical("/practice") },
};

export default async function Page() {
  const user = await getCurrentUser();
  const p26 = p26Counts();
  // The founder gate that used to sit here (`if (user && !hasPaidAccess(user))
  // redirect("/account")`) is GONE: it sent every signed-in non-subscriber away from the
  // picker, which is what made the free tier described in lib/access.ts unreachable. The
  // per-section gate in practice/[track]/[section] is the real one; this page only lists.
  // Two states now, not four: the 3-day grant was withdrawn on 2026-08-31, so a signed-in
  // learner is either PAID or not. Anonymous visitors get no banner — the picker is public
  // and a paywall notice on a page that only lists is noise.
  const level = getAccessLevel(user);

  // RR-397: a signed-in learner who has not paid sees the free-48-hours banner (hours left, or "Your free 48 hours are over"
  // with "Unlock for $15/month") under this line.
  const banner = !user
    ? null
    : level === "PAID"
      ? "AlmiItalian Pro active — every section open."
      : // RR-495: "try free for 48 hours" only while this learner's free 48 hours are running; after them (or after any subscription) it is untrue
        isTasteActive(user)
        ? "Practice is part of Pro, and your free 48 hours are running: every section is open, no card. Then $15/month. Cancel anytime. The study guides in /learn stay free."
        : "Practice is part of Pro: $15/month. Cancel anytime. The study guides in /learn stay free.";

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">Practice</p>
      <h1 className="mt-3 text-3xl font-bold text-almi-ink">Choose your Italian exam</h1>
      <p className="mt-4 text-almi-text">
        CILS and CELI are scored differently, so we keep them apart — pick the exam you&apos;re actually sitting. Ascolto,
        Lettura and Analisi are auto-marked on each engine&apos;s own scale. Produzione scritta and orale give you the task
        and the criteria that exam publishes to work against — they are not auto-marked; optional AI feedback is an estimate.
      </p>
      <div className="mt-5">
        <CourseLink />
      </div>
      {banner && <p className="mt-4 rounded-xl border border-almi-line bg-almi-bg-peach/40 px-4 py-2 text-sm text-almi-text">{banner}</p>}
      {user && level !== "PAID" && <div className="mt-3"><FreeTimeBanner user={user} /></div>}

      <div className="mt-8 space-y-4">
        {TRACKS.map((t) => (
          <div key={t.slug} className={`rounded-2xl border bg-almi-paper p-5 ${t.flag ? "border-2 border-almi-coral" : "border-almi-line"}`}>
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="font-semibold text-almi-ink">{t.label}</h2>
              <span className="text-xs font-medium uppercase tracking-wide text-almi-text-muted">{t.family}</span>
            </div>
            <p className="mt-1 text-sm text-almi-text">{t.tagline}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {t.sections.map((s) => {
                const n = sectionCount(t, s);
                return (
                  <Link
                    key={s.slug}
                    href={`/practice/${t.slug}/${s.slug}`}
                    className="rounded-full bg-almi-coral px-4 py-1.5 font-medium text-almi-ink hover:bg-almi-coral-deep"
                  >
                    {s.label.replace(/\s*\(.*$/, "").replace(/\s*—.*$/, "")} · {n}{s.kind === "estimate" ? " est." : ""}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* RR-490: full citizenship B1 mocks (src/lib/pack2026). Counts come from the same bundle the mocks are served from. */}
      <div className="mt-10 rounded-2xl border-2 border-almi-coral bg-almi-paper p-5">
        <h2 className="text-xl font-semibold text-almi-ink">Citizenship B1: full timed mocks</h2>
        <p className="mt-2 text-sm text-almi-text">
          Original mocks in each exam&apos;s own shape, every section timed, scored on that exam&apos;s own scale as an estimate, with a &ldquo;which part to work on&rdquo; screen.{" "}
          <Link href="/citizenship-b1" className="text-almi-link underline">What the Ministry asks for</Link>
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Link href="/practice/mocks/cils-b1-cittadinanza" className="rounded-xl border border-almi-line p-4 hover:border-almi-coral">
            <span className="font-semibold text-almi-ink">CILS B1 Cittadinanza</span>
            <span className="mt-1 block text-sm text-almi-text">{p26.cils.mocks} mocks · {p26.cils.items} auto-marked questions · {p26.cils.writing} writing + {p26.cils.speaking} speaking tasks</span>
          </Link>
          <Link href="/practice/mocks/celi-2-i-cittadinanza" className="rounded-xl border border-almi-line p-4 hover:border-almi-coral">
            <span className="font-semibold text-almi-ink">CELI 2 i Cittadinanza</span>
            <span className="mt-1 block text-sm text-almi-text">{p26.celi.mocks} mocks · {p26.celi.items} auto-marked questions · {p26.celi.writing} writing + {p26.celi.speaking} speaking tasks</span>
          </Link>
        </div>
      </div>

      {/* RR-427 / RR-460: CILS practice tests (listening, reading, structures), 5 per level (src/lib/cils-v1). A list of levels and counts only. */}
      <div className="mt-10">
        <h2 className="text-xl font-semibold text-almi-ink">CILS practice tests</h2>
        <p className="mt-2 text-sm text-almi-text">
          Five timed practice tests per level: the Ascolto, Lettura and (where the level has it) Analisi sections of the real paper, with its parts. Scored as {SCORE_LABEL}, never as an official CILS result.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {LEVELS.map((l) => (
            <Link
              key={l.slug}
              href={`/practice/tests/${l.slug}`}
              className="rounded-2xl border border-almi-line bg-almi-paper p-4 hover:border-almi-coral"
            >
              <span className="font-semibold text-almi-ink">{l.label}</span>
              <span className="mt-1 block text-sm text-almi-text">5 tests · {levelOverview(l.code)?.total ?? 0} questions</span>
            </Link>
          ))}
        </div>
      </div>

      <p className="mt-8 text-sm text-almi-text-muted">
        New here? Not sure which exam or level you need? Remember: the long-term permit is A2, citizenship is B1 —{" "}
        {/* Was /guides/a2-or-b1. The 301 sends that URL to /learn/a2-or-b1, which does not
            exist until the content drop lands — so this internal link points at the HUB, which
            always resolves, rather than shipping a known 404 into the picker. The content-drop
            PR should restore the deep link once the article is there. */}
        <Link href="/learn" className="text-almi-link underline">read the honest guide</Link>.
      </p>
    </main>
  );
}

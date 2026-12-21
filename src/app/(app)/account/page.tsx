import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { hasPaidAccess, isBillingEnabled, isOwner } from "@/lib/access";
import { BillingButtons } from "@/components/BillingButtons";
import { FreeTimeBanner } from "@/components/FreeTimeBanner";
import { isTasteActive } from "@/lib/taste";
import { ReviewCard } from "@/components/reviews/ReviewCard";
import { ProgressSection } from "@/components/ProgressSection";
import { recentAttempts } from "@/lib/progress";
import { recentSections } from "@/lib/practice-log";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  // Both lists are scoped to this user in the query. Fetched together rather than in sequence:
  // the page already waits on the session, and two short indexed reads should not stack.
  const [scritta, orale, sections] = await Promise.all([
    recentAttempts(user.id, "SCRITTA"),
    recentAttempts(user.id, "ORALE"),
    // RR-460: marked Ascolto / Lettura / Analisi sections are stored now (@/lib/practice-log).
    recentSections(user.id),
  ]);
  const paid = hasPaidAccess(user);
  const billingOn = isBillingEnabled();

  const planLabel = isOwner(user.email)
    ? "Owner — full access"
    : paid
      ? `Active (${user.subscriptionStatus ?? "trialing"})`
      : "Free";

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <p className="text-xs font-semibold uppercase tracking-widest text-almi-coral-text">Account</p>
      <h1 className="mt-3 text-3xl font-bold text-almi-ink">{user.name ?? user.email}</h1>
      <p className="mt-1 text-sm text-almi-text-muted">{user.email}</p>

      {sp.welcome && !paid && isTasteActive(user) && (
        <div className="mt-6 rounded-2xl border border-almi-coral/30 bg-almi-coral/10 p-4">
          <p className="text-sm text-almi-ink">
            Welcome — your account is ready. Your free 48 hours have started, no card: every practice section is open.
          </p>
        </div>
      )}

      <div className="mt-8 rounded-2xl border border-almi-line bg-almi-paper p-6">
        <p className="text-almi-text">Plan: <strong className="text-almi-ink">{planLabel}</strong></p>
        {!paid && (
          <>
            {/* RR-495: the 48-hours offer only while this learner's free 48 hours are running (never after them, never after a subscription) */}
            <p className="mt-2 text-sm text-almi-text-muted">
              {isTasteActive(user)
                ? "Practice is part of Pro. Your free 48 hours are running, no card, with every section open and 1 AI-assessed Produzione scritta and orale. Then $12/month. Cancel anytime. The study guides in /learn are free without an account."
                : "Practice is part of Pro: $12/month. Cancel anytime. The study guides in /learn are free without an account."}
            </p>
            {/* RR-397: hours left in the free 48 hours, or "Your free 48 hours are over" + "Unlock for $12/month" */}
            <div className="mt-3"><FreeTimeBanner user={user} /></div>
          </>
        )}
        {isOwner(user.email) ? (
          <p className="mt-2 text-sm text-almi-text-muted">Owner access — practice is open.</p>
        ) : !billingOn ? (
          <p className="mt-3 text-sm text-almi-text-muted">Checkout opens shortly — hang tight.</p>
        ) : (
          <BillingButtons hasSubscription={Boolean(user.stripeSubscriptionId)} />
        )}
      </div>

      <ProgressSection
        title="Produzione scritta"
        practiseHref="/practice"
        practiseLabel="Esercitati nello scritto"
        emptyLine="Nessuna prova valutata per ora. Quando completi una Produzione scritta, la stima compare qui."
        attempts={scritta}
      />

      <ProgressSection
        title="Produzione orale"
        practiseHref="/practice"
        practiseLabel="Esercitati nel parlato"
        emptyLine="Nessuna prova valutata per ora. Quando registri una Produzione orale, la stima compare qui."
        attempts={orale}
      />

      <section className="mt-8 rounded-2xl border border-almi-line bg-almi-paper p-6">
        <h2 className="text-lg font-semibold text-almi-ink">Ascolto, Lettura e Analisi</h2>
        {sections.length === 0 ? (
          <p className="mt-2 text-sm text-almi-text-muted">
            Nessuna sezione corretta per ora. Quando invii una sezione di Ascolto, Lettura o Analisi, il punteggio compare qui.
          </p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm text-almi-text">
            {sections.map((s) => (
              <li key={s.id} className="flex flex-wrap justify-between gap-2">
                <span>
                  {s.exam === "CILS_B1C" ? "CILS B1 Cittadinanza" : s.exam === "CELI" ? `CELI ${s.level}` : `CILS ${s.level}`}
                  {s.test !== null ? ` · Prova ${s.test}` : ""} · {s.section.charAt(0) + s.section.slice(1).toLowerCase()}
                </span>
                <span className="text-almi-ink">
                  {s.score !== null && s.total !== null ? `${s.score} / ${s.total}` : "—"}{" "}
                  <span className="text-almi-text-muted">· {s.createdAt.toISOString().slice(0, 10)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-almi-text-muted">Punteggio AlmiItalian: practice scores, never an official CILS or CELI result.</p>
      </section>
      <div className="mt-8">
        <ReviewCard />
      </div>

      <div className="mt-6 flex items-center gap-4 text-sm">
        <form action="/api/auth/logout" method="post">
          <button type="submit" className="text-almi-text-muted hover:text-almi-coral-text">Log out</button>
        </form>
      </div>
    </main>
  );
}

// RR-427 · what a CILS content-v1 page shows instead of the test when refuseSection() says no.
// The same three reasons, in the same order and with the same doors, as
// src/app/(shell)/practice/[track]/[section]/page.tsx.
import Link from "next/link";
import type { RefusalReason } from "@/lib/section-access";
import { isBillingEnabled } from "@/lib/access";
import { PracticeGate } from "@/components/PracticeGate";
import { EmailVerifyBanner } from "@/components/EmailVerifyBanner";
import { isTasteOver } from "@/lib/taste";
import { TASTE_OVER_TITLE } from "@/lib/offer";
import type { getCurrentUser } from "@/lib/auth";

type User = Awaited<ReturnType<typeof getCurrentUser>>;

export function CilsRefusal({ refusal, user }: { refusal: RefusalReason; user: User }) {
  if (refusal === "SIGN_IN") {
    return (
      <div className="mt-8 rounded-2xl border border-almi-line bg-almi-paper p-6">
        <h2 className="text-lg font-semibold text-almi-ink">Sign in to practise</h2>
        <p className="mt-2 text-sm text-almi-text">
          Practice is part of AlmiItalian Pro. Try free for 48 hours, no card. Then $12/month, cancel anytime.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/signup" className="inline-flex rounded-full bg-almi-coral px-6 py-2.5 font-semibold text-almi-ink hover:bg-almi-coral-deep">Create an account</Link>
          <Link href="/login" className="inline-flex rounded-full border border-almi-line px-6 py-2.5 font-medium text-almi-ink hover:border-almi-coral">Log in</Link>
        </div>
      </div>
    );
  }
  if (refusal === "VERIFY_EMAIL") return <div className="mt-8"><EmailVerifyBanner email={user!.email} /></div>;
  return <PracticeGate billingLive={isBillingEnabled()} title={user && isTasteOver(user) ? TASTE_OVER_TITLE : undefined} />;
}

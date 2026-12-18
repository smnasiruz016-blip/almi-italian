"use client";

// RR-460 · an unfinished practice test (mock) offers "Resume mock" and "Start a new mock".
//
// A section is unfinished while its clock is stored in localStorage (@/lib/cils-v1/clock):
// CilsTestRunner removes the entry once the section is marked. Nothing renders until the browser
// has been read, and nothing renders for a test with no unfinished section.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RESUME_MOCK, START_NEW_MOCK, parseStored, storageKey } from "@/lib/cils-v1/clock";

export function CilsResumeBar({ levelSlug, test, sections }: { levelSlug: string; test: number; sections: { slug: string; label: string }[] }) {
  const router = useRouter();
  const [unfinished, setUnfinished] = useState<{ slug: string; label: string } | null>(null);

  useEffect(() => {
    // After the first paint, so the server markup and the first client render agree.
    const id = setTimeout(() => {
      let found: { slug: string; label: string } | undefined;
      try {
        found = sections.find((s) => parseStored(localStorage.getItem(storageKey(levelSlug, test, s.slug))) !== null);
      } catch { /* storage unavailable */ }
      setUnfinished(found ?? null);
    }, 0);
    return () => clearTimeout(id);
  }, [levelSlug, test, sections]);

  if (!unfinished) return null;

  const startNew = () => {
    try {
      for (const s of sections) localStorage.removeItem(storageKey(levelSlug, test, s.slug));
    } catch { /* storage unavailable */ }
    router.push(`/practice/tests/${levelSlug}/${test}/${sections[0].slug}`);
  };

  return (
    <div className="mt-3 rounded-xl border border-almi-coral/40 bg-almi-bg-peach/30 p-3 text-sm" role="status">
      <p className="text-almi-ink">This test is unfinished: {unfinished.label} was started and not submitted.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => router.push(`/practice/tests/${levelSlug}/${test}/${unfinished.slug}`)}
          className="rounded-full bg-almi-coral px-4 py-1.5 font-semibold text-almi-ink hover:bg-almi-coral-deep"
        >
          {RESUME_MOCK}
        </button>
        <button
          type="button"
          onClick={startNew}
          className="rounded-full border border-almi-line px-4 py-1.5 font-medium text-almi-ink hover:border-almi-coral"
        >
          {START_NEW_MOCK}
        </button>
      </div>
    </div>
  );
}

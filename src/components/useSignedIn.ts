"use client";

// RR-490c · whether the visitor is signed in, from /api/me (the header's own probe). ONE request per page load, shared by the header
// (AuthNav) and the home/pricing trial pieces. Until it answers (and on the server, i.e. in the cached ISR HTML) the answer is
// null = "not known yet": nothing trial-like and nothing that says "Log in" is drawn then. Server HTML and the first client render
// agree (null), so there is no hydration mismatch.
import { useEffect, useState } from "react";
export type Me = { loggedIn: boolean; email: string | null };

let probe: Promise<Me> | null = null;

function ask(): Promise<Me> {
  probe ??= fetch("/api/me", { cache: "no-store" })
    .then((r) => r.json())
    .then((d: Me) => ({ loggedIn: d?.loggedIn === true, email: d?.email ?? null }))
    .catch(() => ({ loggedIn: false, email: null }));
  return probe;
}

export function useMe(): Me | null {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    let alive = true;
    void ask().then((v) => { if (alive) setMe(v); });
    return () => { alive = false; };
  }, []);
  return me;
}

/** true / false once /api/me answered; null before. */
export function useSignedIn(): boolean | null {
  const me = useMe();
  return me === null ? null : me.loggedIn;
}

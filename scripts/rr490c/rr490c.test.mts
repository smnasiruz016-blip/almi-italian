// RR-490c · offline proof: a signed-in learner never sees "Try free for 48 hours" on the home page, in the header or on /pricing
// (owner, 20 Dec 2026: the AlmiCELPIP RR-480c way, gated on /api/me). No database, no network.
//   npx tsx scripts/rr490c/rr490c.test.mts
// The home page is cached (ISR, revalidate 3600), so the sign-in state must never be baked into its HTML: every trial word is drawn
// by a client component that asks /api/me (useSignedIn), and nothing trial-like is drawn while the answer is unknown (= the server
// HTML). The server-render checks below are exactly that unknown state.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { trialTextFor, withoutTrial, TRIAL_PHRASE } from "../../src/lib/trial-text";
import { OFFER_LINE } from "../../src/lib/offer";
import { AuthNav } from "../../src/components/AuthNav";
import { SignupLink } from "../../src/components/SignupLink";
import { SignedOutOnly, TrialText } from "../../src/components/TrialText";

let passed = 0, failed = 0;
const t = (name: string, fn: () => void) => {
  try { fn(); passed++; console.log(`  PASS  ${name}`); }
  catch (e) { failed++; process.exitCode = 1; console.log(`  FAIL  ${name}\n        ${String((e as Error).message).split("\n")[0]}`); }
};
const read = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");

t("signed in: the offer line loses the trial clause and keeps the price", () => {
  assert.equal(trialTextFor(true, OFFER_LINE), "$12/month. Cancel anytime.");
});
t("before /api/me answers: no trial words either (no flash for a signed-in learner)", () => {
  assert.ok(!trialTextFor(null, OFFER_LINE).includes(TRIAL_PHRASE));
});
t("signed out: the owner's offer line is unchanged", () => {
  assert.equal(trialTextFor(false, OFFER_LINE), OFFER_LINE);
});
t("every home-page offer sentence reads cleanly without the trial clause", () => {
  assert.equal(withoutTrial("Try free for 48 hours, no card. Then $12/month. Cancel anytime · CILS & CELI, each on its own real scale · 100% original material, never copied"), "$12/month. Cancel anytime · CILS & CELI, each on its own real scale · 100% original material, never copied");
  assert.equal(withoutTrial("Try free for 48 hours, no card. Then $12/month. Cancel anytime. The free 48 hours include every practice section, 1 AI-assessed Produzione scritta and 1 Produzione orale."), "$12/month. Cancel anytime. The free 48 hours include every practice section, 1 AI-assessed Produzione scritta and 1 Produzione orale.");
});

// ── the unknown state, rendered as the server (and the cached HTML) renders it ──────────────────────────────────
t("the header's server HTML (sign-in not known yet) has no \"Try free for 48 hours\" button", () => {
  // RR-400 keeps an invisible, aria-hidden placeholder of the same width (no link, not visible, not announced); nothing else may carry it
  const html = renderToStaticMarkup(createElement(AuthNav)).replace(/<span aria-hidden="true" class="invisible contents">[\s\S]*?<\/span><\/span>/, "");
  assert.ok(!html.includes(TRIAL_PHRASE) && !html.includes('href="/signup"'), `header HTML: ${html.slice(0, 200)}`);
});
t("the probe-aware pieces draw no trial words before /api/me answers", () => {
  const html = renderToStaticMarkup(createElement("div", null,
    createElement(SignupLink, { className: "x", signedIn: null, children: "Try free for 48 hours, no card" }),
    createElement(SignupLink, { className: "x", signedIn: { href: "/practice", label: "Go to practice →" }, children: "Create your account →" }),
    createElement(TrialText, { children: OFFER_LINE }),
    createElement(SignedOutOnly, { children: "Try free for 48 hours, no card. Then " })));
  assert.ok(!html.includes(TRIAL_PHRASE) && !/Create your account|href="\/signup"/.test(html), html);
});
t("the header (AuthNav) links the trial only once /api/me said signed out", () => {
  const s = read("src/components/AuthNav.tsx");
  assert.ok(/useMe\(\)/.test(s), "AuthNav asks the shared /api/me probe");
  assert.ok(/\{!resolved \? \([\s\S]*\) : loggedIn \? \([\s\S]*href="\/account"[\s\S]*\) : \([\s\S]*href="\/signup"/.test(s), "signup link only in the answered, signed-out branch");
});

// ── every public page: the phrase renders only behind the sign-in probe ─────────────────────────────────────────
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.tsx$/.test(f) ? [p] : []; });
// (shell) and (app) pages are the app, behind a session (their "free 48 hours" lines are the learner's own status, and their sign-in boxes are inside
// !user / refusal === "SIGN_IN" branches); /signup and /login are the account forms themselves.
const files = [...walk("src/app"), ...walk("src/components")].map((f) => f.replace(/\\/g, "/")).filter((f) => !/\/\((shell|app)\)\/|\/app\/(signup|login)\//.test(f));
const PROBE = ["TrialText", "SignedOutOnly", "SignupLink"];
function bareOffers(file: string): string[] {
  const src = read(file);
  const out: string[] = [];
  let i = -1;
  while ((i = src.indexOf(TRIAL_PHRASE, i + 1)) !== -1) {
    const line = src.slice(src.lastIndexOf("\n", i) + 1, src.indexOf("\n", i));
    const before = src.slice(0, i);
    if (/^\s*(\/\/|\/?\*|\{\/\*)/.test(line)) continue; // a comment
    if (PROBE.some((c) => before.lastIndexOf(`<${c}`) > before.lastIndexOf(`</${c}>`))) continue; // inside a probe-aware piece
    if (/\buser \?/.test(line) || /!(isLoggedIn|user) \?/.test(before.slice(-600))) continue; // a server branch for signed-out only
    if (/^\s*a: "/.test(line) && /<TrialText( signedIn=\{item\.aIn\})?>\{item\.a\}<\/TrialText>/.test(src) && !/<dd[^>]*>\{item\.a\}</.test(src)) continue; // FAQ data drawn through TrialText
    out.push(`${file}: ${line.trim().slice(0, 90)}`);
  }
  return out;
}
t("no public page draws \"Try free for 48 hours\" without asking /api/me first", () => {
  const own = ["src/components/AuthNav.tsx", "src/components/CilsRefusal.tsx"]; // the header: its own tests above; CilsRefusal: its offer is in the refusal === "SIGN_IN" branch only
  const bare = files.filter((f) => !own.some((o) => f.endsWith(o))).flatMap(bareOffers);
  assert.deepEqual(bare, [], `${bare.length} bare: ${bare.join(" | ")}`);
});
t("no home-page sign-up button is a plain link (each waits for /api/me)", () => {
  const plain = read("src/app/page.tsx").match(/<Link[^>]*href="\/signup"/g) ?? [];
  assert.equal(plain.length, 0, `${plain.length} plain /signup link(s) on the home page`);
});

// ── RR-495: signed in, NO text speaks of the free 48 hours as the learner's own offer (they may have used them, or pay) ──────
t("RR-495: a signed-in alternative replaces the whole text; signed out keeps the owner's words", () => {
  assert.equal(trialTextFor(true, "Yes — your free 48 hours start straight away.", "Yes — go to Practice."), "Yes — go to Practice.");
  assert.equal(trialTextFor(null, "Yes — your free 48 hours start straight away.", "Yes — go to Practice."), "Yes — go to Practice.");
  assert.equal(trialTextFor(false, "Yes — your free 48 hours start straight away.", "Yes — go to Practice."), "Yes — your free 48 hours start straight away.");
});
t("RR-495: every home FAQ answer that names the 48 hours has a signed-in answer without them", () => {
  const src = read("src/app/page.tsx");
  const items = [...src.matchAll(/\{\s*q: "([^"]+)",\s*a: "([^"]+)",(?:\s*\/\/[^\n]*)?(?:\s*aIn: "([^"]*)",)?\s*\}/g)];
  assert.ok(items.length >= 5, `found ${items.length} FAQ items`);
  const bad = items.filter((m) => /48 hours/.test(m[2]) && (m[3] === undefined || /48 hours/.test(m[3]))).map((m) => m[1]);
  assert.deepEqual(bad, [], `signed in, these answers still speak of the 48 hours: ${bad.join(" | ")}`);
  assert.ok(/<TrialText signedIn=\{item\.aIn\}>\{item\.a\}<\/TrialText>/.test(src), "the FAQ passes aIn to TrialText");
});
t("RR-495: no TrialText without a signed-in text still says \"48 hours\" once the trial clause is taken out", () => {
  const bad: string[] = [];
  for (const f of [...walk("src/app"), ...walk("src/components")].map((x) => x.replace(/\\/g, "/"))) {
    const src = read(f);
    for (const m of src.matchAll(/<TrialText>(?:\{"([^"]*)"\}|([^<{]+))<\/TrialText>/g)) {
      const text = (m[1] ?? m[2]).replace(/\s+/g, " ").trim();
      if (/48 hours/.test(withoutTrial(text))) bad.push(`${f}: "${text.slice(0, 80)}"`);
    }
  }
  assert.deepEqual(bad, [], bad.join(" | "));
});
t("RR-495: /account and /practice offer the 48 hours only while they are running (isTasteActive), never as \"try free\"", () => {
  for (const f of ["src/app/(app)/account/page.tsx", "src/app/(shell)/practice/page.tsx"]) {
    const src = read(f);
    assert.ok(/isTasteActive\(user\)/.test(src), `${f}: asks isTasteActive(user)`);
    assert.ok(!/try free for 48 hours/i.test(src.replace(/\{?\/\*[\s\S]*?\*\/\}?|\/\/[^\n]*/g, "")), `${f}: still says "try free for 48 hours" to a signed-in learner`);
  }
});

console.log(`\nRR-490c trial text: ${passed} passed, ${failed} failed`);

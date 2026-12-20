// RR-490 · gap 8 — the citizenship language certificate guide, built ONLY from the Ministry of the
// Interior's own document (read 2026-12-18 for the frozen specs, ITALIAN_official_specs_2026-12.md §0).
// Nothing here comes from a school, a centre or a forum. No certificate validity period is shown,
// because the Ministry states none. RR-490 round 2 (read 2026-12-20): Siena's own FAQ says a CILS
// certificate "attualmente non ha una scadenza"; that is quoted as Siena's statement about its
// certificate, never as a rule for applications. scripts/gates/pack2026-gate.mts pins this page.
import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/Article";
import { canonical } from "@/lib/site";
import { SIENA_FACTS, SIENA_READ_ON_LABEL } from "@/lib/pack2026/siena-facts";

const MINISTRY_SOURCE =
  "https://prefettura.interno.gov.it/sites/default/files/2024-04/ISTANZE%20ON%20LINE-cittadinanza-requisito%20conoscenza%20lingua%20italiana_0.pdf";

export const metadata: Metadata = {
  title: "The B1 Italian requirement for citizenship — from the Ministry's own page",
  description:
    "The B1 Italian language requirement for citizenship applications, only as the Ministry of the Interior states it: who it applies to, which four bodies certify it, and the other ways to meet it.",
  alternates: { canonical: canonical("/citizenship-b1") },
};

const SIENA_CERTIFICATE = SIENA_FACTS.find((f) => f.id === "certificate")!;

export default function Page() {
  return (
    <Article
      eyebrow="Citizenship · language requirement"
      title="The B1 Italian requirement for citizenship"
      lede="Only what the Ministry of the Interior's own document says. Where it is silent, we say so instead of filling the gap."
    >
      <h2>What the Ministry states</h2>
      <ul>
        <li>
          <strong>Level:</strong> knowledge of Italian at <strong>B1</strong> of the Common European Framework of Reference (QCER).
        </li>
        <li>
          <strong>Legal basis:</strong> Decree-Law 4 October 2018 no. 113, converted by Law 1 December 2018 no. 132. It applies to applications under
          art. 5 (marriage) and art. 9 (residence) of Law 91/1992.
        </li>
        <li>
          <strong>From when:</strong> applications submitted from 4 December 2018.
        </li>
        <li>
          <strong>Who certifies it:</strong> the Università per Stranieri di Perugia, the Università per Stranieri di Siena, the Università Roma Tre and
          the Società Dante Alighieri (national and international network).
        </li>
        <li>
          <strong>Other ways to meet it:</strong> a qualification from an Italian school, or a recognised foreign one; a signed integration agreement
          (art. 4-bis, Legislative Decree 286/1998); or an EU long-term residence permit (art. 9, Legislative Decree 286/1998).
        </li>
      </ul>
      <p>
        Source: Ministero dell&apos;Interno, Prefettura — <a href={MINISTRY_SOURCE}>&ldquo;Istanze on line — cittadinanza — requisito conoscenza lingua italiana&rdquo; (PDF)</a>.
      </p>

      <h2>What the Ministry&apos;s document does not say</h2>
      <ul>
        <li>
          <strong>How long a certificate stays valid for an application.</strong> The Ministry&apos;s document states no validity period, so we show{" "}
          none. Siena&apos;s own FAQ says a CILS certificate &ldquo;attualmente non ha una scadenza&rdquo; (at present it has no expiry date){" "}
          (<a href={SIENA_CERTIFICATE.url}>Siena, CILS FAQ</a>, read {SIENA_READ_ON_LABEL}). That is Siena about its own certificate, not the Ministry
          about applications. Ask the office that will receive your application.
        </li>
        <li>
          <strong>Which exact exam names count.</strong> The document names the four bodies, not individual exams. Exam centres describe CILS B1
          Cittadinanza and CELI 2 i Cittadinanza as citizenship-only certificates; that description comes from centres, not from the Ministry.
        </li>
        <li>
          <strong>Any change in 2025–2026.</strong>{" "}We found none on the Ministry&apos;s pages we read. Not finding a change is not proof that there is none.
        </li>
      </ul>

      <h2>Practise for it</h2>
      <p>
        AlmiItalian has full practice mocks for both citizenship B1 exams, each on its own scale:{" "}
        <Link href="/practice/mocks/cils-b1-cittadinanza">CILS B1 Cittadinanza</Link> (Siena) and{" "}
        <Link href="/practice/mocks/celi-2-i-cittadinanza">CELI 2 i Cittadinanza</Link> (Perugia). They are original practice material, not official
        papers, and every score is an AlmiItalian estimate.
      </p>
    </Article>
  );
}

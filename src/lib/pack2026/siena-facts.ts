// RR-490 round 2 · what the Università per Stranieri di Siena itself publishes about CILS B1
// Cittadinanza, each fact with the exact page it is on and the day we read it.
//
// Every page below was re-fetched with curl on 2026-12-20 (owner GREEN of 20 Dec 2026) and read.
// The frozen specs file (_handoffs/factory/AlmiItalian/ITALIAN_official_specs_2026-12.md, change
// note S1–S12) records the same facts and the PDFs' sha256.
//
// Only what the official page states. Two things Siena still does NOT publish, and that therefore
// stay ours and labelled: a pass mark (our 7/12 is a practice benchmark) and a preparation time for
// the oral (our timers are practice guidance). scripts/gates/pack2026-gate.mts (P12) pins this list,
// the pages that show it, and the sentences it replaced.

export type SienaFact = { id: string; fact: string; source: string; url: string; read: string };

export const SIENA_READ_ON = "2026-12-20";
export const SIENA_READ_ON_LABEL = "20 December 2026";

const CRITERI = "https://cils.unistrasi.it/public/articoli/382/Criteri%20di%20valutazione%20B1%20cittadinanza_nuovi.pdf";
const MODULE = "https://cils.unistrasi.it/1/89/382/Prove_Liv._B1_cittadinanza.htm";

export const SIENA_FACTS: SienaFact[] = [
  {
    id: "scale",
    fact: "Four skills, 12 points each, 48 in all. Multiple choice scores 1 point, true/false 0.5. Listening: 6 multiple choice + 12 true/false. Reading and grammar: 12 true/false + a 6-gap multiple-choice cloze.",
    source: "Siena, B1 Cittadinanza scoring criteria (PDF)",
    url: CRITERI,
    read: SIENA_READ_ON,
  },
  {
    id: "writing",
    fact: "Writing is one task of 80–120 words (you choose one of two topics), marked out of 12.",
    source: "Siena, B1 Cittadinanza writing task sheet (PDF); the 80–120 words and 12 points are also in the scoring criteria",
    url: "https://cils.unistrasi.it/public/articoli/382/PS_B1_Cittadinanza.pdf",
    read: SIENA_READ_ON,
  },
  {
    id: "timings",
    fact: "Listening 30 minutes, reading and grammar 40, writing 40.",
    source: "Siena, prototype B1 Cittadinanza booklet (PDF)",
    url: "https://cils.unistrasi.it/public/articoli/382/Prototipo%20Quaderno%20B1%20Cittadinanza.pdf",
    read: SIENA_READ_ON,
  },
  {
    id: "oral",
    fact: "The oral, in Siena's published sample paper (May 2019): a short personal presentation of about 1 minute, then a face-to-face conversation with the examiner on one topic you choose from a list, about 2–3 minutes. It is recorded and marked in Siena.",
    source: "Siena, B1 Cittadinanza sample oral paper (PDF)",
    url: "https://cils.unistrasi.it/public/articoli/382/Input%20aggiuntivo_B1citt_1_PO.pdf",
    read: SIENA_READ_ON,
  },
  {
    id: "no-capitalizzazione",
    fact: "No capitalizzazione at this level: if one skill is not passed, the whole exam is taken again at the next session.",
    source: "Siena, B1 Cittadinanza exam page",
    url: MODULE,
    read: SIENA_READ_ON,
  },
  {
    id: "fee",
    fact: "The exam fee is 100 euros, in Italy and abroad.",
    source: "Siena, B1 Cittadinanza exam page",
    url: MODULE,
    read: SIENA_READ_ON,
  },
  {
    id: "sessions-2027",
    fact: "2027 sessions for B1 C: 18 February, 8 April, 10 June, 22 July, 21 October, 2 December. Enrol by 18 January, 8 March, 1 May, 22 June, 21 September, 23 October.",
    source: "Siena, exam dates 2027",
    url: "https://cils.unistrasi.it/1/213/428/Le_date_degli_esami_2027.htm",
    read: SIENA_READ_ON,
  },
  {
    id: "results",
    fact: "Results are available after about 3 months; there is no early marking.",
    source: "Siena, exam results page",
    url: "https://cils.unistrasi.it/1/127/201/Risultati_degli_esami.htm",
    read: SIENA_READ_ON,
  },
  {
    id: "certificate",
    fact: "Asked whether a CILS certificate has an expiry date, Siena answers: “Attualmente non ha una scadenza” (at present it has none). That is Siena about its own certificate, not the Ministry about applications.",
    source: "Siena, CILS FAQ",
    url: "https://cils.unistrasi.it/1/210/FAQ.htm",
    read: SIENA_READ_ON,
  },
];

/** What Siena does not publish for this module, read on the same day. */
export const SIENA_NOT_PUBLISHED = [
  "a pass mark — the 7/12 line here is the AlmiItalian practice benchmark",
  "a preparation time for the oral — our timers are AlmiItalian practice guidance",
];

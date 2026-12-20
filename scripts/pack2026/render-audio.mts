// RR-490 · PRE-RENDER THE pack2026 AUDIO WITH edge-tts, ONCE, TO STATIC FILES.
//
//   npx tsx scripts/pack2026/render-audio.mts --dry        # the plan (keys, voices, gender evidence), nothing rendered
//   npx tsx scripts/pack2026/render-audio.mts --limit 3    # render 3 clips
//   npx tsx scripts/pack2026/render-audio.mts              # every clip that has no current file
//
// What is rendered:
//   - every listening script of the two mock packs, turn by turn, in the voice the PACK tags on each
//     turn (it-IT-ElsaNeural / IsabellaNeural / DiegoNeural). Speaker labels are never spoken.
//   - every speaking model answer (CILS B1C parlato, CELI 2 i orale, both packs), so the learner can
//     hear the models after the attempt. Model answers carry no voice tag, so the voice follows the
//     speaker's own first-person agreement in the text (e.g. "sono arrivata" → a female voice); a
//     text with both agreements is refused, not guessed. In role-play dialogues the examiner takes a
//     voice of the other gender, so the two parties are easy to tell apart.
//
// Audio never rewrites a script: the text sent to edge-tts is the pack text, byte for byte; the md5
// of what was rendered is stored, and scripts/gates/pack2026-gate.mts turns RED when a script and its
// file stop matching.
//
// COST: edge-tts reads no key and bills no account ($0). Files are static assets under public/.
// Text goes to edge-tts through a UTF-8 file, never argv. Child windows are hidden.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { CILS, CELI, EXT, audioKeys, type AudioEntry } from "../../src/lib/pack2026/content";

const argv = process.argv.slice(2);
const DRY = argv.includes("--dry");
const li = argv.indexOf("--limit");
const LIMIT = li >= 0 ? Number(argv[li + 1]) : Infinity;
const ci = argv.indexOf("--conc");
const CONC = ci >= 0 ? Number(argv[ci + 1]) : 4;

const ROOT = process.cwd();
const MANIFEST = join(ROOT, "src", "data", "pack2026", "audio.json");
const TMP = join(ROOT, "scripts", "pack2026", "_tmp_audio");
const md5 = (s: string | Buffer) => createHash("md5").update(s).digest("hex");
const urlFor = (key: string) => `/audio/p26/${key}.mp3`;
const fileFor = (key: string) => join(ROOT, "public", "audio", "p26", `${key}.mp3`);

export const VOICES = { F: ["it-IT-ElsaNeural", "it-IT-IsabellaNeural"], M: ["it-IT-DiegoNeural"] } as const;
/** Second male voice, only when a dialogue needs two male speakers (it-IT-GiuseppeMultilingualNeural: tested 20 Dec 2026, synthesises). */
export const SECOND_MALE = "it-IT-GiuseppeMultilingualNeural";
/** The examiner's role in a role-play prompt ("L'esaminatore è la collega") sets the examiner's voice. */
export function examinerGender(prompt: string): "F" | "M" {
  const m = prompt.match(/esaminatore è (?:il|lo|la|l'|un|una)\s*(\p{L}+)/iu);
  if (!m) return "M";
  const art = prompt.match(/esaminatore è (il|lo|la|l'|un|una)/i)![1].toLowerCase();
  if (art === "la" || art === "una") return "F";
  if (art === "l'") return /a$/i.test(m[1]) ? "F" : "M";
  return "M";
}
export type Run = { voice: string; text: string };
export type Job = { key: string; runs: Run[]; why: string };

// ── gender of a model answer's speaker, from the text itself ──────────────
const F_RE = /\b(?:sono|ero|sarei|sia|fossi|essere|mi sono|ci sono|me ne sono)\s+(?:\w+\s+){0,2}?(arrivata|nata|stata|sposata|trasferita|laureata|stanca|contenta|preoccupata|abituata|cresciuta|rimasta|tornata|andata|venuta|partita|diplomata|iscritta|innamorata|sorpresa|felice di essere stata|emozionata|pronta|sicura|convinta|rimasta|seduta|uscita|entrata|riuscita|impegnata|occupata|grata|fortunata|orgogliosa|nervosa|curiosa|disposta|costretta|obbligata|abituata|ammalata|separata|divorziata|vedova|nonna|mamma|madre|moglie|figlia|infermiera|maestra|cuoca|sarta|studentessa|operaia|commessa|cameriera|badante|casalinga|segretaria|impiegata|parrucchiera|cassiera|insegnante e madre)\b/gi;
const M_RE = /\b(?:sono|ero|sarei|sia|fossi|essere|mi sono|ci sono|me ne sono)\s+(?:\w+\s+){0,2}?(arrivato|nato|stato|sposato|trasferito|laureato|stanco|contento|preoccupato|abituato|cresciuto|rimasto|tornato|andato|venuto|partito|diplomato|iscritto|innamorato|sorpreso|emozionato|pronto|sicuro|convinto|seduto|uscito|entrato|riuscito|impegnato|occupato|grato|fortunato|orgoglioso|nervoso|curioso|disposto|costretto|obbligato|ammalato|separato|divorziato|vedovo|nonno|papà|padre|marito|figlio|infermiere|maestro|cuoco|sarto|studente|operaio|commesso|cameriere|cassiere|impiegato|parrucchiere|muratore|elettricista|idraulico|autista)\b/gi;
const NAME_F = /\bmi chiamo (Nadia|Fatima|Mariam|Leila|Amina|Ana|Maria|Elena|Irina|Mei|Sofia|Olga|Priya|Aisha|Grace|Joy|Rosa|Lucia|Svetlana|Natalia|Yasmin|Samira|Hana|Lina|Daria|Oksana|Esther|Blessing|Ngozi|Fatou|Awa|Mónica|Monica|Carmen|Gabriela|Luz|Rania|Noor|Zainab|Khadija|Halima|Ewa|Agnieszka|Tatiana|Valentina|Chiara|Sara|Laura|Marta|Anna|Linh|Mai|Ayşe|Elif|Zeynep|Nour|Salma|Meera|Anjali|Sunita|Rekha|Kavita|Shirin|Parisa|Leyla|Hiba|Dina|Rim|Iman|Sana|Asha|Abebech|Tigist|Selam|Adwoa|Ama|Efua|Akosua|Funmi|Bisi|Kemi|Tola|Yuki|Keiko|Min|Ji|Huong|Thu|Lan|Ivana|Milica|Jelena|Ana Maria|Elena)\b/i;
const NAME_M = /\bmi chiamo (Jamal|Karim|Ahmed|Omar|Samuel|Kwame|Ali|Hassan|Bogdan|Jorge|Amir|Juan|Carlos|Luis|Mohamed|Mohammed|Youssef|Ibrahim|Mustafa|Rashid|Tariq|Imran|Raj|Arjun|Vikram|Ravi|Sanjay|Wei|Li|Chen|Andriy|Oleksandr|Ivan|Dmitri|Sergei|Mihai|Ion|Florin|Adrian|Pedro|Diego|José|Mateo|Kofi|Kojo|Yaw|Chinedu|Emeka|Tunde|Femi|Babacar|Mamadou|Moussa|Ousmane|Abdou|Cheikh|Tesfaye|Dawit|Yonas|Bilal|Hamza|Khalid|Nabil|Said|Reza|Ali Reza|Farid|Hossein|Kenji|Takeshi|Minh|Tuan|Duc|Marco|Luca|Paolo|Giovanni|Andrea|Stefano|Roberto|Davide|Bashir|Faisal|Adnan|Rahul|Deepak|Suresh|Anil|Milan|Nikola|Marko|Dragan|Goran)\b/i;

// Any past participle after a first-person auxiliary ("sono venuta", "mi sono trovato") also counts.
const PP_RE = /\b(?:sono|ero|sarei|fossi|mi sono|ci sono|me ne sono|mi ero|non sono|non ero)\s+(?:(?:già|stato|stata|mai|anche|ancora|subito|molto|più|così|sempre|davvero|proprio|un po')\s+)?(\w+(?:at|it|ut))([oa])\b/gi;

export function speakerGender(text: string): { g: "F" | "M" | null; evidence: string } {
  const pp = [...text.matchAll(PP_RE)];
  const f = [...[...text.matchAll(F_RE)].map((m) => m[0]), ...pp.filter((x) => x[2].toLowerCase() === "a").map((x) => x[0])];
  const m = [...[...text.matchAll(M_RE)].map((x) => x[0]), ...pp.filter((x) => x[2].toLowerCase() === "o").map((x) => x[0])];
  const nf = text.match(NAME_F)?.[0];
  const nm = text.match(NAME_M)?.[0];
  const F = f.length + (nf ? 2 : 0);
  const M = m.length + (nm ? 2 : 0);
  if (F && M) return { g: null, evidence: `CONFLICT F[${[nf, ...f].filter(Boolean).join("; ")}] M[${[nm, ...m].filter(Boolean).join("; ")}]` };
  if (F) return { g: "F", evidence: [nf, ...f].filter(Boolean).join("; ") };
  if (M) return { g: "M", evidence: [nm, ...m].filter(Boolean).join("; ") };
  const name = text.match(/\bmi chiamo (\p{Lu}\p{L}+)/u)?.[1];
  return { g: null, evidence: name ? `no first-person agreement; name ${name} NOT IN LISTS` : "no first-person agreement" };
}

const pick = (g: "F" | "M", seed: string) => {
  const pool = VOICES[g];
  return pool[parseInt(md5(seed).slice(0, 6), 16) % pool.length];
};

type Dialogue = { speaker: string; text: string }[];
function monologue(key: string, text: string): Job {
  const sg = speakerGender(text);
  if (sg.evidence.startsWith("CONFLICT")) throw new Error(`${key}: ${sg.evidence} — refusing to guess a voice`);
  const g = sg.g ?? "F";
  return { key, runs: [{ voice: pick(g, key), text }], why: `${g}${sg.g ? "" : " (default: no gendered agreement)"} · ${sg.evidence.slice(0, 80)}` };
}
function dialogue(key: string, d: Dialogue, prompt: string): Job {
  const cand = d.filter((t) => /candidat/i.test(t.speaker)).map((t) => t.text).join(" ");
  const sg = speakerGender(cand);
  if (sg.evidence.startsWith("CONFLICT")) throw new Error(`${key}: candidate ${sg.evidence}`);
  const ge = examinerGender(prompt);
  const gc = sg.g ?? (ge === "F" ? "M" : "F");
  const ve = pick(ge, key + "e");
  const vc = gc !== ge ? pick(gc, key + "c") : gc === "F" ? VOICES.F.find((v) => v !== ve)! : SECOND_MALE;
  return { key, runs: d.map((t) => ({ voice: /candidat/i.test(t.speaker) ? vc : ve, text: t.text })), why: `candidate ${gc}${sg.g ? "" : " (default)"}, examiner ${ge} · ${sg.evidence.slice(0, 60)}` };
}
type Turn = { voice: string; text: string };
const tagged = (key: string, turns: Turn[], why: string): Job => ({ key, runs: turns.map((t) => ({ voice: t.voice, text: t.text })), why });

export function allJobs(): Job[] {
  const jobs: Job[] = [];
  CILS.mocks.forEach((m, mi) => {
    const n = mi + 1;
    m.ascolto.parte1.items.forEach((it, i) => {
      const a = it.audio as { turns: Turn[] };
      jobs.push(tagged(audioKeys.cilsAsc1(n, i), a.turns, "pack voices"));
    });
    jobs.push(tagged(audioKeys.cilsAsc2(n), m.ascolto.parte2.audio.turns, "pack voices"));
    for (const lv of ["just_pass", "strong"] as const) jobs.push(monologue(audioKeys.model(`${m.id}-S`, lv), m.parlato.models[lv].text ?? ""));
  });
  CELI.mocks.forEach((m, mi) => {
    const n = mi + 1;
    const g = m.fascicolo2;
    jobs.push(tagged(audioKeys.celiC(n, "c1"), g.C1.audio.turns, "pack voices"));
    jobs.push(tagged(audioKeys.celiC(n, "c2"), g.C2.audio.turns, "pack voices"));
    g.C3.items.forEach((it, i) => {
      const a = it.audio as { voice: string; text: string };
      jobs.push(tagged(audioKeys.celiC3(n, i), [a], "pack voice"));
    });
    jobs.push(tagged(audioKeys.celiC(n, "c4"), g.C4.audio.turns, "pack voices"));
    for (const p of m.orale.parts) {
      const key = audioKeys.model(`${m.id}-OR${p.part}`, "model");
      jobs.push(p.model_dialogue ? dialogue(key, p.model_dialogue, p.prompt) : monologue(key, p.model ?? ""));
    }
  });
  for (const t of EXT.cils_b1c.parlato.tasks) for (const lv of ["just_pass", "strong"] as const) jobs.push(monologue(audioKeys.model(t.id, lv), t.models![lv].text ?? ""));
  for (const part of Object.values(EXT.celi2i.orale.parts)) for (const t of part.tasks) for (const lv of ["just_pass", "strong"] as const) {
    const mdl = t.models![lv];
    const key = audioKeys.model(t.id, lv);
    jobs.push(mdl.dialogue ? dialogue(key, mdl.dialogue, t.prompt ?? "") : monologue(key, mdl.text ?? ""));
  }
  return jobs;
}

export const scriptMd5 = (j: Job) => md5(JSON.stringify(j.runs));

function edgeTts(text: string, voice: string, out: string): Promise<Buffer> {
  const txt = `${out}.txt`;
  writeFileSync(txt, text, "utf8");
  return new Promise((resolve, reject) => {
    const p = spawn("python", ["-m", "edge_tts", "--voice", voice, "--file", txt, "--write-media", out], { shell: false, windowsHide: true });
    let err = "";
    const timer = setTimeout(() => { err += "timeout after 180 s"; p.kill(); }, 180_000);
    p.stderr.on("data", (d) => (err += String(d)));
    p.on("error", (e) => { clearTimeout(timer); reject(e); });
    p.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`edge-tts exit ${code}: ${err.slice(-200)}`));
      if (!existsSync(out)) return reject(new Error("edge-tts produced no file"));
      resolve(readFileSync(out));
    });
  });
}

async function renderOne(job: Job): Promise<AudioEntry> {
  const parts: Buffer[] = [];
  for (let i = 0; i < job.runs.length; i++) {
    const tmp = join(TMP, `${job.key.replace(/\//g, "_")}-${i}.mp3`);
    let last: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try { parts.push(await edgeTts(job.runs[i].text, job.runs[i].voice, tmp)); last = null; break; } catch (e) { last = e; }
    }
    if (last) throw last;
  }
  const mp3 = Buffer.concat(parts); // same 24 kHz 48 kbps mono format: frames concatenate
  const file = fileFor(job.key);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, mp3);
  return { url: urlFor(job.key), bytes: mp3.length, sec: Math.max(1, Math.round(mp3.length / 6000)), voices: [...new Set(job.runs.map((r) => r.voice))], scriptMd5: scriptMd5(job) };
}

async function main() {
  const jobs = allJobs();
  const manifest: Record<string, AudioEntry> = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};
  const todo = jobs.filter((j) => !(manifest[j.key]?.scriptMd5 === scriptMd5(j) && existsSync(fileFor(j.key))));
  const batch = todo.slice(0, LIMIT);
  console.log(`pack2026 clips: ${jobs.length}; needing audio: ${todo.length}; this run: ${batch.length}${DRY ? " (DRY: plan only)" : ""}`);
  if (DRY) {
    for (const j of batch) console.log(`  ${j.key}  ${j.runs.length} turn(s)  ${[...new Set(j.runs.map((r) => r.voice.replace(/^it-IT-|Neural$/g, "")))].join("+")}  ${j.why}`);
    return;
  }
  mkdirSync(TMP, { recursive: true });
  const failures: string[] = [];
  let ok = 0;
  let next = 0;
  const save = () => {
    const sorted: Record<string, AudioEntry> = {};
    for (const k of Object.keys(manifest).sort()) sorted[k] = manifest[k];
    writeFileSync(MANIFEST, JSON.stringify(sorted, null, 1) + "\n", "utf8");
  };
  await Promise.all(Array.from({ length: CONC }, async () => {
    while (next < batch.length) {
      const job = batch[next++];
      try {
        manifest[job.key] = await renderOne(job);
        save();
        ok++;
        console.log(`  ok   ${job.key}  ${manifest[job.key].sec}s  [${ok}/${batch.length}]`);
      } catch (e) {
        failures.push(`${job.key}: ${String(e instanceof Error ? e.message : e).slice(0, 160)}`);
        console.log(`  FAIL ${job.key}`);
      }
    }
  }));
  rmSync(TMP, { recursive: true, force: true });
  const covered = jobs.filter((j) => manifest[j.key]?.scriptMd5 === scriptMd5(j) && existsSync(fileFor(j.key))).length;
  const bytes = jobs.reduce((n, j) => n + (manifest[j.key]?.bytes ?? 0), 0);
  console.log(`\nrendered ${ok}, failed ${failures.length}. COVERAGE ${covered}/${jobs.length}; total ${(bytes / 1024 / 1024).toFixed(1)} MB. COST $0 (edge-tts, no key).`);
  for (const f of failures) console.log(`  FAILED ${f}`);
  process.exit(failures.length ? 1 : 0);
}

const isMain = process.argv[1] && /render-audio\.mts$/.test(process.argv[1].replace(/\\/g, "/"));
if (isMain) main().catch((e) => { console.error("RENDER FAILED TO RUN:", e); process.exit(1); });

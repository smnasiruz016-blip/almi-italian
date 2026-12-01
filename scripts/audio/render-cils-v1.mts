// RR-427 · PRE-RENDER THE CILS content-v1 ASCOLTO AUDIO WITH edge-tts, ONCE, TO STATIC FILES.
//
//   npx tsx scripts/audio/render-cils-v1.mts --dry          # voice plan only, nothing rendered
//   npx tsx scripts/audio/render-cils-v1.mts --limit 3      # render 3 scripts
//   npx tsx scripts/audio/render-cils-v1.mts                # every script that has no current file
//
// One file per Ascolto text: public/audio/cils-v1/<LV>/t<n>/p<part>-x<text>.mp3, listed in
// src/data/cils-v1/audio.json with the md5 of the script it was rendered from. A script that
// changes no longer matches its file, and scripts/gates/cils-v1-gate.mts turns RED until it is
// rendered again. Speakers and voices: src/lib/cils-v1/voices.ts (labels are never spoken).
//
// COST: edge-tts reads no key and bills no account ($0). The files are static assets served by
// the Vercel CDN from /public, like the existing public/audio/ascolto clips: no Blob store, no
// paid storage.
//
// Same safety as scripts/audio/render-ascolto.mts: the unit of work is one script, written to
// disk and to the manifest before the next; a crash resumes; a failure is named and exits 1.
// Text goes to edge-tts through a UTF-8 file, never argv. Child windows are hidden.

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { PACK, LEVELS, SECTIONS, audioKey, rawSectionFor, type AudioEntry } from "../../src/lib/cils-v1/content";
import { voicePlan } from "../../src/lib/cils-v1/voices";

const argv = process.argv.slice(2);
const DRY = argv.includes("--dry");
const li = argv.indexOf("--limit");
const LIMIT = li >= 0 ? Number(argv[li + 1]) : Infinity;
const CONC = 4;

const ROOT = process.cwd();
const MANIFEST = join(ROOT, "src", "data", "cils-v1", "audio.json");
const TMP = join(ROOT, "scripts", "audio", "_tmp_cils_v1");
const md5 = (s: string | Buffer) => createHash("md5").update(s).digest("hex");
const urlFor = (key: string) => `/audio/cils-v1/${key}.mp3`;
const fileFor = (key: string) => join(ROOT, "public", "audio", "cils-v1", `${key}.mp3`);

export type Job = { key: string; body: string; seed: number };

/** Every Ascolto text in the pack, in pack order. */
export function allJobs(): Job[] {
  const jobs: Job[] = [];
  let seed = 0;
  for (const lv of LEVELS) {
    const raw = PACK.levels.find((l) => l.level === lv.code)!;
    for (const t of raw.tests) {
      const sec = rawSectionFor(lv.code, t.n, SECTIONS[0].key);
      sec?.teile.forEach((p, pi) => p.texts.forEach((x, xi) => jobs.push({ key: audioKey(lv.code, t.n, pi, xi), body: x.body, seed: seed++ })));
    }
  }
  return jobs;
}

function edgeTts(text: string, voice: string, out: string): Promise<Buffer> {
  const txt = `${out}.txt`;
  writeFileSync(txt, text, "utf8");
  return new Promise((resolve, reject) => {
    const p = spawn("python", ["-m", "edge_tts", "--voice", voice, "--file", txt, "--write-media", out], { shell: false, windowsHide: true });
    let err = "";
    // An edge-tts call can hang on the network forever (seen in the first full run: four calls
    // stuck for an hour). Kill it after 3 minutes; renderOne() retries the turn.
    const timer = setTimeout(() => { err += "timeout after 180 s"; p.kill(); }, 180_000);
    p.stderr.on("data", (d) => (err += String(d)));
    p.on("error", (e) => { clearTimeout(timer); reject(e); });
    p.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`edge-tts exit ${code}: ${err.slice(0, 200)}`));
      if (!existsSync(out)) return reject(new Error("edge-tts produced no file"));
      resolve(readFileSync(out));
    });
  });
}

async function renderOne(job: Job): Promise<AudioEntry> {
  const runs = voicePlan(job.body, job.seed);
  const parts: Buffer[] = [];
  for (let i = 0; i < runs.length; i++) {
    const tmp = join(TMP, `${job.key.replace(/\//g, "_")}-${i}.mp3`);
    let last: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try { parts.push(await edgeTts(runs[i].text, runs[i].voice, tmp)); last = null; break; } catch (e) { last = e; }
    }
    if (last) throw last;
  }
  const mp3 = Buffer.concat(parts); // MP3 frames concatenate (same 24 kHz 48 kbps mono format)
  const file = fileFor(job.key);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, mp3);
  return {
    url: urlFor(job.key),
    bytes: mp3.length,
    sec: Math.max(1, Math.round(mp3.length / 6000)),
    voices: [...new Set(runs.map((r) => r.voice))],
    labels: [...new Set(runs.map((r) => r.label))],
    scriptMd5: md5(job.body),
  };
}

async function main() {
  const jobs = allJobs();
  const manifest: Record<string, AudioEntry> = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};
  const todo = jobs.filter((j) => !(manifest[j.key]?.scriptMd5 === md5(j.body) && existsSync(fileFor(j.key))));
  const batch = todo.slice(0, LIMIT);
  console.log(`Ascolto scripts in content-v1: ${jobs.length}; needing audio: ${todo.length}; this run: ${batch.length}${DRY ? " (DRY: plan only)" : ""}`);

  if (DRY) {
    for (const j of batch) {
      const runs = voicePlan(j.body, j.seed);
      console.log(`  ${j.key}  ${runs.length} turns  ${[...new Set(runs.map((r) => `${r.label}=${r.voice.replace(/^it-IT-|Neural$/g, "")}`))].join(", ")}`);
    }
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
        console.log(`  ok   ${job.key}  ${manifest[job.key].sec}s  ${(manifest[job.key].bytes / 1024).toFixed(0)}KB  [${ok}/${batch.length}]`);
      } catch (e) {
        failures.push(`${job.key}: ${String(e instanceof Error ? e.message : e).slice(0, 160)}`);
        console.log(`  FAIL ${job.key}`);
      }
    }
  }));
  rmSync(TMP, { recursive: true, force: true });
  const covered = jobs.filter((j) => manifest[j.key]?.scriptMd5 === md5(j.body) && existsSync(fileFor(j.key))).length;
  const bytes = jobs.reduce((n, j) => n + (manifest[j.key]?.bytes ?? 0), 0);
  console.log(`\nrendered ${ok}, failed ${failures.length}. COVERAGE ${covered}/${jobs.length}; total ${(bytes / 1024 / 1024).toFixed(1)} MB. COST $0 (edge-tts, no key).`);
  for (const f of failures) console.log(`  FAILED ${f}`);
  process.exit(failures.length ? 1 : 0);
}

const isMain = process.argv[1] && /render-cils-v1\.mts$/.test(process.argv[1].replace(/\\/g, "/"));
if (isMain) main().catch((e) => { console.error("RENDER FAILED TO RUN:", e); process.exit(1); });

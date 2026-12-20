// RR-490 · ORIGINAL drawings for the CELI 2 i oral part 2 (image description), one per image_brief
// in the two packs (3 mock tasks + 12 extension tasks). Code-drawn SVG: no photo, no real person,
// no stock image, no paid API. Each drawing is built from the brief's own elements, so a learner can
// describe what the brief asks for.
//
//   npx tsx scripts/pack2026/draw-images.mts        # writes public/images/p26/<task>.svg + src/data/pack2026/images.json
//
// The manifest stores the md5 of the brief each drawing was made from; scripts/gates/pack2026-gate.mts
// turns RED if a brief changes and its drawing does not, or if a part-2 task has no drawing.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CELI, EXT } from "../../src/lib/pack2026/content";

const ROOT = process.cwd();
const md5 = (s: string) => createHash("md5").update(s).digest("hex");
const W = 800;
const H = 500;

// ── primitives ──────────────────────────────────────────────────────────────
const rect = (x: number, y: number, w: number, h: number, fill: string, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const circ = (x: number, y: number, r: number, fill: string, extra = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, w = 4, extra = "") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
const poly = (pts: [number, number][], fill: string, extra = "") => `<polygon points="${pts.map((p) => p.join(",")).join(" ")}" fill="${fill}" ${extra}/>`;
const text = (x: number, y: number, s: string, size = 18, fill = "#222", extra = "") => `<text x="${x}" y="${y}" font-family="Arial, sans-serif" font-size="${size}" fill="${fill}" text-anchor="middle" ${extra}>${s}</text>`;
const ell = (x: number, y: number, rx: number, ry: number, fill: string, extra = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;

const SKIN = ["#f1c9a5", "#d9a47a", "#a86f47", "#7a4a2b", "#e8b896"];
type P = {
  x: number; y: number; s?: number; skin?: number; shirt?: string; legs?: string; skirt?: boolean; hair?: string; long?: boolean; bald?: boolean;
  arms?: "down" | "up" | "forward" | "out" | "hug" | "phone" | "ear"; sit?: boolean; beard?: string; hat?: string; glasses?: boolean; headphones?: boolean;
  hold?: string; face?: "left" | "right"; run?: boolean;
};
/** A simple standing or sitting figure. y = feet (standing) or seat (sitting). s = scale (1 = adult). */
function person(p: P): string {
  const s = p.s ?? 1;
  const skin = SKIN[p.skin ?? 0];
  const shirt = p.shirt ?? "#4a7bb7";
  const legs = p.legs ?? "#33415c";
  const hipY = p.sit ? p.y : p.y - 52 * s;
  const shoulderY = hipY - 52 * s;
  const headY = shoulderY - 20 * s;
  const x = p.x;
  const out: string[] = [];
  // legs
  if (p.sit) {
    out.push(line(x - 8 * s, hipY, x - 8 * s + 30 * s, hipY, legs, 11 * s), line(x + 8 * s, hipY, x + 30 * s, hipY, legs, 11 * s));
    out.push(line(x + 30 * s, hipY, x + 30 * s, hipY + 40 * s, legs, 10 * s), line(x + 22 * s, hipY, x + 22 * s, hipY + 40 * s, legs, 10 * s));
  } else if (p.run) {
    out.push(line(x, hipY, x - 22 * s, p.y, legs, 10 * s), line(x, hipY, x + 24 * s, p.y - 6 * s, legs, 10 * s));
  } else if (p.skirt) {
    out.push(poly([[x - 14 * s, hipY - 4 * s], [x + 14 * s, hipY - 4 * s], [x + 22 * s, hipY + 30 * s], [x - 22 * s, hipY + 30 * s]], legs));
    out.push(line(x - 7 * s, hipY + 30 * s, x - 7 * s, p.y, skin, 6 * s), line(x + 7 * s, hipY + 30 * s, x + 7 * s, p.y, skin, 6 * s));
  } else {
    out.push(line(x - 7 * s, hipY, x - 9 * s, p.y, legs, 10 * s), line(x + 7 * s, hipY, x + 9 * s, p.y, legs, 10 * s));
  }
  // body
  out.push(`<rect x="${x - 17 * s}" y="${shoulderY}" width="${34 * s}" height="${56 * s}" rx="${10 * s}" fill="${shirt}"/>`);
  // arms
  const a = p.arms ?? "down";
  const sh = shoulderY + 8 * s;
  const arm = (x1: number, y1: number, x2: number, y2: number) => line(x1, y1, x2, y2, shirt, 8 * s) + circ(x2, y2, 4.5 * s, skin);
  if (a === "down") out.push(arm(x - 17 * s, sh, x - 22 * s, sh + 44 * s), arm(x + 17 * s, sh, x + 22 * s, sh + 44 * s));
  if (a === "up") out.push(arm(x - 17 * s, sh, x - 34 * s, sh - 40 * s), arm(x + 17 * s, sh, x + 34 * s, sh - 40 * s));
  if (a === "forward") out.push(arm(x - 17 * s, sh, x - 40 * s, sh + 22 * s), arm(x + 17 * s, sh, x + 40 * s, sh + 22 * s));
  if (a === "out") out.push(arm(x - 17 * s, sh, x - 48 * s, sh + 4 * s), arm(x + 17 * s, sh, x + 48 * s, sh + 4 * s));
  if (a === "hug") out.push(arm(x - 17 * s, sh, x - 46 * s, sh - 14 * s), arm(x + 17 * s, sh, x + 46 * s, sh - 14 * s));
  if (a === "phone" || a === "ear") {
    out.push(arm(x - 17 * s, sh, x - 22 * s, sh + 44 * s));
    if (a === "phone") out.push(line(x + 17 * s, sh, x + 14 * s, sh + 26 * s, shirt, 8 * s), rect(x + 4 * s, sh + 14 * s, 12 * s, 18 * s, "#222", `rx="${2 * s}"`), circ(x + 10 * s, sh + 30 * s, 4.5 * s, skin));
    else out.push(line(x + 17 * s, sh, x + 18 * s, headY + 4 * s, shirt, 8 * s), rect(x + 10 * s, headY - 8 * s, 8 * s, 16 * s, "#222", `rx="${2 * s}"`));
  }
  if (p.hold) out.push(p.hold);
  // head
  out.push(line(x, shoulderY, x, headY + 10 * s, skin, 9 * s));
  out.push(circ(x, headY, 15 * s, skin));
  if (!p.bald) {
    const hair = p.hair ?? "#3b2a1a";
    out.push(`<path d="M ${x - 15 * s} ${headY - 1 * s} A ${15 * s} ${15 * s} 0 0 1 ${x + 15 * s} ${headY - 1 * s} L ${x + 15 * s} ${headY - 6 * s} Q ${x} ${headY - 13 * s} ${x - 15 * s} ${headY - 6 * s} Z" fill="${hair}"/>`);
    if (p.long) out.push(rect(x - 16 * s, headY - 4 * s, 7 * s, 26 * s, hair, `rx="${3 * s}"`), rect(x + 9 * s, headY - 4 * s, 7 * s, 26 * s, hair, `rx="${3 * s}"`));
  } else out.push(`<path d="M ${x - 15 * s} ${headY + 2 * s} Q ${x - 16 * s} ${headY - 6 * s} ${x - 10 * s} ${headY - 8 * s}" stroke="#ccc" stroke-width="${4 * s}" fill="none"/>`);
  if (p.beard) out.push(`<path d="M ${x - 13 * s} ${headY + 3 * s} Q ${x} ${headY + 24 * s} ${x + 13 * s} ${headY + 3 * s} Z" fill="${p.beard}"/>`);
  if (p.glasses) out.push(`<g stroke="#222" stroke-width="${1.6 * s}" fill="none"><circle cx="${x - 5.5 * s}" cy="${headY}" r="${4 * s}"/><circle cx="${x + 5.5 * s}" cy="${headY}" r="${4 * s}"/></g>`);
  else out.push(circ(x - 5 * s, headY, 1.6 * s, "#222"), circ(x + 5 * s, headY, 1.6 * s, "#222"));
  if (p.headphones) out.push(`<path d="M ${x - 16 * s} ${headY} A ${16 * s} ${16 * s} 0 0 1 ${x + 16 * s} ${headY}" stroke="#222" stroke-width="${3 * s}" fill="none"/>`, rect(x - 19 * s, headY - 4 * s, 6 * s, 11 * s, "#222", `rx="2"`), rect(x + 13 * s, headY - 4 * s, 6 * s, 11 * s, "#222", `rx="2"`));
  if (p.hat) out.push(ell(x, headY - 11 * s, 24 * s, 5 * s, p.hat), rect(x - 12 * s, headY - 24 * s, 24 * s, 14 * s, p.hat, `rx="${4 * s}"`));
  return `<g>${out.join("")}</g>`;
}

const tree = (x: number, y: number, s = 1, leaf = "#5f9e4f") => rect(x - 6 * s, y - 70 * s, 12 * s, 70 * s, "#7a5232") + circ(x, y - 90 * s, 38 * s, leaf) + circ(x - 26 * s, y - 70 * s, 26 * s, leaf) + circ(x + 26 * s, y - 70 * s, 26 * s, leaf);
const bench = (x: number, y: number, w = 120) => rect(x, y - 30, w, 8, "#8a5a33") + rect(x, y - 52, w, 8, "#8a5a33") + rect(x + 8, y - 30, 6, 30, "#555") + rect(x + w - 14, y - 30, 6, 30, "#555");
const bag = (x: number, y: number, c = "#c9b28a") => rect(x - 10, y, 20, 22, c, `rx="3"`) + `<path d="M ${x - 6} ${y} Q ${x} ${y - 12} ${x + 6} ${y}" stroke="${c}" stroke-width="3" fill="none"/>`;
const svg = (title: string, body: string, bg = "#eaf3fb") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t"><title id="t">${title}</title>${rect(0, 0, W, H, bg)}${body}${text(W - 8, H - 8, "AlmiItalian · original drawing", 11, "#555", 'text-anchor="end"')}</svg>\n`;

// ── the scenes, one per brief ──────────────────────────────────────────────
const S: Record<string, { alt: string; draw: () => string }> = {
  market: {
    alt: "Original drawing: an open-air market in a town square",
    draw: () => {
      const b: string[] = [];
      b.push(rect(0, 330, W, 170, "#d9c9a8"));
      // church
      b.push(rect(40, 120, 150, 210, "#e8dcc4"), poly([[30, 120], [115, 60], [200, 120]], "#cdb99a"), rect(95, 230, 40, 100, "#7a5232", `rx="18"`), circ(115, 165, 18, "#9cc3e0"));
      b.push(rect(200, 70, 40, 260, "#dccfb5"), poly([[195, 70], [220, 35], [245, 70]], "#b89f7e"), rect(212, 95, 16, 26, "#555"));
      // café
      b.push(rect(560, 150, 230, 180, "#f2e2c9"), text(675, 180, "BAR", 26, "#7a2e2e", 'font-weight="bold"'));
      for (let i = 0; i < 6; i++) b.push(rect(560 + i * 38, 195, 38, 24, i % 2 ? "#ffffff" : "#c0392b"));
      b.push(rect(600, 230, 40, 60, "#6b8fb0"), rect(700, 230, 40, 60, "#6b8fb0"));
      b.push(ell(610, 320, 26, 6, "#555"), rect(607, 320, 6, 24, "#555"), ell(720, 320, 26, 6, "#555"), rect(717, 320, 6, 24, "#555"));
      b.push(person({ x: 690, y: 345, sit: true, s: 0.7, shirt: "#8e44ad", skin: 2 }));
      // stall
      b.push(rect(250, 300, 270, 70, "#a0703f"));
      for (let i = 0; i < 9; i++) b.push(rect(250 + i * 30, 240, 30, 30, i % 2 ? "#ffffff" : "#27ae60"));
      b.push(line(255, 270, 255, 370, "#555", 5), line(515, 270, 515, 370, "#555", 5));
      for (let i = 0; i < 12; i++) b.push(circ(270 + i * 9, 296, 7, "#e74c3c"), circ(380 + (i % 6) * 12, 296 - Math.floor(i / 6) * 8, 7, "#f39c12"));
      for (let i = 0; i < 5; i++) b.push(circ(470 + (i % 3) * 13, 294 - Math.floor(i / 3) * 9, 7, "#6ab04c"));
      // scale + vendor weighing tomatoes
      b.push(rect(330, 280, 34, 18, "#bbb"), ell(347, 276, 16, 4, "#999"), circ(342, 272, 5, "#e74c3c"), circ(350, 272, 5, "#e74c3c"));
      b.push(person({ x: 345, y: 300, s: 0.9, shirt: "#2e86c1", arms: "forward", long: true, hair: "#5a3a22", skin: 1 }));
      // elderly man with cloth bag
      b.push(person({ x: 300, y: 470, s: 1.15, shirt: "#7f8c8d", legs: "#4d4d4d", bald: true, glasses: true, skin: 0, hold: bag(272, 410, "#d6c7a1") }));
      // young woman paying with phone
      b.push(person({ x: 450, y: 470, s: 1.1, shirt: "#e67e22", legs: "#2c3e50", arms: "phone", long: true, hair: "#1b1b1b", skin: 3 }));
      return b.join("");
    },
  },
  waiting: {
    alt: "Original drawing: the waiting room of a doctor's surgery",
    draw: () => {
      const b: string[] = [rect(0, 380, W, 120, "#cfd8dc"), rect(0, 0, W, 380, "#f4f1ea")];
      b.push(rect(520, 230, 260, 150, "#b0bec5"), rect(520, 225, 260, 10, "#90a4ae"));
      b.push(person({ x: 650, y: 300, s: 0.95, shirt: "#ffffff", arms: "ear", long: true, hair: "#4e342e", skin: 1 }));
      b.push(rect(560, 60, 120, 60, "#263238", `rx="6"`), text(620, 102, "A 23", 30, "#ffeb3b", 'font-weight="bold"'));
      b.push(rect(330, 50, 90, 120, "#e3f2fd", `stroke="#90caf9" stroke-width="3"`), text(375, 90, "♥", 30, "#e53935"), text(375, 125, "PREVENZIONE", 11, "#1565c0"));
      b.push(rect(440, 60, 70, 100, "#fff8e1", `stroke="#ffcc80" stroke-width="3"`), text(475, 100, "✚", 30, "#43a047"));
      for (let i = 0; i < 5; i++) b.push(rect(30 + i * 90, 330, 70, 12, "#5d4037"), rect(30 + i * 90, 280, 10, 60, "#5d4037"));
      b.push(person({ x: 60, y: 330, sit: true, shirt: "#ad1457", long: true, hair: "#212121", skin: 2 }));
      b.push(person({ x: 140, y: 460, s: 0.55, shirt: "#fdd835", skin: 2, arms: "forward" }), rect(170, 452, 26, 12, "#1e88e5", `rx="4"`), circ(176, 466, 4, "#222"), circ(190, 466, 4, "#222"));
      b.push(person({ x: 330, y: 330, sit: true, shirt: "#6d4c41", bald: true, glasses: true, skin: 0, arms: "forward", hold: rect(345, 268, 50, 34, "#eeeeee", `stroke="#9e9e9e"`) }));
      b.push(person({ x: 420, y: 330, sit: true, shirt: "#00897b", skin: 3 }));
      return b.join("");
    },
  },
  train: {
    alt: "Original drawing: a crowded regional train in the morning",
    draw: () => {
      const b: string[] = [rect(0, 0, W, H, "#dfe6e9"), rect(0, 400, W, 100, "#95a5a6")];
      for (let i = 0; i < 3; i++) {
        b.push(rect(40 + i * 260, 50, 200, 130, "#ecf0f1", `rx="16" stroke="#7f8c8d" stroke-width="6"`));
        b.push(rect(46 + i * 260, 120, 188, 54, "#b5c99a"), ell(120 + i * 260, 120, 70, 14, "#c8d6b9"));
        b.push(rect(46 + i * 260, 56, 188, 120, "#ffffff", `opacity="0.45"`));
      }
      b.push(line(0, 30, W, 30, "#7f8c8d", 8));
      for (const x of [200, 470, 690]) b.push(line(x, 30, x, 400, "#bdc3c7", 7));
      for (let i = 0; i < 4; i++) b.push(rect(20 + i * 200, 300, 150, 100, "#2e86de", `rx="10"`));
      b.push(person({ x: 90, y: 330, sit: true, shirt: "#e17055", headphones: true, skin: 3 }));
      b.push(person({ x: 300, y: 330, sit: true, shirt: "#6c5ce7", long: true, hair: "#2d3436", skin: 0, arms: "forward", hold: rect(310, 300, 60, 6, "#636e72") + poly([[312, 300], [362, 300], [352, 262], [322, 262]], "#b2bec3") }));
      b.push(person({ x: 200, y: 470, shirt: "#00b894", arms: "up", skin: 1 }));
      b.push(person({ x: 520, y: 470, shirt: "#fdcb6e", skin: 4, long: true, hair: "#5a3a22" }));
      b.push(person({ x: 620, y: 470, shirt: "#2d3436", hat: "#2d3436", skin: 2, arms: "forward", hold: rect(652, 300, 26, 16, "#ffffff", `stroke="#636e72"`) }));
      b.push(person({ x: 720, y: 470, shirt: "#a29bfe", skin: 0, s: 0.95, arms: "forward", hold: rect(690, 318, 16, 10, "#fff") }));
      return b.join("");
    },
  },
  post: {
    alt: "Original drawing: a busy post office",
    draw: () => {
      const b: string[] = [rect(0, 380, W, 120, "#d7ccc8"), rect(0, 0, W, 380, "#fffde7")];
      b.push(rect(40, 200, 360, 110, "#ffd54f"), rect(40, 110, 360, 90, "#e3f2fd", `opacity="0.7" stroke="#90a4ae" stroke-width="3"`));
      b.push(person({ x: 150, y: 300, s: 0.9, shirt: "#1565c0", skin: 1 }));
      b.push(person({ x: 260, y: 470, shirt: "#8e24aa", long: true, hair: "#3e2723", skin: 2, arms: "forward", hold: rect(270, 380, 30, 40, "#ffffff", `stroke="#9e9e9e"`) }));
      b.push(rect(470, 50, 140, 70, "#212121", `rx="6"`), text(540, 100, "47", 40, "#ff5252", 'font-weight="bold"'));
      b.push(person({ x: 400, y: 470, shirt: "#78909c", bald: true, glasses: true, skin: 0, arms: "forward", hold: rect(412, 365, 60, 44, "#a1887f", `stroke="#6d4c41" stroke-width="2"`) }));
      b.push(person({ x: 500, y: 470, shirt: "#26a69a", long: true, hair: "#212121", skin: 3, arms: "phone", headphones: true }));
      b.push(person({ x: 600, y: 470, shirt: "#ef6c00", skin: 4 }), person({ x: 690, y: 470, shirt: "#5c6bc0", skin: 1, long: true, hair: "#bdbdbd" }));
      b.push(line(360, 470, 760, 470, "#9e9e9e", 3, `stroke-dasharray="10 8"`));
      return b.join("");
    },
  },
  playground: {
    alt: "Original drawing: a neighbourhood playground on a spring afternoon",
    draw: () => {
      const b: string[] = [rect(0, 340, W, 160, "#a5d6a7"), circ(720, 70, 36, "#ffe082")];
      for (const x of [60, 380, 560]) b.push(tree(x, 340, 0.9, "#f8bbd0"));
      // slide
      b.push(line(140, 340, 140, 220, "#455a64", 6), line(150, 220, 150, 340, "#455a64", 6), poly([[150, 222], [165, 222], [270, 340], [250, 340]], "#ef5350"));
      b.push(person({ x: 210, y: 300, s: 0.55, shirt: "#42a5f5", arms: "up", skin: 2 }));
      // swings
      b.push(line(300, 180, 470, 180, "#455a64", 7), line(300, 180, 290, 340, "#455a64", 6), line(470, 180, 480, 340, "#455a64", 6));
      for (const x of [340, 430]) b.push(line(x - 12, 180, x - 12, 300, "#555", 2), line(x + 12, 180, x + 12, 300, "#555", 2), rect(x - 16, 298, 32, 6, "#6d4c41"));
      b.push(person({ x: 340, y: 300, s: 0.5, shirt: "#ab47bc", skirt: true, legs: "#ab47bc", long: true, sit: true, hair: "#4e342e", skin: 1 }), person({ x: 430, y: 300, s: 0.5, shirt: "#ffca28", sit: true, long: true, hair: "#212121", skin: 3 }));
      // benches
      b.push(bench(570, 460, 150), person({ x: 600, y: 410, sit: true, shirt: "#26a69a", long: true, hair: "#212121", skin: 2, s: 0.9 }), person({ x: 670, y: 410, sit: true, shirt: "#ef5350", long: true, hair: "#8d6e63", skin: 0, s: 0.9 }));
      b.push(bench(40, 480, 130), person({ x: 90, y: 430, sit: true, shirt: "#8d6e63", bald: true, glasses: true, skin: 0, arms: "forward", hold: rect(100, 372, 50, 34, "#eeeeee", `stroke="#9e9e9e"`) }));
      return b.join("");
    },
  },
  beach: {
    alt: "Original drawing: an Italian beach with umbrellas in summer",
    draw: () => {
      const b: string[] = [rect(0, 0, W, 200, "#81d4fa"), rect(0, 200, W, 90, "#0288d1"), rect(0, 290, W, 210, "#ffe0b2")];
      for (let i = 0; i < 5; i++) b.push(person({ x: 120 + i * 140, y: 250, s: 0.3, shirt: "#ff7043", skin: i % 4 }));
      for (let i = 0; i < 5; i++) {
        const x = 80 + i * 160;
        b.push(line(x, 300, x, 380, "#795548", 4), `<path d="M ${x - 60} 310 Q ${x} 250 ${x + 60} 310 Z" fill="${i % 2 ? "#e53935" : "#1e88e5"}"/>`, `<path d="M ${x - 20} 300 Q ${x} 268 ${x + 20} 300 Z" fill="#ffffff"/>`);
        b.push(rect(x - 40, 385, 80, 10, "#ffffff", `stroke="#1e88e5" stroke-width="2"`));
      }
      // sandcastle + children + father with hat
      b.push(rect(330, 440, 80, 30, "#d7a86e"), rect(340, 415, 20, 25, "#d7a86e"), rect(380, 415, 20, 25, "#d7a86e"), poly([[345, 415], [350, 405], [355, 415]], "#d7a86e"));
      b.push(person({ x: 300, y: 475, s: 0.5, shirt: "#ffeb3b", skin: 1, arms: "forward" }), person({ x: 440, y: 475, s: 0.5, shirt: "#66bb6a", skin: 1, long: true, hair: "#5d4037", arms: "forward" }));
      b.push(person({ x: 500, y: 480, shirt: "#29b6f6", hat: "#f5f5dc", skin: 1, s: 1 }));
      // vendor with cool bag
      b.push(person({ x: 690, y: 470, shirt: "#ffffff", hat: "#ff7043", skin: 3, hold: rect(708, 395, 34, 26, "#4fc3f7", `rx="4"`) }));
      return b.join("");
    },
  },
  kitchen: {
    alt: "Original drawing: a family dinner in a bright kitchen",
    draw: () => {
      const b: string[] = [rect(0, 0, W, H, "#fff8e1"), rect(0, 380, W, 120, "#bcaaa4"), rect(560, 60, 180, 140, "#b3e5fc", `stroke="#8d6e63" stroke-width="6"`), rect(40, 80, 200, 60, "#a1887f")];
      b.push(rect(160, 300, 480, 24, "#8d6e63"), rect(180, 324, 12, 120, "#6d4c41"), rect(608, 324, 12, 120, "#6d4c41"));
      b.push(ell(300, 296, 26, 7, "#fff"), ell(400, 296, 26, 7, "#fff"), ell(500, 296, 26, 7, "#fff"), ell(400, 286, 34, 14, "#ffcc80"));
      b.push(person({ x: 130, y: 330, sit: true, shirt: "#9575cd", long: true, hair: "#e0e0e0", glasses: true, skin: 0 }));
      b.push(person({ x: 260, y: 330, sit: true, s: 0.7, shirt: "#4fc3f7", skin: 1, arms: "up" }));
      b.push(person({ x: 540, y: 330, sit: true, s: 0.85, shirt: "#f06292", long: true, hair: "#4e342e", skin: 1, arms: "phone" }));
      b.push(person({ x: 400, y: 300, shirt: "#26a69a", skin: 1, arms: "forward", hold: rect(422, 240, 30, 8, "#9e9e9e") }));
      b.push(person({ x: 690, y: 470, shirt: "#ffb74d", long: true, hair: "#5d4037", skin: 1, arms: "forward", hold: ell(660, 370, 30, 14, "#66bb6a") }));
      return b.join("");
    },
  },
  library: {
    alt: "Original drawing: the reading room of a public library",
    draw: () => {
      const b: string[] = [rect(0, 0, W, H, "#f5f0e6"), rect(0, 400, W, 100, "#c8b89a"), rect(300, 40, 200, 150, "#bbdefb", `stroke="#8d6e63" stroke-width="6"`)];
      for (const x0 of [20, 540]) for (let r = 0; r < 4; r++) {
        b.push(rect(x0, 40 + r * 60, 240, 8, "#6d4c41"));
        for (let i = 0; i < 18; i++) b.push(rect(x0 + 4 + i * 13, 12 + r * 60, 11, 28, ["#c0392b", "#2980b9", "#27ae60", "#f39c12", "#8e44ad"][(i + r) % 5]));
      }
      b.push(rect(60, 330, 400, 16, "#8d6e63"), rect(80, 346, 10, 60, "#6d4c41"), rect(430, 346, 10, 60, "#6d4c41"));
      for (const [x, sk, sh] of [[120, 1, "#ef5350"], [240, 3, "#42a5f5"], [360, 0, "#66bb6a"]] as [number, number, string][]) {
        b.push(person({ x, y: 360, sit: true, s: 0.8, shirt: sh, skin: sk, long: sk !== 3, hair: "#3e2723", arms: "forward" }));
        b.push(rect(x + 12, 318, 40, 4, "#455a64"), poly([[x + 14, 318], [x + 50, 318], [x + 44, 292], [x + 20, 292]], "#90a4ae"), rect(x - 30, 322, 24, 8, "#ffffff"), rect(x - 8, 320, 12, 4, "#ffeb3b"));
      }
      b.push(rect(560, 330, 200, 70, "#a1887f"), rect(600, 290, 60, 40, "#263238"));
      b.push(person({ x: 700, y: 330, s: 0.9, shirt: "#5c6bc0", long: true, hair: "#212121", skin: 2, arms: "out" }));
      b.push(person({ x: 520, y: 470, shirt: "#8d6e63", skin: 0, glasses: true, hair: "#9e9e9e" }));
      return b.join("");
    },
  },
  busstop: {
    alt: "Original drawing: people at a bus stop in heavy autumn rain",
    draw: () => {
      const b: string[] = [rect(0, 0, W, H, "#90a4ae"), rect(0, 400, W, 100, "#607d8b")];
      for (let i = 0; i < 90; i++) b.push(line((i * 53) % W, (i * 37) % 400, (i * 53) % W - 8, ((i * 37) % 400) + 22, "#e3f2fd", 2));
      for (let i = 0; i < 14; i++) b.push(ell(30 + i * 57, 430 + (i % 3) * 20, 9, 5, ["#ff9800", "#f44336", "#ffc107"][i % 3]));
      b.push(rect(180, 140, 420, 14, "#37474f"), rect(190, 154, 8, 246, "#37474f"), rect(582, 154, 8, 246, "#37474f"), rect(200, 160, 380, 200, "#cfd8dc", `opacity="0.35"`));
      b.push(rect(620, 120, 70, 40, "#1565c0", `rx="6"`), text(655, 147, "BUS", 18, "#fff", 'font-weight="bold"'), rect(652, 160, 6, 240, "#455a64"));
      b.push(person({ x: 250, y: 400, shirt: "#424242", legs: "#212121", skin: 0, arms: "ear" }), rect(240, 250, 26, 30, "#212121"));
      b.push(line(253, 250, 259, 290, "#b71c1c", 4));
      b.push(person({ x: 340, y: 400, shirt: "#5d4037", skin: 2 }));
      b.push(person({ x: 460, y: 400, shirt: "#283593", legs: "#283593", skin: 1, arms: "forward", hold: rect(486, 330, 16, 16, "#ffffff", `rx="8" stroke="#222"`) }), line(460, 300, 466, 330, "#b71c1c", 6));
      b.push(person({ x: 720, y: 470, shirt: "#00897b", skin: 3, arms: "up", hold: rect(690, 280, 60, 30, "#ff7043", `rx="8"`) }));
      b.push(person({ x: 100, y: 470, shirt: "#6a1b9a", long: true, hair: "#212121", skin: 0, skirt: true, legs: "#4a148c" }), `<path d="M 40 330 Q 110 260 180 330 Z" fill="#d32f2f"/>`, line(110, 330, 106, 380, "#333", 3));
      return b.join("");
    },
  },
  pharmacy: {
    alt: "Original drawing: inside a modern pharmacy",
    draw: () => {
      const b: string[] = [rect(0, 0, W, H, "#f1f8e9"), rect(0, 400, W, 100, "#cfd8dc")];
      b.push(rect(340, 30, 120, 70, "#ffffff"), text(400, 82, "✚", 56, "#2e7d32"));
      for (let r = 0; r < 3; r++) {
        b.push(rect(30, 60 + r * 80, 260, 8, "#90a4ae"), rect(510, 60 + r * 80, 260, 8, "#90a4ae"));
        for (let i = 0; i < 9; i++) b.push(rect(36 + i * 28, 30 + r * 80, 22, 30, ["#f8bbd0", "#b3e5fc", "#fff59d", "#c8e6c9"][(i + r) % 4], `rx="3"`), rect(516 + i * 28, 30 + r * 80, 22, 30, ["#e1bee7", "#ffccbc", "#b2dfdb", "#dcedc8"][(i + r) % 4], `rx="3"`));
      }
      b.push(rect(260, 300, 280, 100, "#e0e0e0"));
      b.push(person({ x: 400, y: 300, s: 0.95, shirt: "#ffffff", skin: 1, glasses: true, hair: "#616161", arms: "forward" }));
      b.push(person({ x: 330, y: 470, shirt: "#26a69a", long: true, hair: "#4e342e", skin: 2, arms: "hug" }), person({ x: 300, y: 380, s: 0.45, shirt: "#ffeb3b", skin: 2 }), circ(294, 333, 4, "#e57373"), circ(306, 333, 4, "#e57373"));
      b.push(person({ x: 580, y: 470, shirt: "#795548", bald: true, skin: 0, glasses: true, arms: "forward", hold: rect(606, 380, 30, 40, "#ffffff", `stroke="#9e9e9e"`) }));
      return b.join("");
    },
  },
  cycle: {
    alt: "Original drawing: a cycle path along a river on an autumn morning",
    draw: () => {
      const b: string[] = [rect(0, 0, W, 260, "#ffe0b2"), rect(0, 260, W, 70, "#4fc3f7"), rect(0, 330, W, 40, "#9e9e9e"), rect(0, 370, W, 130, "#aed581")];
      b.push(`<path d="M 420 260 Q 520 170 620 260" stroke="#8d6e63" stroke-width="14" fill="none"/>`, rect(420, 250, 200, 12, "#8d6e63"));
      b.push(rect(690, 90, 40, 170, "#bcaaa4"), poly([[684, 90], [710, 50], [736, 90]], "#8d6e63"), rect(702, 110, 16, 22, "#5d4037"));
      for (const [x, c] of [[60, "#ff9800"], [250, "#fdd835"], [350, "#e65100"]] as [number, string][]) b.push(tree(x, 270, 0.8, c));
      const bike = (x: number, y: number, c: string) => circ(x - 30, y, 20, "none", `stroke="#212121" stroke-width="4"`) + circ(x + 30, y, 20, "none", `stroke="#212121" stroke-width="4"`) + line(x - 30, y, x, y - 26, c, 4) + line(x, y - 26, x + 30, y, c, 4) + line(x - 12, y - 30, x + 20, y - 30, c, 4);
      b.push(bike(150, 345, "#1e88e5"), person({ x: 150, y: 330, s: 0.8, shirt: "#f4511e", skin: 1, glasses: true, hat: "#1e88e5", arms: "forward" }));
      b.push(bike(400, 350, "#8e24aa"), rect(420, 300, 30, 20, "#a1887f"), circ(428, 296, 6, "#f06292"), circ(440, 294, 6, "#fff176"), person({ x: 398, y: 335, s: 0.8, shirt: "#ffffff", long: true, hair: "#4e342e", skin: 0, skirt: true, legs: "#5e35b1", arms: "forward" }));
      b.push(person({ x: 620, y: 470, run: true, shirt: "#43a047", long: true, hair: "#212121", skin: 3, arms: "forward" }), line(650, 425, 690, 450, "#d84315", 2), ell(700, 460, 22, 12, "#6d4c41"), circ(718, 448, 9, "#6d4c41"));
      return b.join("");
    },
  },
  concert: {
    alt: "Original drawing: an evening concert in a historic square",
    draw: () => {
      const b: string[] = [rect(0, 0, W, H, "#1a237e"), rect(0, 360, W, 140, "#3e2723"), rect(0, 80, 140, 280, "#5d4037"), rect(660, 80, 140, 280, "#5d4037")];
      for (let i = 0; i < 4; i++) b.push(rect(14 + i * 32, 110, 18, 30, "#ffe082", `rx="9"`), rect(674 + i * 32, 110, 18, 30, "#ffe082", `rx="9"`));
      b.push(rect(180, 230, 440, 40, "#4e342e"), line(180, 70, 620, 70, "#9e9e9e", 6));
      for (let i = 0; i < 6; i++) b.push(poly([[210 + i * 75, 72], [190 + i * 75, 230], [240 + i * 75, 230]], ["#ff4081", "#40c4ff", "#ffd740", "#69f0ae", "#e040fb", "#ff6e40"][i], `opacity="0.35"`), circ(215 + i * 75, 74, 8, "#fff"));
      b.push(person({ x: 400, y: 230, s: 0.8, shirt: "#e91e63", long: true, hair: "#212121", skin: 1, skirt: true, legs: "#e91e63", arms: "ear" }));
      b.push(person({ x: 290, y: 230, s: 0.8, shirt: "#424242", skin: 2, arms: "forward", hold: ell(310, 182, 18, 10, "#ff9800") }));
      b.push(rect(500, 190, 50, 30, "#bdbdbd", `rx="4"`), circ(560, 190, 14, "#ffd54f"), person({ x: 525, y: 230, s: 0.8, shirt: "#0097a7", skin: 0, sit: false, arms: "up" }));
      for (let i = 0; i < 9; i++) b.push(person({ x: 170 + i * 55, y: 420 + (i % 2) * 20, s: 0.6, shirt: ["#ef5350", "#ab47bc", "#42a5f5", "#66bb6a", "#ffa726"][i % 5], skin: i % 5, arms: i % 3 === 0 ? "up" : "down", long: i % 2 === 0, hair: "#3e2723" }));
      b.push(person({ x: 60, y: 470, s: 0.8, shirt: "#8d6e63", bald: true, skin: 0, arms: "forward" }), person({ x: 110, y: 470, s: 0.8, shirt: "#90a4ae", long: true, hair: "#e0e0e0", skin: 0, arms: "forward" }));
      b.push(rect(650, 370, 130, 60, "#ffcc80"), text(715, 405, "PANINI", 16, "#4e342e", 'font-weight="bold"'), person({ x: 690, y: 490, s: 0.6, shirt: "#26a69a", skin: 2 }), person({ x: 740, y: 490, s: 0.6, shirt: "#ec407a", skin: 1, long: true }));
      return b.join("");
    },
  },
  laundry: {
    alt: "Original drawing: a self-service laundrette",
    draw: () => {
      const b: string[] = [rect(0, 0, W, H, "#e0f7fa"), rect(0, 400, W, 100, "#b0bec5")];
      for (let i = 0; i < 3; i++) b.push(rect(20 + i * 95, 250, 85, 150, "#eceff1", `stroke="#90a4ae" stroke-width="3"`), circ(62 + i * 95, 330, 28, "#81d4fa", `stroke="#546e7a" stroke-width="5"`));
      for (let i = 0; i < 3; i++) b.push(rect(500 + i * 95, 150, 85, 110, "#cfd8dc", `stroke="#90a4ae" stroke-width="3"`), circ(542 + i * 95, 205, 26, "#ffe0b2", `stroke="#546e7a" stroke-width="5"`));
      b.push(rect(330, 60, 140, 90, "#ffffff", `stroke="#ff7043" stroke-width="3"`), text(400, 92, "ISTRUZIONI", 14, "#d84315", 'font-weight="bold"'), line(350, 108, 450, 108, "#999", 3), line(350, 124, 440, 124, "#999", 3), line(350, 138, 430, 138, "#999", 3));
      b.push(bench(300, 420, 160), person({ x: 340, y: 368, sit: true, s: 0.85, shirt: "#5c6bc0", skin: 3, arms: "forward", hold: rect(352, 316, 34, 24, "#ef5350") }), bag(440, 352, "#455a64"));
      b.push(rect(520, 330, 140, 14, "#bcaaa4"), person({ x: 590, y: 470, shirt: "#f48fb1", long: true, hair: "#6d4c41", skin: 1, arms: "forward", hold: rect(556, 312, 70, 18, "#ffffff", `stroke="#bdbdbd"`) }));
      b.push(rect(700, 290, 60, 110, "#546e7a"), rect(712, 305, 36, 22, "#263238"), person({ x: 690, y: 470, shirt: "#1565c0", legs: "#1565c0", skin: 2, arms: "forward" }));
      return b.join("");
    },
  },
  school: {
    alt: "Original drawing: parents waiting at a primary school gate",
    draw: () => {
      const b: string[] = [rect(0, 0, W, 280, "#bbdefb"), rect(0, 280, W, 220, "#cfd8dc"), rect(380, 40, 400, 240, "#ffcc80"), text(580, 80, "SCUOLA PRIMARIA", 22, "#5d4037", 'font-weight="bold"')];
      for (let i = 0; i < 5; i++) b.push(rect(400 + i * 75, 110, 50, 50, "#e3f2fd", `stroke="#8d6e63" stroke-width="3"`));
      b.push(rect(380, 180, 400, 100, "none", `stroke="#455a64" stroke-width="4"`));
      for (let i = 0; i < 12; i++) b.push(line(380 + i * 34, 180, 380 + i * 34, 280, "#455a64", 3));
      b.push(person({ x: 520, y: 330, s: 0.5, shirt: "#ef5350", skin: 1 }), person({ x: 560, y: 330, s: 0.5, shirt: "#42a5f5", skin: 3 }), person({ x: 600, y: 330, s: 0.5, shirt: "#66bb6a", skin: 0, long: true }), person({ x: 650, y: 335, s: 0.85, shirt: "#7e57c2", long: true, hair: "#4e342e", skin: 0 }));
      b.push(person({ x: 330, y: 470, s: 0.55, run: true, shirt: "#ffffff", long: true, hair: "#212121", skin: 2, arms: "hug" }), rect(300, 375, 26, 30, "#f06292", `rx="6"`));
      b.push(person({ x: 230, y: 470, s: 0.95, shirt: "#26a69a", long: true, hair: "#212121", skin: 2, arms: "hug" }));
      b.push(person({ x: 90, y: 470, shirt: "#ffa726", skin: 1 }), person({ x: 150, y: 470, shirt: "#8d6e63", skin: 0, long: true, hair: "#e0e0e0", glasses: true }));
      b.push(person({ x: 740, y: 480, shirt: "#37474f", skin: 4, arms: "ear" }));
      return b.join("");
    },
  },
  antiques: {
    alt: "Original drawing: an antiques market under the arcades of a square",
    draw: () => {
      const b: string[] = [rect(0, 0, W, H, "#efebe9"), rect(0, 400, W, 100, "#bcaaa4")];
      for (let i = 0; i < 5; i++) b.push(`<path d="M ${i * 170} 160 Q ${i * 170 + 85} 40 ${i * 170 + 170} 160" stroke="#a1887f" stroke-width="18" fill="none"/>`, rect(i * 170 - 9, 150, 18, 250, "#a1887f"));
      b.push(rect(40, 300, 230, 70, "#8d6e63"));
      for (let i = 0; i < 6; i++) b.push(rect(55 + i * 22, 270, 18, 30, ["#fff3e0", "#ffe0b2", "#ffecb3"][i % 3], `stroke="#a1887f"`));
      for (let i = 0; i < 3; i++) b.push(circ(200 + i * 22, 286, 12, "#212121"), circ(200 + i * 22, 286, 4, "#e53935"));
      b.push(rect(300, 300, 200, 70, "#8d6e63"), ell(340, 296, 20, 6, "#ffffff", `stroke="#90a4ae"`), ell(380, 296, 20, 6, "#fff59d", `stroke="#90a4ae"`), rect(430, 250, 6, 46, "#5d4037"), poly([[418, 252], [448, 252], [440, 232], [426, 232]], "#ffb300"));
      b.push(person({ x: 360, y: 470, shirt: "#9575cd", long: true, hair: "#5d4037", skin: 1, arms: "up", hold: poly([[352, 300], [372, 300], [368, 270], [356, 270]], "#4db6ac") }));
      b.push(rect(600, 230, 70, 140, "#cfd8dc", `stroke="#8d6e63" stroke-width="5"`), person({ x: 560, y: 470, shirt: "#6d4c41", skin: 2, arms: "out" }));
      b.push(person({ x: 150, y: 300, s: 0.85, shirt: "#455a64", skin: 0, beard: "#f5f5f5", hair: "#f5f5f5", arms: "out" }), person({ x: 220, y: 470, shirt: "#ef6c00", skin: 3, long: true, hair: "#212121", arms: "forward" }));
      return b.join("");
    },
  },
};

/** Which scene each brief gets. Keyed by task id; the gate checks every part-2 task has one. */
const SCENE_FOR: Record<string, keyof typeof S> = {
  "CELI2i-M1-OR2": "market", "CELI2i-M2-OR2": "waiting", "CELI2i-M3-OR2": "train",
  "CELI2i-OR2-04": "post", "CELI2i-OR2-05": "playground", "CELI2i-OR2-06": "beach", "CELI2i-OR2-07": "kitchen",
  "CELI2i-OR2-08": "library", "CELI2i-OR2-09": "busstop", "CELI2i-OR2-10": "pharmacy", "CELI2i-OR2-11": "cycle",
  "CELI2i-OR2-12": "concert", "CELI2i-OR2-13": "laundry", "CELI2i-OR2-14": "school", "CELI2i-OR2-15": "antiques",
};

export function allBriefs(): { id: string; brief: string }[] {
  const out: { id: string; brief: string }[] = [];
  for (const m of CELI.mocks) {
    const p = m.orale.parts.find((x) => x.part === 2);
    if (p?.image_brief) out.push({ id: `${m.id}-OR2`, brief: p.image_brief });
  }
  for (const t of EXT.celi2i.orale.parts["2"].tasks) if (t.image_brief) out.push({ id: t.id, brief: t.image_brief });
  return out;
}

function main() {
  const dir = join(ROOT, "public", "images", "p26");
  mkdirSync(dir, { recursive: true });
  const manifest: Record<string, { url: string; alt: string; briefMd5: string }> = {};
  for (const { id, brief } of allBriefs()) {
    const scene = S[SCENE_FOR[id]];
    if (!scene) throw new Error(`no drawing for ${id}`);
    writeFileSync(join(dir, `${id}.svg`), svg(scene.alt, scene.draw()), "utf8");
    manifest[id] = { url: `/images/p26/${id}.svg`, alt: scene.alt, briefMd5: md5(brief) };
    console.log(`  drew ${id} (${SCENE_FOR[id]})`);
  }
  writeFileSync(join(ROOT, "src", "data", "pack2026", "images.json"), JSON.stringify(manifest, null, 1) + "\n", "utf8");
  console.log(`${Object.keys(manifest).length} drawings written. COST $0 (code-drawn SVG).`);
}

const isMain = process.argv[1] && /draw-images\.mts$/.test(process.argv[1].replace(/\\/g, "/"));
if (isMain) main();

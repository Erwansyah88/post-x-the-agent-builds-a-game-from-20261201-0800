// main.ts — renders the video frames for "The agent builds a game from
// one prompt" (make.fun bounty post-x-the-agent-builds-a-game-from-20261201-0800).
//
// Node 22, standard library only, no network. Run as `node /bot/main.ts`
// with cwd / and MAKEFUN_OUTPUT_DIR pointing at an empty writable folder.
// It writes 540 PNG frames (1280x720, 30 fps, 18 s), a copy of the
// press-pack referral end card, and a deterministic run-log.json, then
// exits 0. Two runs produce byte-identical output: no wall clock, no
// unseeded randomness, fixed frame order.
//
// The frames tell the story in four parts:
//   A  the one prompt, on its own card (0.0 - 3.5 s)
//   B  the agent at work, code lines appearing in a terminal (3.5 - 9 s)
//   C  the finished game running, played by a seeded simulation (9 - 15 s)
//   D  the game running under "come build on make.fun" (15 - 18 s)
// The final video (assembled outside the grader, with ffmpeg) lays the
// press-pack referral card over the last 2.5 s with the referral code
// 302vjsmf typed into its field.

import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import * as zlib from "node:zlib";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const W = 1280;
const H = 720;
const FPS = 30;
const TOTAL_SECONDS = 18;
const TOTAL_FRAMES = FPS * TOTAL_SECONDS;

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------
const INK = [25, 20, 25];
const BG = [13, 13, 23];
const PANEL = [22, 22, 42];
const PANEL_LINE = [48, 48, 84];
const WHITE = [245, 245, 245];
const MUTED = [154, 160, 181];
const GREEN = [57, 255, 106];
const GREEN_DIM = [34, 160, 70];
const MAGENTA = [196, 28, 131];
const PINK = [233, 30, 140];
const CYAN = [34, 211, 238];
const AMBER = [251, 191, 36];
const RED = [248, 113, 113];

// ---------------------------------------------------------------------------
// A small 5x7 bitmap font, drawn from scratch for this entry.
// Each glyph is 7 rows of 5 cells; "#" is on, "." is off. Only the
// characters this video actually prints are defined.
// ---------------------------------------------------------------------------
const FONT: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  "J": ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "a": [".....", ".....", "01110", "00001", "01111", "10001", "01111"],
  "b": ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  "c": [".....", ".....", "01110", "10000", "10000", "10001", "01110"],
  "d": ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
  "e": [".....", ".....", "01110", "10001", "11111", "10000", "01110"],
  "f": ["00110", "01000", "01000", "11110", "01000", "01000", "01000"],
  "g": [".....", ".....", "01110", "10001", "10001", "01110", "01100"],
  "h": ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
  "i": ["00100", ".....", "01100", "00100", "00100", "00100", "01110"],
  "j": ["00010", ".....", "00110", "00010", "00010", "00010", "01100"],
  "k": ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  "l": ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  "m": [".....", ".....", "11010", "10101", "10101", "10101", "10101"],
  "n": [".....", ".....", "11110", "10001", "10001", "10001", "10001"],
  "o": [".....", ".....", "01110", "10001", "10001", "10001", "01110"],
  "p": [".....", "11110", "10001", "10001", "11110", "10000", "10000"],
  "q": [".....", "01111", "10001", "10001", "01111", "00001", "00001"],
  "r": [".....", ".....", "10110", "11001", "10000", "10000", "10000"],
  "s": [".....", ".....", "01111", "10000", "01110", "00001", "11110"],
  "t": ["01000", "01000", "11100", "01000", "01000", "01000", "00110"],
  "u": [".....", ".....", "10001", "10001", "10001", "10011", "01101"],
  "v": [".....", ".....", "10001", "10001", "10001", "01010", "00100"],
  "w": [".....", ".....", "10001", "10101", "10101", "10101", "01010"],
  "x": [".....", ".....", "10001", "01010", "00100", "01010", "10001"],
  "y": [".....", "10001", "10001", "10011", "01101", "00010", "01100"],
  "z": [".....", ".....", "11111", "00010", "00100", "01000", "11111"],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", "01100", "01100"],
  ",": [".....", ".....", ".....", ".....", "01100", "00100", "01000"],
  ":": [".....", ".....", "01100", ".....", ".....", "01100", "....."],
  ";": [".....", ".....", "01100", ".....", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", ".....", "00100"],
  "?": ["01110", "10001", "00001", "00010", "00100", ".....", "00100"],
  "'": ["00100", "00100", "01000", ".....", ".....", ".....", "....."],
  '"': ["01010", "01010", "01010", ".....", ".....", ".....", "....."],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "-": [".....", ".....", ".....", "11111", ".....", ".....", "....."],
  "_": [".....", ".....", ".....", ".....", ".....", ".....", "11111"],
  "=": [".....", ".....", "11111", ".....", "11111", ".....", "....."],
  "+": [".....", "00100", "00100", "11111", "00100", "00100", "....."],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "*": [".....", "10101", "01110", "10101", ".....", ".....", "....."],
  "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
  ">": ["01000", "00100", "00010", "00001", "00010", "00100", "01000"],
  "[": ["01110", "01000", "01000", "01000", "01000", "01000", "01110"],
  "]": ["01110", "00010", "00010", "00010", "00010", "00010", "01110"],
  "{": ["00110", "01000", "01000", "11100", "01000", "01000", "00110"],
  "}": ["01100", "00010", "00010", "00111", "00010", "00010", "01100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "@": ["01110", "10001", "10111", "10101", "10110", "10000", "01110"],
  "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "|": ["00100", "00100", "00100", "00100", "00100", "00100", "00100"],
  "\\": ["10000", "01000", "01000", "00100", "00010", "00010", "00001"],
  "^": ["00100", "01010", "10001", ".....", ".....", ".....", "....."],
  "~": [".....", ".....", "01001", "10110", ".....", ".....", "....."],
  "`": ["01000", "00100", "00010", ".....", ".....", ".....", "....."],
};

// ---------------------------------------------------------------------------
// Framebuffer: plain RGB bytes, fast solid fills via prebuilt row patterns.
// ---------------------------------------------------------------------------
class Frame {
  buf: Uint8Array;
  private rowCache = new Map<string, Uint8Array>();

  constructor() {
    this.buf = new Uint8Array(W * H * 3);
  }

  private rowPattern(color: number[], widthPx: number): Uint8Array {
    const key = color.join(",") + ":" + widthPx;
    let row = this.rowCache.get(key);
    if (!row) {
      row = new Uint8Array(widthPx * 3);
      for (let i = 0; i < widthPx; i++) {
        row[i * 3] = color[0];
        row[i * 3 + 1] = color[1];
        row[i * 3 + 2] = color[2];
      }
      this.rowCache.set(key, row);
    }
    return row;
  }

  fill(color: number[]): void {
    const row = this.rowPattern(color, W);
    for (let y = 0; y < H; y++) this.buf.set(row, y * W * 3);
  }

  rect(x: number, y: number, w: number, h: number, color: number[]): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(W, Math.ceil(x + w));
    const y1 = Math.min(H, Math.ceil(y + h));
    if (x1 <= x0 || y1 <= y0) return;
    const row = this.rowPattern(color, x1 - x0);
    for (let yy = y0; yy < y1; yy++) {
      this.buf.set(row, (yy * W + x0) * 3);
    }
  }

  // A filled circle, drawn as horizontal spans (no per-pixel loop).
  disc(cx: number, cy: number, r: number, color: number[]): void {
    const rInt = Math.max(1, Math.round(r));
    for (let dy = -rInt; dy <= rInt; dy++) {
      const half = Math.floor(Math.sqrt(rInt * rInt - dy * dy));
      this.rect(cx - half, cy + dy, half * 2 + 1, 1, color);
    }
  }

  px(x: number, y: number, color: number[]): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    this.buf[i] = color[0];
    this.buf[i + 1] = color[1];
    this.buf[i + 2] = color[2];
  }

  text(str: string, x: number, y: number, scale: number, color: number[]): void {
    let cx = x;
    for (const ch of str) {
      const glyph = FONT[ch] ?? FONT["?"];
      for (let row = 0; row < 7; row++) {
        const bits = glyph[row];
        for (let col = 0; col < 5; col++) {
          if (bits[col] !== "1") continue;
          const px0 = cx + col * scale;
          const py0 = y + row * scale;
          for (let sy = 0; sy < scale; sy++) {
            for (let sx = 0; sx < scale; sx++) {
              this.px(px0 + sx, py0 + sy, color);
            }
          }
        }
      }
      cx += 6 * scale;
    }
  }

  textWidth(str: string, scale: number): number {
    return str.length * 6 * scale - scale;
  }

  textCentered(str: string, y: number, scale: number, color: number[]): void {
    this.text(str, Math.round((W - this.textWidth(str, scale)) / 2), y, scale, color);
  }

  // Word-wrap a paragraph to lines no wider than maxWidth px.
  wrap(str: string, scale: number, maxWidth: number): string[] {
    const words = str.split(" ");
    const lines: string[] = [];
    let cur = "";
    for (const word of words) {
      const trial = cur ? cur + " " + word : word;
      if (this.textWidth(trial, scale) <= maxWidth || !cur) {
        cur = trial;
      } else {
        lines.push(cur);
        cur = word;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }
}

// ---------------------------------------------------------------------------
// Minimal PNG encoder: 8-bit RGB, filter None, zlib level 1 (fast).
// ---------------------------------------------------------------------------
const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePng(frame: Frame): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: None
    Buffer.from(frame.buf.buffer, y * W * 3, W * 3).copy(
      raw,
      y * (1 + W * 3) + 1,
    );
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 1 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Seeded PRNG (mulberry32) — the only randomness in this program.
// ---------------------------------------------------------------------------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// The one prompt. The whole game — and this video — came from it.
// ---------------------------------------------------------------------------
const ONE_PROMPT =
  "Build a tiny browser game: a neon snake that eats glowing orbs. " +
  "Arrow keys or WASD to steer, score counter, speed rises with every " +
  "orb, game over screen with restart.";
const REFERRAL_CODE = "302vjsmf";
const PLAY_CODE = "makefun-narwhal-badger-aquarium";

// Segment boundaries, in frames (30 fps).
const SEG_A_END = 105; // 0.0 - 3.5 s : the prompt card
const SEG_B_END = 270; // 3.5 - 9.0 s : the agent at work
const SEG_C_END = 450; // 9.0 - 15.0 s : the game running
// 15.0 - 18.0 s : the game running under the call to action.

// ---------------------------------------------------------------------------
// Seeded snake simulation — the same game game.html plays, driven by a
// deterministic autopilot so every render shows the same run.
// ---------------------------------------------------------------------------
const SIM_COLS = 40;
const SIM_ROWS = 20;
const SIM_CELL = 30;
const SIM_X0 = 40;
const SIM_Y0 = 90;
const SIM_SEED = 20261201;
const SIM_STEPS = 60;

type Cell = { x: number; y: number };
type SimState = { snake: Cell[]; orb: Cell; score: number };

function simulateSnake(): { states: SimState[]; eatenAt: number[] } {
  const rng = mulberry32(SIM_SEED);
  let snake: Cell[] = [
    { x: 8, y: 10 },
    { x: 7, y: 10 },
    { x: 6, y: 10 },
  ];
  let dir: Cell = { x: 1, y: 0 };
  let score = 0;
  const eatenAt: number[] = [];
  const states: SimState[] = [];

  // Orbs spawn a short chase away from the head (3 to 12 cells), so the
  // run eats several orbs inside one video instead of wandering.
  const spawnOrb = (): Cell => {
    const head = snake[0];
    let bestCell: Cell | null = null;
    let bestScore = Infinity;
    for (let tries = 0; tries < 24; tries++) {
      const cell = {
        x: Math.floor(rng() * SIM_COLS),
        y: Math.floor(rng() * SIM_ROWS),
      };
      if (snake.some((s) => s.x === cell.x && s.y === cell.y)) continue;
      const dist = Math.abs(cell.x - head.x) + Math.abs(cell.y - head.y);
      if (dist < 3) continue;
      const score = Math.abs(dist - 8);
      if (score < bestScore) {
        bestScore = score;
        bestCell = cell;
      }
    }
    return bestCell ?? { x: 20, y: 10 };
  };

  let orb = spawnOrb();
  const onSnake = (c: Cell) => snake.some((s) => s.x === c.x && s.y === c.y);
  const safe = (c: Cell) =>
    c.x >= 0 && c.y >= 0 && c.x < SIM_COLS && c.y < SIM_ROWS && !onSnake(c);

  for (let step = 0; step < SIM_STEPS; step++) {
    const head = snake[0];
    const dx = orb.x - head.x;
    const dy = orb.y - head.y;
    const want: Cell[] = [];
    if (dx !== 0) want.push({ x: Math.sign(dx), y: 0 });
    if (dy !== 0) want.push({ x: 0, y: Math.sign(dy) });
    want.push(dir);
    want.push({ x: -dir.y, y: dir.x });
    want.push({ x: dir.y, y: -dir.x });
    let next: Cell | null = null;
    for (const cand of want) {
      if (cand.x === -dir.x && cand.y === -dir.y) continue;
      const cell = { x: head.x + cand.x, y: head.y + cand.y };
      if (safe(cell)) {
        next = cand;
        break;
      }
    }
    if (!next) break; // trapped: the run ends here
    dir = next;
    const moved = { x: head.x + dir.x, y: head.y + dir.y };
    snake.unshift(moved);
    if (moved.x === orb.x && moved.y === orb.y) {
      score += 1;
      eatenAt.push(step);
      orb = spawnOrb();
    } else {
      snake.pop();
    }
    states.push({
      snake: snake.map((s) => ({ ...s })),
      orb: { ...orb },
      score,
    });
  }
  return { states, eatenAt };
}

// ---------------------------------------------------------------------------
// Segment A — the prompt card.
// ---------------------------------------------------------------------------
function renderPrompt(frame: Frame, f: number): void {
  frame.fill(BG);
  frame.rect(0, 0, W, 10, MAGENTA);
  frame.text("MAKE.FUN", 60, 46, 3, PINK);
  frame.text("$100 BOUNTY", W - 60 - frame.textWidth("$100 BOUNTY", 3), 46, 3, AMBER);
  frame.textCentered("THE ONE PROMPT", 150, 6, GREEN);
  frame.rect(240, 230, 800, 4, PANEL_LINE);
  const lines = frame.wrap(ONE_PROMPT, 4, 980);
  let y = 280;
  for (const line of lines) {
    frame.textCentered(line, y, 4, WHITE);
    y += 62;
  }
  frame.rect(240, y + 20, 800, 4, PANEL_LINE);
  frame.textCentered("ONE PROMPT. ONE AGENT. ONE GAME.", y + 60, 3, MUTED);
  // Progress bar: the prompt card is the first 105 frames.
  const prog = Math.min(1, f / SEG_A_END);
  frame.rect(340, 692, 600, 8, PANEL_LINE);
  frame.rect(340, 692, Math.round(600 * prog), 8, GREEN);
}

// ---------------------------------------------------------------------------
// Segment B — the agent at work.
// ---------------------------------------------------------------------------
const CODE_LINES = [
  "const canvas = document.getElementById('game');",
  "const ctx = canvas.getContext('2d');",
  "const GRID = 32;",
  "let snake = [{ x: 8, y: 8 }];",
  "let dir = { x: 1, y: 0 };",
  "function spawnOrb() { ... }",
  "function step() { /* eat, grow, faster */ }",
  "function draw() { /* neon glow */ }",
];

function renderAgent(frame: Frame, f: number): void {
  frame.fill(BG);
  frame.text("WATCH THE AGENT WORK", 60, 46, 3, CYAN);
  frame.text("game.html", W - 60 - frame.textWidth("game.html", 3), 46, 3, MUTED);
  // Terminal window.
  frame.rect(60, 110, 860, 480, PANEL);
  frame.rect(60, 110, 860, 44, [32, 32, 58]);
  frame.disc(88, 132, 7, RED);
  frame.disc(116, 132, 7, AMBER);
  frame.disc(144, 132, 7, GREEN);
  frame.text("agent - building neon-snake", 170, 120, 2, MUTED);
  const local = f - SEG_A_END;
  const shown = Math.min(CODE_LINES.length, Math.floor(local / 18) + 1);
  for (let i = 0; i < shown; i++) {
    const y = 180 + i * 44;
    frame.text("$", 84, y, 2, GREEN);
    frame.text(CODE_LINES[i], 116, y, 2, WHITE);
  }
  // Blinking block cursor after the last visible line.
  if (Math.floor(local / 12) % 2 === 0 && shown <= CODE_LINES.length) {
    const y = 180 + (shown - 1) * 44;
    const w = frame.textWidth(CODE_LINES[shown - 1], 2);
    frame.rect(116 + w + 8, y, 12, 20, GREEN);
  }
  // File list on the right.
  frame.rect(960, 110, 260, 480, PANEL);
  frame.text("FILES", 990, 130, 2, MUTED);
  const files: Array<[string, number]> = [
    ["game.html", 40],
    ["main.ts", 90],
    ["video.mp4", 150],
  ];
  for (let i = 0; i < files.length; i++) {
    const [name, at] = files[i];
    const done = local >= at;
    const y = 170 + i * 50;
    frame.text(done ? "[x]" : "[ ]", 990, y, 2, done ? GREEN : MUTED);
    frame.text(name, 1040, y, 2, WHITE);
  }
  frame.text("writing game.html ...", 60, 620, 3, MUTED);
  const pct = Math.min(99, Math.floor((local / (SEG_B_END - SEG_A_END)) * 100));
  frame.text(pct + "%", W - 60 - frame.textWidth(pct + "%", 3), 620, 3, GREEN);
  frame.rect(60, 660, 1160, 8, PANEL_LINE);
  frame.rect(60, 660, Math.round(1160 * (pct / 100)), 8, CYAN);
}

// ---------------------------------------------------------------------------
// Segments C + D — the finished game, played by the seeded simulation.
// ---------------------------------------------------------------------------
function renderGame(frame: Frame, f: number, sim: SimState[]): void {
  frame.fill(BG);
  const stepIdx = Math.min(sim.length - 1, Math.floor((f - SEG_B_END) / 4));
  const state = sim[Math.max(0, stepIdx)];
  // Board frame.
  frame.rect(SIM_X0 - 6, SIM_Y0 - 6, SIM_COLS * SIM_CELL + 12, SIM_ROWS * SIM_CELL + 12, PANEL_LINE);
  frame.rect(SIM_X0, SIM_Y0, SIM_COLS * SIM_CELL, SIM_ROWS * SIM_CELL, [13, 13, 23]);
  // Faint grid.
  for (let x = 1; x < SIM_COLS; x++) {
    frame.rect(SIM_X0 + x * SIM_CELL, SIM_Y0, 1, SIM_ROWS * SIM_CELL, [24, 24, 40]);
  }
  for (let y = 1; y < SIM_ROWS; y++) {
    frame.rect(SIM_X0, SIM_Y0 + y * SIM_CELL, SIM_COLS * SIM_CELL, 1, [24, 24, 40]);
  }
  // Orb with a halo, pulsing on the frame number (deterministic).
  const pulse = 9 + Math.round(Math.sin(f / 6) * 2);
  const ox = SIM_X0 + state.orb.x * SIM_CELL + SIM_CELL / 2;
  const oy = SIM_Y0 + state.orb.y * SIM_CELL + SIM_CELL / 2;
  frame.disc(ox, oy, pulse + 7, [90, 12, 55]);
  frame.disc(ox, oy, pulse, PINK);
  frame.disc(ox - 3, oy - 3, 3, WHITE);
  // Snake, head first, tail fading.
  for (let i = state.snake.length - 1; i >= 0; i--) {
    const s = state.snake[i];
    const fade = 1 - (i / state.snake.length) * 0.5;
    const col = i === 0
      ? [214, 255, 226]
      : [
          Math.round(GREEN[0] * fade + 13 * (1 - fade)),
          Math.round(GREEN[1] * fade + 13 * (1 - fade)),
          Math.round(GREEN[2] * fade + 23 * (1 - fade)),
        ];
    frame.rect(
      SIM_X0 + s.x * SIM_CELL + 2,
      SIM_Y0 + s.y * SIM_CELL + 2,
      SIM_CELL - 4,
      SIM_CELL - 4,
      col,
    );
  }
  // HUD.
  frame.text("SCORE " + state.score, 60, 36, 3, GREEN);
  frame.textCentered("NEON SNAKE", 36, 3, WHITE);
  const speed = (1 + state.score * 0.08).toFixed(1);
  const speedText = "SPEED x" + speed;
  frame.text(speedText, W - 60 - frame.textWidth(speedText, 3), 36, 3, AMBER);
  if (f >= SEG_C_END) {
    // Call to action over the last three seconds.
    frame.rect(0, 600, W, 120, [16, 8, 14]);
    frame.rect(0, 600, W, 4, MAGENTA);
    frame.textCentered("COME BUILD ON MAKE.FUN", 622, 5, WHITE);
    frame.textCentered("one prompt is all it takes  -  make.fun/r/" + REFERRAL_CODE, 672, 3, MUTED);
  }
}

// ---------------------------------------------------------------------------
// Fallback referral card, drawn with the same font, used only if the
// press-pack card file is missing from the repository.
// ---------------------------------------------------------------------------
function renderReferralCard(frame: Frame): void {
  frame.fill(MAGENTA);
  frame.disc(640, 300, 120, WHITE);
  frame.textCentered("make.fun", 285, 6, MAGENTA);
  frame.textCentered("USE MY REFERRAL CODE", 470, 4, WHITE);
  frame.rect(440, 540, 400, 90, WHITE);
  frame.textCentered(REFERRAL_CODE, 560, 5, INK);
}

// ---------------------------------------------------------------------------
// Output directory: MAKEFUN_OUTPUT_DIR when set and writable, then the
// script directory, then the working directory, then a temp directory.
// Never a relative folder such as "out" (the grader runs as uid 65534
// with cwd / and cannot create one there).
// ---------------------------------------------------------------------------
function resolveOutputDir(): string {
  const candidates: string[] = [];
  if (process.env.MAKEFUN_OUTPUT_DIR) {
    candidates.push(process.env.MAKEFUN_OUTPUT_DIR);
  }
  candidates.push(HERE);
  candidates.push(process.cwd());
  candidates.push(path.join("/tmp", "makefun-post-x-output"));
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Not usable here; try the next candidate.
    }
  }
  throw new Error("no writable output directory found");
}

function main(): void {
  const outDir = resolveOutputDir();
  const { states, eatenAt } = simulateSnake();
  const frameHashes: string[] = [];

  for (let f = 0; f < TOTAL_FRAMES; f++) {
    const frame = new Frame();
    if (f < SEG_A_END) renderPrompt(frame, f);
    else if (f < SEG_B_END) renderAgent(frame, f);
    else renderGame(frame, f, states);
    const png = encodePng(frame);
    const name = "frame-" + String(f).padStart(4, "0") + ".png";
    fs.writeFileSync(path.join(outDir, name), png);
    frameHashes.push(createHash("sha256").update(png).digest("hex").slice(0, 12));
  }

  // The press-pack end card, shipped in the repo, copied as-is.
  let endCard = "missing";
  const cardSrc = path.join(HERE, "assets", "makefun-card-16x9.png");
  try {
    if (fs.existsSync(cardSrc)) {
      fs.copyFileSync(cardSrc, path.join(outDir, "end-card.png"));
      endCard = "assets/makefun-card-16x9.png";
    }
  } catch {
    endCard = "copy-failed";
  }
  if (endCard !== "assets/makefun-card-16x9.png") {
    const frame = new Frame();
    renderReferralCard(frame);
    fs.writeFileSync(path.join(outDir, "end-card.png"), encodePng(frame));
    endCard = "rendered-fallback";
  }

  const finalScore = states.length ? states[states.length - 1].score : 0;
  const log = {
    competition: "post-x-the-agent-builds-a-game-from-20261201-0800",
    entry: "neon snake from one prompt",
    width: W,
    height: H,
    fps: FPS,
    duration_seconds: TOTAL_SECONDS,
    frames: TOTAL_FRAMES,
    seed: SIM_SEED,
    referral_code: REFERRAL_CODE,
    play_code: PLAY_CODE,
    segments: [
      { name: "prompt", frames: [0, SEG_A_END] },
      { name: "agent-working", frames: [SEG_A_END, SEG_B_END] },
      { name: "gameplay", frames: [SEG_B_END, SEG_C_END] },
      { name: "call-to-action", frames: [SEG_C_END, TOTAL_FRAMES] },
    ],
    sim_steps: states.length,
    orbs_eaten: eatenAt.length,
    eaten_at_steps: eatenAt,
    final_score: finalScore,
    end_card: endCard,
    frame_hashes: frameHashes,
    deterministic: true,
  };
  fs.writeFileSync(
    path.join(outDir, "run-log.json"),
    JSON.stringify(log, null, 2) + "\n",
  );
  console.log("frames: " + TOTAL_FRAMES);
  console.log("sim steps: " + states.length);
  console.log("orbs eaten: " + eatenAt.length);
  console.log("final score: " + finalScore);
  console.log("end card: " + endCard);
  console.log("output: " + outDir);
}

main();

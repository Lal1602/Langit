/**
 * Nº 02 · Langit — Hybrid Visual Asset Alpha Extraction & Contact Sheet Pipeline
 * Follows `superplan/04-asset-pipeline.md`:
 * 1. Samples 4 corner blocks (12x12 px) to determine exact backdrop RGB.
 * 2. Runs mode-specific alpha extraction:
 *    - `slate-cutout` / `black-opaque`: Exterior BFS flood-fill + connected smoothstep
 *      edge feathering + color decontamination (de-fringe) protecting interior pixels.
 *    - `black-translucent`: Luminance/distance translucent matte extraction + de-fringe
 *      for wispy ice crystals (Cirrus, Cometary Ice).
 * 3. Tight alpha bounding crop (bleed = 4 px) + Lanczos3 resize onto target transparent canvas.
 * 4. 8-bit RGBA PNG output (compressionLevel: 9, palette: false) into `public/assets/`.
 * 5. Renders mandatory 2-background checkerboard verification contact sheet to
 *    `assets-raw/alpha-verify-sheet.png` (dark strat/vacuum left vs light rag right).
 *
 * Usage:
 *   node scripts/process-assets.mjs            # process all 14 manifest assets
 *   node scripts/process-assets.mjs cumulus    # process one or more matching ids
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const RAW_DIR = path.join(ROOT, "assets-raw");
const OUT_DIR = path.join(ROOT, "public", "assets");
const SHEET_PATH = path.join(RAW_DIR, "alpha-verify-sheet.png");

/**
 * Complete 14-asset manifest from `superplan/04-asset-pipeline.md` Section 4.
 * Per-asset tolerances can be tuned surgically without altering the algorithm.
 */
export const MANIFEST = [
  {
    id: "balloon-full",
    raw: "balloon-full.png",
    out: "companion/balloon-full.png",
    mode: "slate-cutout",
    width: 480,
    height: 720,
    hardTol: 22,
    softTol: 58,
    featherPx: 5,
    removeInteriorHoles: false,
    maxKb: 300,
  },
  {
    id: "radiosonde-chute",
    raw: "radiosonde-chute.png",
    out: "companion/radiosonde-chute.png",
    mode: "slate-cutout",
    width: 520,
    height: 420,
    hardTol: 22,
    softTol: 58,
    featherPx: 5,
    removeInteriorHoles: true,
    holeTol: 18,
    maxKb: 300,
  },
  {
    id: "windsock",
    raw: "windsock.png",
    out: "instruments/windsock.png",
    mode: "slate-cutout",
    width: 480,
    height: 360,
    hardTol: 22,
    softTol: 58,
    featherPx: 5,
    removeInteriorHoles: true,
    holeTol: 18,
    maxKb: 250,
  },
  {
    id: "barometer-dial",
    raw: "barometer-dial.png",
    out: "instruments/barometer-dial.png",
    mode: "slate-cutout",
    width: 420,
    height: 420,
    hardTol: 22,
    softTol: 56,
    featherPx: 5,
    removeInteriorHoles: false,
    maxKb: 300,
  },
  {
    id: "cumulus",
    raw: "cumulus.png",
    out: "clouds/cumulus.png",
    mode: "slate-cutout",
    width: 720,
    height: 440,
    hardTol: 24,
    softTol: 64,
    featherPx: 7,
    removeInteriorHoles: false,
    maxKb: 600,
  },
  {
    id: "cumulonimbus",
    raw: "cumulonimbus.png",
    out: "clouds/cumulonimbus.png",
    mode: "slate-cutout",
    width: 840,
    height: 960,
    hardTol: 24,
    softTol: 64,
    featherPx: 7,
    removeInteriorHoles: false,
    maxKb: 600,
  },
  {
    id: "cirrus",
    raw: "cirrus.png",
    out: "clouds/cirrus.png",
    mode: "black-translucent",
    width: 760,
    height: 320,
    blackFloor: 14,
    opaqueCeil: 175,
    maxKb: 500,
  },
  {
    id: "stratus-altocumulus",
    raw: "stratus-altocumulus.png",
    out: "clouds/stratus-altocumulus.png",
    mode: "slate-cutout",
    width: 720,
    height: 360,
    hardTol: 24,
    softTol: 64,
    featherPx: 7,
    removeInteriorHoles: true,
    holeTol: 18,
    maxKb: 550,
  },
  {
    id: "everest-peak",
    raw: "everest-peak.png",
    out: "landmarks/everest-peak.png",
    mode: "slate-cutout",
    width: 480,
    height: 300,
    tightVertical: true,
    hardTol: 22,
    softTol: 58,
    featherPx: 5,
    removeInteriorHoles: false,
    maxKb: 300,
  },
  {
    id: "airliner-profile",
    raw: "airliner-profile.png",
    out: "landmarks/airliner-profile.png",
    mode: "slate-cutout",
    width: 460,
    height: 200,
    hardTol: 22,
    softTol: 56,
    featherPx: 4,
    removeInteriorHoles: false,
    maxKb: 250,
  },
  {
    id: "strato-capsule",
    raw: "strato-capsule.png",
    out: "landmarks/strato-capsule.png",
    mode: "black-opaque",
    width: 400,
    height: 480,
    hardTol: 18,
    softTol: 48,
    featherPx: 4,
    removeInteriorHoles: true,
    holeTol: 14,
    maxKb: 300,
  },
  {
    id: "meteor-chondrite",
    raw: "meteor-chondrite.png",
    out: "specimens/meteor-chondrite.png",
    mode: "black-opaque",
    width: 420,
    height: 420,
    hardTol: 18,
    softTol: 48,
    featherPx: 4,
    removeInteriorHoles: false,
    maxKb: 250,
  },
  {
    id: "meteor-iron",
    raw: "meteor-iron.png",
    out: "specimens/meteor-iron.png",
    mode: "black-opaque",
    width: 380,
    height: 380,
    hardTol: 18,
    softTol: 48,
    featherPx: 4,
    removeInteriorHoles: false,
    maxKb: 250,
  },
  {
    id: "comet-ice",
    raw: "comet-ice.png",
    out: "specimens/comet-ice.png",
    mode: "black-translucent",
    width: 420,
    height: 420,
    blackFloor: 14,
    opaqueCeil: 175,
    maxKb: 300,
  },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  if (edge1 <= edge0) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function colorDist(r, g, b, br, bg, bb) {
  const dr = r - br;
  const dg = g - bg;
  const db = b - bb;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Samples 4 corner blocks (12x12 px) and averages corners that agree with the
 * median corner so a single anomalous edge pixel cannot skew backdrop estimation.
 */
function sampleCornerBackdrop(data, w, h) {
  const block = Math.min(12, Math.floor(Math.min(w, h) / 6));
  const origins = [
    [0, 0],
    [w - block, 0],
    [0, h - block],
    [w - block, h - block],
  ];

  const corners = origins.map(([ox, oy]) => {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let n = 0;
    for (let y = oy; y < oy + block; y++) {
      for (let x = ox; x < ox + block; x++) {
        const i = (y * w + x) * 4;
        sr += data[i];
        sg += data[i + 1];
        sb += data[i + 2];
        n += 1;
      }
    }
    return [sr / n, sg / n, sb / n];
  });

  const med = [0, 1, 2].map((ch) => {
    const vals = corners.map((c) => c[ch]).sort((a, b) => a - b);
    return (vals[1] + vals[2]) / 2;
  });

  const valid = corners.filter((c) => colorDist(c[0], c[1], c[2], med[0], med[1], med[2]) <= 32);
  const chosen = valid.length > 0 ? valid : corners;
  const avg = [0, 0, 0];
  for (const c of chosen) {
    avg[0] += c[0];
    avg[1] += c[1];
    avg[2] += c[2];
  }
  return [avg[0] / chosen.length, avg[1] / chosen.length, avg[2] / chosen.length];
}

/**
 * Extracts alpha for opaque/semi-feathered cutouts (`slate-cutout`, `black-opaque`):
 * - Exterior BFS flood-fill protects interior dark/grey shading from accidental holes.
 * - Optional interior hole pass removes strictly flat-backdrop trapped pockets (e.g. rigging).
 * - Multi-step edge feather band + color decontamination strips backdrop haloing.
 */
function extractCutout(rgba, w, h, spec, bg) {
  const [br, bgC, bb] = bg;
  const total = w * h;
  const dist = new Float32Array(total);
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    dist[p] = colorDist(rgba[i], rgba[i + 1], rgba[i + 2], br, bgC, bb);
  }

  const hardTol = spec.hardTol ?? 22;
  const softTol = spec.softTol ?? 58;
  const featherPx = spec.featherPx ?? 5;

  // 1. Exterior BFS flood-fill across pixels with dist <= hardTol.
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (p) => {
    if (!isBg[p] && dist[p] <= hardTol) {
      isBg[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x);
    trySeed((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    trySeed(y * w);
    trySeed(y * w + (w - 1));
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) trySeed(p - 1);
    if (x + 1 < w) trySeed(p + 1);
    if (y > 0) trySeed(p - w);
    if (y + 1 < h) trySeed(p + w);
  }

  // Optional trapped interior backdrop removal (only for hollow rigging/frames).
  if (spec.removeInteriorHoles) {
    const holeTol = spec.holeTol ?? Math.max(10, hardTol - 4);
    for (let p = 0; p < total; p++) {
      if (!isBg[p] && dist[p] <= holeTol) {
        isBg[p] = 1;
      }
    }
  }

  // 2. Outward ring BFS up to `featherPx` steps from `isBg` boundary for clean edge feathering.
  const bandDist = new Int16Array(total);
  bandDist.fill(-1);
  head = 0;
  tail = 0;
  for (let p = 0; p < total; p++) {
    if (isBg[p]) {
      bandDist[p] = 0;
      queue[tail++] = p;
    }
  }

  while (head < tail) {
    const p = queue[head++];
    const d = bandDist[p];
    if (d >= featherPx) continue;
    const x = p % w;
    const y = (p - x) / w;
    const nextD = d + 1;
    const neighbors = [];
    if (x > 0) neighbors.push(p - 1);
    if (x + 1 < w) neighbors.push(p + 1);
    if (y > 0) neighbors.push(p - w);
    if (y + 1 < h) neighbors.push(p + w);
    for (const np of neighbors) {
      if (bandDist[np] === -1) {
        bandDist[np] = nextD;
        queue[tail++] = np;
      }
    }
  }

  // 3. Apply alpha & de-fringe color decontamination along the feather ribbon.
  const out = Buffer.from(rgba);
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    if (isBg[p]) {
      out[i] = 0;
      out[i + 1] = 0;
      out[i + 2] = 0;
      out[i + 3] = 0;
      continue;
    }

    const bd = bandDist[p];
    if (bd > 0 && bd <= featherPx && dist[p] < softTol) {
      const a = smoothstep(hardTol * 0.85, softTol, dist[p]);
      if (a <= 0.015) {
        out[i] = 0;
        out[i + 1] = 0;
        out[i + 2] = 0;
        out[i + 3] = 0;
        continue;
      }
      const denom = Math.max(a, 0.24);
      out[i] = Math.round(clamp((out[i] - (1 - a) * br) / denom, 0, 255));
      out[i + 1] = Math.round(clamp((out[i + 1] - (1 - a) * bgC) / denom, 0, 255));
      out[i + 2] = Math.round(clamp((out[i + 2] - (1 - a) * bb) / denom, 0, 255));
      out[i + 3] = Math.round(clamp(a * 255, 0, 255));
    } else {
      out[i + 3] = 255;
    }
  }

  return out;
}

/**
 * Extracts semi-transparent luminous wisps (`black-translucent`) painted on pure black.
 * Preserves gossamer ice/dust gradients and un-premultiplies against dark backdrop so
 * fringes stay crisp on both dark cobalt and light rag paper.
 */
function extractBlackTranslucent(rgba, w, h, spec, bg) {
  const [br, bgC, bb] = bg;
  const floor = spec.blackFloor ?? 14;
  const ceil = spec.opaqueCeil ?? 175;
  const total = w * h;
  const out = Buffer.from(rgba);

  for (let p = 0; p < total; p++) {
    const i = p * 4;
    const dr = Math.max(0, out[i] - br);
    const dg = Math.max(0, out[i + 1] - bgC);
    const db = Math.max(0, out[i + 2] - bb);
    const signal = Math.max(dr, dg, db);
    const a = smoothstep(floor, ceil, signal);
    if (a <= 0.015) {
      out[i] = 0;
      out[i + 1] = 0;
      out[i + 2] = 0;
      out[i + 3] = 0;
      continue;
    }
    const denom = Math.max(a, 0.3);
    out[i] = Math.round(clamp((out[i] - (1 - a) * br) / denom, 0, 255));
    out[i + 1] = Math.round(clamp((out[i + 1] - (1 - a) * bgC) / denom, 0, 255));
    out[i + 2] = Math.round(clamp((out[i + 2] - (1 - a) * bb) / denom, 0, 255));
    out[i + 3] = Math.round(clamp(a * 255, 0, 255));
  }

  return out;
}

/** Finds tight bounding box of visible alpha pixels (> 10) with `bleed` px margin. */
function findAlphaBounds(buf, w, h, bleed = 4) {
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = buf[(y * w + x) * 4 + 3];
      if (a > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { left: 0, top: 0, width: w, height: h };
  }

  const left = Math.max(0, minX - bleed);
  const top = Math.max(0, minY - bleed);
  const right = Math.min(w - 1, maxX + bleed);
  const bottom = Math.min(h - 1, maxY + bleed);
  return {
    left,
    top,
    width: right - left + 1,
    height: bottom - top + 1,
  };
}

async function resolveRawPath(rawName) {
  const base = rawName.replace(/\.(png|jpe?g|webp)$/i, "");
  for (const ext of [".png", ".jpg", ".jpeg", ".webp"]) {
    const candidate = path.join(RAW_DIR, `${base}${ext}`);
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // try next extension
    }
  }
  return null;
}

async function processAsset(spec) {
  const srcPath = await resolveRawPath(spec.raw);
  if (!srcPath) return null;
  const dstPath = path.join(OUT_DIR, spec.out);

  const { data, info } = await sharp(srcPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const bg = sampleCornerBackdrop(data, info.width, info.height);
  const matted =
    spec.mode === "black-translucent"
      ? extractBlackTranslucent(data, info.width, info.height, spec, bg)
      : extractCutout(data, info.width, info.height, spec, bg);

  const bounds = findAlphaBounds(matted, info.width, info.height, spec.tightVertical ? 0 : 4);
  const pad = spec.tightVertical
    ? 0
    : Math.max(6, Math.round(Math.min(spec.width, spec.height) * 0.03));
  const innerW = Math.max(16, spec.width - pad * 2);
  const innerH = Math.max(16, spec.height - pad * 2);

  const croppedResized = await sharp(matted, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .extract(bounds)
    .resize(spec.tightVertical ? undefined : innerW, innerH, {
      fit: "inside",
      kernel: sharp.kernel.lanczos3,
      withoutEnlargement: false,
    })
    .png({ compressionLevel: 9, palette: false })
    .toBuffer({ resolveWithObject: true });

  await fs.mkdir(path.dirname(dstPath), { recursive: true });
  const finalBuf = spec.tightVertical
    ? croppedResized.data
    : await sharp({
        create: {
          width: spec.width,
          height: spec.height,
          channels: 4,
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        },
      })
        .composite([{ input: croppedResized.data, gravity: "centre" }])
        .png({ compressionLevel: 9, palette: false })
        .toBuffer();

  await fs.writeFile(dstPath, finalBuf);
  const kb = finalBuf.byteLength / 1024;
  return {
    spec,
    dstPath,
    kb,
    bgRgb: bg.map((v) => Math.round(v)),
    overBudget: kb > spec.maxKb,
  };
}

/**
 * Generates the mandatory 2-background contact sheet (`assets-raw/alpha-verify-sheet.png`):
 * - Left half of each tile: dark stratosphere/vacuum checkerboard (#0F182B / #1A2842)
 * - Right half of each tile: warm rag-paper checkerboard (#F2EFE9 / #DFDAD0)
 * - Brass divider hairline down the center so any light OR dark edge halo is immediately visible.
 */
async function buildContactSheet(results) {
  const cols = 4;
  const rows = Math.ceil(results.length / cols);
  const tileW = 360;
  const tileH = 300;
  const labelH = 30;
  const gap = 12;
  const outer = 20;

  const sheetW = outer * 2 + cols * tileW + (cols - 1) * gap;
  const sheetH = outer * 2 + rows * (tileH + labelH) + (rows - 1) * gap;

  const sq = 16;
  const checkerSvg = (w, h) => {
    const half = Math.floor(w / 2);
    const rects = [];
    for (let y = 0; y < h; y += sq) {
      for (let x = 0; x < w; x += sq) {
        const isDarkSide = x < half;
        const alt = ((x / sq + y / sq) & 1) === 1;
        const fill = isDarkSide
          ? alt
            ? "#1A2842"
            : "#0F182B"
          : alt
            ? "#DFDAD0"
            : "#F2EFE9";
        rects.push(`<rect x="${x}" y="${y}" width="${sq}" height="${sq}" fill="${fill}"/>`);
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${rects.join("")}<line x1="${half}" y1="0" x2="${half}" y2="${h}" stroke="#B89A58" stroke-width="1" opacity="0.85"/></svg>`;
  };

  const baseTile = await sharp(Buffer.from(checkerSvg(tileW, tileH))).png().toBuffer();
  const composites = [];

  for (let idx = 0; idx < results.length; idx++) {
    const { spec, dstPath, kb, overBudget } = results[idx];
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = outer + col * (tileW + gap);
    const y = outer + row * (tileH + labelH + gap);

    const preview = await sharp(dstPath)
      .resize(tileW - 28, tileH - 28, { fit: "inside", kernel: sharp.kernel.lanczos3 })
      .png()
      .toBuffer();

    const meta = await sharp(preview).metadata();
    const px = x + Math.round((tileW - (meta.width ?? 0)) / 2);
    const py = y + Math.round((tileH - (meta.height ?? 0)) / 2);

    const statusColor = overBudget ? "#BD6363" : "#7EC8A0";
    const labelSvg = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${tileW}" height="${labelH}">
        <rect width="${tileW}" height="${labelH}" fill="#080C15"/>
        <text x="10" y="19" fill="#F7F5F0" font-family="monospace" font-size="11">${spec.id} · ${spec.mode}</text>
        <text x="${tileW - 10}" y="19" text-anchor="end" fill="${statusColor}" font-family="monospace" font-size="11">${kb.toFixed(1)} KB</text>
      </svg>`,
    );

    composites.push(
      { input: baseTile, left: x, top: y },
      { input: preview, left: px, top: py },
      { input: labelSvg, left: x, top: y + tileH },
    );
  }

  await sharp({
    create: {
      width: sheetW,
      height: sheetH,
      channels: 4,
      background: { r: 8, g: 12, b: 21, alpha: 255 },
    },
  })
    .composite(composites)
    .png({ compressionLevel: 9 })
    .toFile(SHEET_PATH);
}

async function main() {
  const filterArgs = process.argv.slice(2).map((a) => a.toLowerCase());
  const selected =
    filterArgs.length > 0
      ? MANIFEST.filter((m) => filterArgs.some((f) => m.id.toLowerCase().includes(f)))
      : MANIFEST;

  if (selected.length === 0) {
    console.error("No manifest entries matched:", filterArgs.join(", "));
    process.exit(1);
  }

  const results = [];
  const missing = [];
  for (const spec of selected) {
    const res = await processAsset(spec);
    if (!res) {
      missing.push(spec.id);
      continue;
    }
    results.push(res);
    console.log(
      `[OK] ${spec.id.padEnd(20)} -> ${spec.out.padEnd(36)} ${String(res.kb.toFixed(1)).padStart(6)} KB (bg=${res.bgRgb.join(",")})${res.overBudget ? " [OVER BUDGET]" : ""}`,
    );
  }
  if (missing.length > 0) {
    console.log(`\n[MISSING RAW] (${missing.length}): ${missing.join(", ")}`);
  }

  // Always rebuild the contact sheet across all existing processed assets so verification stays whole.
  const allReady = [];
  for (const spec of MANIFEST) {
    const dstPath = path.join(OUT_DIR, spec.out);
    try {
      const st = await fs.stat(dstPath);
      const kb = st.size / 1024;
      allReady.push({ spec, dstPath, kb, overBudget: kb > spec.maxKb });
    } catch {
      // Not yet processed
    }
  }

  if (allReady.length > 0) {
    await buildContactSheet(allReady);
    console.log(`\nContact sheet written (${allReady.length}/${MANIFEST.length} assets): ${SHEET_PATH}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

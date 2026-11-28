import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { inflateSync, deflateSync } from "node:zlib";

// Standard PNG signature
const PNG_SIGNATURE = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);

// CRC-32 table for PNG chunk checksums
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c;
}

function calculateCrc32(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let c = -1;
  for (let i = start; i < end; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ -1) >>> 0;
}

function ihdrOf(width: number, height: number, colourType: number): Uint8Array {
  const d = new Uint8Array(13);
  const v = new DataView(d.buffer);
  v.setUint32(0, width);
  v.setUint32(4, height);
  d[8] = 8;
  d[9] = colourType;
  return d;
}

function pngOf(chunks: [string, Uint8Array][]): Uint8Array {
  let size = PNG_SIGNATURE.length;
  for (const [, data] of chunks) size += 12 + data.length;
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  out.set(PNG_SIGNATURE, 0);
  let at = PNG_SIGNATURE.length;
  for (const [type, data] of chunks) {
    view.setUint32(at, data.length);
    for (let i = 0; i < 4; i++) out[at + 4 + i] = type.charCodeAt(i);
    out.set(data, at + 8);
    view.setUint32(at + 8 + data.length, calculateCrc32(out, at + 4, at + 8 + data.length));
    at += 12 + data.length;
  }
  return out;
}

function decodeStoredPng(sourceBuffer: Buffer): { width: number; height: number; rgba: Uint8Array } {
  let cursor = 8;
  let width = 0;
  let height = 0;
  const idatParts: Buffer[] = [];

  while (cursor < sourceBuffer.length) {
    const chunkLength = sourceBuffer.readUInt32BE(cursor);
    const chunkType = sourceBuffer.toString("ascii", cursor + 4, cursor + 8);
    if (chunkType === "IHDR") {
      width = sourceBuffer.readUInt32BE(cursor + 8);
      height = sourceBuffer.readUInt32BE(cursor + 12);
    } else if (chunkType === "IDAT") {
      idatParts.push(sourceBuffer.subarray(cursor + 8, cursor + 8 + chunkLength));
    }
    cursor += 12 + chunkLength;
  }

  const rawPixels = inflateSync(Buffer.concat(idatParts));
  const inStride = width * 4;
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const rowOffset = y * (inStride + 1) + 1;
    rgba.set(rawPixels.subarray(rowOffset, rowOffset + inStride), y * inStride);
  }

  return { width, height, rgba };
}

interface Analysis {
  opaque: boolean;
  grey: boolean;
  colours: { rgba: number[]; word: number; count: number }[] | null;
}

function analyse(rgba: Uint8Array): Analysis {
  const n = rgba.length >>> 2;
  const u32 = new Uint32Array(rgba.buffer, rgba.byteOffset, n);
  let opaque = true;
  let grey = true;
  const counts = new Map<number, number>();
  let many = false;

  for (let i = 0, d = 0; i < n; i++, d += 4) {
    if (rgba[d + 3] !== 255) opaque = false;
    if (rgba[d] !== rgba[d + 1] || rgba[d] !== rgba[d + 2]) grey = false;
    if (!many) {
      const c = u32[i];
      const k = counts.get(c);
      if (k === undefined) {
        if (counts.size === 256) many = true;
        else counts.set(c, 1);
      } else {
        counts.set(c, k + 1);
      }
    }
  }

  const colours = many
    ? null
    : [...counts.keys()].map((c) => {
        const b = new Uint8Array(Uint32Array.of(c).buffer);
        return { rgba: [b[0], b[1], b[2], b[3]], word: c, count: counts.get(c)! };
      });

  return { opaque, grey, colours };
}

function transparentKey(rgba: Uint8Array, grey: boolean): number | null {
  let key = -1;
  for (let d = 0; d < rgba.length; d += 4) {
    const a = rgba[d + 3];
    if (a === 255) continue;
    if (a !== 0) return null;
    const v = grey ? rgba[d] : (rgba[d] << 16) | (rgba[d + 1] << 8) | rgba[d + 2];
    if (key === -1) key = v;
    else if (key !== v) return null;
  }
  if (key === -1) return null;
  for (let d = 0; d < rgba.length; d += 4) {
    if (rgba[d + 3] !== 255) continue;
    const v = grey ? rgba[d] : (rgba[d] << 16) | (rgba[d + 1] << 8) | rgba[d + 2];
    if (v === key) return null;
  }
  return key;
}

function samplesOf(rgba: Uint8Array, ct: number): Uint8Array {
  const n = rgba.length >>> 2;
  if (ct === 6) return rgba;
  const ch = ct === 0 ? 1 : ct === 4 ? 2 : 3;
  const out = new Uint8Array(n * ch);
  for (let i = 0, d = 0, s = 0; i < n; i++, d += 4, s += ch) {
    if (ct === 0) {
      out[s] = rgba[d];
    } else if (ct === 4) {
      out[s] = rgba[d];
      out[s + 1] = rgba[d + 3];
    } else {
      out[s] = rgba[d];
      out[s + 1] = rgba[d + 1];
      out[s + 2] = rgba[d + 2];
    }
  }
  return out;
}

function paletteForm(rgba: Uint8Array, colours: { rgba: number[]; word: number; count: number }[], order: string) {
  const lum = (c: { rgba: number[] }) => 299 * c.rgba[0] + 587 * c.rgba[1] + 114 * c.rgba[2];
  const entries = [...colours].sort((x, y) => {
    const ta = x.rgba[3] === 255 ? 1 : 0;
    const tb = y.rgba[3] === 255 ? 1 : 0;
    if (ta !== tb) return ta - tb;
    if (ta === 0 && x.rgba[3] !== y.rgba[3]) return x.rgba[3] - y.rgba[3];
    if (order === "luminance") return lum(x) - lum(y) || x.word - y.word;
    return y.count - x.count || x.word - y.word;
  });

  const index = new Map(entries.map((c, i) => [c.word, i]));
  const plte = new Uint8Array(entries.length * 3);
  let transparent = 0;
  entries.forEach((c, i) => {
    plte[i * 3] = c.rgba[0];
    plte[i * 3 + 1] = c.rgba[1];
    plte[i * 3 + 2] = c.rgba[2];
    if (c.rgba[3] !== 255) transparent = i + 1;
  });
  const trns = transparent === 0 ? null : Uint8Array.from(entries.slice(0, transparent), (c) => c.rgba[3]);
  const n = rgba.length >>> 2;
  const u32 = new Uint32Array(rgba.buffer, rgba.byteOffset, n);
  const indices = new Uint8Array(n);
  for (let i = 0; i < n; i++) indices[i] = index.get(u32[i])!;
  return { plte, trns, indices };
}

function paethPredictor(left: number, above: number, upLeft: number): number {
  const p = left + above - upLeft;
  const pa = Math.abs(p - left);
  const pb = Math.abs(p - above);
  const pc = Math.abs(p - upLeft);
  if (pa <= pb && pa <= pc) return left;
  if (pb <= pc) return above;
  return upLeft;
}

function filterRow(type: number, cur: Uint8Array, prev: Uint8Array | null, bpp: number, out: Uint8Array): void {
  const len = cur.length;
  if (type === 0) {
    out.set(cur);
    return;
  }
  for (let x = 0; x < len; x++) {
    const val = cur[x];
    const left = x >= bpp ? cur[x - bpp] : 0;
    const up = prev !== null ? prev[x] : 0;
    const upLeft = prev !== null && x >= bpp ? prev[x - bpp] : 0;
    if (type === 1) out[x] = (val - left) & 0xff;
    else if (type === 2) out[x] = (val - up) & 0xff;
    else if (type === 3) out[x] = (val - Math.floor((left + up) / 2)) & 0xff;
    else if (type === 4) out[x] = (val - paethPredictor(left, up, upLeft)) & 0xff;
  }
}

function signedSum(bytes: Uint8Array): number {
  let s = 0;
  for (let i = 0; i < bytes.length; i++) {
    const v = bytes[i];
    s += v > 127 ? 256 - v : v;
  }
  return s;
}

function pairsOf(row: Uint8Array, seen: Uint32Array, stamp: number): number {
  let n = 0;
  for (let i = 1; i < row.length; i++) {
    const pair = (row[i - 1] << 8) | row[i];
    if (seen[pair] !== stamp) {
      seen[pair] = stamp;
      n++;
    }
  }
  return n;
}

function filterData(
  samples: Uint8Array,
  width: number,
  height: number,
  bpp: number,
  choice: number | string,
  raw: Uint8Array
): Uint8Array {
  const stride = width * bpp;
  const trial = Array.from({ length: 5 }, (_, t) => {
    const row = new Uint8Array(stride + 1);
    row[0] = t;
    return row;
  });
  const seen = new Uint32Array(65536);
  let stamp = 0;

  for (let y = 0; y < height; y++) {
    const cur = samples.subarray(y * stride, (y + 1) * stride);
    const prev = y === 0 ? null : samples.subarray((y - 1) * stride, y * stride);
    const at = y * (stride + 1);

    if (typeof choice === "number") {
      raw[at] = choice;
      filterRow(choice, cur, prev, bpp, raw.subarray(at + 1, at + 1 + stride));
      continue;
    }

    let type = 0;
    let best = Infinity;
    for (let t = 0; t < 5; t++) {
      filterRow(t, cur, prev, bpp, trial[t].subarray(1));
      let cost: number;
      if (choice === "minsum") {
        cost = signedSum(trial[t].subarray(1));
      } else {
        cost = pairsOf(trial[t].subarray(1), seen, ++stamp);
      }
      if (cost < best) {
        best = cost;
        type = t;
      }
    }
    raw.set(trial[type], at);
  }
  return raw;
}

interface FormOption {
  colourType: number;
  bpp: number;
  samples: Uint8Array;
  plte: Uint8Array | null;
  trns: Uint8Array | null;
  filters: (number | string)[];
}

function getForms(rgba: Uint8Array): FormOption[] {
  const { opaque, grey, colours } = analyse(rgba);
  const forms: FormOption[] = [];

  if (colours !== null) {
    const pCount = paletteForm(rgba, colours, "count");
    forms.push({ colourType: 3, bpp: 1, samples: pCount.indices, plte: pCount.plte, trns: pCount.trns, filters: [0] });

    const pLum = paletteForm(rgba, colours, "luminance");
    forms.push({ colourType: 3, bpp: 1, samples: pLum.indices, plte: pLum.plte, trns: pLum.trns, filters: [0, "minsum"] });

    if (!grey) return forms;
  }

  const key = opaque ? null : transparentKey(rgba, grey);
  let ct: number;
  let trns: Uint8Array | null = null;

  if (grey) {
    ct = opaque || key !== null ? 0 : 4;
    if (key !== null) trns = Uint8Array.of(0, key);
  } else {
    ct = opaque || key !== null ? 2 : 6;
    if (key !== null) trns = Uint8Array.of(0, key >>> 16, 0, (key >>> 8) & 0xff, 0, key & 0xff);
  }

  const bpp = ct === 0 ? 1 : ct === 2 ? 3 : ct === 4 ? 2 : 4;
  forms.push({
    colourType: ct,
    bpp,
    samples: samplesOf(rgba, ct),
    plte: null,
    trns,
    filters: [0, 1, 2, 4, "minsum", "pairs"],
  });

  return forms;
}

function squeezePng(rgba: Uint8Array, width: number, height: number): Uint8Array {
  const forms = getForms(rgba);
  let bestBuffer: Uint8Array | null = null;
  let minBytes = Infinity;

  for (const form of forms) {
    const size = height * (width * form.bpp + 1);
    const rawBuffer = new Uint8Array(size);
    const chunkOverhead = (form.plte ? 12 + form.plte.length : 0) + (form.trns ? 12 + form.trns.length : 0);

    for (const choice of form.filters) {
      filterData(form.samples, width, height, form.bpp, choice, rawBuffer);
      // Fast screen with level 6
      const screenZlib = deflateSync(rawBuffer, { level: 6, memLevel: 8, strategy: 0 });
      const totalEstimated = screenZlib.length + chunkOverhead;

      if (totalEstimated < minBytes) {
        // High compression at level 9 for the leading candidate
        const finalZlib = deflateSync(rawBuffer, { level: 9, memLevel: 9, strategy: 0 });
        const finalPngChunks: [string, Uint8Array][] = [
          ["IHDR", ihdrOf(width, height, form.colourType)],
        ];
        if (form.plte) finalPngChunks.push(["PLTE", form.plte]);
        if (form.trns) finalPngChunks.push(["tRNS", form.trns]);
        finalPngChunks.push(["IDAT", new Uint8Array(finalZlib)]);
        finalPngChunks.push(["IEND", new Uint8Array(0)]);

        const finalPng = pngOf(finalPngChunks);
        if (finalPng.length < minBytes) {
          minBytes = finalPng.length;
          bestBuffer = finalPng;
        }
      }
    }
  }

  return bestBuffer!;
}

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

for (const instanceId of readdirSync(inputDir).sort()) {
  const inputFilePath = join(inputDir, instanceId, "image.png");
  const rawPngBytes = readFileSync(inputFilePath);
  const { width, height, rgba } = decodeStoredPng(rawPngBytes);
  const squeezedPng = squeezePng(rgba, width, height);

  const targetDir = join(outputDir, instanceId);
  mkdirSync(targetDir, { recursive: true });
  writeFileSync(join(targetDir, "image.png"), squeezedPng);
}


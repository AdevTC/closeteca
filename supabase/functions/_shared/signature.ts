// Copy of packages/core/src/signature.ts: the Edge Functions run on Deno and can't import that
// package. Keep the two identical below this header; backend-parity.test.ts compares their results.
//
// Image signature for duplicate detection: a soft colour histogram in CIELAB plus a texture
// measure, read from the garment's own pixels (in a cut-out, the transparent background is left
// out). Colour proportions don't change when a garment is folded, hung or photographed from
// another angle, which is what a second scan of the same garment looks like.
//
// Self-contained on purpose: supabase/functions/_shared/signature.ts is a copy (the Edge Functions
// can't import this package) and backend-parity.test.ts fails if the two give different results.

export const SIGNATURE_VERSION = 1;

/** Cells along the long edge: the picture is read on this grid, whatever its resolution. */
const GRID = 48;
const L_CENTERS = [10, 30, 50, 70, 90];
const AB_CENTERS = [-40, -20, 0, 20, 40];
const BIN_STEP = 20;
const BINS = 5;
/** Fewer garment cells than this and there's nothing reliable to describe. */
const MIN_CELLS = 16;
/** Mean lightness change between neighbouring cells that counts as fully textured. */
const TEXTURE_FULL = 25;

const LINEAR = Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

function labF(t: number): number {
  return t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116;
}

/** sRGB (integers 0..255) → CIELAB, D65 white. */
export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const R = LINEAR[r]!;
  const G = LINEAR[g]!;
  const B = LINEAR[b]!;
  const x = labF((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047);
  const y = labF(0.2126 * R + 0.7152 * G + 0.0722 * B);
  const z = labF((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** Splits a value between its two nearest bin centres, so a small shift never jumps a whole bin. */
function soft(value: number, centers: number[]): [number, number, number, number] {
  const pos = Math.min(Math.max((value - centers[0]!) / BIN_STEP, 0), centers.length - 1);
  const i = Math.min(Math.floor(pos), centers.length - 2);
  const t = pos - i;
  return [i, 1 - t, i + 1, t];
}

function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

function fromBase64(text: string): Uint8Array | null {
  try {
    return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

/**
 * Signature of a garment picture from its RGBA pixels (row by row, 4 bytes each), or null when
 * there's too little garment to describe. Mostly transparent pixels are background; a picture
 * with no transparency at all is taken as all garment.
 */
export function imageSignature(rgba: ArrayLike<number>, width: number, height: number): string | null {
  if (width < 1 || height < 1 || rgba.length < width * height * 4) return null;
  const long = Math.max(width, height);
  const nx = Math.max(1, Math.round((GRID * width) / long));
  const ny = Math.max(1, Math.round((GRID * height) / long));

  let masked = false;
  for (let i = 3; i < width * height * 4; i += 4) {
    if (rgba[i]! < 250) {
      masked = true;
      break;
    }
  }

  const lightness = new Float64Array(nx * ny).fill(Number.NaN);
  const hist = new Float64Array(BINS ** 3);
  let cells = 0;
  for (let gy = 0; gy < ny; gy++) {
    const y = Math.min(height - 1, Math.floor(((gy + 0.5) * height) / ny));
    for (let gx = 0; gx < nx; gx++) {
      const x = Math.min(width - 1, Math.floor(((gx + 0.5) * width) / nx));
      const p = (y * width + x) * 4;
      if (masked && rgba[p + 3]! < 128) continue;
      const [l, a, b] = rgbToLab(rgba[p]!, rgba[p + 1]!, rgba[p + 2]!);
      lightness[gy * nx + gx] = l;
      const [l0, lw0, l1, lw1] = soft(l, L_CENTERS);
      const [a0, aw0, a1, aw1] = soft(a, AB_CENTERS);
      const [b0, bw0, b1, bw1] = soft(b, AB_CENTERS);
      for (const [li, lw] of [[l0, lw0], [l1, lw1]] as const) {
        for (const [ai, aw] of [[a0, aw0], [a1, aw1]] as const) {
          for (const [bi, bw] of [[b0, bw0], [b1, bw1]] as const) {
            hist[(li * BINS + ai) * BINS + bi]! += lw * aw * bw;
          }
        }
      }
      cells++;
    }
  }
  if (cells < MIN_CELLS) return null;

  // Texture: stripes, checks and prints change lightness from cell to cell; plain fabric doesn't.
  let change = 0;
  let pairs = 0;
  for (let gy = 0; gy < ny; gy++) {
    for (let gx = 0; gx < nx; gx++) {
      const here = lightness[gy * nx + gx]!;
      if (Number.isNaN(here)) continue;
      const right = gx + 1 < nx ? lightness[gy * nx + gx + 1]! : Number.NaN;
      const below = gy + 1 < ny ? lightness[(gy + 1) * nx + gx]! : Number.NaN;
      if (!Number.isNaN(right)) {
        change += Math.abs(here - right);
        pairs++;
      }
      if (!Number.isNaN(below)) {
        change += Math.abs(here - below);
        pairs++;
      }
    }
  }
  const texture = pairs ? Math.min(1, change / pairs / TEXTURE_FULL) : 0;

  const bytes = new Uint8Array(2 + hist.length);
  bytes[0] = SIGNATURE_VERSION;
  bytes[1] = Math.round(texture * 255);
  for (let i = 0; i < hist.length; i++) bytes[2 + i] = Math.round((hist[i]! / cells) * 255);
  return toBase64(bytes);
}

/** How alike two signatures are, 0..1; undefined when they can't be compared. */
export function signatureSimilarity(a: string, b: string): number | undefined {
  const x = fromBase64(a);
  const y = fromBase64(b);
  if (!x || !y || x.length !== y.length || x.length < 3 || x[0] !== SIGNATURE_VERSION || y[0] !== SIGNATURE_VERSION) return undefined;
  let sumX = 0;
  let sumY = 0;
  for (let i = 2; i < x.length; i++) {
    sumX += x[i]!;
    sumY += y[i]!;
  }
  if (!sumX || !sumY) return undefined;
  // Histogram intersection: the share of colour the two pictures have in common.
  let shared = 0;
  for (let i = 2; i < x.length; i++) shared += Math.min(x[i]! / sumX, y[i]! / sumY);
  const texture = 1 - Math.abs(x[1]! - y[1]!) / 255;
  return 0.8 * shared + 0.2 * texture;
}

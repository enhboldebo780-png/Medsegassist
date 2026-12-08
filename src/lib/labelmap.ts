/**
 * Label map PNG-г өнгөт давхарга болгох цэвэр функцууд.
 * Backend маскийг "пиксел = LabelDef.value" хэлбэрээр PNG-д буцаана (docs/API_CONTRACT.md).
 */

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export interface OverlayOptions {
  /** Дүүргэлтийн тунгалаг байдал 0–1 */
  fillAlpha: number;
  /** Хүрээ зурах эсэх */
  outline: boolean;
  /** Хүрээг тасархай болгох (эмгэгт, NFR-07) */
  dashed?: boolean;
}

/**
 * @param values  пиксел бүрийн шошгоны утга (урт = width*height)
 * @param colors  утга → өнгө
 * @param visible харагдах утгууд
 * @returns RGBA массив (ImageData-д шууд өгнө)
 */
export function buildOverlay(
  values: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  colors: Map<number, RGB>,
  visible: Set<number>,
  opts: OverlayOptions,
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(new ArrayBuffer(width * height * 4));
  const fillA = Math.round(Math.max(0, Math.min(1, opts.fillAlpha)) * 255);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const v = values[i];
      if (v === 0 || !visible.has(v)) continue;
      const c = colors.get(v);
      if (!c) continue;

      let edge = false;
      if (opts.outline) {
        edge =
          x === 0 ||
          y === 0 ||
          x === width - 1 ||
          y === height - 1 ||
          values[i - 1] !== v ||
          values[i + 1] !== v ||
          values[i - width] !== v ||
          values[i + width] !== v;
        if (edge && opts.dashed && ((x + y) >> 2) % 2 === 1) edge = false;
      }

      const o = i * 4;
      out[o] = c[0];
      out[o + 1] = c[1];
      out[o + 2] = c[2];
      out[o + 3] = edge ? 255 : fillA;
    }
  }
  return out;
}

/** RGBA ImageData-аас R сувгийг шошгоны утга болгон авна. */
export function rgbaToValues(rgba: Uint8ClampedArray): Uint8Array {
  const n = rgba.length / 4;
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = rgba[i * 4];
  return out;
}

/** Шошго бүрийн пикселийн тоо (тест, хэмжилт шалгахад). */
export function countLabels(values: Uint8Array): Map<number, number> {
  const m = new Map<number, number>();
  for (const v of values) if (v) m.set(v, (m.get(v) ?? 0) + 1);
  return m;
}

/** Өнгө өгөөгүй шошгонд хэрэглэх палитр (дизайн токен, Хүснэгт 15). */
export const ORGAN_PALETTE = ["#F59E0B", "#22C55E", "#3B82F6", "#818CF8", "#22D3EE", "#38BDF8", "#A3E635"];
export const PATHOLOGY_PALETTE = ["#E11D48", "#F97316", "#DB2777"];

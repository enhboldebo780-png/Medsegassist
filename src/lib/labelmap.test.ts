import { describe, expect, it } from "vitest";
import { buildOverlay, countLabels, hexToRgb, rgbaToValues } from "./labelmap";

describe("hexToRgb", () => {
  it("6 ба 3 оронтой hex-ийг уншина", () => {
    expect(hexToRgb("#E11D48")).toEqual([225, 29, 72]);
    expect(hexToRgb("#fff")).toEqual([255, 255, 255]);
  });
});

describe("buildOverlay", () => {
  // 4×4 зураг, төвд 2×2 хэмжээтэй шошго 1
  const w = 4;
  const h = 4;
  const values = new Uint8Array([0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 0]);
  const colors = new Map([[1, [10, 20, 30] as [number, number, number]]]);

  it("харагдах шошгыг өнгөөр будна, дэвсгэр тунгалаг", () => {
    const out = buildOverlay(values, w, h, colors, new Set([1]), { fillAlpha: 0.5, outline: false });
    expect(Array.from(out.slice(0, 4))).toEqual([0, 0, 0, 0]);
    const i = (1 * w + 1) * 4;
    expect(Array.from(out.slice(i, i + 4))).toEqual([10, 20, 30, 128]);
  });

  it("нуусан шошгыг зурахгүй", () => {
    const out = buildOverlay(values, w, h, colors, new Set(), { fillAlpha: 0.5, outline: false });
    expect(out.every((v) => v === 0)).toBe(true);
  });

  it("хүрээний пикселийг бүрэн тод зурна", () => {
    const out = buildOverlay(values, w, h, colors, new Set([1]), { fillAlpha: 0.2, outline: true });
    const i = (1 * w + 1) * 4;
    expect(out[i + 3]).toBe(255);
  });
});

describe("rgbaToValues / countLabels", () => {
  it("R сувгаас утга авч тоолно", () => {
    const rgba = new Uint8ClampedArray([1, 1, 1, 255, 0, 0, 0, 255, 2, 2, 2, 255, 1, 1, 1, 255]);
    const vals = rgbaToValues(rgba);
    expect(Array.from(vals)).toEqual([1, 0, 2, 1]);
    expect(countLabels(vals)).toEqual(
      new Map([
        [1, 2],
        [2, 1],
      ]),
    );
  });
});

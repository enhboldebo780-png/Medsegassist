/**
 * MOCK ГОРИМД л ашиглана: ML-ийн гаралттай ижил хэлбэрийн (256×256 саарал зураг,
 * эрхтний ба эмгэгийн label map PNG) жишээ өгөгдлийг хөтөч дээр үүсгэнэ.
 * Бодит backend холбогдох үед энэ файл хэрэглэгдэхгүй.
 */
import type { Finding, LabelDef, Measurement, Modality, Slice } from "./types";

const W = 256;
const H = 256;

type Shape = (x: number, y: number) => boolean;
const ellipse =
  (cx: number, cy: number, rx: number, ry: number): Shape =>
  (x, y) =>
    ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

interface Layer {
  shape: Shape;
  gray: number;
  organ?: number;
  pathology?: number;
}

/** Тогтмол "санамсаргүй" тоо — дэлгэц бүрт ижил зураг гарна. */
function noise(x: number, y: number, s: number) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + s * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function toPng(fill: (i: number) => [number, number, number]): string {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  for (let i = 0; i < W * H; i++) {
    const [r, g, b] = fill(i);
    img.data[i * 4] = r;
    img.data[i * 4 + 1] = g;
    img.data[i * 4 + 2] = b;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

interface Rendered {
  slice: Slice;
  organCounts: Map<number, number>;
  pathCounts: Map<number, number>;
}

function render(index: number, layers: Layer[], seed: number, bg = 8): Rendered {
  const gray = new Uint8Array(W * H).fill(bg);
  const organ = new Uint8Array(W * H);
  const path = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      for (const l of layers) {
        if (l.shape(x, y)) {
          gray[i] = l.gray;
          if (l.organ !== undefined) organ[i] = l.organ;
          if (l.pathology !== undefined) path[i] = l.pathology;
        }
      }
      if (gray[i] > bg) gray[i] = Math.max(0, Math.min(255, gray[i] + (noise(x, y, seed + index) - 0.5) * 22));
    }
  }
  const count = (a: Uint8Array) => {
    const m = new Map<number, number>();
    for (const v of a) if (v) m.set(v, (m.get(v) ?? 0) + 1);
    return m;
  };
  const hasOrgan = organ.some((v) => v > 0);
  const hasPath = path.some((v) => v > 0);
  return {
    slice: {
      index,
      imageUrl: toPng((i) => [gray[i], gray[i], gray[i]]),
      organMaskUrl: hasOrgan ? toPng((i) => [organ[i], organ[i], organ[i]]) : toPng(() => [0, 0, 0]),
      pathologyMaskUrl: hasPath ? toPng((i) => [path[i], path[i], path[i]]) : toPng(() => [0, 0, 0]),
    },
    organCounts: count(organ),
    pathCounts: count(path),
  };
}

export interface SynthCase {
  labels: LabelDef[];
  slices: Slice[];
  defaultSliceIndex: number;
  findings: Finding[];
  measurements: Measurement[];
  pixelSpacingMm: [number, number] | null;
}

interface CaseDef {
  labels: LabelDef[];
  sliceCount: number;
  layersFor: (z: number) => Layer[];
  findings: { labelValue: number; confidence: number; parentOrgan: number }[];
  pixelSpacingMm: [number, number] | null;
}

function ctCase(): CaseDef {
  return {
    pixelSpacingMm: [1.5, 1.5],
    sliceCount: 24,
    labels: [
      { kind: "organ", value: 1, key: "liver", name: "Элэг", color: "#F59E0B" },
      { kind: "organ", value: 2, key: "spleen", name: "Дэлүү", color: "#22C55E" },
      { kind: "organ", value: 3, key: "kidney_right", name: "Бөөр (баруун)", color: "#3B82F6" },
      { kind: "organ", value: 4, key: "kidney_left", name: "Бөөр (зүүн)", color: "#818CF8" },
      { kind: "organ", value: 5, key: "pancreas", name: "Нойр булчирхай", color: "#22D3EE" },
      { kind: "pathology", value: 1, key: "liver_tumor", name: "Элэгний хавдар", color: "#E11D48" },
    ],
    findings: [{ labelValue: 1, confidence: 0.87, parentOrgan: 1 }],
    layersFor: (z) => {
      const L: Layer[] = [
        { shape: ellipse(128, 128, 112, 88), gray: 60 },
        { shape: ellipse(128, 128, 104, 80), gray: 72 },
      ];
      const liverR = z > 0.05 && z < 0.85 ? 1 - Math.abs(z - 0.4) * 1.4 : 0;
      if (liverR > 0) L.push({ shape: ellipse(78, 100, 46 * liverR + 6, 40 * liverR + 6), gray: 118, organ: 1 });
      if (z > 0.15 && z < 0.7) L.push({ shape: ellipse(198, 96, 20, 28), gray: 112, organ: 2 });
      if (z > 0.35 && z < 0.95) {
        L.push({ shape: ellipse(92, 158, 14, 20), gray: 138, organ: 3 });
        L.push({ shape: ellipse(164, 158, 14, 20), gray: 138, organ: 4 });
      }
      if (z > 0.3 && z < 0.6) L.push({ shape: ellipse(140, 128, 34, 8), gray: 128, organ: 5 });
      L.push({ shape: ellipse(128, 136, 6, 6), gray: 160 });
      L.push({ shape: ellipse(128, 172, 14, 13), gray: 235 });
      // хавдар: 9–14-р зүсэлт, элэг дотор
      const tz = 1 - Math.abs(z - 0.48) * 9;
      if (tz > 0 && liverR > 0) L.push({ shape: ellipse(70, 92, 11 * tz + 2, 10 * tz + 2), gray: 88, pathology: 1, organ: 1 });
      return L;
    },
  };
}

function xrayCase(withFinding: boolean): CaseDef {
  const lungR = ellipse(86, 130, 44, 86);
  const lungL = ellipse(170, 130, 44, 86);
  const heart = ellipse(146, 160, 40, 36);
  return {
    pixelSpacingMm: null,
    sliceCount: 1,
    labels: [
      { kind: "organ", value: 1, key: "lung_right", name: "Баруун уушги", color: "#38BDF8" },
      { kind: "organ", value: 2, key: "lung_left", name: "Зүүн уушги", color: "#818CF8" },
      { kind: "organ", value: 3, key: "heart", name: "Зүрх", color: "#F59E0B" },
      { kind: "pathology", value: 4, key: "effusion", name: "Плеврийн шингэн", color: "#E11D48" },
    ],
    findings: withFinding ? [{ labelValue: 4, confidence: 0.41, parentOrgan: 1 }] : [],
    layersFor: () => {
      const L: Layer[] = [
        { shape: (x, y) => y > 20 && x > 18 && x < 238, gray: 120 },
        { shape: lungR, gray: 36, organ: 1 },
        { shape: lungL, gray: 36, organ: 2 },
        { shape: heart, gray: 150, organ: 3 },
        { shape: (x, y) => x > 122 && x < 134 && y > 20, gray: 190 },
      ];
      for (let r = 0; r < 6; r++) {
        const yy = 70 + r * 22;
        L.push({ shape: (x, y) => Math.abs(y - (yy + ((x - 128) / 128) ** 2 * 18)) < 2 && x > 40 && x < 216, gray: 95 });
      }
      if (withFinding) L.push({ shape: (x, y) => lungR(x, y) && y > 182, gray: 110, organ: 1, pathology: 4 });
      return L;
    },
  };
}

function mriCase(): CaseDef {
  return {
    pixelSpacingMm: [0.94, 0.94],
    sliceCount: 12,
    labels: [
      { kind: "organ", value: 1, key: "brain", name: "Тархи", color: "#A3E635" },
      { kind: "pathology", value: 1, key: "edema", name: "Хаван", color: "#F97316" },
      { kind: "pathology", value: 2, key: "non_enhancing", name: "Идэвхгүй хавдар", color: "#DB2777" },
      { kind: "pathology", value: 3, key: "enhancing", name: "Идэвхтэй хавдар", color: "#E11D48" },
    ],
    findings: [
      { labelValue: 3, confidence: 0.72, parentOrgan: 1 },
      { labelValue: 1, confidence: 0.81, parentOrgan: 1 },
      { labelValue: 2, confidence: 0.64, parentOrgan: 1 },
    ],
    layersFor: (z) => {
      const s = 1 - Math.abs(z - 0.5) * 1.2;
      const t = 1 - Math.abs(z - 0.55) * 4;
      const L: Layer[] = [
        { shape: ellipse(128, 128, 92 * s + 10, 110 * s + 10), gray: 70 },
        { shape: ellipse(128, 128, 84 * s + 8, 102 * s + 8), gray: 105, organ: 1 },
      ];
      if (t > 0) {
        L.push({ shape: ellipse(160, 104, 34 * t + 4, 30 * t + 4), gray: 150, organ: 1, pathology: 1 });
        L.push({ shape: ellipse(160, 104, 20 * t + 3, 18 * t + 3), gray: 80, organ: 1, pathology: 2 });
        L.push({ shape: (x, y) => ellipse(160, 104, 20 * t + 3, 18 * t + 3)(x, y) && !ellipse(160, 104, 14 * t + 1, 12 * t + 1)(x, y), gray: 200, organ: 1, pathology: 3 });
      }
      return L;
    },
  };
}

function usCase(): CaseDef {
  const fan: Shape = (x, y) => {
    const dx = x - 128;
    const dy = y - 10;
    const r = Math.hypot(dx, dy);
    return r > 20 && r < 236 && Math.abs(Math.atan2(dx, dy)) < 0.62;
  };
  return {
    pixelSpacingMm: null,
    sliceCount: 1,
    labels: [
      { kind: "organ", value: 1, key: "scan_area", name: "Сканы талбай", color: "#38BDF8" },
      { kind: "pathology", value: 1, key: "benign", name: "Хоргүй хавдар", color: "#F97316" },
      { kind: "pathology", value: 2, key: "malignant", name: "Хортой хавдар", color: "#E11D48" },
    ],
    findings: [{ labelValue: 1, confidence: 0.58, parentOrgan: 1 }],
    layersFor: () => [
      { shape: fan, gray: 75, organ: 1 },
      { shape: (x, y) => fan(x, y) && y > 120 && y < 128, gray: 120, organ: 1 },
      { shape: ellipse(122, 150, 26, 20), gray: 40, organ: 1, pathology: 1 },
    ],
  };
}

export function synthCase(modality: Modality, variant: "finding" | "none" = "finding"): SynthCase {
  const def =
    modality === "CT" ? ctCase() : modality === "XRAY" ? xrayCase(variant === "finding") : modality === "MRI" ? mriCase() : usCase();
  const rendered: Rendered[] = [];
  for (let i = 0; i < def.sliceCount; i++) {
    const z = def.sliceCount === 1 ? 0.5 : i / (def.sliceCount - 1);
    rendered.push(render(i, def.layersFor(z), modality.length, modality === "XRAY" ? 0 : 8));
  }

  // Эмгэг хамгийн их талбайтай зүсэлтийг эхэнд харуулна.
  let best = Math.floor(def.sliceCount / 2);
  let bestArea = -1;
  rendered.forEach((r, i) => {
    const a = [...r.pathCounts.values()].reduce((s, v) => s + v, 0);
    if (a > bestArea) {
      bestArea = a;
      best = i;
    }
  });

  const px2cm = def.pixelSpacingMm ? (def.pixelSpacingMm[0] * def.pixelSpacingMm[1]) / 100 : null;
  const r = rendered[best];
  const measurements: Measurement[] = [];
  for (const l of def.labels) {
    const counts = l.kind === "organ" ? r.organCounts : r.pathCounts;
    const area = counts.get(l.value) ?? 0;
    if (!area) continue;
    const f = def.findings.find((x) => x.labelValue === l.value);
    const parentArea = f ? r.organCounts.get(f.parentOrgan) ?? 0 : 0;
    measurements.push({
      kind: l.kind,
      labelValue: l.value,
      name: l.name,
      sliceIndex: best,
      areaPixels: area,
      areaCm2: px2cm ? Math.round(area * px2cm * 10) / 10 : null,
      percentOfOrgan: l.kind === "pathology" && parentArea ? Math.round((area / parentArea) * 1000) / 10 : null,
    });
  }

  const findings: Finding[] = def.findings.map((f) => ({
    labelValue: f.labelValue,
    name: def.labels.find((l) => l.kind === "pathology" && l.value === f.labelValue)!.name,
    confidence: f.confidence,
    sliceIndices: rendered.map((x, i) => ((x.pathCounts.get(f.labelValue) ?? 0) > 0 ? i : -1)).filter((i) => i >= 0),
  }));

  return {
    labels: def.labels,
    slices: rendered.map((x) => x.slice),
    defaultSliceIndex: best,
    findings,
    measurements,
    pixelSpacingMm: def.pixelSpacingMm,
  };
}

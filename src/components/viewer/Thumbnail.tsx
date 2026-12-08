"use client";

import { useEffect, useRef } from "react";
import type { AnalysisResult } from "@/lib/api/types";
import { buildOverlay, hexToRgb, type RGB } from "@/lib/labelmap";
import { colorFor } from "./colors";
import { loadImage, loadLabelValues } from "./useLabelMap";

/** Тайлан ба хэвлэлтэд зориулсан жижиг, хөдөлгөөнгүй зураг (эмгэгийн давхаргатай). */
export function Thumbnail({ result, size = 180 }: { result: AnalysisResult; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const slice = result.slices[result.defaultSliceIndex];

  useEffect(() => {
    if (!slice) return;
    let alive = true;
    const { width: W, height: H } = result;
    (async () => {
      const img = await loadImage(slice.imageUrl);
      if (!alive || !ref.current) return;
      const ctx = ref.current.getContext("2d")!;
      ctx.drawImage(img, 0, 0, W, H);
      if (slice.pathologyMaskUrl) {
        const values = await loadLabelValues(slice.pathologyMaskUrl, W, H);
        const colors = new Map<number, RGB>();
        result.labels.forEach((l, i) => l.kind === "pathology" && colors.set(l.value, hexToRgb(colorFor(l, i))));
        const rgba = buildOverlay(values, W, H, colors, new Set(colors.keys()), { fillAlpha: 0.45, outline: true, dashed: true });
        const tmp = document.createElement("canvas");
        tmp.width = W;
        tmp.height = H;
        tmp.getContext("2d")!.putImageData(new ImageData(rgba, W, H), 0, 0);
        if (alive) ctx.drawImage(tmp, 0, 0);
      }
    })().catch(() => {
      /* thumbnail заавал биш */
    });
    return () => {
      alive = false;
    };
  }, [slice, result]);

  return (
    <canvas
      ref={ref}
      width={result.width}
      height={result.height}
      role="img"
      aria-label="Илэрсэн бүс тэмдэглэгдсэн зургийн жижиг хувилбар"
      className="shrink-0 rounded-lg bg-black"
      style={{ width: size, height: size }}
    />
  );
}

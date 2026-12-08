"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import type { AnalysisResult } from "@/lib/api/types";
import { buildOverlay, hexToRgb, type RGB } from "@/lib/labelmap";
import { loadImage, useLabelValues } from "./useLabelMap";
import { colorFor } from "./colors";

export type Tool = "pan" | "zoom" | "wl";

export interface ViewState {
  scale: number;
  x: number;
  y: number;
  /** CSS brightness, 1 = өөрчлөлтгүй */
  brightness: number;
  /** CSS contrast, 1 = өөрчлөлтгүй */
  contrast: number;
  invert: boolean;
}

export const INITIAL_VIEW: ViewState = { scale: 1, x: 0, y: 0, brightness: 1, contrast: 1, invert: false };

interface Props {
  result: AnalysisResult;
  sliceIndex: number;
  onSliceChange: (i: number) => void;
  organVisible: Set<number>;
  pathologyVisible: Set<number>;
  /** 0–1 */
  opacity: number;
  tool: Tool;
  view: ViewState;
  onViewChange: (v: ViewState) => void;
  ariaLabel: string;
}

/**
 * 256×256 зураг + эрхтэн/эмгэгийн label map-ийг canvas дээр давхарлана (FR-06…09).
 * Cornerstone3D-ийн оронд canvas: ML pipeline 2D PNG гаргадаг тул хангалттай, хурдан (NFR-03).
 */
export function ImageViewer(p: Props) {
  const { result, sliceIndex, organVisible, pathologyVisible, opacity, view } = p;
  const { width: W, height: H } = result;
  const slice = result.slices[sliceIndex];
  const baseRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [baseError, setBaseError] = useState<string | null>(null);

  const organ = useLabelValues(slice?.organMaskUrl ?? null, W, H);
  const path = useLabelValues(slice?.pathologyMaskUrl ?? null, W, H);

  const colors = useMemo(() => {
    const organC = new Map<number, RGB>();
    const pathC = new Map<number, RGB>();
    result.labels.forEach((l, i) => (l.kind === "organ" ? organC : pathC).set(l.value, hexToRgb(colorFor(l, i))));
    return { organC, pathC };
  }, [result.labels]);

  // Үндсэн зураг
  useEffect(() => {
    if (!slice) return;
    let alive = true;
    loadImage(slice.imageUrl).then(
      (img) => {
        if (!alive || !baseRef.current) return;
        const ctx = baseRef.current.getContext("2d")!;
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(img, 0, 0, W, H);
        setBaseError(null);
      },
      (e: Error) => alive && setBaseError(e.message),
    );
    return () => {
      alive = false;
    };
  }, [slice, W, H]);

  // Давхарга: эрхтэн (дүүргэлт + хүрээ), эмгэг (дүүргэлт + тасархай хүрээ) дээр нь
  useEffect(() => {
    const c = overlayRef.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, W, H);
    const draw = (rgba: Uint8ClampedArray<ArrayBuffer>) => {
      const tmp = document.createElement("canvas");
      tmp.width = W;
      tmp.height = H;
      tmp.getContext("2d")!.putImageData(new ImageData(rgba, W, H), 0, 0);
      ctx.drawImage(tmp, 0, 0);
    };
    if (organ.values) draw(buildOverlay(organ.values, W, H, colors.organC, organVisible, { fillAlpha: opacity * 0.55, outline: true }));
    if (path.values)
      draw(buildOverlay(path.values, W, H, colors.pathC, pathologyVisible, { fillAlpha: Math.min(0.6, opacity * 0.9), outline: true, dashed: true }));
  }, [organ.values, path.values, organVisible, pathologyVisible, opacity, colors, W, H]);

  // Хулганы дугуй: олон зүсэлттэй бол зүсэлт солих, Ctrl+дугуй эсвэл 2D бол томруулах.
  const multi = result.slices.length > 1;
  const latest = useRef(p);
  latest.current = p;
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cur = latest.current;
      if (multi && !e.ctrlKey) {
        const next = Math.max(0, Math.min(cur.result.slices.length - 1, cur.sliceIndex + (e.deltaY > 0 ? 1 : -1)));
        if (next !== cur.sliceIndex) cur.onSliceChange(next);
      } else {
        const scale = Math.max(0.5, Math.min(8, cur.view.scale * (e.deltaY > 0 ? 0.9 : 1.1)));
        cur.onViewChange({ ...cur.view, scale });
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [multi]);

  const drag = useRef<{ x: number; y: number; v: ViewState } | null>(null);
  const onPointerDown = (e: RPointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, v: view };
  };
  const onPointerMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (p.tool === "pan") p.onViewChange({ ...d.v, x: d.v.x + dx, y: d.v.y + dy });
    else if (p.tool === "zoom") p.onViewChange({ ...d.v, scale: Math.max(0.5, Math.min(8, d.v.scale * Math.exp(-dy / 200))) });
    else
      p.onViewChange({
        ...d.v,
        contrast: Math.max(0.2, Math.min(4, d.v.contrast * Math.exp(dx / 250))),
        brightness: Math.max(0.2, Math.min(3, d.v.brightness * Math.exp(-dy / 250))),
      });
  };
  const endDrag = () => {
    drag.current = null;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (multi && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      const next = Math.max(0, Math.min(result.slices.length - 1, sliceIndex + (e.key === "ArrowDown" ? 1 : -1)));
      p.onSliceChange(next);
    } else if (e.key === "+" || e.key === "=") p.onViewChange({ ...view, scale: Math.min(8, view.scale * 1.2) });
    else if (e.key === "-") p.onViewChange({ ...view, scale: Math.max(0.5, view.scale / 1.2) });
    else if (e.key === "r" || e.key === "R") p.onViewChange(INITIAL_VIEW);
  };

  const cursor = p.tool === "pan" ? "cursor-grab active:cursor-grabbing" : p.tool === "zoom" ? "cursor-ns-resize" : "cursor-crosshair";
  const transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
  const filter = `brightness(${view.brightness}) contrast(${view.contrast})${view.invert ? " invert(1)" : ""}`;
  const maskError = organ.error ?? path.error;

  return (
    <div
      ref={boxRef}
      tabIndex={0}
      role="img"
      aria-label={p.ariaLabel}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={() => p.onViewChange(INITIAL_VIEW)}
      className={`relative flex h-full min-h-[420px] w-full touch-none select-none items-center justify-center overflow-hidden ${cursor}`}
    >
      <div className="relative aspect-square w-full max-w-[min(100%,72vh)]" style={{ transform, transformOrigin: "center" }}>
        <canvas ref={baseRef} width={W} height={H} className="absolute inset-0 h-full w-full" style={{ filter, imageRendering: "auto" }} />
        <canvas ref={overlayRef} width={W} height={H} className="absolute inset-0 h-full w-full" style={{ imageRendering: "pixelated" }} />
      </div>
      <span className="pointer-events-none absolute left-3 top-2 text-xs text-slate-400">Б</span>
      <span className="pointer-events-none absolute right-3 top-2 text-xs text-slate-400">З</span>
      {(baseError || maskError) && (
        <div role="alert" className="absolute bottom-3 left-3 right-3 rounded-lg bg-amber-950/90 px-3 py-2 text-xs text-amber-100">
          {baseError ?? `Маскийг ачаалж чадсангүй: ${maskError}`}
        </div>
      )}
    </div>
  );
}

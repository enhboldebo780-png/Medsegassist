"use client";

import type { AnalysisResult } from "@/lib/api/types";
import { formatConfidence } from "@/lib/format";
import { colorFor } from "./colors";

interface Props {
  result: AnalysisResult;
  organVisible: Set<number>;
  pathologyVisible: Set<number>;
  onToggleOrgan: (v: number) => void;
  onTogglePathology: (v: number) => void;
  opacity: number;
  onOpacity: (v: number) => void;
}

export function LayerPanel(p: Props) {
  const { result } = p;
  const organs = result.labels.map((l, i) => ({ l, i })).filter((x) => x.l.kind === "organ");
  const pathIdx = new Map(result.labels.map((l, i) => [`${l.kind}:${l.value}`, i]));

  return (
    <aside aria-label="Давхарга" className="flex w-full flex-col gap-4 border-viewer-line bg-viewer-panel p-5 lg:w-[270px] lg:border-r">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">1-р шат · Анатоми</h2>
      <div className="flex flex-col gap-1">
        {organs.map(({ l, i }) => (
          <label key={l.value} className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 hover:bg-slate-800/60">
            <input type="checkbox" checked={p.organVisible.has(l.value)} onChange={() => p.onToggleOrgan(l.value)} />
            <span className="h-3 w-3 rounded-sm border-2" style={{ borderColor: colorFor(l, i), background: `${colorFor(l, i)}66` }} aria-hidden="true" />
            <span className="flex-1">{l.name}</span>
          </label>
        ))}
      </div>

      <div className="h-px bg-viewer-line" />
      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">2-р шат · Эмгэг</h2>
      {result.findings.length === 0 ? (
        <div className="rounded-lg bg-slate-800 px-3 py-2.5 leading-relaxed text-slate-300">Загвар эмгэг илрүүлээгүй</div>
      ) : (
        <div className="flex flex-col gap-1">
          {result.findings.map((f) => {
            const idx = pathIdx.get(`pathology:${f.labelValue}`) ?? 0;
            const label = result.labels[idx];
            const color = label ? colorFor(label, idx) : "#E11D48";
            return (
              <label key={f.labelValue} className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg bg-lesion-bg px-2">
                <input type="checkbox" checked={p.pathologyVisible.has(f.labelValue)} onChange={() => p.onTogglePathology(f.labelValue)} />
                <span className="h-3 w-3 rounded-sm border-2 border-dashed" style={{ borderColor: color }} aria-hidden="true" />
                <span className="flex-1">{f.name}</span>
                <span className="text-xs tabular-nums text-rose-300" title="Загварын итгэлцэл">
                  {formatConfidence(f.confidence)}
                </span>
              </label>
            );
          })}
        </div>
      )}

      <div className="h-px bg-viewer-line" />
      <label className="flex flex-col gap-2">
        <span className="flex justify-between gap-2">
          <span className="text-slate-300">Давхаргын тунгалаг байдал</span>
          <span className="tabular-nums">{Math.round(p.opacity * 100)}%</span>
        </span>
        <input type="range" min={0} max={100} value={Math.round(p.opacity * 100)} onChange={(e) => p.onOpacity(Number(e.target.value) / 100)} />
      </label>
      <p className="text-xs leading-relaxed text-slate-400">Анатоми нь хүрээ ба дүүргэлтээр, эмгэг нь тасархай хүрээгээр харагдана.</p>
    </aside>
  );
}

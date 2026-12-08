"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ErrorBox, Logo, PipelineProgress, PrototypeBadge, StatusBadge } from "@/components/ui";
import { ImageViewer, INITIAL_VIEW, type Tool, type ViewState } from "@/components/viewer/ImageViewer";
import { LayerPanel } from "@/components/viewer/LayerPanel";
import { ResultPanel } from "@/components/viewer/ResultPanel";
import { api, type AnalysisResult, type Study } from "@/lib/api";
import { RequireAuth } from "@/lib/auth";
import { MODALITY_LABEL } from "@/lib/format";

const TOOLS: [Tool, string][] = [
  ["pan", "Зөөх"],
  ["zoom", "Томруулах"],
  ["wl", "Гэрэлтүүлэг"],
];

function StudyViewer({ id }: { id: string }) {
  const [study, setStudy] = useState<Study | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [slice, setSlice] = useState(0);
  const [organVisible, setOrganVisible] = useState<Set<number>>(new Set());
  const [pathVisible, setPathVisible] = useState<Set<number>>(new Set());
  const [opacity, setOpacity] = useState(0.4);
  const [tool, setTool] = useState<Tool>("pan");
  const [view, setView] = useState<ViewState>(INITIAL_VIEW);

  const load = useCallback(async () => {
    try {
      setError(null);
      const s = await api.getStudy(id);
      setStudy(s);
      if (s.status !== "processing" && s.status !== "error") {
        const r = await api.getResult(id);
        setResult(r);
        setSlice(r.defaultSliceIndex);
        setOrganVisible(new Set(r.labels.filter((l) => l.kind === "organ").map((l) => l.value)));
        setPathVisible(new Set(r.findings.map((f) => f.labelValue)));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ачаалж чадсангүй.");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  // Боловсруулж байгаа бол явцыг шалгаж, дуусмагц үр дүнг ачаална.
  useEffect(() => {
    if (study?.status !== "processing") return;
    const t = setInterval(async () => {
      try {
        const s = await api.getStudy(id);
        setStudy(s);
        if (s.status !== "processing") void load();
      } catch {
        /* дахин оролдоно */
      }
    }, 2000);
    return () => clearInterval(t);
  }, [study?.status, id, load]);

  const toggle = (set: Set<number>, v: number) => {
    const n = new Set(set);
    if (n.has(v)) n.delete(v);
    else n.add(v);
    return n;
  };

  if (error && !study) {
    return (
      <>
        <AppHeader crumbs={[{ label: "Шинжилгээ", href: "/studies" }, { label: id }]} />
        <main className="mx-auto max-w-3xl p-8">
          <ErrorBox message={error} onRetry={load} />
        </main>
      </>
    );
  }

  if (!study || (study.status !== "processing" && study.status !== "error" && !result && !error)) {
    return <div className="grid min-h-screen place-items-center bg-viewer-bg text-slate-400">Ачаалж байна…</div>;
  }

  if (study.status === "processing" || study.status === "error") {
    return (
      <>
        <AppHeader crumbs={[{ label: "Шинжилгээ", href: "/studies" }, { label: study.id }]} />
        <main className="mx-auto flex max-w-3xl flex-col gap-5 p-8">
          <h1 className="text-2xl font-bold">{study.id}</h1>
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            {study.status === "processing" ? (
              <PipelineProgress stage={study.stage} />
            ) : (
              <ErrorBox
                message={study.errorMessage ?? "Боловсруулалт амжилтгүй боллоо."}
                onRetry={async () => {
                  setStudy(await api.retryStudy(study.id));
                }}
              />
            )}
          </div>
        </main>
      </>
    );
  }

  if (!result) {
    return (
      <>
        <AppHeader crumbs={[{ label: "Шинжилгээ", href: "/studies" }, { label: study.id }]} />
        <main className="mx-auto max-w-3xl p-8">
          <ErrorBox message={error ?? "Үр дүнг ачаалж чадсангүй."} onRetry={load} />
        </main>
      </>
    );
  }

  const multi = result.slices.length > 1;
  const finding = result.findings[0];
  const findingSlices = finding ? `${finding.name}: ${Math.min(...finding.sliceIndices) + 1}–${Math.max(...finding.sliceIndices) + 1}-р зүсэлтэд` : null;

  return (
    <div className="flex min-h-screen flex-col bg-viewer-bg text-slate-200">
      <header className="flex flex-wrap items-center gap-4 border-b border-viewer-line bg-viewer-panel px-5 py-3">
        <Link href="/studies" aria-label="Жагсаалт руу">
          <Logo dark />
        </Link>
        <nav aria-label="Замчлал" className="flex items-center gap-2 text-slate-400">
          <Link href="/studies" className="text-teal-300 hover:underline">
            Шинжилгээ
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-slate-100">
            {study.id} · {MODALITY_LABEL[study.modality]} · {study.bodyPart}
            {study.organ ? ` · ${study.organ}` : ""}
          </span>
        </nav>
        <StatusBadge status={study.status} />
        <PrototypeBadge dark />
        <div className="flex-1" />
        <Link href={`/studies/${study.id}/report`} className="inline-flex min-h-10 items-center rounded-lg bg-brand px-4 font-semibold text-brand-light hover:bg-brand-dark">
          {study.status === "approved" || study.status === "rejected" ? "Тайлан" : "Дүгнэлт рүү"}
        </Link>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <LayerPanel
          result={result}
          organVisible={organVisible}
          pathologyVisible={pathVisible}
          onToggleOrgan={(v) => setOrganVisible((s) => toggle(s, v))}
          onTogglePathology={(v) => setPathVisible((s) => toggle(s, v))}
          opacity={opacity}
          onOpacity={setOpacity}
        />

        <main className="flex min-w-0 flex-1 flex-col bg-viewer-canvas">
          <div role="toolbar" aria-label="Харагчийн хэрэгсэл" className="flex flex-wrap items-center gap-1.5 border-b border-viewer-line px-4 py-2.5">
            {TOOLS.map(([t, label]) => (
              <button
                key={t}
                type="button"
                aria-pressed={tool === t}
                onClick={() => setTool(t)}
                className={`min-h-10 rounded-lg border px-3.5 ${tool === t ? "border-teal-500 bg-teal-950 text-teal-200" : "border-slate-700 text-slate-200 hover:bg-slate-800"}`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={view.invert}
              onClick={() => setView((v) => ({ ...v, invert: !v.invert }))}
              className={`min-h-10 rounded-lg border px-3.5 ${view.invert ? "border-teal-500 bg-teal-950 text-teal-200" : "border-slate-700 text-slate-200 hover:bg-slate-800"}`}
            >
              Урвуулах
            </button>
            <button type="button" onClick={() => setView(INITIAL_VIEW)} className="min-h-10 rounded-lg border border-slate-700 px-3.5 text-slate-200 hover:bg-slate-800">
              Сэргээх
            </button>
            <div className="flex-1" />
            <span className="text-xs text-slate-400">
              {multi ? "Дугуй / ↑↓: зүсэлт · Ctrl+дугуй: томруулах" : "2D зураг · зүсэлтгүй"} · ×{view.scale.toFixed(1)}
            </span>
          </div>

          <div className="flex-1 p-4">
            <ImageViewer
              result={result}
              sliceIndex={slice}
              onSliceChange={setSlice}
              organVisible={organVisible}
              pathologyVisible={pathVisible}
              opacity={opacity}
              tool={tool}
              view={view}
              onViewChange={setView}
              ariaLabel={`${MODALITY_LABEL[study.modality]} зураг, ${multi ? `${slice + 1}-р зүсэлт, ` : ""}сегментчиллийн давхаргатай`}
            />
          </div>

          {multi && (
            <div className="flex flex-wrap items-center gap-4 border-t border-viewer-line px-4 py-3">
              <label className="flex flex-1 items-center gap-3">
                <span className="whitespace-nowrap text-slate-300">Зүсэлт</span>
                <input type="range" min={1} max={result.slices.length} value={slice + 1} onChange={(e) => setSlice(Number(e.target.value) - 1)} className="flex-1" />
                <span className="whitespace-nowrap tabular-nums">
                  {slice + 1} / {result.slices.length}
                </span>
              </label>
              {findingSlices && <span className="text-xs text-slate-400">{findingSlices}</span>}
            </div>
          )}
        </main>

        <ResultPanel result={result} studyId={study.id} decided={study.status === "approved" || study.status === "rejected"} onJumpToSlice={setSlice} />
      </div>
    </div>
  );
}

export default function StudyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <RequireAuth>
      <StudyViewer id={decodeURIComponent(id)} />
    </RequireAuth>
  );
}

"use client";

import { use, useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AiBadge, buttonClass, ErrorBox } from "@/components/ui";
import { Thumbnail } from "@/components/viewer/Thumbnail";
import { api, getToken, type AnalysisResult, type Report, type Study } from "@/lib/api";
import { RequireAuth } from "@/lib/auth";
import { formatConfidence, formatDateTime, MODALITY_LABEL } from "@/lib/format";

type Mode = "idle" | "rejecting";

const ACTION_LABEL = { ai_draft: "ноорог үүсгэсэн", edited: "текст зассан", approved: "баталсан", rejected: "AI үр дүнг татгалзсан" } as const;

function ReportScreen({ id }: { id: string }) {
  const [study, setStudy] = useState<Study | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [text, setText] = useState("");
  const [reason, setReason] = useState("");
  const [mode, setMode] = useState<Mode>("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [s, r] = await Promise.all([api.getStudy(id), api.getReport(id)]);
      setStudy(s);
      setReport(r);
      setText(r.text);
      api.getResult(id).then(setResult, () => setResult(null));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ачаалж чадсангүй.");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(fn: () => Promise<Report>) {
    setBusy(true);
    setError(null);
    try {
      const r = await fn();
      setReport(r);
      setText(r.text);
      setMode("idle");
      return r;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Алдаа гарлаа.");
    } finally {
      setBusy(false);
    }
  }

  async function downloadPdf() {
    const url = api.reportPdfUrl(id);
    if (!url) {
      window.print(); // mock эсвэл PDF endpoint байхгүй үед хөтчөөр PDF болгоно
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(url, { headers: { Authorization: `Bearer ${getToken() ?? ""}` } });
      if (!res.ok) throw new Error(`PDF татаж чадсангүй (${res.status})`);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `MedSegAssist_${id}.pdf`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      setError(e instanceof Error ? e.message : "PDF татаж чадсангүй.");
    } finally {
      setBusy(false);
    }
  }

  if (!study || !report) {
    return (
      <>
        <AppHeader crumbs={[{ label: "Шинжилгээ", href: "/studies" }, { label: id, href: `/studies/${id}` }, { label: "Дүгнэлт" }]} />
        <main className="mx-auto max-w-3xl p-8">{error ? <ErrorBox message={error} onRetry={load} /> : <p className="text-slate-500">Ачаалж байна…</p>}</main>
      </>
    );
  }

  const editable = report.status === "draft";
  const dirty = text !== report.text;
  const edited = text !== report.aiDraft;
  const pathM = result?.measurements.find((m) => m.kind === "pathology");
  const top = result ? [...result.findings].sort((a, b) => b.confidence - a.confidence)[0] : undefined;

  return (
    <>
      <div className="no-print">
        <AppHeader crumbs={[{ label: "Шинжилгээ", href: "/studies" }, { label: study.id, href: `/studies/${study.id}` }, { label: "Дүгнэлт" }]} />
      </div>
      <main className="mx-auto flex max-w-6xl flex-wrap items-start gap-6 p-6 lg:p-8">
        <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
          <div>
            <h1 className="text-2xl font-bold">Дүгнэлт · {study.id}</h1>
            <p className="mt-1.5 text-slate-600">
              {MODALITY_LABEL[study.modality]} · {study.bodyPart}
              {study.organ ? ` · ${study.organ}` : ""} · {formatDateTime(study.createdAt)}
            </p>
          </div>

          {result && (
            <div className="flex flex-wrap gap-4 rounded-xl border border-slate-200 bg-white p-4">
              <Thumbnail result={result} />
              <dl className="grid flex-1 grid-cols-2 gap-3 tabular-nums">
                {pathM ? (
                  <>
                    <Fact label={`${pathM.name}${result.slices.length > 1 ? ` (${pathM.sliceIndex + 1}-р зүсэлт)` : ""}`} value={pathM.areaCm2 !== null ? `${pathM.areaCm2.toFixed(1)} см²` : `${pathM.areaPixels} пиксел`} alert />
                    <Fact label="Эрхтэнд эзлэх" value={pathM.percentOfOrgan !== null ? `${pathM.percentOfOrgan.toFixed(1)}%` : "—"} alert />
                  </>
                ) : (
                  <Fact label="AI илрүүлэлт" value="Илрээгүй" />
                )}
                <Fact label="Загварын итгэлцэл" value={top ? formatConfidence(top.confidence) : "—"} />
                <Fact label="Загвар" value={result.model.pathologyModel} small />
              </dl>
            </div>
          )}

          <label className="flex flex-col gap-2">
            <span className="flex flex-wrap items-center gap-2 font-semibold">
              Дүгнэлтийн текст
              {editable && <AiBadge>{edited ? "AI ноорог · эмч зассан" : "AI ноорог · эмч засна"}</AiBadge>}
            </span>
            <textarea
              rows={9}
              value={text}
              readOnly={!editable}
              onChange={(e) => {
                setText(e.target.value);
                setSaved(false);
              }}
              className={`resize-y rounded-xl border border-slate-300 p-3.5 leading-relaxed ${editable ? "bg-white" : "bg-slate-50 text-slate-700"}`}
            />
          </label>
          {editable && (
            <div className="no-print flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!dirty || busy}
                onClick={async () => {
                  if (await run(() => api.saveReport(id, text))) setSaved(true);
                }}
                className={buttonClass("secondary")}
              >
                Хадгалах
              </button>
              <span className="text-xs text-slate-500">
                {saved ? "Хадгалагдлаа." : dirty ? "Хадгалаагүй өөрчлөлт бий." : ""} Эмчийн засвар AI ноорогоос тусад нь логт бүртгэгдэнэ.
              </span>
            </div>
          )}
        </section>

        <aside aria-label="Эмчийн шийдвэр" className="no-print flex max-w-[380px] flex-[1_1_320px] flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Эмчийн шийдвэр</h2>
          {error && <ErrorBox message={error} />}

          {report.status === "draft" && mode === "idle" && (
            <div className="flex flex-col gap-3">
              <p className="leading-relaxed text-slate-600">Батласны дараа дүгнэлт зөвхөн унших горимд шилжиж, PDF тайлан гарна.</p>
              <button type="button" disabled={busy} onClick={() => run(() => api.approveReport(id, text))} className={buttonClass("primary", "min-h-12 text-[15px]")}>
                Батлах
              </button>
              <button type="button" disabled={busy} onClick={() => setMode("rejecting")} className={buttonClass("danger", "min-h-12 text-[15px]")}>
                AI үр дүнг татгалзах
              </button>
            </div>
          )}

          {report.status === "draft" && mode === "rejecting" && (
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="font-semibold">Татгалзах шалтгаан (заавал)</span>
                <textarea
                  rows={4}
                  autoFocus
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Жишээ: хавдрын хил буруу тодорхойлогдсон"
                  className="rounded-lg border border-slate-300 p-3"
                />
              </label>
              <button
                type="button"
                disabled={busy || !reason.trim()}
                onClick={() => run(() => api.rejectReport(id, reason))}
                className="inline-flex min-h-12 items-center justify-center rounded-lg bg-rose-700 font-semibold text-white disabled:bg-slate-400"
              >
                Татгалзахыг баталгаажуулах
              </button>
              <button type="button" onClick={() => setMode("idle")} className={buttonClass("secondary")}>
                Буцах
              </button>
            </div>
          )}

          {report.status === "approved" && (
            <div className="flex flex-col gap-3">
              <div className="rounded-xl bg-green-100 p-3.5 font-semibold text-green-800">
                Батлагдсан · {report.approvedBy} · {report.approvedAt ? formatDateTime(report.approvedAt) : ""}
              </div>
              <button type="button" disabled={busy} onClick={downloadPdf} className={buttonClass("primary", "min-h-12 text-[15px]")}>
                PDF тайлан татах
              </button>
            </div>
          )}

          {report.status === "rejected" && (
            <div className="rounded-xl bg-rose-50 p-3.5 text-rose-800">
              <div className="font-semibold">AI үр дүнг татгалзсан</div>
              <div className="mt-1 text-sm">Шалтгаан: {report.rejectReason}</div>
            </div>
          )}

          <div className="h-px bg-slate-200" />
          <div className="flex flex-col gap-2 text-sm text-slate-600">
            <div className="font-semibold text-slate-900">Түүх</div>
            {report.history.map((h, i) => (
              <div key={i}>
                {formatDateTime(h.at)} · {h.actor} {ACTION_LABEL[h.action]}
              </div>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-amber-800">
            MedSegAssist нь судалгааны прототип, шийдвэр дэмжих хэрэгсэл. Загварын итгэлцэл нь эмнэлзүйн магадлал биш. Эцсийн онош эмчийнх.
          </p>
        </aside>

        {report.status === "approved" && (
          <p className="hidden w-full text-xs text-slate-600 print:block">
            Баталсан: {report.approvedBy}, {report.approvedAt ? formatDateTime(report.approvedAt) : ""}. MedSegAssist — судалгааны прототип. Эцсийн онош эмчийнх.
          </p>
        )}
      </main>
    </>
  );
}

function Fact({ label, value, alert, small }: { label: string; value: string; alert?: boolean; small?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-slate-600">{label}</dt>
      <dd className={`${small ? "break-all text-sm" : "text-xl"} font-bold ${alert ? "text-rose-800" : ""}`}>{value}</dd>
    </div>
  );
}

export default function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <RequireAuth>
      <ReportScreen id={decodeURIComponent(id)} />
    </RequireAuth>
  );
}

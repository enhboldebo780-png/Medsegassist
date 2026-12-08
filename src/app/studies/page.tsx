"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { buttonClass, ErrorBox, LinkButton, StatusBadge } from "@/components/ui";
import { api, type Modality, type Study, type StudyFilter, type StudyStatus } from "@/lib/api";
import { RequireAuth } from "@/lib/auth";
import { confidenceLevel, formatConfidence, formatDateTime, MODALITY_LABEL, STATUS_LABEL } from "@/lib/format";

const FINDING_COLOR = { high: "text-rose-800", mid: "text-amber-800", low: "text-slate-700" } as const;

function StudyList() {
  const [studies, setStudies] = useState<Study[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StudyFilter>({});
  const [retrying, setRetrying] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setStudies(await api.listStudies(filter));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Жагсаалтыг ачаалж чадсангүй.");
    }
  }, [filter]);

  useEffect(() => {
    const t = setTimeout(load, filter.q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, filter.q]);

  // Боловсруулж буй шинжилгээ байвал 4 секунд тутам шинэчилнэ.
  const anyProcessing = studies?.some((s) => s.status === "processing");
  useEffect(() => {
    if (!anyProcessing) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [anyProcessing, load]);

  const counts = useMemo(() => {
    const c = { ready: 0, processing: 0, approvedToday: 0, flagged: 0 };
    const today = new Date().toDateString();
    studies?.forEach((s) => {
      if (s.status === "ready") c.ready++;
      if (s.status === "processing") c.processing++;
      if (s.status === "approved" && new Date(s.createdAt).toDateString() === today) c.approvedToday++;
      if (s.topFinding && s.status === "ready") c.flagged++;
    });
    return c;
  }, [studies]);

  async function retry(id: string) {
    setRetrying(id);
    try {
      await api.retryStudy(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Дахин оролдож чадсангүй.");
    } finally {
      setRetrying(null);
    }
  }

  const set = (patch: Partial<StudyFilter>) => setFilter((f) => ({ ...f, ...patch }));

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-6xl flex-col gap-6 p-6 lg:p-8">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1">
            <h1 className="text-2xl font-bold">Шинжилгээ</h1>
            <p className="mt-1.5 text-slate-600">Хянах шаардлагатай, сэжигтэй илрэлтэй кейс дээрээ харагдана.</p>
          </div>
          <LinkButton href="/studies/new">+ Шинэ шинжилгээ</LinkButton>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Хянах шаардлагатай" value={counts.ready} />
          <Stat label="Боловсруулж буй" value={counts.processing} />
          <Stat label="Өнөөдөр батласан" value={counts.approvedToday} />
          <Stat label="Илрэлтэй, хянаагүй" value={counts.flagged} alert />
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-[220px] flex-1 flex-col gap-1.5">
            <span className="text-xs text-slate-600">Хайх</span>
            <input
              type="search"
              placeholder="Шинжилгээний ID"
              value={filter.q ?? ""}
              onChange={(e) => set({ q: e.target.value || undefined })}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-3"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-slate-600">Модаль</span>
            <select
              value={filter.modality ?? ""}
              onChange={(e) => set({ modality: (e.target.value || undefined) as Modality | undefined })}
              className="min-h-11 min-w-[150px] rounded-lg border border-slate-300 bg-white px-3"
            >
              <option value="">Бүгд</option>
              {(Object.keys(MODALITY_LABEL) as Modality[]).map((m) => (
                <option key={m} value={m}>
                  {MODALITY_LABEL[m]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-slate-600">Төлөв</span>
            <select
              value={filter.status ?? ""}
              onChange={(e) => set({ status: (e.target.value || undefined) as StudyStatus | undefined })}
              className="min-h-11 min-w-[190px] rounded-lg border border-slate-300 bg-white px-3"
            >
              <option value="">Бүгд</option>
              {(Object.keys(STATUS_LABEL) as StudyStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-slate-600">Огноо</span>
            <input
              type="date"
              value={filter.date ?? ""}
              onChange={(e) => set({ date: e.target.value || undefined })}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-3"
            />
          </label>
        </div>

        {error && <ErrorBox message={error} onRetry={load} />}

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[860px] border-collapse tabular-nums">
            <thead>
              <tr className="bg-slate-50 text-left text-xs text-slate-600">
                <th className="px-4 py-3 font-semibold">ID</th>
                <th className="px-4 py-3 font-semibold">Модаль</th>
                <th className="px-4 py-3 font-semibold">Хэсэг</th>
                <th className="px-4 py-3 font-semibold">Байршуулсан</th>
                <th className="px-4 py-3 font-semibold">Төлөв</th>
                <th className="px-4 py-3 font-semibold">AI илрүүлэлт · итгэлцэл</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Үйлдэл</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {studies === null && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Ачаалж байна…
                  </td>
                </tr>
              )}
              {studies?.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Шинжилгээ олдсонгүй.
                  </td>
                </tr>
              )}
              {studies?.map((s) => {
                const flagged = s.status === "ready" && s.topFinding && confidenceLevel(s.topFinding.confidence) === "high";
                return (
                  <tr key={s.id} className={`border-t border-slate-200 ${flagged ? "bg-rose-50" : ""}`}>
                    <td className="px-4 py-3.5 font-semibold">{s.id}</td>
                    <td className="px-4 py-3.5">{MODALITY_LABEL[s.modality]}</td>
                    <td className="px-4 py-3.5">
                      {s.bodyPart}
                      {s.organ ? ` · ${s.organ}` : ""}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{formatDateTime(s.createdAt)}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      {s.topFinding ? (
                        <span className={`font-semibold ${FINDING_COLOR[confidenceLevel(s.topFinding.confidence)]}`}>
                          {s.topFinding.name} · {formatConfidence(s.topFinding.confidence)}
                        </span>
                      ) : s.status === "processing" || s.status === "error" ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <span className="text-slate-600">Илрээгүй</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {s.status === "error" ? (
                        <button type="button" disabled={retrying === s.id} onClick={() => retry(s.id)} className={buttonClass("secondary")}>
                          {retrying === s.id ? "…" : "Дахин оролдох"}
                        </button>
                      ) : s.status === "approved" || s.status === "rejected" ? (
                        <Link href={`/studies/${s.id}/report`} className={buttonClass("secondary")}>
                          Тайлан
                        </Link>
                      ) : (
                        <Link href={`/studies/${s.id}`} className={buttonClass(flagged ? "primary" : "secondary")}>
                          {s.status === "processing" ? "Явц" : "Нээх"}
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500">
          Итгэлцэл нь загварын оноо, эмнэлзүйн магадлал биш. Өвчтөний нэр, РД харагдахгүй — зөвхөн нууцалсан ID.
        </p>
      </main>
    </>
  );
}

function Stat({ label, value, alert }: { label: string; value: number; alert?: boolean }) {
  return (
    <div className={`rounded-xl border px-5 py-4 ${alert ? "border-rose-200 bg-rose-50" : "border-slate-200 bg-white"}`}>
      <div className={`text-sm ${alert ? "text-rose-800" : "text-slate-600"}`}>{label}</div>
      <div className={`mt-1 text-3xl font-bold tabular-nums ${alert ? "text-rose-800" : ""}`}>{value}</div>
    </div>
  );
}

export default function StudiesPage() {
  return (
    <RequireAuth>
      <StudyList />
    </RequireAuth>
  );
}

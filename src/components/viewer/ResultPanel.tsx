"use client";

import Link from "next/link";
import { Fragment, useState, type FormEvent, type ReactNode } from "react";
import { AiBadge } from "@/components/ui";
import { api, type AnalysisResult, type ChatMessage, type Citation } from "@/lib/api";
import { CONFIDENCE_LEVEL_LABEL, confidenceLevel, formatConfidence } from "@/lib/format";
import { colorFor } from "./colors";

type Tab = "measure" | "explain" | "chat";

/** "[1]" тэмдгийг эх сурвалж руу холбоос болгоно (FR-13). */
export function withCitations(text: string, prefix: string): ReactNode[] {
  return text.split(/(\[\d+\])/g).map((part, i) => {
    const m = part.match(/^\[(\d+)\]$/);
    return m ? (
      <a key={i} href={`#${prefix}-${m[1]}`} className="text-teal-300 hover:underline">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    );
  });
}

function Sources({ citations, prefix }: { citations: Citation[]; prefix: string }) {
  if (!citations.length) return null;
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-viewer-line p-3 text-xs">
      <div className="font-semibold text-slate-300">Эх сурвалж</div>
      {citations.map((c) => (
        <div key={c.id} id={`${prefix}-${c.id}`} className="text-slate-400">
          [{c.id}] {c.title} — {c.source}
        </div>
      ))}
    </div>
  );
}

export function Disclaimer() {
  return (
    <p className="text-xs leading-relaxed text-amber-300">
      Оноо нь загварын итгэлцэл, өвчтэй байх эмнэлзүйн магадлал биш. Илрээгүй нь эмгэггүй гэсэн үг биш. Эцсийн онош эмчийнх.
    </p>
  );
}

export function ResultPanel({ result, studyId, decided, onJumpToSlice }: { result: AnalysisResult; studyId: string; decided: boolean; onJumpToSlice: (i: number) => void }) {
  const [tab, setTab] = useState<Tab>("measure");
  const tabs: [Tab, string][] = [
    ["measure", "Хэмжилт"],
    ["explain", "AI тайлбар"],
    ["chat", "Асуулт"],
  ];

  return (
    <aside aria-label="Үр дүн" className="flex w-full flex-col border-viewer-line bg-viewer-panel lg:w-[380px] lg:border-l">
      <div role="tablist" aria-label="Үр дүнгийн таб" className="flex border-b border-viewer-line">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => setTab(id)}
            className={`min-h-12 flex-1 border-b-2 text-sm font-semibold ${tab === id ? "border-teal-500 text-slate-50" : "border-transparent text-slate-400 hover:text-slate-200"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
        {tab === "measure" && <Measurements result={result} onJumpToSlice={onJumpToSlice} />}
        {tab === "explain" && <ExplanationTab result={result} />}
        {tab === "chat" && <Chat studyId={studyId} />}
      </div>

      <div className="flex gap-2.5 border-t border-viewer-line p-4">
        {decided ? (
          <Link href={`/studies/${studyId}/report`} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800">
            Тайлан харах
          </Link>
        ) : (
          <>
            <Link href={`/studies/${studyId}/report`} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800">
              Засах
            </Link>
            <Link href={`/studies/${studyId}/report`} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-brand font-semibold text-brand-light hover:bg-brand-dark">
              Батлах руу
            </Link>
          </>
        )}
      </div>
    </aside>
  );
}

function Measurements({ result, onJumpToSlice }: { result: AnalysisResult; onJumpToSlice: (i: number) => void }) {
  const hasCm = result.measurements.some((m) => m.areaCm2 !== null);
  const multi = result.slices.length > 1;
  const idxOf = (kind: string, v: number) => result.labels.findIndex((l) => l.kind === kind && l.value === v);
  if (!result.measurements.length) return <p className="text-slate-400">Хэмжилт алга.</p>;
  return (
    <>
      <p className="text-xs text-slate-400">
        {multi ? `${result.measurements[0].sliceIndex + 1}-р зүсэлтийн ` : ""}
        {result.width}×{result.height} маскаас тооцсон урьдчилсан утга.
        {!hasCm && " Пикселийн хэмжээ мэдэгдэхгүй тул см² тооцоогүй."}
      </p>
      <table className="w-full border-collapse tabular-nums">
        <thead>
          <tr className="text-left text-xs text-slate-400">
            <th className="px-1 py-2 font-medium">Бүтэц</th>
            <th className="px-1 py-2 text-right font-medium">{hasCm ? "Талбай, см²" : "Талбай, пиксел"}</th>
            <th className="px-1 py-2 text-right font-medium">Эрхтэнд, %</th>
          </tr>
        </thead>
        <tbody>
          {result.measurements.map((m) => {
            const i = idxOf(m.kind, m.labelValue);
            const color = i >= 0 ? colorFor(result.labels[i], i) : "#94A3B8";
            const isPath = m.kind === "pathology";
            return (
              <tr
                key={`${m.kind}-${m.labelValue}`}
                className={`border-t border-viewer-line ${isPath ? "bg-lesion-bg font-semibold text-rose-100" : ""} ${multi ? "cursor-pointer hover:bg-slate-800/60" : ""}`}
                onClick={multi ? () => onJumpToSlice(m.sliceIndex) : undefined}
              >
                <td className="px-1 py-2.5">
                  <span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: color }} aria-hidden="true" />
                  {multi ? (
                    <button type="button" className="text-left hover:underline" onClick={() => onJumpToSlice(m.sliceIndex)}>
                      {m.name}
                    </button>
                  ) : (
                    m.name
                  )}
                </td>
                <td className="px-1 py-2.5 text-right">{m.areaCm2 !== null ? m.areaCm2.toFixed(1) : m.areaPixels.toLocaleString("en-US")}</td>
                <td className="px-1 py-2.5 text-right">{m.percentOfOrgan !== null ? m.percentOfOrgan.toFixed(1) : <span className="text-slate-500">—</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {multi && <p className="text-xs text-slate-400">Мөрөн дээр дарахад тухайн зүсэлт рүү шилжинэ.</p>}
    </>
  );
}

function ExplanationTab({ result }: { result: AnalysisResult }) {
  const top = [...result.findings].sort((a, b) => b.confidence - a.confidence)[0];
  const m = result.model;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <AiBadge />
        {top && (
          <span className="text-xs text-slate-400">
            Загварын итгэлцэл {formatConfidence(top.confidence)} ({CONFIDENCE_LEVEL_LABEL[confidenceLevel(top.confidence)]})
          </span>
        )}
      </div>
      {result.findings.length === 0 && (
        <div role="status" className="flex flex-col gap-1.5 rounded-xl border border-yellow-700 bg-yellow-950 p-3.5">
          <div className="font-semibold text-yellow-200">Загвар эмгэг илрүүлээгүй</div>
          <div className="leading-relaxed text-yellow-50">
            Энэ нь эмгэг байхгүйг батлахгүй. Загвар зөвхөн сургагдсан ангиллын хүрээнд хайдаг бөгөөд жижиг өөрчлөлтийг алдаж болно. Зургийг эмч өөрөө уншина уу.
          </div>
        </div>
      )}
      <p className="leading-relaxed">{withCitations(result.explanation.text, "src")}</p>
      <Sources citations={result.explanation.citations} prefix="src" />
      <div className="flex flex-col gap-1.5 rounded-lg border border-viewer-line p-3 text-xs">
        <div className="font-semibold text-slate-300">Загварын мэдээлэл</div>
        <Row k="Эмгэг" v={m.pathologyModel} />
        <Row k="Эрхтэн олох" v={m.organModel} />
        <Row k="Өгөгдөл" v={m.dataset} />
        <Row k={`Тест Dice${m.diceKind ? ` (${m.diceKind})` : ""}`} v={m.testDice !== null ? m.testDice.toFixed(3) : "—"} />
      </div>
      <Disclaimer />
    </>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-400">{k}</span>
      <span className="text-right">{v}</span>
    </div>
  );
}

function Chat({ studyId }: { studyId: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(e: FormEvent) {
    e.preventDefault();
    const question = q.trim();
    if (!question || busy) return;
    setQ("");
    setError(null);
    setMessages((m) => [...m, { role: "user", text: question, citations: [] }]);
    setBusy(true);
    try {
      const a = await api.ask(studyId, question);
      setMessages((m) => [...m, a]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Хариу авч чадсангүй.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      {messages.length === 0 && <p className="text-xs text-slate-400">Энэ шинжилгээний талаар асуулт асууна уу. Хариулт мэдлэгийн сангийн эх сурвалжтай гарна.</p>}
      <div className="flex flex-col gap-3" aria-live="polite">
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="max-w-[85%] self-end rounded-xl bg-teal-900 px-3 py-2.5 text-teal-50">
              {m.text}
            </div>
          ) : (
            <div key={i} className="flex max-w-[92%] flex-col gap-2 rounded-xl bg-slate-800 px-3 py-2.5 leading-relaxed">
              <div>{withCitations(m.text, `chat${i}`)}</div>
              <Sources citations={m.citations} prefix={`chat${i}`} />
            </div>
          ),
        )}
        {busy && <div className="w-24 animate-pulse rounded-xl bg-slate-800 px-3 py-2.5 text-slate-400">…</div>}
      </div>
      {error && (
        <p role="alert" className="text-xs text-amber-300">
          {error}
        </p>
      )}
      <form onSubmit={send} className="mt-auto flex flex-col gap-1.5">
        <label htmlFor="chat-q" className="text-xs text-slate-400">
          Энэ шинжилгээний талаар асуух
        </label>
        <div className="flex gap-2">
          <input
            id="chat-q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Асуултаа бичнэ үү"
            className="min-h-11 flex-1 rounded-lg border border-slate-700 bg-viewer-canvas px-3 text-slate-100"
          />
          <button type="submit" disabled={busy || !q.trim()} className="min-h-11 rounded-lg bg-brand px-4 font-semibold text-brand-light disabled:opacity-50">
            Илгээх
          </button>
        </div>
      </form>
    </div>
  );
}

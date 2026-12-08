import Link from "next/link";
import type { ReactNode } from "react";
import type { PipelineStage, StudyStatus } from "@/lib/api/types";
import { STAGE_LABEL, STAGE_ORDER, STATUS_LABEL } from "@/lib/format";

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <rect x="1" y="1" width="26" height="26" rx="7" fill="#0F766E" />
        <path d="M8 14h4l2-5 3 10 2-5h3" fill="none" stroke="#F0FDFA" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={`text-base font-bold ${dark ? "text-slate-50" : "text-slate-900"}`}>MedSegAssist</span>
    </span>
  );
}

const STATUS_STYLE: Record<StudyStatus, string> = {
  ready: "bg-teal-100 text-teal-900",
  processing: "bg-slate-100 text-slate-700",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-rose-100 text-rose-800",
  error: "bg-amber-100 text-amber-900",
};

export function StatusBadge({ status }: { status: StudyStatus }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[status]}`}>
      {status === "processing" && <span className="h-2 w-2 animate-pulse rounded-full bg-sky-500" aria-hidden="true" />}
      {STATUS_LABEL[status]}
    </span>
  );
}

export function PrototypeBadge({ dark = false }: { dark?: boolean }) {
  return (
    <span className={`rounded-full border px-2.5 py-1 text-xs ${dark ? "border-slate-700 text-slate-300" : "border-slate-300 text-slate-600"}`}>
      Судалгааны прототип
    </span>
  );
}

export function AiBadge({ children = "AI · Урьдчилсан — эмч батална" }: { children?: ReactNode }) {
  return <span className="rounded-full bg-ai-bg px-2.5 py-1 text-xs font-semibold text-ai-text">{children}</span>;
}

type BtnVariant = "primary" | "secondary" | "danger" | "ghost-dark";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-brand text-brand-light hover:bg-brand-dark font-semibold",
  secondary: "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50",
  danger: "border border-rose-300 bg-white text-rose-800 hover:bg-rose-50 font-semibold",
  "ghost-dark": "border border-slate-700 text-slate-200 hover:bg-slate-800",
};

export function buttonClass(variant: BtnVariant = "primary", extra = "") {
  return `inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${BTN[variant]} ${extra}`;
}

export function LinkButton({ href, variant = "primary", className = "", children }: { href: string; variant?: BtnVariant; className?: string; children: ReactNode }) {
  return (
    <Link href={href} className={buttonClass(variant, className)}>
      {children}
    </Link>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-orange-300 bg-orange-50 px-5 py-4 text-orange-900">
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className={buttonClass("secondary")}>
          Дахин оролдох
        </button>
      )}
    </div>
  );
}

/** 2 шаттай pipeline-ийн явц (UC-02, дизайн S-03). */
export function PipelineProgress({ stage }: { stage: PipelineStage }) {
  const idx = STAGE_ORDER.indexOf(stage);
  const steps = STAGE_ORDER.slice(0, -1) as Exclude<PipelineStage, "done">[];
  const pct = Math.round((idx / steps.length) * 100);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-between text-sm">
        <span className="font-semibold">{stage === "done" ? "Шинжилгээ дууслаа" : "AI шинжилж байна"}</span>
        <span className="tabular-nums text-slate-600">{pct}%</span>
      </div>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-2.5 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <ol className="flex flex-col gap-2.5">
        {steps.map((s, i) => {
          const done = i < idx;
          const now = i === idx;
          return (
            <li key={s} className={`flex items-center gap-2.5 ${done ? "text-teal-800" : now ? "text-slate-900" : "text-slate-400"}`}>
              <span
                className={`h-5 w-5 shrink-0 rounded-full border-2 ${done ? "border-teal-700 bg-teal-500" : now ? "animate-pulse border-slate-900" : "border-slate-300"}`}
                aria-hidden="true"
              />
              {STAGE_LABEL[s]}
              <span className="text-xs text-slate-500">{done ? "дууссан" : now ? "явагдаж байна…" : ""}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

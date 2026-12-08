"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { AppHeader } from "@/components/AppHeader";
import { buttonClass, ErrorBox, LinkButton, PipelineProgress } from "@/components/ui";
import { api, type Modality, type Study } from "@/lib/api";
import { RequireAuth } from "@/lib/auth";
import { guessModalityFromName, mapDicomModality, readDicomModality } from "@/lib/dicom";
import {
  ACCEPTED_EXTENSIONS,
  BODY_PARTS,
  CT_ORGANS,
  formatBytes,
  isAcceptedFile,
  MAX_UPLOAD_BYTES,
  MODALITY_LABEL,
} from "@/lib/format";

type Step = "choose" | "check" | "analyze";

function UploadFlow() {
  const [step, setStep] = useState<Step>("choose");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [autoFilled, setAutoFilled] = useState(false);
  const [modality, setModality] = useState<Modality>("CT");
  const [bodyPart, setBodyPart] = useState(BODY_PARTS.CT[0]);
  const [organ, setOrgan] = useState(CT_ORGANS[0]);
  const [note, setNote] = useState("");
  const [uploadPct, setUploadPct] = useState(0);
  const [study, setStudy] = useState<Study | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function choose(f: File) {
    setFileError(null);
    if (!isAcceptedFile(f.name)) {
      setFileError(`«${f.name}» файлыг хүлээж авах боломжгүй. Зөвхөн DICOM, NIfTI, PNG, JPG (эсвэл DICOM-ийн .zip) файл оруулна уу.`);
      return;
    }
    if (f.size > MAX_UPLOAD_BYTES) {
      setFileError(`Файл хэт том байна (${formatBytes(f.size)}). Дээд хэмжээ 500 МБ.`);
      return;
    }
    let detected: Modality | null = null;
    if (f.name.toLowerCase().endsWith(".dcm")) {
      detected = mapDicomModality(readDicomModality(await f.slice(0, 64 * 1024).arrayBuffer()));
    }
    detected = detected ?? guessModalityFromName(f.name);
    if (detected) {
      setModality(detected);
      setBodyPart(BODY_PARTS[detected][0]);
    }
    setAutoFilled(!!detected);
    setFile(f);
    setStep("check");
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void choose(f);
  }

  async function analyze() {
    if (!file) return;
    setSubmitError(null);
    setStep("analyze");
    try {
      const s = await api.createStudy(
        { file, modality, bodyPart, organ: modality === "CT" ? organ : null, note: note.trim() || null },
        setUploadPct,
      );
      setStudy(s);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "Байршуулж чадсангүй.");
      setStep("check");
    }
  }

  // Боловсруулалтын явцыг 2 секунд тутам шалгана (UC-02 4–5).
  const studyId = study?.id;
  const processing = study?.status === "processing";
  useEffect(() => {
    if (!studyId || !processing) return;
    const t = setInterval(async () => {
      try {
        setStudy(await api.getStudy(studyId));
      } catch {
        /* дараагийн удаа дахин оролдоно */
      }
    }, 2000);
    return () => clearInterval(t);
  }, [studyId, processing]);

  const stepIdx = step === "choose" ? 0 : step === "check" ? 1 : 2;

  return (
    <>
      <AppHeader crumbs={[{ label: "Шинжилгээ", href: "/studies" }, { label: "Шинэ шинжилгээ" }]} />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 p-6 lg:p-8">
        <div>
          <h1 className="text-2xl font-bold">Шинэ шинжилгээ байршуулах</h1>
          <p className="mt-1.5 text-slate-600">Рентген, CT, MRI, хэт авиан. AI эхлээд эрхтнийг олж, дараа нь эмгэгийг сегментчилнэ.</p>
        </div>

        <ol aria-label="Алхам" className="flex flex-wrap gap-2">
          {["Файл сонгох", "Мэдээлэл шалгах", "AI шинжилгээ"].map((label, i) => (
            <li
              key={label}
              aria-current={i === stepIdx ? "step" : undefined}
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${
                i === stepIdx ? "bg-brand text-brand-light" : i < stepIdx ? "bg-teal-100 text-teal-900" : "bg-slate-100 text-slate-600"
              }`}
            >
              <span className="grid h-5 w-5 place-items-center rounded-full border-[1.5px] border-current text-xs">{i + 1}</span>
              {label}
            </li>
          ))}
        </ol>

        {step === "choose" && (
          <div className="flex flex-col gap-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={`flex min-h-[300px] flex-col items-center justify-center gap-3.5 rounded-2xl border-2 border-dashed bg-white p-8 text-center ${
                dragging ? "border-brand bg-brand-light" : "border-slate-400"
              }`}
            >
              <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
                <rect x="4" y="4" width="40" height="40" rx="12" fill="#F0FDFA" />
                <path d="M24 31V17M17 23l7-7 7 7M15 33h18" fill="none" stroke="#0F766E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div className="text-lg font-semibold">Файлаа энд чирж оруулна уу</div>
              <div className="text-slate-600">эсвэл</div>
              <button type="button" onClick={() => inputRef.current?.click()} className={buttonClass("primary")}>
                Компьютерээс сонгох
              </button>
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPTED_EXTENSIONS.join(",")}
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void choose(f);
                  e.target.value = "";
                }}
              />
              <div className="text-xs text-slate-500">DICOM (.dcm, .zip), NIfTI (.nii, .nii.gz), PNG, JPG · 500 МБ хүртэл</div>
            </div>
            {fileError && <ErrorBox message={fileError} />}
          </div>
        )}

        {step === "check" && file && (
          <div className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center gap-3.5">
              <div className="grid h-12 w-12 place-items-center rounded-lg bg-brand-light text-xs font-bold text-brand">
                {file.name.split(".").pop()?.toUpperCase().slice(0, 4)}
              </div>
              <div className="min-w-[200px] flex-1">
                <div className="break-all font-semibold">{file.name}</div>
                <div className="text-xs text-slate-500">{formatBytes(file.size)}</div>
              </div>
              <button type="button" onClick={() => setStep("choose")} className={buttonClass("secondary")}>
                Солих
              </button>
            </div>
            {autoFilled && (
              <div className="rounded-lg bg-slate-100 px-3 py-2.5 text-xs text-slate-700">Файлаас автоматаар бөглөв — буруу бол засна уу.</div>
            )}
            {submitError && <ErrorBox message={submitError} />}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="font-semibold">Модаль</span>
                <select
                  value={modality}
                  onChange={(e) => {
                    const m = e.target.value as Modality;
                    setModality(m);
                    setBodyPart(BODY_PARTS[m][0]);
                  }}
                  className="min-h-11 rounded-lg border border-slate-300 bg-white px-3"
                >
                  {(Object.keys(MODALITY_LABEL) as Modality[]).map((m) => (
                    <option key={m} value={m}>
                      {MODALITY_LABEL[m]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-semibold">Шинжилгээний хэсэг</span>
                <select value={bodyPart} onChange={(e) => setBodyPart(e.target.value)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3">
                  {BODY_PARTS[modality].map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </label>
              {modality === "CT" && (
                <label className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className="font-semibold">Судлах эрхтэн</span>
                  <select value={organ} onChange={(e) => setOrgan(e.target.value)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3">
                    {CT_ORGANS.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                  <span className="text-xs text-slate-500">Энэ эрхтний маскийг эмгэгийн загварт нэмэлт оролт болгон өгнө.</span>
                </label>
              )}
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="font-semibold">
                  Эмнэлзүйн тэмдэглэл <span className="font-normal text-slate-500">(заавал биш)</span>
                </span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Жишээ: баруун хавирганы доор өвдөлт"
                  className="min-h-11 rounded-lg border border-slate-300 px-3"
                />
              </label>
            </div>
            <div className="flex flex-wrap justify-end gap-2.5">
              <LinkButton href="/studies" variant="secondary">
                Цуцлах
              </LinkButton>
              <button type="button" onClick={analyze} className={buttonClass("primary")}>
                Шинжлэх
              </button>
            </div>
          </div>
        )}

        {step === "analyze" && (
          <div className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6">
            {!study ? (
              <div className="flex flex-col gap-3">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">Файл байршуулж байна</span>
                  <span className="tabular-nums text-slate-600">{uploadPct}%</span>
                </div>
                <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={uploadPct} className="h-2.5 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${uploadPct}%` }} />
                </div>
              </div>
            ) : study.status === "error" ? (
              <ErrorBox message={study.errorMessage ?? "Боловсруулалт амжилтгүй боллоо."} />
            ) : (
              <>
                <PipelineProgress stage={study.stage} />
                {study.status === "processing" ? (
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <Link href="/studies" className="text-brand underline">
                      Жагсаалт руу буцаад хүлээх
                    </Link>
                    <span className="text-slate-500">Бэлэн болоход жагсаалтад «Хянах шаардлагатай» гэж харагдана.</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 rounded-xl bg-brand-light px-4 py-3.5">
                    <span className="flex-1 font-semibold text-teal-900">
                      Бэлэн боллоо
                      {study.topFinding ? ` · ${study.topFinding.name} илэрсэн` : " · загвар эмгэг илрүүлээгүй"}
                    </span>
                    <LinkButton href={`/studies/${study.id}`}>Харагч руу</LinkButton>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <p className="text-xs text-slate-500">Өвчтөний нэр, РД-ийг backend хадгалахаас өмнө нууцална (NFR-09).</p>
      </main>
    </>
  );
}

export default function NewStudyPage() {
  return (
    <RequireAuth>
      <UploadFlow />
    </RequireAuth>
  );
}

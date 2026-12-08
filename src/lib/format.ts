import type { Modality, PipelineStage, StudyStatus } from "./api/types";

export const MODALITY_LABEL: Record<Modality, string> = {
  CT: "CT",
  XRAY: "Рентген",
  MRI: "MRI",
  US: "Хэт авиан",
};

export const STATUS_LABEL: Record<StudyStatus, string> = {
  processing: "Боловсруулж буй",
  ready: "Хянах шаардлагатай",
  approved: "Батлагдсан",
  rejected: "AI үр дүн татгалзсан",
  error: "Алдаа",
};

export const STAGE_ORDER: PipelineStage[] = ["upload", "organ", "pathology", "explanation", "done"];

export const STAGE_LABEL: Record<Exclude<PipelineStage, "done">, string> = {
  upload: "Файл хүлээн авч, 256×256 болгох",
  organ: "1-р шат: эрхтэн олох",
  pathology: "2-р шат: эмгэг сегментчлэх (organ-guided U-Net)",
  explanation: "Монгол тайлбар бэлдэх",
};

/** Шинжилгээний хэсэг, модаль бүрээр (байршуулах маягт). */
export const BODY_PARTS: Record<Modality, string[]> = {
  CT: ["Хэвлий", "Цээж"],
  XRAY: ["Цээж"],
  MRI: ["Тархи"],
  US: ["Элэг", "Хэвлий", "Зүрх"],
};

/** CT-д судлах эрхтэн (FR-19). Эцсийн жагсаалтыг ML багтай тулгана (Q-7). */
export const CT_ORGANS = ["Элэг", "Бөөр", "Нойр булчирхай", "Уушги", "Ходоод", "Бүдүүн гэдэс"];

/** Загварын итгэлцлийг 0.87 хэлбэрээр. Хувь ашиглахгүй: магадлал мэт харагдуулахгүйн тулд (NFR-05). */
export function formatConfidence(c: number): string {
  return c.toFixed(2);
}

export function confidenceLevel(c: number): "high" | "mid" | "low" {
  return c >= 0.7 ? "high" : c >= 0.4 ? "mid" : "low";
}

export const CONFIDENCE_LEVEL_LABEL = { high: "өндөр", mid: "дунд", low: "бага" } as const;

export function formatDateTime(isoString: string, now = new Date()): string {
  const d = new Date(isoString);
  const hm = d.toLocaleTimeString("mn-MN", { hour: "2-digit", minute: "2-digit", hour12: false });
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff === 0) return `Өнөөдөр ${hm}`;
  if (diff === 1) return `Өчигдөр ${hm}`;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${hm}`;
}

export const ACCEPTED_EXTENSIONS = [".dcm", ".nii", ".nii.gz", ".png", ".jpg", ".jpeg", ".zip"];
export const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;

export function isAcceptedFile(name: string): boolean {
  const n = name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => n.endsWith(ext));
}

export function formatBytes(b: number): string {
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} КБ`;
  return `${(b / 1024 / 1024).toFixed(1)} МБ`;
}

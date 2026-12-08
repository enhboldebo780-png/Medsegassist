/**
 * Backend-гүйгээр ажиллах mock API. NEXT_PUBLIC_USE_MOCK=true үед идэвхжинэ.
 * Төлөв нь зөвхөн тухайн хөтчийн санах ойд хадгалагдана (хуудас дахин ачаалахад сэргэнэ).
 */
import { synthCase } from "./synth";
import type {
  AnalysisResult,
  ChatMessage,
  CreateStudyInput,
  MedSegApi,
  ModelInfo,
  Modality,
  PipelineStage,
  Report,
  Study,
} from "./types";
import { ApiError } from "./http";

const STAGES: PipelineStage[] = ["upload", "organ", "pathology", "explanation", "done"];
const STAGE_MS = 1600;

const MODELS: Record<Modality, ModelInfo> = {
  CT: { pathologyModel: "unet_ct_mc_guided.pt", organModel: "TotalSegmentator", dataset: "FLARE PancancerCTSeg", testDice: 0.376, diceKind: "олон ангилал" },
  XRAY: { pathologyModel: "unet_xray_mc_guided.pt", organModel: "torchxrayvision PSPNet", dataset: "ChestX-Det · 13 өвчин", testDice: null, diceKind: null },
  MRI: { pathologyModel: "unet_mri_mc_guided.pt", organModel: "Босго (тархи)", dataset: "MSD Task01 BrainTumour", testDice: null, diceKind: null },
  US: { pathologyModel: "unet_us_mc_guided.pt", organModel: "Босго (сканы талбай)", dataset: "Annotated Ultrasound Liver", testDice: null, diceKind: null },
};

const EXPLANATIONS: Record<string, AnalysisResult["explanation"]> = {
  CT: {
    text: "Элэгний баруун дэлбэнд хил нь тод бус, нягтрал багатай голомт тэмдэглэгдсэн [1]. Загварын итгэлцэл өндөр боловч жижиг хавдрыг алдах тохиолдол бий тул бусад зүсэлтийг эмч шалгана уу. Тодосгогчийн үе шатаар нэмэлт үнэлгээ хийхийг зөвлөсөн [2].",
    citations: [
      { id: 1, title: "Сегментчиллийн загварын гаралт", source: "unet_ct_mc_guided.pt + TotalSegmentator" },
      { id: 2, title: "[ЭМНЭЛЗҮЙН УДИРДАМЖИЙН НЭР]", source: "[ХУУДАС] — RAG мэдлэгийн сан" },
    ],
  },
  XRAY: {
    text: "Баруун уушгины доод хэсэгт плеврийн шингэнтэй таарах бүс тэмдэглэгдсэн [1]. Загварын итгэлцэл дунд түвшинд тул эмч зургаас өөрөө шалгана уу.",
    citations: [{ id: 1, title: "Сегментчиллийн загварын гаралт", source: "unet_xray_mc_guided.pt + PSPNet" }],
  },
  XRAY_NONE: {
    text: "Загвар 13 ангиллын хүрээнд эмгэг илрүүлээгүй [1]. Энэ нь эмгэг байхгүйг батлахгүй.",
    citations: [{ id: 1, title: "Сегментчиллийн загварын гаралт", source: "unet_xray_mc_guided.pt + PSPNet" }],
  },
  MRI: {
    text: "Тархины баруун талд хаван, идэвхгүй ба идэвхтэй хавдрын бүс тэмдэглэгдсэн [1]. Хэмжээ, байршлыг эмч дараалал бүрээр шалгана уу.",
    citations: [{ id: 1, title: "Сегментчиллийн загварын гаралт", source: "unet_mri_mc_guided.pt" }],
  },
  US: {
    text: "Сканы талбайд хоргүй хавдартай таарах дугуй бүс тэмдэглэгдсэн [1]. Хоргүй, хортойг ялгах эцсийн дүгнэлтийг эмч гаргана.",
    citations: [{ id: 1, title: "Сегментчиллийн загварын гаралт", source: "unet_us_mc_guided.pt" }],
  },
};

interface MockStudy extends Study {
  startedAt: number;
  variant: "finding" | "none";
  failOnce?: boolean;
}

const now = Date.now();
const iso = (minAgo: number) => new Date(now - minAgo * 60000).toISOString();

const studies: MockStudy[] = [
  mk("CT-0142", "CT", "Хэвлий", "Элэг", iso(30), "ready", { name: "Элэгний хавдар", confidence: 0.87 }),
  mk("XR-0388", "XRAY", "Цээж", null, iso(55), "ready", { name: "Плеврийн шингэн", confidence: 0.41 }),
  mk("US-0021", "US", "Элэг", null, iso(63), "ready", { name: "Хоргүй хавдар", confidence: 0.58 }),
  mk("MR-0057", "MRI", "Тархи", null, iso(80), "ready", { name: "Идэвхтэй хавдар", confidence: 0.72 }),
  { ...mk("XR-0386", "XRAY", "Цээж", null, iso(60 * 17), "approved", null), variant: "none" },
  { ...mk("CT-0139", "CT", "Цээж", "Уушги", iso(60 * 22), "error", null), errorMessage: "Файлыг уншиж чадсангүй (DICOM толгой дутуу).", failOnce: true },
];

function mk(
  id: string,
  modality: Modality,
  bodyPart: string,
  organ: string | null,
  createdAt: string,
  status: Study["status"],
  topFinding: Study["topFinding"],
): MockStudy {
  return {
    id,
    modality,
    bodyPart,
    organ,
    note: null,
    createdAt,
    status,
    stage: status === "processing" ? "upload" : status === "error" ? "upload" : "done",
    topFinding,
    errorMessage: null,
    startedAt: 0,
    variant: "finding",
  };
}

const reports = new Map<string, Report>();
const results = new Map<string, AnalysisResult>();

const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));
const strip = ({ startedAt: _s, variant: _v, failOnce: _f, ...s }: MockStudy): Study => {
  void _s;
  void _v;
  void _f;
  return { ...s };
};

function find(id: string): MockStudy {
  const s = studies.find((x) => x.id === id);
  if (!s) throw new ApiError(404, "Шинжилгээ олдсонгүй.");
  return s;
}

/** Цаг хугацаагаар pipeline-ийн шатыг урагшлуулна. */
function tick(s: MockStudy) {
  if (s.status !== "processing") return;
  const idx = Math.min(STAGES.length - 1, Math.floor((Date.now() - s.startedAt) / STAGE_MS));
  s.stage = STAGES[idx];
  if (s.stage === "done") {
    s.status = "ready";
    const top = draftTop(s.modality);
    s.topFinding = top;
  }
}

function draftTop(m: Modality): Study["topFinding"] {
  return { CT: { name: "Элэгний хавдар", confidence: 0.87 }, XRAY: { name: "Плеврийн шингэн", confidence: 0.41 }, MRI: { name: "Идэвхтэй хавдар", confidence: 0.72 }, US: { name: "Хоргүй хавдар", confidence: 0.58 } }[m];
}

function getReportFor(s: MockStudy): Report {
  let r = reports.get(s.id);
  if (!r) {
    const key = s.modality === "XRAY" && s.variant === "none" ? "XRAY_NONE" : s.modality;
    const draft = EXPLANATIONS[key].text.replace(/\s*\[\d+\]/g, "");
    r = {
      studyId: s.id,
      aiDraft: draft,
      text: draft,
      status: s.status === "approved" ? "approved" : "draft",
      approvedBy: s.status === "approved" ? "Д. Эмч" : null,
      approvedAt: s.status === "approved" ? s.createdAt : null,
      rejectReason: null,
      history: [{ at: s.createdAt, actor: "AI", action: "ai_draft" }],
    };
    reports.set(s.id, r);
  }
  return r;
}

export const mockApi: MedSegApi = {
  async login(email, password) {
    await delay(400);
    if (!email || !password) throw new ApiError(400, "Имэйл, нууц үгээ оруулна уу.");
    if (password.length < 4) throw new ApiError(401, "Имэйл эсвэл нууц үг буруу байна.");
    return { token: "mock-token", user: { name: "Д. Эмч", hospital: "Сум дундын эмнэлэг", role: "doctor" } };
  },

  async listStudies(filter = {}) {
    await delay();
    studies.forEach(tick);
    return studies
      .filter((s) => !filter.modality || s.modality === filter.modality)
      .filter((s) => !filter.status || s.status === filter.status)
      .filter((s) => !filter.q || s.id.toLowerCase().includes(filter.q.toLowerCase()))
      .filter((s) => !filter.date || s.createdAt.slice(0, 10) === filter.date)
      .sort((a, b) => {
        // Хянах шаардлагатай, сэжиг өндөр нь дээр (Lunit-ийн жагсаалтын санаа)
        const rank = (x: MockStudy) => (x.status === "ready" ? 0 : x.status === "processing" ? 1 : x.status === "error" ? 2 : 3);
        return rank(a) - rank(b) || (b.topFinding?.confidence ?? 0) - (a.topFinding?.confidence ?? 0);
      })
      .map(strip);
  },

  async createStudy(input: CreateStudyInput, onUploadProgress) {
    for (let p = 0; p <= 100; p += 20) {
      onUploadProgress?.(p);
      await delay(120);
    }
    const prefix = { CT: "CT", XRAY: "XR", MRI: "MR", US: "US" }[input.modality];
    const id = `${prefix}-${String(Math.floor(200 + Math.random() * 700)).padStart(4, "0")}`;
    const s: MockStudy = {
      ...mk(id, input.modality, input.bodyPart, input.modality === "CT" ? input.organ ?? null : null, new Date().toISOString(), "processing", null),
      note: input.note ?? null,
      startedAt: Date.now(),
    };
    studies.unshift(s);
    return strip(s);
  },

  async getStudy(id) {
    await delay(150);
    const s = find(id);
    tick(s);
    return strip(s);
  },

  async retryStudy(id) {
    await delay();
    const s = find(id);
    s.status = "processing";
    s.stage = "upload";
    s.errorMessage = null;
    s.startedAt = Date.now();
    return strip(s);
  },

  async getResult(id) {
    await delay(300);
    const s = find(id);
    tick(s);
    if (s.status === "processing") throw new ApiError(409, "Шинжилгээ боловсруулагдаж байна.");
    if (s.status === "error") throw new ApiError(409, s.errorMessage ?? "Боловсруулалт амжилтгүй.");
    let r = results.get(id);
    if (!r) {
      const c = synthCase(s.modality, s.variant);
      const key = s.modality === "XRAY" && s.variant === "none" ? "XRAY_NONE" : s.modality;
      r = {
        studyId: id,
        width: 256,
        height: 256,
        pixelSpacingMm: c.pixelSpacingMm,
        labels: c.labels,
        slices: c.slices,
        defaultSliceIndex: c.defaultSliceIndex,
        findings: c.findings,
        measurements: c.measurements,
        explanation: EXPLANATIONS[key],
        model: MODELS[s.modality],
      };
      results.set(id, r);
    }
    return r;
  },

  async ask(id, question): Promise<ChatMessage> {
    await delay(900);
    find(id);
    return {
      role: "assistant",
      text: `«${question}» — [Энд RAG + LLM-ийн хариулт эх сурвалжийн дугаартай гарна [1].] Энэ бол mock хариулт.`,
      citations: [{ id: 1, title: "[ЭМНЭЛЗҮЙН УДИРДАМЖИЙН НЭР]", source: "[ХУУДАС]" }],
    };
  },

  async getReport(id) {
    await delay();
    return { ...getReportFor(find(id)) };
  },

  async saveReport(id, text) {
    await delay();
    const r = getReportFor(find(id));
    if (r.status !== "draft") throw new ApiError(409, "Батлагдсан дүгнэлтийг засах боломжгүй.");
    r.text = text;
    r.history.push({ at: new Date().toISOString(), actor: "Д. Эмч", action: "edited" });
    return { ...r };
  },

  async approveReport(id, text) {
    await delay();
    const s = find(id);
    const r = getReportFor(s);
    if (text !== r.text) r.history.push({ at: new Date().toISOString(), actor: "Д. Эмч", action: "edited" });
    r.text = text;
    r.status = "approved";
    r.approvedBy = "Д. Эмч";
    r.approvedAt = new Date().toISOString();
    r.history.push({ at: r.approvedAt, actor: "Д. Эмч", action: "approved" });
    s.status = "approved";
    return { ...r };
  },

  async rejectReport(id, reason) {
    await delay();
    if (!reason.trim()) throw new ApiError(422, "Татгалзах шалтгаанаа бичнэ үү.");
    const s = find(id);
    const r = getReportFor(s);
    r.status = "rejected";
    r.rejectReason = reason.trim();
    r.history.push({ at: new Date().toISOString(), actor: "Д. Эмч", action: "rejected", detail: reason.trim() });
    s.status = "rejected";
    return { ...r };
  },

  reportPdfUrl: () => null,
};

/**
 * MedSegAssist — Frontend ↔ Backend API гэрээ.
 *
 * Энэ файл бол backend (FastAPI) багтай тохирох ГАНЦ эх сурвалж.
 * JSON талбарууд camelCase. FastAPI талд Pydantic-ийн
 * `alias_generator=to_camel, populate_by_name=True` ашиглана.
 * Дэлгэрэнгүйг docs/API_CONTRACT.md-ээс харна уу.
 */

/** Дүрсний төрөл. ML баримт: 4 төрөл. */
export type Modality = "XRAY" | "CT" | "MRI" | "US";

/** Шинжилгээний төлөв (FR-02). */
export type StudyStatus =
  | "processing" // AI ажиллаж байна
  | "ready" // AI дууссан, эмч хянах шаардлагатай
  | "approved" // эмч баталсан
  | "rejected" // эмч AI үр дүнг татгалзсан
  | "error"; // боловсруулалт амжилтгүй

/** 2 шаттай pipeline-ийн аль шатанд байгаа (UC-02, явцын мөр). */
export type PipelineStage =
  | "upload" // файл хүлээн авч, 256×256 болгож байна
  | "organ" // 1-р шат: эрхтэн олох
  | "pathology" // 2-р шат: organ-guided U-Net
  | "explanation" // RAG + LLM монгол тайлбар
  | "done";

export interface TopFinding {
  /** Монгол нэр, жишээ: "Элэгний хавдар" */
  name: string;
  /** Загварын итгэлцэл 0–1. Эмнэлзүйн магадлал БИШ (NFR-05). */
  confidence: number;
}

export interface Study {
  /** Нууцалсан ID, жишээ "CT-0142". Өвчтөний нэр, РД ирэхгүй (NFR-09). */
  id: string;
  modality: Modality;
  /** Шинжилгээний хэсэг: "Хэвлий", "Цээж", "Тархи" ... */
  bodyPart: string;
  /** Зөвхөн CT: судлах эрхтэн (FR-19). Бусад модальд null. */
  organ: string | null;
  note: string | null;
  /** ISO 8601 */
  createdAt: string;
  status: StudyStatus;
  stage: PipelineStage;
  /** Жагсаалтад харуулах хамгийн өндөр итгэлцэлтэй илрэл. Илрээгүй бол null. */
  topFinding: TopFinding | null;
  errorMessage: string | null;
}

export interface StudyFilter {
  q?: string;
  modality?: Modality;
  status?: StudyStatus;
  /** YYYY-MM-DD */
  date?: string;
}

export interface CreateStudyInput {
  file: File;
  modality: Modality;
  bodyPart: string;
  organ?: string | null;
  note?: string | null;
}

/**
 * Маскийн шошго. Нэг шинжилгээнд 2 тусдаа label map бий:
 *  - kind "organ": 1-р шатны эрхтний маск
 *  - kind "pathology": 2-р шатны эмгэгийн маск
 * `value` нь тухайн PNG label map дахь пикселийн утга (1–255).
 */
export interface LabelDef {
  kind: "organ" | "pathology";
  value: number;
  key: string;
  /** Монгол нэр (NFR-10) */
  name: string;
  /** Hex өнгө. Хоосон бол frontend өөрийн палитраас өгнө. */
  color?: string;
}

/**
 * Нэг зураг эсвэл зүсэлт. X-ray, US нь 1 зүсэлттэй.
 * Бүх зураг width×height (одоогоор 256×256) PNG.
 *  - imageUrl: 8-bit саарал зураг (CT нь −200…300 HU цонхоор хөрвүүлсэн)
 *  - organMaskUrl / pathologyMaskUrl: label map PNG, пиксел = LabelDef.value, 0 = дэвсгэр
 */
export interface Slice {
  index: number;
  imageUrl: string;
  organMaskUrl: string | null;
  pathologyMaskUrl: string | null;
}

export interface Finding {
  /** LabelDef.value (kind "pathology") */
  labelValue: number;
  name: string;
  /** Загварын итгэлцэл 0–1 */
  confidence: number;
  /** Илэрсэн зүсэлтүүд */
  sliceIndices: number[];
}

export interface Measurement {
  kind: "organ" | "pathology";
  labelValue: number;
  name: string;
  sliceIndex: number;
  /** pixelSpacing мэдэгдэж байвал см², үгүй бол null (Q-6) */
  areaCm2: number | null;
  areaPixels: number;
  /** Эмгэг бол харьяа эрхтний талбайд эзлэх %, эрхтэн бол null */
  percentOfOrgan: number | null;
}

export interface Citation {
  /** Текст дэх [1], [2] дугаар */
  id: number;
  title: string;
  /** Баримтын нэр, хуудас эсвэл URL */
  source: string;
}

export interface Explanation {
  /** Монгол тайлбар, эх сурвалжийг [1] хэлбэрээр заана (FR-12, FR-13) */
  text: string;
  citations: Citation[];
}

export interface ModelInfo {
  /** жишээ "unet_ct_mc_guided.pt" */
  pathologyModel: string;
  /** жишээ "TotalSegmentator", "torchxrayvision PSPNet", "Босго" */
  organModel: string;
  dataset: string;
  /** Тест Dice, мэдэгдэхгүй бол null (FR-21) */
  testDice: number | null;
  diceKind: string | null;
}

export interface AnalysisResult {
  studyId: string;
  width: number;
  height: number;
  /** [мөр, багана] мм. 256×256 болгосны дараах утга. Мэдэгдэхгүй бол null. */
  pixelSpacingMm: [number, number] | null;
  labels: LabelDef[];
  slices: Slice[];
  defaultSliceIndex: number;
  /** Хоосон массив = загвар эмгэг илрүүлээгүй (FR-20) */
  findings: Finding[];
  measurements: Measurement[];
  explanation: Explanation;
  model: ModelInfo;
}

export type ReportStatus = "draft" | "approved" | "rejected";

export interface ReportEvent {
  at: string;
  actor: string;
  action: "ai_draft" | "edited" | "approved" | "rejected";
  detail?: string | null;
}

export interface Report {
  studyId: string;
  /** AI-ийн анхны ноорог (өөрчлөгдөхгүй) */
  aiDraft: string;
  /** Эмчийн одоогийн текст */
  text: string;
  status: ReportStatus;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectReason: string | null;
  history: ReportEvent[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  citations: Citation[];
}

export interface User {
  name: string;
  hospital: string;
  role: "doctor" | "radiologist" | "admin";
}

export interface LoginResponse {
  token: string;
  user: User;
}

/** Алдааны хариу: HTTP 4xx/5xx үед backend энэ хэлбэрээр буцаана. */
export interface ApiErrorBody {
  /** Монгол мессеж, хэрэглэгчид шууд харуулна */
  detail: string;
  code?: string;
}

/** Frontend-ийн хэрэглэдэг бүх API үйлдэл. http.ts ба mock.ts хоёулаа үүнийг хэрэгжүүлнэ. */
export interface MedSegApi {
  login(email: string, password: string): Promise<LoginResponse>;
  listStudies(filter?: StudyFilter): Promise<Study[]>;
  createStudy(input: CreateStudyInput, onUploadProgress?: (pct: number) => void): Promise<Study>;
  getStudy(id: string): Promise<Study>;
  retryStudy(id: string): Promise<Study>;
  getResult(id: string): Promise<AnalysisResult>;
  ask(id: string, question: string): Promise<ChatMessage>;
  getReport(id: string): Promise<Report>;
  saveReport(id: string, text: string): Promise<Report>;
  approveReport(id: string, text: string): Promise<Report>;
  rejectReport(id: string, reason: string): Promise<Report>;
  /** PDF татах хаяг. null бол frontend хэвлэх горимоор PDF гаргана. */
  reportPdfUrl(id: string): string | null;
}

import type {
  AnalysisResult,
  ApiErrorBody,
  ChatMessage,
  CreateStudyInput,
  LoginResponse,
  MedSegApi,
  Report,
  Study,
  StudyFilter,
} from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

const TOKEN_KEY = "msa_token";

export function getToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
    else window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage боломжгүй орчин */
  }
}

/** FastAPI REST API-тэй ажиллах бодит client (C-02). */
export function createHttpApi(baseUrl: string): MedSegApi {
  const base = baseUrl.replace(/\/$/, "");

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");

    let res: Response;
    try {
      res = await fetch(`${base}${path}`, { ...init, headers });
    } catch {
      throw new ApiError(0, "Сервертэй холбогдож чадсангүй. Интернэт холболтоо шалгана уу.");
    }
    if (!res.ok) {
      let body: ApiErrorBody | null = null;
      try {
        body = (await res.json()) as ApiErrorBody;
      } catch {
        /* JSON биш хариу */
      }
      if (res.status === 401) setToken(null);
      throw new ApiError(res.status, body?.detail ?? `Алдаа гарлаа (${res.status})`, body?.code);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  const json = (body: unknown) => JSON.stringify(body);

  return {
    login: (email, password) =>
      request<LoginResponse>("/auth/login", { method: "POST", body: json({ email, password }) }),

    listStudies: (filter: StudyFilter = {}) => {
      const p = new URLSearchParams();
      Object.entries(filter).forEach(([k, v]) => v && p.set(k, String(v)));
      const qs = p.toString();
      return request<Study[]>(`/studies${qs ? `?${qs}` : ""}`);
    },

    createStudy: (input: CreateStudyInput, onUploadProgress) =>
      // fetch нь upload-ийн явцыг өгдөггүй тул XMLHttpRequest ашиглана.
      new Promise<Study>((resolve, reject) => {
        const fd = new FormData();
        fd.append("file", input.file);
        fd.append("modality", input.modality);
        fd.append("bodyPart", input.bodyPart);
        if (input.organ) fd.append("organ", input.organ);
        if (input.note) fd.append("note", input.note);
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${base}/studies`);
        const token = getToken();
        if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) onUploadProgress?.(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onload = () => {
          let body: unknown = null;
          try {
            body = JSON.parse(xhr.responseText);
          } catch {
            /* ignore */
          }
          if (xhr.status >= 200 && xhr.status < 300) resolve(body as Study);
          else
            reject(
              new ApiError(xhr.status, (body as ApiErrorBody | null)?.detail ?? `Алдаа гарлаа (${xhr.status})`),
            );
        };
        xhr.onerror = () => reject(new ApiError(0, "Сервертэй холбогдож чадсангүй."));
        xhr.send(fd);
      }),

    getStudy: (id) => request<Study>(`/studies/${encodeURIComponent(id)}`),
    retryStudy: (id) => request<Study>(`/studies/${encodeURIComponent(id)}/retry`, { method: "POST" }),
    getResult: (id) => request<AnalysisResult>(`/studies/${encodeURIComponent(id)}/result`),
    ask: (id, question) =>
      request<ChatMessage>(`/studies/${encodeURIComponent(id)}/chat`, {
        method: "POST",
        body: json({ question }),
      }),
    getReport: (id) => request<Report>(`/studies/${encodeURIComponent(id)}/report`),
    saveReport: (id, text) =>
      request<Report>(`/studies/${encodeURIComponent(id)}/report`, { method: "PUT", body: json({ text }) }),
    approveReport: (id, text) =>
      request<Report>(`/studies/${encodeURIComponent(id)}/report/approve`, {
        method: "POST",
        body: json({ text }),
      }),
    rejectReport: (id, reason) =>
      request<Report>(`/studies/${encodeURIComponent(id)}/report/reject`, {
        method: "POST",
        body: json({ reason }),
      }),
    reportPdfUrl: (id) => `${base}/studies/${encodeURIComponent(id)}/report.pdf`,
  };
}

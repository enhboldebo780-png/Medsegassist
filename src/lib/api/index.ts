import { createHttpApi } from "./http";
import { mockApi } from "./mock";
import type { MedSegApi } from "./types";

const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "";
const useMock = process.env.NEXT_PUBLIC_USE_MOCK === "true" || !baseUrl;

/** Апп даяар хэрэглэх API. .env.local-ийн тохиргоогоор mock эсвэл бодит backend сонгогдоно. */
export const api: MedSegApi = useMock ? mockApi : createHttpApi(baseUrl);
export const isMock = useMock;

export * from "./types";
export { ApiError, getToken, setToken } from "./http";

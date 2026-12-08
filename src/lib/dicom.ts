import type { Modality } from "./api/types";

/**
 * DICOM файлын толгойгоос (0008,0060) Modality тагийг уншина (FR-05 автомат бөглөлт).
 * Зөвхөн explicit VR little endian-ийг дэмжинэ; олдохгүй бол null.
 * Бүрэн уншилтыг backend (pydicom) хийнэ, энэ нь зөвхөн маягтыг урьдчилж бөглөх зориулалттай.
 */
export function readDicomModality(buf: ArrayBuffer): string | null {
  const b = new Uint8Array(buf);
  if (b.length < 136) return null;
  const magic = String.fromCharCode(b[128], b[129], b[130], b[131]);
  if (magic !== "DICM") return null;
  for (let i = 132; i < b.length - 8; i++) {
    if (b[i] === 0x08 && b[i + 1] === 0x00 && b[i + 2] === 0x60 && b[i + 3] === 0x00) {
      const vr = String.fromCharCode(b[i + 4], b[i + 5]);
      if (vr !== "CS") continue;
      const len = b[i + 6] | (b[i + 7] << 8);
      if (len <= 0 || len > 16 || i + 8 + len > b.length) return null;
      let s = "";
      for (let k = 0; k < len; k++) s += String.fromCharCode(b[i + 8 + k]);
      return s.trim() || null;
    }
  }
  return null;
}

/** DICOM-ийн modality кодыг апп-ийн Modality руу. */
export function mapDicomModality(code: string | null): Modality | null {
  if (!code) return null;
  const c = code.toUpperCase();
  if (c === "CT") return "CT";
  if (c === "MR") return "MRI";
  if (c === "US") return "US";
  if (["CR", "DX", "DR", "RG"].includes(c)) return "XRAY";
  return null;
}

/** Файлын нэрээс таамаглах (PNG, NIfTI гэх мэт толгойгүй файлд). */
export function guessModalityFromName(name: string): Modality | null {
  const n = name.toLowerCase();
  if (/(^|[^a-z])ct([^a-z]|$)/.test(n)) return "CT";
  if (/(mri|(^|[^a-z])mr([^a-z]|$)|brats|brain)/.test(n)) return "MRI";
  if (/(xray|x-ray|cxr|chest)/.test(n)) return "XRAY";
  if (/(^|[^a-z])us([^a-z]|$)|ultrasound|echo/.test(n)) return "US";
  return null;
}

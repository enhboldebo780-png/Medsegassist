import { describe, expect, it } from "vitest";
import { guessModalityFromName, mapDicomModality, readDicomModality } from "./dicom";

function fakeDicom(modality: string): ArrayBuffer {
  const value = modality.length % 2 ? modality + " " : modality;
  const bytes = new Uint8Array(132 + 8 + value.length);
  bytes.set([0x44, 0x49, 0x43, 0x4d], 128); // "DICM"
  bytes.set([0x08, 0x00, 0x60, 0x00, 0x43, 0x53, value.length, 0x00], 132); // (0008,0060) CS
  for (let i = 0; i < value.length; i++) bytes[140 + i] = value.charCodeAt(i);
  return bytes.buffer;
}

describe("readDicomModality", () => {
  it("Modality тагийг уншина", () => {
    expect(readDicomModality(fakeDicom("CT"))).toBe("CT");
    expect(readDicomModality(fakeDicom("MR"))).toBe("MR");
  });
  it("DICOM биш файлд null", () => {
    expect(readDicomModality(new ArrayBuffer(300))).toBeNull();
  });
});

describe("mapDicomModality", () => {
  it("рентгений кодуудыг XRAY болгоно", () => {
    expect(mapDicomModality("DX")).toBe("XRAY");
    expect(mapDicomModality("CR")).toBe("XRAY");
    expect(mapDicomModality("MR")).toBe("MRI");
    expect(mapDicomModality("PT")).toBeNull();
  });
});

describe("guessModalityFromName", () => {
  it("нэрээс таамаглана", () => {
    expect(guessModalityFromName("abdomen_ct_001.nii.gz")).toBe("CT");
    expect(guessModalityFromName("chest_xray.png")).toBe("XRAY");
    expect(guessModalityFromName("BraTS_042.nii")).toBe("MRI");
    expect(guessModalityFromName("liver_us_12.png")).toBe("US");
    expect(guessModalityFromName("image.png")).toBeNull();
  });
});

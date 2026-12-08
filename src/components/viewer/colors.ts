import type { LabelDef } from "@/lib/api/types";
import { ORGAN_PALETTE, PATHOLOGY_PALETTE } from "@/lib/labelmap";

/** Backend өнгө өгөөгүй шошгонд дизайн токенаас өнгө сонгоно. */
export function colorFor(label: LabelDef, index: number): string {
  if (label.color) return label.color;
  const palette = label.kind === "organ" ? ORGAN_PALETTE : PATHOLOGY_PALETTE;
  return palette[index % palette.length];
}

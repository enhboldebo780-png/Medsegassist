"use client";

import { useEffect, useState } from "react";
import { rgbaToValues } from "@/lib/labelmap";

const imageCache = new Map<string, Promise<HTMLImageElement>>();
const valueCache = new Map<string, Promise<Uint8Array>>();

export function loadImage(url: string): Promise<HTMLImageElement> {
  let p = imageCache.get(url);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous"; // canvas-аас пиксел уншихад CORS шаардлагатай
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Зургийг ачаалж чадсангүй: ${url.slice(0, 80)}`));
      img.src = url;
    });
    imageCache.set(url, p);
    p.catch(() => imageCache.delete(url));
  }
  return p;
}

/** Label map PNG → пиксел бүрийн шошгоны утга. */
export function loadLabelValues(url: string, width: number, height: number): Promise<Uint8Array> {
  const key = `${url}|${width}x${height}`;
  let p = valueCache.get(key);
  if (!p) {
    p = loadImage(url).then((img) => {
      const c = document.createElement("canvas");
      c.width = width;
      c.height = height;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, width, height);
      return rgbaToValues(ctx.getImageData(0, 0, width, height).data);
    });
    valueCache.set(key, p);
    p.catch(() => valueCache.delete(key));
  }
  return p;
}

export function useLabelValues(url: string | null, width: number, height: number) {
  const [state, setState] = useState<{ url: string | null; values: Uint8Array | null; error: string | null }>({
    url: null,
    values: null,
    error: null,
  });
  useEffect(() => {
    if (!url) return;
    let alive = true;
    loadLabelValues(url, width, height).then(
      (values) => alive && setState({ url, values, error: null }),
      (e: Error) => alive && setState({ url, values: null, error: e.message }),
    );
    return () => {
      alive = false;
    };
  }, [url, width, height]);
  // Өмнөх зүсэлтийн маскийг шинэ зүсэлт дээр бүү харуул.
  return url && state.url === url ? state : { values: null, error: null };
}

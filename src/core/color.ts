import type { HslColor, RgbColor } from "./types.ts";

export const clamp01 = (value: number): number => {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.min(1, value));
};

export const normaliseHue = (hue: number): number => {
  return ((hue % 360) + 360) % 360;
};

export const hslToRgb = (hsl: HslColor): RgbColor => {
  const h = normaliseHue(hsl.h) / 360;
  const s = clamp01(hsl.s);
  const l = clamp01(hsl.l);

  if (s === 0) {
    return { r: l, g: l, b: l };
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;

  return {
    r: hueToChannel(p, q, h + 1 / 3),
    g: hueToChannel(p, q, h),
    b: hueToChannel(p, q, h - 1 / 3),
  };
};

export const applyGamma = (rgb: RgbColor, gamma: number): RgbColor => {
  const safeGamma = Number.isFinite(gamma) && gamma > 0 ? gamma : 1;

  return {
    r: Math.pow(clamp01(rgb.r), safeGamma),
    g: Math.pow(clamp01(rgb.g), safeGamma),
    b: Math.pow(clamp01(rgb.b), safeGamma),
  };
};

export const scaleRgb = (rgb: RgbColor, scale: number): RgbColor => {
  const safeScale = clamp01(scale);

  return {
    r: clamp01(rgb.r) * safeScale,
    g: clamp01(rgb.g) * safeScale,
    b: clamp01(rgb.b) * safeScale,
  };
};

const hueToChannel = (p: number, q: number, hue: number): number => {
  let t = hue;

  if (t < 0) {
    t += 1;
  }

  if (t > 1) {
    t -= 1;
  }

  if (t < 1 / 6) {
    return p + (q - p) * 6 * t;
  }

  if (t < 1 / 2) {
    return q;
  }

  if (t < 2 / 3) {
    return p + (q - p) * (2 / 3 - t) * 6;
  }

  return p;
};

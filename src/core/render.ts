import { applyGamma, clamp01, hslToRgb, scaleRgb } from "./color.ts";
import type {
  ControllerFrame,
  ControllerNodeOutput,
  HslColor,
  RenderConfig,
  RgbColor,
  RgbFrame,
  ThemeConfig,
} from "./types.ts";

export const buildRgbFrame = (
  controllerFrame: ControllerFrame,
  config: RenderConfig,
): RgbFrame => {
  const brightnessScale = config.brightnessScale ?? 1;
  const totalScale = clamp01(config.theme.maxLuminance) * clamp01(brightnessScale);

  return {
    nodes: controllerFrame.nodes.map((node) => {
      const rawRgb = resolveNodeRgb(node, config.theme);
      const intensity = node.intensity ?? 1;
      const limited = scaleRgb(rawRgb, totalScale * clamp01(intensity));

      return {
        nodeId: node.nodeId,
        rgb: applyGamma(limited, config.theme.gamma),
      };
    }),
  };
};

export const rgbToBytes = (rgb: RgbColor): [number, number, number] => {
  return [
    Math.round(clamp01(rgb.r) * 255),
    Math.round(clamp01(rgb.g) * 255),
    Math.round(clamp01(rgb.b) * 255),
  ];
};

const resolveNodeRgb = (
  node: ControllerNodeOutput,
  theme: ThemeConfig,
): RgbColor => {
  if (node.rgb) {
    return node.rgb;
  }

  if (node.hsl) {
    return hslToRgb(node.hsl);
  }

  if (theme.mode === "controller-direct") {
    return { r: 0, g: 0, b: 0 };
  }

  return hslToRgb(resolveNodeHsl(node, theme));
};

const resolveNodeHsl = (
  node: ControllerNodeOutput,
  theme: Exclude<ThemeConfig, { mode: "controller-direct" }>,
): HslColor => {
  const value = clamp01(node.value ?? node.state ?? 0);
  const hueBias = node.hueBias ?? 0;

  if (theme.mode === "hsl-gradient") {
    return {
      h: theme.params.baseHue + theme.params.hueRange * value + hueBias,
      s: theme.params.saturation ?? 1,
      l: theme.params.lightness ?? 0.5,
    };
  }

  if (theme.mode === "monochrome") {
    return {
      h: theme.params.hue + hueBias,
      s: theme.params.saturation ?? 0,
      l: value,
    };
  }

  const colors = theme.params.colors;

  if (colors.length === 0) {
    return { h: 0, s: 0, l: 0 };
  }

  const index = Math.round(value * (colors.length - 1));
  const color = colors[index] ?? colors[0];

  if (!color) {
    return { h: 0, s: 0, l: 0 };
  }

  return {
    h: color.h + hueBias,
    s: color.s,
    l: color.l,
  };
};

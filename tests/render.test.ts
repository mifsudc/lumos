import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildRgbFrame,
  hslToRgb,
  rgbToBytes,
  type ControllerFrame,
  type ThemeConfig,
} from "../src/index.ts";

const assertRgbAlmostEqual = (
  actual: { r: number; g: number; b: number },
  expected: { r: number; g: number; b: number },
): void => {
  assert.ok(Math.abs(actual.r - expected.r) < 1e-12);
  assert.ok(Math.abs(actual.g - expected.g) < 1e-12);
  assert.ok(Math.abs(actual.b - expected.b) < 1e-12);
};

describe("colour conversion", () => {
  it("converts primary HSL colours to normalized RGB", () => {
    assert.deepEqual(hslToRgb({ h: 0, s: 1, l: 0.5 }), { r: 1, g: 0, b: 0 });
    assert.deepEqual(hslToRgb({ h: 120, s: 1, l: 0.5 }), { r: 0, g: 1, b: 0 });
    assert.deepEqual(hslToRgb({ h: 240, s: 1, l: 0.5 }), { r: 0, g: 0, b: 1 });
  });

  it("converts normalized RGB to byte channels", () => {
    assert.deepEqual(rgbToBytes({ r: 0, g: 0.5, b: 1 }), [0, 128, 255]);
  });
});

describe("RGB frame builder", () => {
  it("maps semantic values through an HSL gradient theme", () => {
    const frame: ControllerFrame = {
      nodes: [
        { nodeId: "node-0", value: 0, intensity: 1 },
        { nodeId: "node-1", value: 1, intensity: 1 },
      ],
    };
    const theme: ThemeConfig = {
      id: "red-to-green",
      mode: "hsl-gradient",
      maxLuminance: 1,
      gamma: 1,
      params: {
        baseHue: 0,
        hueRange: 120,
        saturation: 1,
        lightness: 0.5,
      },
    };

    assert.deepEqual(buildRgbFrame(frame, { theme }).nodes, [
      { nodeId: "node-0", rgb: { r: 1, g: 0, b: 0 } },
      { nodeId: "node-1", rgb: { r: 0, g: 1, b: 0 } },
    ]);
  });

  it("applies max luminance, brightness scale, intensity, and gamma", () => {
    const frame: ControllerFrame = {
      nodes: [{ nodeId: "node-0", rgb: { r: 1, g: 1, b: 1 }, intensity: 0.5 }],
    };
    const theme: ThemeConfig = {
      id: "direct",
      mode: "controller-direct",
      maxLuminance: 0.5,
      gamma: 2,
    };

    assert.deepEqual(
      buildRgbFrame(frame, { theme, brightnessScale: 0.5 }).nodes[0]!.rgb,
      { r: 0.015625, g: 0.015625, b: 0.015625 },
    );
  });

  it("maps values through a palette theme", () => {
    const frame: ControllerFrame = {
      nodes: [
        { nodeId: "node-0", value: 0 },
        { nodeId: "node-1", value: 1 },
      ],
    };
    const theme: ThemeConfig = {
      id: "palette",
      mode: "palette",
      maxLuminance: 1,
      gamma: 1,
      params: {
        colors: [
          { h: 240, s: 1, l: 0.5 },
          { h: 60, s: 1, l: 0.5 },
        ],
      },
    };

    const rendered = buildRgbFrame(frame, { theme }).nodes;

    assert.equal(rendered[0]!.nodeId, "node-0");
    assert.equal(rendered[1]!.nodeId, "node-1");
    assertRgbAlmostEqual(rendered[0]!.rgb, { r: 0, g: 0, b: 1 });
    assertRgbAlmostEqual(rendered[1]!.rgb, { r: 1, g: 1, b: 0 });
  });
});

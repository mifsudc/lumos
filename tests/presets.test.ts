import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import { parsePresetYaml, stringifyPresetYaml } from "../src/index.ts";
import {
  presetFromVisualiserSettings,
  visualiserSettingsFromPreset,
} from "../src/visualiser/settings.ts";

describe("YAML presets", () => {
  it("parses the starter cube mock preset", async () => {
    const source = await readFile("presets/cube-mock.yaml", "utf8");
    const preset = parsePresetYaml(source);

    assert.equal(preset.schemaVersion, 1);
    assert.equal(preset.name, "Cube Mock");
    assert.deepEqual(preset.topology, {
      kind: "matrix3d",
      width: 4,
      height: 4,
      depth: 4,
    });
    assert.deepEqual(preset.neighbours, {
      mode: "cube-6",
      boundary: "wrap",
      radius: undefined,
      custom: undefined,
    });
    assert.equal(preset.controller.kind, "mock");
  });

  it("parses the starter fibre preset", async () => {
    const source = await readFile("presets/fibre-mock.yaml", "utf8");
    const preset = parsePresetYaml(source);

    assert.deepEqual(preset.topology, {
      kind: "line1d",
      length: 10,
      physicalDisplay: "verticalFibres",
    });
    assert.equal(preset.neighbours.mode, "line-left-right");
  });

  it("round-trips visualiser settings through a preset", () => {
    const preset = presetFromVisualiserSettings(
      {
        topologyKind: "line1d",
        lineLength: 24,
        cubeSize: 4,
        controllerKind: "mock",
        boundary: "mirror",
        speed: 1.5,
        seed: 1,
        sparkChance: 0.025,
        sparkHueMode: "bounded-drift",
        sparkPropagationRate: 0.5,
        sparkMutationRate: 0.5,
        whiteMutationRate: 0.1,
        lowToHighRate: 0.5,
        baseColourMutationRate: 0.25,
        highToLowDecayRate: 0.001,
        lowIntensity: 0.5,
        brightnessScale: 1,
        baseHue: 180,
        hueRange: 90,
      },
      "Round Trip",
    );
    const parsed = parsePresetYaml(stringifyPresetYaml(preset));
    const settings = visualiserSettingsFromPreset(parsed);

    assert.deepEqual(settings, {
      topologyKind: "line1d",
      lineLength: 24,
      cubeSize: 4,
      controllerKind: "mock",
      boundary: "mirror",
      speed: 1.5,
      seed: 1,
      sparkChance: 0.025,
      sparkHueMode: "bounded-drift",
      sparkPropagationRate: 0.5,
      sparkMutationRate: 0.5,
      whiteMutationRate: 0.1,
      lowToHighRate: 0.5,
      baseColourMutationRate: 0.25,
      highToLowDecayRate: 0.001,
      lowIntensity: 0.5,
      brightnessScale: 1,
      baseHue: 180,
      hueRange: 90,
    });
  });

  it("loads the starter mutation lamps preset", async () => {
    const source = await readFile("presets/cube-mutation-lamps.yaml", "utf8");
    const settings = visualiserSettingsFromPreset(parsePresetYaml(source));

    assert.equal(settings.controllerKind, "mutation-lamps");
    assert.equal(settings.seed, 1);
    assert.equal(settings.sparkChance, 0.025);
    assert.equal(settings.sparkHueMode, "bounded-drift");
    assert.equal(settings.sparkPropagationRate, 0.5);
    assert.equal(settings.sparkMutationRate, 0.5);
    assert.equal(settings.whiteMutationRate, 0.1);
    assert.equal(settings.lowToHighRate, 0.5);
    assert.equal(settings.baseColourMutationRate, 0.25);
    assert.equal(settings.highToLowDecayRate, 0.001);
    assert.equal(settings.lowIntensity, 0.5);
  });

  it("rejects unsupported schema versions", () => {
    assert.throws(
      () =>
        parsePresetYaml(`
schemaVersion: 2
name: Bad
topology:
  kind: line1d
  length: 10
neighbours:
  mode: line-left-right
  boundary: wrap
controller:
  kind: mock
theme:
  mode: controller-direct
  maxLuminance: 1
  gamma: 1
output:
  brightnessScale: 1
`),
      /schemaVersion must be 1/,
    );
  });
});

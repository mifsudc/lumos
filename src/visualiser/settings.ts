import type { BoundaryMode, LightSculpturePreset } from "../index.ts";

export type TopologyKind = "line1d" | "matrix3d";
export type ControllerKind = "frequency-bands" | "mock" | "mutation-lamps";
export type FrequencyScale = "log" | "linear";
export type MockBehaviour = "static-gradient" | "pulse" | "chase-wave";
export type SparkHueMode = "global" | "bounded-drift";
export type UiThemeMode = "light" | "dark";

export type VisualiserSettings = {
  topologyKind: TopologyKind;
  lineLength: number;
  cubeSize: number;
  controllerKind: ControllerKind;
  mockBehaviour: MockBehaviour;
  boundary: BoundaryMode;
  speed: number;
  frequencyFloor: number;
  frequencyGain: number;
  frequencyScale: FrequencyScale;
  frequencySmoothing: number;
  maxFrequencyHz: number;
  minFrequencyHz: number;
  seed: number;
  sparkChance: number;
  sparkHueMode: SparkHueMode;
  sparkPropagationRate: number;
  sparkMutationRate: number;
  whiteMutationRate: number;
  lowToHighRate: number;
  baseColourMutationRate: number;
  decayDelayTicks: number;
  highToLowDecayRate: number;
  lowIntensity: number;
  brightnessScale: number;
  baseHue: number;
  hueRange: number;
};

export const defaultSettings: VisualiserSettings = {
  topologyKind: "matrix3d",
  lineLength: 10,
  cubeSize: 4,
  controllerKind: "mock",
  mockBehaviour: "chase-wave",
  boundary: "wrap",
  speed: 1,
  frequencyFloor: 0.02,
  frequencyGain: 1.5,
  frequencyScale: "log",
  frequencySmoothing: 0.35,
  maxFrequencyHz: 12_000,
  minFrequencyHz: 60,
  seed: 1,
  sparkChance: 0.025,
  sparkHueMode: "global",
  sparkPropagationRate: 0.5,
  sparkMutationRate: 0.5,
  whiteMutationRate: 0.1,
  lowToHighRate: 0.5,
  baseColourMutationRate: 0.25,
  decayDelayTicks: 0,
  highToLowDecayRate: 0.01,
  lowIntensity: 0.5,
  brightnessScale: 1,
  baseHue: 205,
  hueRange: 150,
};

export const controllerLabel = (controllerKind: ControllerKind): string => {
  if (controllerKind === "mock") {
    return "Mock";
  }

  if (controllerKind === "frequency-bands") {
    return "Frequency Bands";
  }

  return "Resonating Lamps";
};

export const topologyLabel = (topologyKind: TopologyKind): string => {
  return topologyKind === "line1d" ? "Fibre Array" : "LED Cube";
};

export const presetFromVisualiserSettings = (
  settings: VisualiserSettings,
  name = "Visualiser Preset",
): LightSculpturePreset => {
  const isLine = settings.topologyKind === "line1d";
  const isControllerDirect = settings.controllerKind === "mutation-lamps";

  return {
    schemaVersion: 1,
    name,
    topology: isLine
      ? {
          kind: "line1d",
          length: settings.lineLength,
          physicalDisplay: "verticalFibres",
        }
      : {
          kind: "matrix3d",
          width: settings.cubeSize,
          height: settings.cubeSize,
          depth: settings.cubeSize,
        },
    neighbours: {
      mode: isLine ? "line-left-right" : "cube-6",
      boundary: settings.boundary,
    },
    controller: {
      kind: settings.controllerKind,
      params: controllerParamsFromSettings(settings),
    },
    theme: isControllerDirect
      ? {
          id: "mutation-direct",
          mode: "controller-direct",
          maxLuminance: 0.65,
          gamma: 2.2,
          params: {},
        }
      : {
          id: "workbench-gradient",
          mode: "hsl-gradient",
          maxLuminance: 0.65,
          gamma: 2.2,
          params: {
            baseHue: settings.baseHue,
            hueRange: settings.hueRange,
            saturation: 0.92,
            lightness: 0.56,
          },
        },
    output: {
      brightnessScale: settings.brightnessScale,
    },
  };
};

export const visualiserSettingsFromPreset = (
  preset: LightSculpturePreset,
): VisualiserSettings => {
  const topologyKind = preset.topology.kind;
  const hslParams =
    preset.theme.mode === "hsl-gradient" ? preset.theme.params : undefined;

  return {
    topologyKind,
    lineLength: topologyKind === "line1d" ? preset.topology.length : 10,
    cubeSize: topologyKind === "matrix3d" ? preset.topology.width : 4,
    controllerKind: preset.controller.kind,
    mockBehaviour: readMockBehaviour(preset.controller.params.behaviour),
    boundary: preset.neighbours.boundary,
    speed: readNumberParam(preset.controller.params.speed, 1),
    frequencyFloor: readNumberParam(
      preset.controller.params.frequencyFloor,
      defaultSettings.frequencyFloor,
    ),
    frequencyGain: readNumberParam(
      preset.controller.params.frequencyGain,
      defaultSettings.frequencyGain,
    ),
    frequencyScale: readFrequencyScale(preset.controller.params.frequencyScale),
    frequencySmoothing: readNumberParam(
      preset.controller.params.frequencySmoothing,
      defaultSettings.frequencySmoothing,
    ),
    maxFrequencyHz: readNumberParam(
      preset.controller.params.maxFrequencyHz,
      defaultSettings.maxFrequencyHz,
    ),
    minFrequencyHz: readNumberParam(
      preset.controller.params.minFrequencyHz,
      defaultSettings.minFrequencyHz,
    ),
    seed: readNumberParam(preset.controller.params.seed, defaultSettings.seed),
    sparkChance: readNumberParam(
      preset.controller.params.sparkChance,
      defaultSettings.sparkChance,
    ),
    sparkHueMode: readSparkHueMode(preset.controller.params.sparkHueMode),
    sparkPropagationRate: readNumberParam(
      preset.controller.params.sparkPropagationRate,
      defaultSettings.sparkPropagationRate,
    ),
    sparkMutationRate: readNumberParam(
      preset.controller.params.sparkMutationRate,
      defaultSettings.sparkMutationRate,
    ),
    whiteMutationRate: readNumberParam(
      preset.controller.params.whiteMutationRate,
      defaultSettings.whiteMutationRate,
    ),
    lowToHighRate: readNumberParam(
      preset.controller.params.lowToHighRate,
      defaultSettings.lowToHighRate,
    ),
    baseColourMutationRate: readNumberParam(
      preset.controller.params.baseColourMutationRate,
      defaultSettings.baseColourMutationRate,
    ),
    decayDelayTicks: readIntegerParam(
      preset.controller.params.decayDelayTicks,
      defaultSettings.decayDelayTicks,
    ),
    highToLowDecayRate: readNumberParam(
      preset.controller.params.highToLowDecayRate,
      defaultSettings.highToLowDecayRate,
    ),
    lowIntensity: readNumberParam(
      preset.controller.params.lowIntensity,
      defaultSettings.lowIntensity,
    ),
    brightnessScale: preset.output.brightnessScale,
    baseHue:
      hslParams?.baseHue ??
      readNumberParam(preset.controller.params.baseHue, defaultSettings.baseHue),
    hueRange: hslParams?.hueRange ?? defaultSettings.hueRange,
  };
};

export const controllerParamsFromSettings = (
  settings: VisualiserSettings,
): Record<string, unknown> => {
  if (settings.controllerKind === "mock") {
    return {
      behaviour: settings.mockBehaviour,
      speed: settings.speed,
      intensity: 1,
    };
  }

  if (settings.controllerKind === "frequency-bands") {
    return {
      frequencyFloor: settings.frequencyFloor,
      frequencyGain: settings.frequencyGain,
      frequencyScale: settings.frequencyScale,
      frequencySmoothing: settings.frequencySmoothing,
      maxFrequencyHz: settings.maxFrequencyHz,
      minFrequencyHz: settings.minFrequencyHz,
    };
  }

  return {
    seed: settings.seed,
    baseHue: settings.baseHue,
    sparkChance: settings.sparkChance,
    sparkHueMode: settings.sparkHueMode,
    sparkPropagationRate: settings.sparkPropagationRate,
    sparkMutationRate: settings.sparkMutationRate,
    whiteMutationRate: settings.whiteMutationRate,
    lowToHighRate: settings.lowToHighRate,
    baseColourMutationRate: settings.baseColourMutationRate,
    decayDelayTicks: settings.decayDelayTicks,
    highToLowDecayRate: settings.highToLowDecayRate,
    lowIntensity: settings.lowIntensity,
  };
};

const readNumberParam = (value: unknown, fallback: number): number => {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
};

const readIntegerParam = (value: unknown, fallback: number): number => {
  return typeof value === "number" && Number.isInteger(value) ? value : fallback;
};

const readMockBehaviour = (value: unknown): MockBehaviour => {
  if (
    value === "static-gradient" ||
    value === "pulse" ||
    value === "chase-wave"
  ) {
    return value;
  }

  return defaultSettings.mockBehaviour;
};

const readFrequencyScale = (value: unknown): FrequencyScale => {
  return value === "log" || value === "linear"
    ? value
    : defaultSettings.frequencyScale;
};

const readSparkHueMode = (value: unknown): SparkHueMode => {
  return value === "global" || value === "bounded-drift"
    ? value
    : defaultSettings.sparkHueMode;
};

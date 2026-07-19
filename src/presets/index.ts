import { parse, stringify } from "yaml";
import type {
  BoundaryMode,
  NeighbourConfig,
  HslColor,
  ThemeConfig,
  TopologyConfig,
} from "../index.ts";

export type PresetControllerKind = "frequency-bands" | "mock" | "mutation-lamps";

export type LightSculpturePreset = {
  schemaVersion: 1;
  name: string;
  topology: TopologyConfig;
  neighbours: NeighbourConfig;
  controller: {
    kind: PresetControllerKind;
    params: Record<string, unknown>;
  };
  theme: ThemeConfig;
  output: {
    brightnessScale: number;
  };
};

export const parsePresetYaml = (source: string): LightSculpturePreset => {
  return normalisePreset(parse(source));
};

export const stringifyPresetYaml = (preset: LightSculpturePreset): string => {
  return stringify(preset, {
    lineWidth: 88,
    singleQuote: false,
  });
};

export const normalisePreset = (value: unknown): LightSculpturePreset => {
  const record = asRecord(value, "preset");

  return {
    schemaVersion: readLiteral(record.schemaVersion, 1, "schemaVersion"),
    name: readString(record.name, "name"),
    topology: readTopology(record.topology),
    neighbours: readNeighbours(record.neighbours),
    controller: readController(record.controller),
    theme: readTheme(record.theme),
    output: readOutput(record.output),
  };
};

const readTopology = (value: unknown): TopologyConfig => {
  const record = asRecord(value, "topology");
  const kind = readString(record.kind, "topology.kind");

  if (kind === "line1d") {
    return {
      kind,
      length: readInteger(record.length, "topology.length"),
      physicalDisplay:
        record.physicalDisplay === "verticalFibres" ? "verticalFibres" : undefined,
    };
  }

  if (kind === "matrix3d") {
    return {
      kind,
      width: readInteger(record.width, "topology.width"),
      height: readInteger(record.height, "topology.height"),
      depth: readInteger(record.depth, "topology.depth"),
    };
  }

  throw new Error(`Unsupported topology kind: ${kind}`);
};

const readNeighbours = (value: unknown): NeighbourConfig => {
  const record = asRecord(value, "neighbours");
  const mode = readString(record.mode, "neighbours.mode");
  const boundary = readBoundary(record.boundary);

  if (
    mode !== "line-left-right" &&
    mode !== "line-radius-n" &&
    mode !== "cube-6" &&
    mode !== "cube-18" &&
    mode !== "cube-26" &&
    mode !== "custom"
  ) {
    throw new Error(`Unsupported neighbour mode: ${mode}`);
  }

  return {
    mode,
    boundary,
    radius:
      record.radius === undefined
        ? undefined
        : readInteger(record.radius, "neighbours.radius"),
    custom:
      record.custom === undefined
        ? undefined
        : readStringArrayRecord(record.custom, "neighbours.custom"),
  };
};

const readController = (
  value: unknown,
): LightSculpturePreset["controller"] => {
  const record = asRecord(value, "controller");
  const kind = readString(record.kind, "controller.kind");

  if (kind !== "mock" && kind !== "mutation-lamps" && kind !== "frequency-bands") {
    throw new Error(`Unsupported controller kind: ${kind}`);
  }

  return {
    kind,
    params:
      record.params === undefined
        ? {}
        : asRecord(record.params, "controller.params"),
  };
};

const readTheme = (value: unknown): ThemeConfig => {
  const record = asRecord(value, "theme");
  const mode = readString(record.mode, "theme.mode");
  const common = {
    id: readOptionalString(record.id) ?? "preset-theme",
    label: readOptionalString(record.label),
    maxLuminance: readNumber(record.maxLuminance, "theme.maxLuminance"),
    gamma: readNumber(record.gamma, "theme.gamma"),
  };

  if (mode === "hsl-gradient") {
    const params = asRecord(record.params, "theme.params");
    return {
      ...common,
      mode,
      params: {
        baseHue: readNumber(params.baseHue, "theme.params.baseHue"),
        hueRange: readNumber(params.hueRange, "theme.params.hueRange"),
        saturation:
          params.saturation === undefined
            ? undefined
            : readNumber(params.saturation, "theme.params.saturation"),
        lightness:
          params.lightness === undefined
            ? undefined
            : readNumber(params.lightness, "theme.params.lightness"),
      },
    };
  }

  if (mode === "controller-direct") {
    return {
      ...common,
      mode,
      params: {},
    };
  }

  if (mode === "monochrome") {
    const params = asRecord(record.params, "theme.params");
    return {
      ...common,
      mode,
      params: {
        hue: readNumber(params.hue, "theme.params.hue"),
        saturation:
          params.saturation === undefined
            ? undefined
            : readNumber(params.saturation, "theme.params.saturation"),
      },
    };
  }

  if (mode === "palette") {
    const params = asRecord(record.params, "theme.params");
    return {
      ...common,
      mode,
      params: {
        colors: readHslColors(params.colors),
      },
    };
  }

  throw new Error(`Unsupported theme mode: ${mode}`);
};

const readOutput = (value: unknown): LightSculpturePreset["output"] => {
  const record = asRecord(value, "output");

  return {
    brightnessScale: readNumber(record.brightnessScale, "output.brightnessScale"),
  };
};

const readBoundary = (value: unknown): BoundaryMode => {
  const boundary = readString(value, "neighbours.boundary");

  if (
    boundary !== "clamp" &&
    boundary !== "wrap" &&
    boundary !== "mirror" &&
    boundary !== "dead-edge"
  ) {
    throw new Error(`Unsupported boundary mode: ${boundary}`);
  }

  return boundary;
};

const readHslColors = (value: unknown): HslColor[] => {
  if (!Array.isArray(value)) {
    throw new Error("theme.params.colors must be an array");
  }

  return value.map((entry, index) => {
    const record = asRecord(entry, `theme.params.colors[${index}]`);
    return {
      h: readNumber(record.h, `theme.params.colors[${index}].h`),
      s: readNumber(record.s, `theme.params.colors[${index}].s`),
      l: readNumber(record.l, `theme.params.colors[${index}].l`),
    };
  });
};

const readStringArrayRecord = (
  value: unknown,
  label: string,
): Record<string, string[]> => {
  const record = asRecord(value, label);

  return Object.fromEntries(
    Object.entries(record).map(([key, entry]) => {
      if (!Array.isArray(entry) || !entry.every((item) => typeof item === "string")) {
        throw new Error(`${label}.${key} must be an array of strings`);
      }

      return [key, entry];
    }),
  );
};

const asRecord = (value: unknown, label: string): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }

  return value as Record<string, unknown>;
};

const readLiteral = <Value extends string | number | boolean>(
  value: unknown,
  expected: Value,
  label: string,
): Value => {
  if (value !== expected) {
    throw new Error(`${label} must be ${expected}`);
  }

  return expected;
};

const readString = (value: unknown, label: string): string => {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${label} must be a non-empty string`);
  }

  return value;
};

const readOptionalString = (value: unknown): string | undefined => {
  return typeof value === "string" && value.length > 0 ? value : undefined;
};

const readInteger = (value: unknown, label: string): number => {
  if (!Number.isInteger(value) || Number(value) <= 0) {
    throw new Error(`${label} must be a positive integer`);
  }

  return Number(value);
};

const readNumber = (value: unknown, label: string): number => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number`);
  }

  return value;
};

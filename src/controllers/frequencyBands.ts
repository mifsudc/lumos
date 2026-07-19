import type {
  ControllerContext,
  ControllerFrame,
  ControllerInput,
  LightController,
  LightField,
} from "../core/types.ts";

export type FrequencyScale = "log" | "linear";

type FrequencyBandParams = {
  floor: number;
  gain: number;
  maxFrequencyHz: number;
  minFrequencyHz: number;
  scale: FrequencyScale;
  smoothing: number;
};

type FrequencyBand = {
  endHz: number;
  startHz: number;
};

export const createFrequencyBandsController = (): LightController => {
  let field: LightField | undefined;
  let previousIntensities = new Map<string, number>();
  let signature = "";

  return {
    id: "frequency-bands",
    label: "Frequency Bands",

    initialise: (context: ControllerContext): void => {
      field = context.field;
      previousIntensities = initialiseIntensities(context.field);
      signature = fieldSignature(context.field);
    },

    update: (input: ControllerInput): ControllerFrame => {
      if (!field) {
        throw new Error(
          "createFrequencyBandsController result must be initialised before update",
        );
      }

      const nextSignature = fieldSignature(field);

      if (nextSignature !== signature) {
        previousIntensities = initialiseIntensities(field);
        signature = nextSignature;
      }

      const params = readFrequencyBandParams(input.params);
      const spectrum = input.signals.audioSpectrum;
      const bands = createFrequencyBands(field.nodes.length, params);
      const nextIntensities = new Map<string, number>();

      const nodes = field.nodes.map((node) => {
        const band = bands[node.index] ?? {
          startHz: params.minFrequencyHz,
          endHz: params.maxFrequencyHz,
        };
        const rawIntensity = spectrum
          ? averageBandAmplitude(spectrum.amplitudes, spectrum.binWidthHz, band)
          : 0;
        const intensity = applyAmplitudeControls(
          rawIntensity,
          previousIntensities.get(node.id) ?? 0,
          params,
        );
        const value =
          field.nodes.length <= 1 ? 0 : node.index / (field.nodes.length - 1);

        nextIntensities.set(node.id, intensity);

        return {
          hueBias: 0,
          intensity,
          nodeId: node.id,
          state: intensity,
          value,
        };
      });

      previousIntensities = nextIntensities;

      return { nodes };
    },
  };
};

export const createFrequencyBands = (
  nodeCount: number,
  params: Pick<FrequencyBandParams, "maxFrequencyHz" | "minFrequencyHz" | "scale">,
): FrequencyBand[] => {
  if (nodeCount <= 0) {
    return [];
  }

  const minHz = Math.max(0, params.minFrequencyHz);
  const maxHz = Math.max(minHz, params.maxFrequencyHz);

  if (params.scale === "linear" || minHz <= 0) {
    const spanHz = maxHz - minHz;

    return Array.from({ length: nodeCount }, (_, index) => ({
      startHz: minHz + (spanHz * index) / nodeCount,
      endHz: minHz + (spanHz * (index + 1)) / nodeCount,
    }));
  }

  const minLog = Math.log(minHz);
  const logSpan = Math.log(maxHz) - minLog;

  return Array.from({ length: nodeCount }, (_, index) => ({
    startHz: Math.exp(minLog + (logSpan * index) / nodeCount),
    endHz: Math.exp(minLog + (logSpan * (index + 1)) / nodeCount),
  }));
};

const initialiseIntensities = (field: LightField): Map<string, number> => {
  return new Map(field.nodes.map((node) => [node.id, 0]));
};

const fieldSignature = (field: LightField): string => {
  return field.nodes.map((node) => node.id).join(",");
};

const averageBandAmplitude = (
  amplitudes: readonly number[],
  binWidthHz: number,
  band: FrequencyBand,
): number => {
  if (amplitudes.length === 0 || binWidthHz <= 0 || band.endHz <= band.startHz) {
    return 0;
  }

  let total = 0;
  let count = 0;

  for (let index = 0; index < amplitudes.length; index += 1) {
    const binCentreHz = (index + 0.5) * binWidthHz;

    if (binCentreHz >= band.startHz && binCentreHz < band.endHz) {
      total += clamp01(amplitudes[index] ?? 0);
      count += 1;
    }
  }

  return count === 0 ? 0 : total / count;
};

const applyAmplitudeControls = (
  rawIntensity: number,
  previousIntensity: number,
  params: FrequencyBandParams,
): number => {
  const floored =
    params.floor >= 1
      ? 0
      : clamp01((clamp01(rawIntensity) - params.floor) / (1 - params.floor));
  const gained = clamp01(floored * params.gain);

  return previousIntensity * params.smoothing + gained * (1 - params.smoothing);
};

const readFrequencyBandParams = (
  params: Record<string, unknown>,
): FrequencyBandParams => {
  const minFrequencyHz = Math.max(
    0,
    readNumber(params.minFrequencyHz, 60),
  );
  const maxFrequencyHz = Math.max(
    minFrequencyHz + 1,
    readNumber(params.maxFrequencyHz, 12_000),
  );

  return {
    floor: clamp01(readNumber(params.frequencyFloor, 0.02)),
    gain: Math.max(0, readNumber(params.frequencyGain, 1.5)),
    maxFrequencyHz,
    minFrequencyHz,
    scale: readFrequencyScale(params.frequencyScale),
    smoothing: clamp01(readNumber(params.frequencySmoothing, 0.35)),
  };
};

const readFrequencyScale = (value: unknown): FrequencyScale => {
  return value === "linear" || value === "log" ? value : "log";
};

const readNumber = (value: unknown, fallback: number): number => {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
};

const clamp01 = (value: number): number => {
  return Math.max(0, Math.min(1, value));
};

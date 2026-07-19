export type Vec3 = {
  x: number;
  y: number;
  z: number;
};

export type TopologyConfig =
  | {
      kind: "line1d";
      length: number;
      physicalDisplay?: "verticalFibres";
    }
  | {
      kind: "matrix3d";
      width: number;
      height: number;
      depth: number;
    };

export type BoundaryMode = "clamp" | "wrap" | "mirror" | "dead-edge";

export type NeighbourMode =
  | "line-left-right"
  | "line-radius-n"
  | "cube-6"
  | "cube-18"
  | "cube-26"
  | "custom";

export type NeighbourConfig = {
  mode: NeighbourMode;
  boundary: BoundaryMode;
  radius?: number;
  custom?: Record<string, string[]>;
};

export type LightNode = {
  id: string;
  index: number;
  position: Vec3;
};

export type LightField = {
  topology: TopologyConfig;
  nodes: LightNode[];
  nodeById: Map<string, LightNode>;
  idByPosition: Map<string, string>;
};

export type HslColor = {
  h: number;
  s: number;
  l: number;
};

export type RgbColor = {
  r: number;
  g: number;
  b: number;
};

export type ThemeConfig =
  | {
      id: string;
      label?: string;
      mode: "hsl-gradient";
      maxLuminance: number;
      gamma: number;
      params: {
        baseHue: number;
        hueRange: number;
        saturation?: number;
        lightness?: number;
      };
    }
  | {
      id: string;
      label?: string;
      mode: "palette";
      maxLuminance: number;
      gamma: number;
      params: {
        colors: HslColor[];
      };
    }
  | {
      id: string;
      label?: string;
      mode: "monochrome";
      maxLuminance: number;
      gamma: number;
      params: {
        hue: number;
        saturation?: number;
      };
    }
  | {
      id: string;
      label?: string;
      mode: "controller-direct";
      maxLuminance: number;
      gamma: number;
      params?: Record<string, never>;
    };

export type RenderConfig = {
  theme: ThemeConfig;
  brightnessScale?: number;
};

export type RenderedNode = {
  nodeId: string;
  rgb: RgbColor;
};

export type RgbFrame = {
  nodes: RenderedNode[];
};

export type SignalSnapshot = {
  audioSpectrum?: {
    amplitudes: readonly number[];
    binWidthHz: number;
  };
  time?: {
    timeMs: number;
    frameNumber: number;
  };
  mock?: {
    value: number;
    low?: number;
    mid?: number;
    high?: number;
  };
  homeAssistant?: {
    power?: boolean;
    brightnessScale?: number;
    theme?: string;
    preset?: string;
  };
  manual?: Record<string, number | boolean | string>;
};

export type ControllerContext = {
  field: LightField;
  getNeighbours: (nodeId: string) => LightNode[];
  seed: number;
};

export type ControllerInput = {
  timeMs: number;
  deltaMs: number;
  frameNumber: number;
  previousFrame?: ControllerFrame;
  signals: SignalSnapshot;
  params: Record<string, unknown>;
};

export type ControllerFrame = {
  events?: ControllerEvent[];
  nodes: ControllerNodeOutput[];
};

export type ControllerEvent =
  | {
      kind: "spark-trigger";
      nodeId: string;
    }
  | {
      hsl: HslColor;
      kind: "spark-trigger-mutation";
      nodeId: string;
    }
  | {
      kind: "spark-complete";
      nodeId: string;
    }
  | {
      hsl: HslColor;
      kind: "base-mutation";
    };

export type ControllerNodeOutput = {
  nodeId: string;
  state?: number;
  intensity?: number;
  hueBias?: number;
  value?: number;
  hsl?: HslColor;
  rgb?: RgbColor;
};

export type LightController = {
  id: string;
  label: string;
  initialise: (context: ControllerContext) => void;
  update: (input: ControllerInput) => ControllerFrame;
};

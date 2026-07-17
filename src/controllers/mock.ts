import type {
  ControllerContext,
  ControllerFrame,
  ControllerInput,
  LightController,
  LightField,
  LightNode,
} from "../core/types.ts";

type MockBehaviour = "static-gradient" | "pulse" | "chase-wave";

export const createMockController = (): LightController => {
  let field: LightField | undefined;

  return {
    id: "mock",
    label: "Mock Controller",

    initialise: (context: ControllerContext): void => {
      field = context.field;
    },

    update: (input: ControllerInput): ControllerFrame => {
      if (!field) {
        throw new Error("createMockController result must be initialised before update");
      }

      const currentField = field;
      const behaviour = readBehaviour(input.params.behaviour);
      const speed = readNumber(input.params.speed, 1);
      const intensity = readNumber(input.params.intensity, 1);

      return {
        nodes: currentField.nodes.map((node) => ({
          nodeId: node.id,
          value: valueFor(node, currentField, behaviour, input.timeMs, speed),
          intensity,
        })),
      };
    },
  };
};

const valueFor = (
  node: LightNode,
  field: LightField,
  behaviour: MockBehaviour,
  timeMs: number,
  speed: number,
): number => {
  const positionRatio =
    field.nodes.length <= 1 ? 0 : node.index / (field.nodes.length - 1);

  if (behaviour === "static-gradient") {
    return positionRatio;
  }

  const phase = (timeMs / 1000) * speed;

  if (behaviour === "pulse") {
    return wave(phase);
  }

  return wave(positionRatio - phase);
};

const wave = (phase: number): number => {
  return (Math.sin(phase * Math.PI * 2) + 1) / 2;
};

const readBehaviour = (value: unknown): MockBehaviour => {
  if (
    value === "static-gradient" ||
    value === "pulse" ||
    value === "chase-wave"
  ) {
    return value;
  }

  return "chase-wave";
};

const readNumber = (value: unknown, fallback: number): number => {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
};

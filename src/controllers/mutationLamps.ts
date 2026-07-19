import type {
  ControllerContext,
  ControllerEvent,
  ControllerFrame,
  ControllerInput,
  HslColor,
  LightController,
  LightField,
  LightNode,
} from "../core/types.ts";

type SparkHueMode = "global" | "bounded-drift";
type LampPhase = "low" | "rising" | "high" | "decaying";

type LampState = {
  decayDelayTicksRemaining: number;
  energy: number;
  colour: HslColor;
  mutated: boolean;
  phase: LampPhase;
  riseColour: HslColor;
  returnColour: HslColor;
};

type SparkEvent = {
  baseMutationColour: HslColor | undefined;
  frontierNodeId: string;
  colour: HslColor;
  mutated: boolean;
  returnColour: HslColor;
  visitedNodeIds: Set<string>;
};

type MutationParams = {
  baseColourMutationRate: number;
  baseHue: number;
  decayDelayTicks: number;
  highToLowDecayRate: number;
  lowIntensity: number;
  lowToHighRate: number;
  seed: number;
  sparkChance: number;
  sparkHueMode: SparkHueMode;
  sparkMutationRate: number;
  sparkPropagationRate: number;
  whiteMutationRate: number;
};

type PendingIgnition = {
  colour: HslColor;
  mutated: boolean;
  riseColour: HslColor;
  returnColour: HslColor;
};

const mutationDriftDegrees = 42;

export const createMutationLampsController = (): LightController => {
  let field: LightField | undefined;
  let getNeighbours: ((nodeId: string) => LightNode[]) | undefined;
  let states = new Map<string, LampState>();
  let random = mulberry32(1);
  let baseColour = whiteHsl();
  let configuredBaseHue = 205;
  let activeEvent: SparkEvent | undefined;
  let signature = "";

  return {
    id: "mutation-lamps",
    label: "Resonating Lamps",

    initialise: (context: ControllerContext): void => {
      field = context.field;
      getNeighbours = context.getNeighbours;
      states = new Map();
      random = mulberry32(context.seed);
      baseColour = whiteHsl();
      configuredBaseHue = 205;
      activeEvent = undefined;
      signature = "";
    },

    update: (input: ControllerInput): ControllerFrame => {
      if (!field || !getNeighbours) {
        throw new Error(
          "createMutationLampsController result must be initialised before update",
        );
      }

      const params = readMutationParams(input.params);
      const nextSignature = `${params.seed}:${field.nodes.map((node) => node.id).join(",")}`;

      if (states.size !== field.nodes.length || signature !== nextSignature) {
        random = mulberry32(params.seed);
        baseColour = whiteHsl();
        configuredBaseHue = normaliseHue(params.baseHue);
        states = initialiseStates(field.nodes, baseColour);
        activeEvent = undefined;
        signature = nextSignature;
      }

      if (normaliseHue(params.baseHue) !== configuredBaseHue) {
        configuredBaseHue = normaliseHue(params.baseHue);
        baseColour = hslFromHue(configuredBaseHue);
        states = retargetLowStates(states, baseColour);
      }

      const currentStates = cloneStates(states);
      const nextStates = evolveStates(currentStates, params, baseColour);
      const events: ControllerEvent[] = [];
      let startedEventNodeId: string | undefined;
      let targetNodeIds: string[] = [];

      if (!activeEvent) {
        activeEvent = maybeStartEvent(
          field,
          currentStates,
          baseColour,
          params,
          random,
        );
        startedEventNodeId = activeEvent?.frontierNodeId;
        targetNodeIds = activeEvent ? [activeEvent.frontierNodeId] : [];
      } else {
        const advance = advanceEventByRate(
          activeEvent,
          field,
          getNeighbours,
          currentStates,
          params.sparkPropagationRate,
          random,
        );
        activeEvent = advance.event;
        targetNodeIds = advance.targetNodeIds;
      }

      if (activeEvent) {
        for (const targetNodeId of targetNodeIds) {
          const targetState = currentStates.get(targetNodeId);

          if (targetState?.phase !== "low") {
            continue;
          }

          const ignition = createIgnition(
            {
              colour: activeEvent.colour,
              mutated: activeEvent.mutated,
              riseColour: colourForFrame(targetState, baseColour),
              returnColour: activeEvent.returnColour,
            },
          );

          activeEvent.colour = ignition.colour;
          activeEvent.mutated = ignition.mutated;

          if (targetNodeId === startedEventNodeId) {
            if (ignition.mutated) {
              events.push({
                hsl: ignition.colour,
                kind: "spark-trigger-mutation",
                nodeId: targetNodeId,
              });
            } else {
              events.push({
                kind: "spark-trigger",
                nodeId: targetNodeId,
              });
            }
          }

          igniteNode(nextStates, targetNodeId, ignition, params);
        }

        if (activeEvent.visitedNodeIds.size >= field.nodes.length) {
          events.push({
            kind: "spark-complete",
            nodeId: activeEvent.frontierNodeId,
          });

          if (activeEvent.baseMutationColour) {
            baseColour = activeEvent.baseMutationColour;
            events.push({
              hsl: baseColour,
              kind: "base-mutation",
            });
          }

          activeEvent = undefined;
        }
      }

      states = nextStates;

      return {
        ...frameFromStates(field, states, baseColour, params.lowIntensity),
        events,
      };
    },
  };
};

const readMutationParams = (params: Record<string, unknown>): MutationParams => {
  return {
    baseColourMutationRate: clamp01(readNumber(params.baseColourMutationRate, 0.02)),
    baseHue: readNumber(params.baseHue, 205),
    decayDelayTicks: readNonNegativeInteger(params.decayDelayTicks, 0),
    highToLowDecayRate: clamp01(readNumber(params.highToLowDecayRate, 0.01)),
    lowIntensity: clamp01(readNumber(params.lowIntensity, 0.12)),
    lowToHighRate: clamp01(readNumber(params.lowToHighRate, 0.7)),
    seed: readInteger(params.seed, 1),
    sparkChance: clamp01(readNumber(params.sparkChance, 0.004)),
    sparkHueMode: readSparkHueMode(params.sparkHueMode),
    sparkMutationRate: clamp01(readNumber(params.sparkMutationRate, 0.08)),
    sparkPropagationRate: readNonNegativeNumber(params.sparkPropagationRate, 0.5),
    whiteMutationRate: clamp01(readNumber(params.whiteMutationRate, 0.1)),
  };
};

const initialiseStates = (
  nodes: LightNode[],
  initialBaseColour: HslColor,
): Map<string, LampState> => {
  return new Map(nodes.map((node) => [node.id, lowState(initialBaseColour)]));
};

const cloneStates = (states: Map<string, LampState>): Map<string, LampState> => {
  return new Map(
    Array.from(states.entries()).map(([nodeId, state]) => [
      nodeId,
      {
        ...state,
        colour: normaliseHsl(state.colour),
        riseColour: normaliseHsl(state.riseColour),
        returnColour: normaliseHsl(state.returnColour),
      },
    ]),
  );
};

const retargetLowStates = (
  states: Map<string, LampState>,
  currentBaseColour: HslColor,
): Map<string, LampState> => {
  return new Map(
    Array.from(states.entries()).map(([nodeId, state]) => [
      nodeId,
      state.phase === "low" ? lowState(currentBaseColour) : state,
    ]),
  );
};

const evolveStates = (
  currentStates: Map<string, LampState>,
  params: MutationParams,
  currentBaseColour: HslColor,
): Map<string, LampState> => {
  return new Map(
    Array.from(currentStates.entries()).map(([nodeId, state]) => [
      nodeId,
      evolveState(state, params, currentBaseColour),
    ]),
  );
};

const evolveState = (
  state: LampState,
  params: MutationParams,
  currentBaseColour: HslColor,
): LampState => {
  if (state.phase === "low") {
    return state;
  }

  if (state.phase === "rising") {
    const energy = clamp01(state.energy + params.lowToHighRate);
    return {
      ...state,
      decayDelayTicksRemaining:
        energy >= 1 ? params.decayDelayTicks : state.decayDelayTicksRemaining,
      energy,
      phase: energy >= 1 ? "high" : "rising",
    };
  }

  if (state.phase === "high") {
    if (state.decayDelayTicksRemaining > 0) {
      return {
        ...state,
        decayDelayTicksRemaining: state.decayDelayTicksRemaining - 1,
        energy: 1,
        phase: "high",
      };
    }

    const energy = clamp01(1 - params.highToLowDecayRate);

    if (energy <= 0) {
      return lowState(state.returnColour);
    }

    return {
      ...state,
      energy,
      phase: "decaying",
    };
  }

  const energy = clamp01(state.energy - params.highToLowDecayRate);

  if (energy <= 0) {
    return lowState(state.returnColour);
  }

  return {
    ...state,
    energy,
    phase: "decaying",
  };
};

const maybeStartEvent = (
  field: LightField,
  currentStates: Map<string, LampState>,
  currentBaseColour: HslColor,
  params: MutationParams,
  random: () => number,
): SparkEvent | undefined => {
  if (random() >= params.sparkChance) {
    return undefined;
  }

  const validNodes = field.nodes.filter((node) => {
    const state = currentStates.get(node.id);
    return state?.phase === "low";
  });

  const node = randomItem(validNodes, random);

  if (!node) {
    return undefined;
  }

  const didMutate = random() < params.sparkMutationRate;
  const colour = didMutate
    ? mutateColour(currentBaseColour, params, random)
    : normaliseHsl(currentBaseColour);
  const baseMutationColour =
    didMutate && random() < params.baseColourMutationRate
      ? normaliseHsl(colour)
      : undefined;

  return {
    baseMutationColour,
    frontierNodeId: node.id,
    colour,
    mutated: didMutate,
    returnColour: baseMutationColour ?? normaliseHsl(currentBaseColour),
    visitedNodeIds: new Set([node.id]),
  };
};

const advanceEvent = (
  event: SparkEvent,
  field: LightField,
  getNeighbours: (nodeId: string) => LightNode[],
  currentStates: Map<string, LampState>,
  random: () => number,
): {
  event: SparkEvent;
  targetNodeId: string | undefined;
} => {
  const nextNode =
    randomItem(
      getNeighbours(event.frontierNodeId).filter((node) =>
        isValidEventTarget(node.id, event, currentStates),
      ),
      random,
    ) ??
    randomItem(
      field.nodes.filter((node) =>
        isValidEventTarget(node.id, event, currentStates),
      ),
      random,
    );

  if (!nextNode) {
    return { event, targetNodeId: undefined };
  }

  event.frontierNodeId = nextNode.id;
  event.visitedNodeIds.add(nextNode.id);

  return { event, targetNodeId: nextNode.id };
};

const advanceEventByRate = (
  event: SparkEvent,
  field: LightField,
  getNeighbours: (nodeId: string) => LightNode[],
  currentStates: Map<string, LampState>,
  spreadRate: number,
  random: () => number,
): {
  event: SparkEvent | undefined;
  targetNodeIds: string[];
} => {
  let activeEvent: SparkEvent | undefined = event;
  const targetNodeIds: string[] = [];
  const guaranteedSteps = Math.floor(spreadRate);
  const shouldTakeFractionalStep = random() < spreadRate - guaranteedSteps;
  const stepCount = guaranteedSteps + (shouldTakeFractionalStep ? 1 : 0);

  for (let step = 0; step < stepCount; step += 1) {
    if (!activeEvent) {
      return { event: undefined, targetNodeIds };
    }

    const advance = advanceEvent(
      activeEvent,
      field,
      getNeighbours,
      currentStates,
      random,
    );

    activeEvent = advance.event;

    if (advance.targetNodeId) {
      targetNodeIds.push(advance.targetNodeId);
    }
  }

  return { event: activeEvent, targetNodeIds };
};

const isValidEventTarget = (
  nodeId: string,
  event: SparkEvent,
  currentStates: Map<string, LampState>,
): boolean => {
  const state = currentStates.get(nodeId);
  return !event.visitedNodeIds.has(nodeId) && state?.phase === "low";
};

const createIgnition = (
  source: PendingIgnition,
): PendingIgnition => {
  return {
    colour: normaliseHsl(source.colour),
    mutated: source.mutated,
    riseColour: normaliseHsl(source.riseColour),
    returnColour: normaliseHsl(source.returnColour),
  };
};

const igniteNode = (
  states: Map<string, LampState>,
  nodeId: string,
  ignition: PendingIgnition,
  params: MutationParams,
): void => {
  const energy = clamp01(params.lowToHighRate);

  states.set(nodeId, {
    decayDelayTicksRemaining: energy >= 1 ? params.decayDelayTicks : 0,
    energy,
    colour: ignition.colour,
    mutated: ignition.mutated,
    phase: energy >= 1 ? "high" : "rising",
    riseColour: ignition.riseColour,
    returnColour: ignition.returnColour,
  });
};

const frameFromStates = (
  field: LightField,
  states: Map<string, LampState>,
  currentBaseColour: HslColor,
  lowIntensity: number,
): ControllerFrame => {
  return {
    nodes: field.nodes.map((node) => {
      const state = states.get(node.id) ?? lowState(currentBaseColour);
      const energy = state.phase === "low" ? 0 : state.energy;
      const intensity =
        state.phase === "low"
          ? lowIntensity
          : lowIntensity + (1 - lowIntensity) * energy;
      const hsl = colourForFrame(state, currentBaseColour);

      return {
        nodeId: node.id,
        state: phaseValue(state.phase),
        value: energy,
        intensity,
        hsl,
      };
    }),
  };
};

const phaseValue = (phase: LampPhase): number => {
  if (phase === "rising") {
    return 1;
  }

  if (phase === "high") {
    return 2;
  }

  if (phase === "decaying") {
    return 3;
  }

  return 0;
};

const lowState = (currentBaseColour: HslColor): LampState => {
  return {
    decayDelayTicksRemaining: 0,
    energy: 0,
    colour: normaliseHsl(currentBaseColour),
    mutated: false,
    phase: "low",
    riseColour: normaliseHsl(currentBaseColour),
    returnColour: normaliseHsl(currentBaseColour),
  };
};

const hslFromHue = (hue: number): HslColor => {
  return {
    h: normaliseHue(hue),
    s: 0.92,
    l: 0.56,
  };
};

const whiteHsl = (): HslColor => {
  return {
    h: 0,
    s: 0,
    l: 1,
  };
};

const colourForFrame = (
  state: LampState,
  currentBaseColour: HslColor,
): HslColor => {
  if (state.phase === "low") {
    return normaliseHsl(state.returnColour);
  }

  if (state.phase === "decaying") {
    return interpolateColour(state.returnColour, state.colour, state.energy);
  }

  if (state.phase === "rising") {
    return interpolateColour(state.riseColour, state.colour, state.energy);
  }

  return normaliseHsl(state.colour);
};

const interpolateColour = (
  startColour: HslColor,
  endColour: HslColor,
  amount: number,
): HslColor => {
  const clampedAmount = clamp01(amount);

  return {
    h: interpolateHue(startColour.h, endColour.h, clampedAmount),
    s: startColour.s + (endColour.s - startColour.s) * clampedAmount,
    l: startColour.l + (endColour.l - startColour.l) * clampedAmount,
  };
};

const interpolateHue = (
  startHue: number,
  endHue: number,
  amount: number,
): number => {
  const start = normaliseHue(startHue);
  const end = normaliseHue(endHue);
  const delta = ((((end - start) % 360) + 540) % 360) - 180;

  return normaliseHue(start + delta * clamp01(amount));
};

const mutateHue = (
  sourceHue: number,
  mode: SparkHueMode,
  random: () => number,
): number => {
  if (mode === "global") {
    return normaliseHue(random() * 360);
  }

  return normaliseHue(sourceHue + (random() * 2 - 1) * mutationDriftDegrees);
};

const mutateColour = (
  sourceColour: HslColor,
  params: MutationParams,
  random: () => number,
): HslColor => {
  if (random() < params.whiteMutationRate) {
    return whiteHsl();
  }

  return hslFromHue(mutateHue(sourceColour.h, params.sparkHueMode, random));
};

const randomItem = <Item>(
  items: Item[],
  random: () => number,
): Item | undefined => {
  return items[Math.floor(random() * items.length)];
};

const readSparkHueMode = (value: unknown): SparkHueMode => {
  return value === "global" || value === "bounded-drift"
    ? value
    : "global";
};

const readInteger = (value: unknown, fallback: number): number => {
  return typeof value === "number" && Number.isInteger(value) ? value : fallback;
};

const readNumber = (value: unknown, fallback: number): number => {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
};

const readNonNegativeNumber = (value: unknown, fallback: number): number => {
  return Math.max(0, readNumber(value, fallback));
};

const readNonNegativeInteger = (value: unknown, fallback: number): number => {
  return Math.max(0, Math.floor(readNumber(value, fallback)));
};

const clamp01 = (value: number): number => {
  return Math.max(0, Math.min(1, value));
};

const normaliseHsl = (colour: HslColor): HslColor => {
  return {
    h: normaliseHue(colour.h),
    s: clamp01(colour.s),
    l: clamp01(colour.l),
  };
};

const normaliseHue = (hue: number): number => {
  return ((hue % 360) + 360) % 360;
};

const mulberry32 = (seed: number): (() => number) => {
  let state = seed >>> 0;

  return () => {
    state += 0x6d2b79f5;
    let result = Math.imul(state ^ (state >>> 15), 1 | state);
    result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
};

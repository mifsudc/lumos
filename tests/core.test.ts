import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createFrequencyBands,
  createFrequencyBandsController,
  createLightField,
  createMutationLampsController,
  createMockController,
  getNeighbours,
  type ControllerContext,
  type NeighbourConfig,
} from "../src/index.ts";

describe("topology", () => {
  it("creates a 1D line field", () => {
    const field = createLightField({ kind: "line1d", length: 5 });

    assert.equal(field.nodes.length, 5);
    assert.deepEqual(field.nodes.map((node) => node.position.x), [0, 1, 2, 3, 4]);
    assert.equal(field.nodes[0]!.id, "node-0");
    assert.equal(field.nodes[4]!.id, "node-4");
  });

  it("creates a dimension-driven 4x4x4 cube", () => {
    const field = createLightField({
      kind: "matrix3d",
      width: 4,
      height: 4,
      depth: 4,
    });

    assert.equal(field.nodes.length, 64);
    assert.deepEqual(field.nodes[0]!.position, { x: 0, y: 0, z: 0 });
    assert.deepEqual(field.nodes[63]!.position, { x: 3, y: 3, z: 3 });
  });
});

describe("neighbours", () => {
  it("finds wrapped left and right neighbours in a 1D line", () => {
    const field = createLightField({ kind: "line1d", length: 5 });
    const config: NeighbourConfig = {
      mode: "line-left-right",
      boundary: "wrap",
    };

    assert.deepEqual(
      getNeighbours(field, "node-0", config).map((node) => node.id),
      ["node-4", "node-1"],
    );
    assert.deepEqual(
      getNeighbours(field, "node-2", config).map((node) => node.id),
      ["node-1", "node-3"],
    );
  });

  it("treats line dead edges as missing neighbours", () => {
    const field = createLightField({ kind: "line1d", length: 5 });
    const config: NeighbourConfig = {
      mode: "line-left-right",
      boundary: "dead-edge",
    };

    assert.deepEqual(
      getNeighbours(field, "node-0", config).map((node) => node.id),
      ["node-1"],
    );
  });

  it("clamps line neighbours to the nearest edge", () => {
    const field = createLightField({ kind: "line1d", length: 5 });

    assert.deepEqual(
      getNeighbours(field, "node-0", {
        mode: "line-left-right",
        boundary: "clamp",
      }).map((node) => node.id),
      ["node-0", "node-1"],
    );
  });

  it("mirrors line neighbours back into the field", () => {
    const field = createLightField({ kind: "line1d", length: 5 });

    assert.deepEqual(
      getNeighbours(field, "node-0", {
        mode: "line-radius-n",
        radius: 2,
        boundary: "mirror",
      }).map((node) => node.id),
      ["node-2", "node-1"],
    );
  });

  it("finds cube-6 neighbours with dead edges", () => {
    const field = createLightField({
      kind: "matrix3d",
      width: 4,
      height: 4,
      depth: 4,
    });
    const config: NeighbourConfig = { mode: "cube-6", boundary: "dead-edge" };

    assert.equal(getNeighbours(field, "node-0", config).length, 3);
    assert.equal(getNeighbours(field, "node-21", config).length, 6);
  });

  it("finds all surrounding cube-26 neighbours for an internal node", () => {
    const field = createLightField({
      kind: "matrix3d",
      width: 4,
      height: 4,
      depth: 4,
    });

    assert.equal(
      getNeighbours(field, "node-21", {
        mode: "cube-26",
        boundary: "dead-edge",
      }).length,
      26,
    );
  });
});

describe("mock controller", () => {
  it("produces a deterministic semantic frame", () => {
    const field = createLightField({ kind: "line1d", length: 3 });
    const controller = createMockController();
    const context: ControllerContext = {
      field,
      getNeighbours: (nodeId) =>
        getNeighbours(field, nodeId, {
          mode: "line-left-right",
          boundary: "wrap",
        }),
      seed: 1,
    };

    controller.initialise(context);

    const frame = controller.update({
      timeMs: 0,
      deltaMs: 16,
      frameNumber: 0,
      signals: {},
      params: {
        behaviour: "static-gradient",
        intensity: 0.75,
      },
    });

    assert.deepEqual(frame.nodes, [
      { nodeId: "node-0", value: 0, intensity: 0.75 },
      { nodeId: "node-1", value: 0.5, intensity: 0.75 },
      { nodeId: "node-2", value: 1, intensity: 0.75 },
    ]);
  });
});

describe("frequency bands controller", () => {
  it("splits linear frequency ranges into equal-width bands", () => {
    assert.deepEqual(
      createFrequencyBands(4, {
        minFrequencyHz: 100,
        maxFrequencyHz: 500,
        scale: "linear",
      }),
      [
        { startHz: 100, endHz: 200 },
        { startHz: 200, endHz: 300 },
        { startHz: 300, endHz: 400 },
        { startHz: 400, endHz: 500 },
      ],
    );
  });

  it("splits log frequency ranges into multiplicative bands", () => {
    const bands = createFrequencyBands(2, {
      minFrequencyHz: 100,
      maxFrequencyHz: 10_000,
      scale: "log",
    });

    assert.equal(Math.round(bands[0]?.startHz ?? 0), 100);
    assert.equal(Math.round(bands[0]?.endHz ?? 0), 1_000);
    assert.equal(Math.round(bands[1]?.startHz ?? 0), 1_000);
    assert.equal(Math.round(bands[1]?.endHz ?? 0), 10_000);
  });

  it("maps averaged band amplitudes onto node intensity", () => {
    const field = createLightField({ kind: "line1d", length: 2 });
    const controller = createFrequencyBandsController();

    controller.initialise({
      field,
      getNeighbours: () => [],
      seed: 1,
    });

    const frame = controller.update({
      timeMs: 0,
      deltaMs: 16,
      frameNumber: 0,
      signals: {
        audioSpectrum: {
          amplitudes: [0.2, 0.4, 0.6, 0.8],
          binWidthHz: 100,
        },
      },
      params: {
        frequencyFloor: 0,
        frequencyGain: 1,
        frequencyScale: "linear",
        frequencySmoothing: 0,
        minFrequencyHz: 0,
        maxFrequencyHz: 400,
      },
    });

    assert.deepEqual(frame.nodes, [
      {
        hueBias: 0,
        intensity: 0.30000000000000004,
        nodeId: "node-0",
        state: 0.30000000000000004,
        value: 0,
      },
      {
        hueBias: 0,
        intensity: 0.7,
        nodeId: "node-1",
        state: 0.7,
        value: 1,
      },
    ]);
  });

  it("renders silence when no audio spectrum is present", () => {
    const field = createLightField({ kind: "line1d", length: 2 });
    const controller = createFrequencyBandsController();

    controller.initialise({
      field,
      getNeighbours: () => [],
      seed: 1,
    });

    const frame = controller.update({
      timeMs: 0,
      deltaMs: 16,
      frameNumber: 0,
      signals: {},
      params: {
        frequencySmoothing: 0,
      },
    });

    assert.deepEqual(
      frame.nodes.map((node) => node.intensity),
      [0, 0],
    );
  });
});

describe("mutation lamps controller", () => {
  it("renders every node in the low base-colour state", () => {
    const field = createLightField({ kind: "line1d", length: 4 });
    const controller = createMutationLampsController();

    controller.initialise({
      field,
      getNeighbours: (nodeId) =>
        getNeighbours(field, nodeId, {
          mode: "line-left-right",
          boundary: "wrap",
        }),
      seed: 1,
    });

    const frame = controller.update({
      timeMs: 0,
      deltaMs: 16,
      frameNumber: 0,
      signals: {},
      params: {
        baseHue: 120,
        lowIntensity: 0.2,
        sparkChance: 0,
      },
    });

    assert.deepEqual(
      frame.nodes.map((node) => ({
        nodeId: node.nodeId,
        state: node.state,
        value: node.value,
        intensity: node.intensity,
        hsl: node.hsl,
      })),
      [
        {
          nodeId: "node-0",
          state: 0,
          value: 0,
          intensity: 0.2,
          hsl: { h: 0, s: 0, l: 1 },
        },
        {
          nodeId: "node-1",
          state: 0,
          value: 0,
          intensity: 0.2,
          hsl: { h: 0, s: 0, l: 1 },
        },
        {
          nodeId: "node-2",
          state: 0,
          value: 0,
          intensity: 0.2,
          hsl: { h: 0, s: 0, l: 1 },
        },
        {
          nodeId: "node-3",
          state: 0,
          value: 0,
          intensity: 0.2,
          hsl: { h: 0, s: 0, l: 1 },
        },
      ],
    );

    const changedBaseFrame = controller.update({
      timeMs: 16,
      deltaMs: 16,
      frameNumber: 1,
      signals: {},
      params: {
        baseHue: 180,
        lowIntensity: 0.2,
        sparkChance: 0,
      },
    });

    assert.equal(changedBaseFrame.nodes[0]?.hsl?.h, 180);
  });

  it("creates deterministic spontaneous sparks", () => {
    const field = createLightField({ kind: "line1d", length: 3 });
    const createStates = () => {
      const controller = createMutationLampsController();

      controller.initialise({
        field,
        getNeighbours: (nodeId) =>
          getNeighbours(field, nodeId, {
            mode: "line-left-right",
            boundary: "wrap",
          }),
        seed: 1,
      });

      const frame = controller.update({
        timeMs: 0,
        deltaMs: 16,
        frameNumber: 0,
        signals: {},
        params: {
          baseHue: 120,
          lowIntensity: 0.1,
          lowToHighRate: 1,
          sparkChance: 1,
          sparkMutationRate: 0,
          sparkPropagationRate: 0,
        },
      });

      assert.deepEqual(frame.events, [{ kind: "spark-trigger", nodeId: "node-0" }]);

      return frame.nodes.map((node) => node.state);
    };

    assert.deepEqual(createStates(), [2, 0, 0]);
    assert.deepEqual(createStates(), [2, 0, 0]);
  });

  it("propagates an active spark to one random low neighbour", () => {
    const field = createLightField({ kind: "line1d", length: 3 });
    const controller = createMutationLampsController();
    const context: ControllerContext = {
      field,
      getNeighbours: (nodeId) =>
        getNeighbours(field, nodeId, {
          mode: "line-left-right",
          boundary: "wrap",
        }),
      seed: 1,
    };

    controller.initialise(context);

    controller.update({
      timeMs: 0,
      deltaMs: 16,
      frameNumber: 0,
      signals: {},
      params: {
        baseHue: 120,
        highToLowDecayRate: 0.1,
        lowToHighRate: 1,
        sparkChance: 1,
        sparkMutationRate: 0,
        sparkPropagationRate: 0,
      },
    });

    const frame = controller.update({
      timeMs: 16,
      deltaMs: 16,
      frameNumber: 1,
      signals: {},
      params: {
        baseHue: 120,
        highToLowDecayRate: 0.1,
        lowToHighRate: 1,
        sparkChance: 0,
        sparkMutationRate: 0,
        sparkPropagationRate: 1,
      },
    });

    const activeNodes = frame.nodes.filter((node) => node.state !== 0);
    const newlyIgnitedNeighbours = frame.nodes.filter((node) => node.state === 2);

    assert.deepEqual(frame.events, []);
    assert.equal(activeNodes.length, 2);
    assert.equal(newlyIgnitedNeighbours.length, 1);
    assert.notEqual(newlyIgnitedNeighbours[0]?.nodeId, "node-0");
  });

  it("allows spread rates above one to advance multiple nodes per update", () => {
    const field = createLightField({ kind: "line1d", length: 4 });
    const controller = createMutationLampsController();

    controller.initialise({
      field,
      getNeighbours: (nodeId) =>
        getNeighbours(field, nodeId, {
          mode: "line-left-right",
          boundary: "dead-edge",
        }),
      seed: 1,
    });

    controller.update({
      timeMs: 0,
      deltaMs: 16,
      frameNumber: 0,
      signals: {},
      params: {
        baseHue: 120,
        highToLowDecayRate: 0,
        lowToHighRate: 1,
        sparkChance: 1,
        sparkMutationRate: 0,
        sparkPropagationRate: 0,
      },
    });

    const frame = controller.update({
      timeMs: 16,
      deltaMs: 16,
      frameNumber: 1,
      signals: {},
      params: {
        baseHue: 120,
        highToLowDecayRate: 0,
        lowToHighRate: 1,
        sparkChance: 0,
        sparkMutationRate: 0,
        sparkPropagationRate: 2,
      },
    });

    assert.equal(frame.nodes.filter((node) => node.state !== 0).length, 3);
  });

  it("restarts the same event from unvisited nodes after a dead end", () => {
    const field = createLightField({ kind: "line1d", length: 4 });
    const controller = createMutationLampsController();
    const neighbourIds: Record<string, string[]> = {
      "node-0": ["node-1"],
      "node-1": [],
      "node-2": ["node-3"],
      "node-3": [],
    };

    controller.initialise({
      field,
      getNeighbours: (nodeId) =>
        (neighbourIds[nodeId] ?? []).flatMap((id) => {
          const node = field.nodeById.get(id);
          return node ? [node] : [];
        }),
      seed: 1,
    });

    const seenNodeIds = new Set<string>();

    for (let frameNumber = 0; frameNumber < 6; frameNumber += 1) {
      const frame = controller.update({
        timeMs: frameNumber * 16,
        deltaMs: 16,
        frameNumber,
        signals: {},
        params: {
          baseHue: 120,
          highToLowDecayRate: 0,
          lowToHighRate: 1,
          sparkChance: frameNumber === 0 ? 1 : 0,
          sparkMutationRate: 0,
          sparkPropagationRate: 1,
        },
      });

      for (const node of frame.nodes) {
        if (node.state !== 0) {
          seenNodeIds.add(node.nodeId);
        }
      }
    }

    assert.deepEqual(
      Array.from(seenNodeIds).sort(),
      ["node-0", "node-1", "node-2", "node-3"],
    );
  });

  it("supports global and bounded-drift spark hue mutation", () => {
    const createHue = (sparkHueMode: "global" | "bounded-drift") => {
      const field = createLightField({ kind: "line1d", length: 1 });
      const controller = createMutationLampsController();

      controller.initialise({
        field,
        getNeighbours: () => [],
        seed: 3,
      });

      const frame = controller.update({
        timeMs: 0,
        deltaMs: 16,
        frameNumber: 0,
        signals: {},
        params: {
          baseHue: 40,
          lowToHighRate: 1,
          sparkChance: 1,
          sparkHueMode,
          sparkMutationRate: 1,
          sparkPropagationRate: 0,
          whiteMutationRate: 0,
        },
      });

      assert.equal(frame.events?.[0]?.kind, "spark-trigger-mutation");

      return frame.nodes[0]?.hsl?.h;
    };

    const globalHue = createHue("global");
    const driftHue = createHue("bounded-drift");

    assert.equal(typeof globalHue, "number");
    assert.equal(typeof driftHue, "number");
    assert.notEqual(globalHue, 40);
    assert.ok(circularHueDistance(driftHue ?? 40, 40) <= 42);
  });

  it("can roll white as a special-case spark mutation", () => {
    const field = createLightField({ kind: "line1d", length: 1 });
    const controller = createMutationLampsController();

    controller.initialise({
      field,
      getNeighbours: () => [],
      seed: 3,
    });

    const frame = controller.update({
      timeMs: 0,
      deltaMs: 16,
      frameNumber: 0,
      signals: {},
      params: {
        baseColourMutationRate: 0,
        lowToHighRate: 1,
        sparkChance: 1,
        sparkMutationRate: 1,
        sparkPropagationRate: 0,
        whiteMutationRate: 1,
      },
    });

    assert.deepEqual(frame.nodes[0]?.hsl, { h: 0, s: 0, l: 1 });
    assert.deepEqual(frame.events, [
      {
        hsl: { h: 0, s: 0, l: 1 },
        kind: "spark-trigger-mutation",
        nodeId: "node-0",
      },
      {
        kind: "spark-complete",
        nodeId: "node-0",
      },
    ]);
  });

  it("blends rising mutated spark colour toward the target colour", () => {
    const field = createLightField({ kind: "line1d", length: 1 });
    const controller = createMutationLampsController();

    controller.initialise({
      field,
      getNeighbours: () => [],
      seed: 3,
    });

    const frame = controller.update({
      timeMs: 0,
      deltaMs: 16,
      frameNumber: 0,
      signals: {},
      params: {
        baseColourMutationRate: 0,
        lowToHighRate: 0.5,
        sparkChance: 1,
        sparkHueMode: "global",
        sparkMutationRate: 1,
        sparkPropagationRate: 0,
        whiteMutationRate: 0,
      },
    });
    const targetColour = frame.events?.[0]?.kind === "spark-trigger-mutation"
      ? frame.events[0].hsl
      : undefined;
    const nodeColour = frame.nodes[0]?.hsl;

    assert.equal(frame.nodes[0]?.state, 1);
    assert.equal(frame.nodes[0]?.value, 0.5);
    assert.ok(targetColour);
    assert.ok(nodeColour);
    assert.notDeepEqual(nodeColour, targetColour);
    assert.ok(nodeColour.s > 0);
    assert.ok(nodeColour.s < targetColour.s);
    assert.ok(nodeColour.l < 1);
    assert.ok(nodeColour.l > targetColour.l);
  });

  it("holds high nodes before beginning decay", () => {
    const field = createLightField({ kind: "line1d", length: 1 });
    const controller = createMutationLampsController();

    controller.initialise({
      field,
      getNeighbours: () => [],
      seed: 1,
    });

    const update = (frameNumber: number, sparkChance: number) =>
      controller.update({
        timeMs: frameNumber * 16,
        deltaMs: 16,
        frameNumber,
        signals: {},
        params: {
          baseColourMutationRate: 0,
          decayDelayTicks: 2,
          highToLowDecayRate: 0.5,
          lowIntensity: 0.25,
          lowToHighRate: 1,
          sparkChance,
          sparkMutationRate: 0,
          sparkPropagationRate: 0,
        },
      });

    const sparkFrame = update(0, 1);
    const firstHeldFrame = update(1, 0);
    const secondHeldFrame = update(2, 0);
    const decayingFrame = update(3, 0);

    assert.deepEqual(
      [
        sparkFrame.nodes[0]?.state,
        firstHeldFrame.nodes[0]?.state,
        secondHeldFrame.nodes[0]?.state,
        decayingFrame.nodes[0]?.state,
      ],
      [2, 2, 2, 3],
    );
    assert.deepEqual(
      [
        sparkFrame.nodes[0]?.value,
        firstHeldFrame.nodes[0]?.value,
        secondHeldFrame.nodes[0]?.value,
        decayingFrame.nodes[0]?.value,
      ],
      [1, 1, 1, 0.5],
    );
    assert.deepEqual(
      [
        sparkFrame.nodes[0]?.intensity,
        firstHeldFrame.nodes[0]?.intensity,
        secondHeldFrame.nodes[0]?.intensity,
        decayingFrame.nodes[0]?.intensity,
      ],
      [1, 1, 1, 0.625],
    );
    assert.equal(decayingFrame.nodes[0]?.value, 0.5);
  });

  it("keeps the event hue fixed after spark start", () => {
    const field = createLightField({ kind: "line1d", length: 2 });
    const controller = createMutationLampsController();

    controller.initialise({
      field,
      getNeighbours: (nodeId) =>
        getNeighbours(field, nodeId, {
          mode: "line-left-right",
          boundary: "dead-edge",
        }),
      seed: 4,
    });

    const startFrame = controller.update({
      timeMs: 0,
      deltaMs: 16,
      frameNumber: 0,
      signals: {},
      params: {
        baseHue: 200,
        highToLowDecayRate: 0,
        lowToHighRate: 1,
        sparkChance: 1,
        sparkHueMode: "global",
        sparkMutationRate: 1,
        sparkPropagationRate: 0,
        whiteMutationRate: 0,
      },
    });
    const eventHue = startFrame.nodes.find((node) => node.state !== 0)?.hsl?.h;

    const propagatedFrame = controller.update({
      timeMs: 16,
      deltaMs: 16,
      frameNumber: 1,
      signals: {},
      params: {
        baseHue: 200,
        highToLowDecayRate: 0,
        lowToHighRate: 1,
        sparkChance: 0,
        sparkHueMode: "global",
        sparkMutationRate: 1,
        sparkPropagationRate: 1,
        whiteMutationRate: 0,
      },
    });

    assert.equal(propagatedFrame.nodes.find((node) => node.state === 2)?.hsl?.h, eventHue);
    assert.deepEqual(propagatedFrame.events, [
      { kind: "spark-complete", nodeId: "node-1" },
    ]);
  });

  it("blends decaying spark hue back toward the base hue", () => {
    const field = createLightField({ kind: "line1d", length: 1 });
    const controller = createMutationLampsController();

    controller.initialise({
      field,
      getNeighbours: () => [],
      seed: 4,
    });

    controller.update({
      timeMs: 0,
      deltaMs: 16,
      frameNumber: 0,
      signals: {},
      params: {
        baseHue: 199,
        sparkChance: 0,
      },
    });

    const sparkFrame = controller.update({
      timeMs: 16,
      deltaMs: 16,
      frameNumber: 1,
      signals: {},
      params: {
        baseHue: 200,
        highToLowDecayRate: 0.5,
        lowToHighRate: 1,
        sparkChance: 1,
        sparkHueMode: "global",
        sparkMutationRate: 1,
        sparkPropagationRate: 0,
        whiteMutationRate: 0,
      },
    });
    const sparkHue = sparkFrame.nodes[0]?.hsl?.h ?? 200;

    const decayingFrame = controller.update({
      timeMs: 16,
      deltaMs: 16,
      frameNumber: 1,
      signals: {},
      params: {
        baseHue: 200,
        highToLowDecayRate: 0.5,
        lowToHighRate: 1,
        sparkChance: 0,
        sparkMutationRate: 0,
        sparkPropagationRate: 0,
        whiteMutationRate: 0,
      },
    });
    const decayingHue = decayingFrame.nodes[0]?.hsl?.h ?? 200;

    assert.equal(decayingFrame.nodes[0]?.state, 3);
    assert.notEqual(decayingHue, sparkHue);
    assert.notEqual(decayingHue, 200);
    assert.ok(circularHueDistance(decayingHue, 200) < circularHueDistance(sparkHue, 200));
  });

  it("permanently mutates the base colour on spark event completion", () => {
    const field = createLightField({ kind: "line1d", length: 2 });
    const controller = createMutationLampsController();

    controller.initialise({
      field,
      getNeighbours: (nodeId) =>
        getNeighbours(field, nodeId, {
          mode: "line-left-right",
          boundary: "dead-edge",
        }),
      seed: 4,
    });

    const sparkFrame = controller.update({
      timeMs: 0,
      deltaMs: 16,
      frameNumber: 0,
      signals: {},
      params: {
        baseColourMutationRate: 1,
        baseHue: 200,
        highToLowDecayRate: 1,
        lowToHighRate: 1,
        sparkChance: 1,
        sparkHueMode: "global",
        sparkMutationRate: 1,
        sparkPropagationRate: 0,
        whiteMutationRate: 0,
      },
    });
    const mutatedHue = sparkFrame.nodes.find((node) => node.state !== 0)?.hsl?.h;

    const incompleteFrame = controller.update({
      timeMs: 16,
      deltaMs: 16,
      frameNumber: 1,
      signals: {},
      params: {
        baseColourMutationRate: 1,
        baseHue: 200,
        highToLowDecayRate: 0,
        lowToHighRate: 1,
        sparkChance: 0,
        sparkMutationRate: 0,
        sparkPropagationRate: 0,
        whiteMutationRate: 0,
      },
    });

    assert.deepEqual(
      incompleteFrame.nodes.find((node) => node.state === 0)?.hsl,
      { h: 0, s: 0, l: 1 },
    );

    const completeFrame = controller.update({
      timeMs: 32,
      deltaMs: 16,
      frameNumber: 2,
      signals: {},
      params: {
        baseColourMutationRate: 1,
        baseHue: 200,
        highToLowDecayRate: 0,
        lowToHighRate: 1,
        sparkChance: 0,
        sparkMutationRate: 0,
        sparkPropagationRate: 1,
        whiteMutationRate: 0,
      },
    });

    assert.deepEqual(
      completeFrame.events?.map((event) => event.kind),
      ["spark-complete", "base-mutation"],
    );

    const lowFrame = controller.update({
      timeMs: 48,
      deltaMs: 16,
      frameNumber: 3,
      signals: {},
      params: {
        baseHue: 200,
        highToLowDecayRate: 1,
        lowToHighRate: 1,
        sparkChance: 0,
        sparkMutationRate: 0,
        sparkPropagationRate: 0,
        whiteMutationRate: 0,
      },
    });

    assert.equal(
      lowFrame.nodes[0]?.hsl?.h,
      mutatedHue,
    );
    assert.notEqual(mutatedHue, 200);
  });

  it("keeps decaying spark nodes on their planned base target after completion", () => {
    const field = createLightField({ kind: "line1d", length: 2 });
    const controller = createMutationLampsController();

    controller.initialise({
      field,
      getNeighbours: (nodeId) =>
        getNeighbours(field, nodeId, {
          mode: "line-left-right",
          boundary: "dead-edge",
        }),
      seed: 4,
    });

    const startFrame = controller.update({
      timeMs: 0,
      deltaMs: 16,
      frameNumber: 0,
      signals: {},
      params: {
        baseColourMutationRate: 1,
        baseHue: 200,
        highToLowDecayRate: 0.25,
        lowToHighRate: 1,
        sparkChance: 1,
        sparkHueMode: "global",
        sparkMutationRate: 1,
        sparkPropagationRate: 0,
        whiteMutationRate: 0,
      },
    });
    const startNodeId = startFrame.events?.[0]?.nodeId;
    const sparkColour = startFrame.nodes.find(
      (node) => node.nodeId === startNodeId,
    )?.hsl;

    const decayingBeforeCompletionFrame = controller.update({
      timeMs: 16,
      deltaMs: 16,
      frameNumber: 1,
      signals: {},
      params: {
        baseColourMutationRate: 1,
        baseHue: 200,
        highToLowDecayRate: 0.25,
        lowToHighRate: 1,
        sparkChance: 0,
        sparkMutationRate: 0,
        sparkPropagationRate: 0,
        whiteMutationRate: 0,
      },
    });
    const colourBeforeCompletion = decayingBeforeCompletionFrame.nodes.find(
      (node) => node.nodeId === startNodeId,
    )?.hsl;

    const completionFrame = controller.update({
      timeMs: 32,
      deltaMs: 16,
      frameNumber: 2,
      signals: {},
      params: {
        baseColourMutationRate: 1,
        baseHue: 200,
        highToLowDecayRate: 0.25,
        lowToHighRate: 1,
        sparkChance: 0,
        sparkMutationRate: 0,
        sparkPropagationRate: 1,
        whiteMutationRate: 0,
      },
    });
    const colourAfterCompletion = completionFrame.nodes.find(
      (node) => node.nodeId === startNodeId,
    )?.hsl;

    assert.deepEqual(
      completionFrame.events?.map((event) => event.kind),
      ["spark-complete", "base-mutation"],
    );
    assert.deepEqual(colourBeforeCompletion, sparkColour);
    assert.deepEqual(colourAfterCompletion, colourBeforeCompletion);
  });

  it("does not start another spark while the active event is waiting on fading nodes", () => {
    const field = createLightField({ kind: "line1d", length: 3 });
    const controller = createMutationLampsController();

    controller.initialise({
      field,
      getNeighbours: (nodeId) =>
        getNeighbours(field, nodeId, {
          mode: "line-left-right",
          boundary: "dead-edge",
        }),
      seed: 4,
    });

    const update = (frameNumber: number, sparkChance: number) =>
      controller.update({
        timeMs: frameNumber * 16,
        deltaMs: 16,
        frameNumber,
        signals: {},
        params: {
          baseColourMutationRate: 1,
          baseHue: 200,
          highToLowDecayRate: 0.5,
          lowToHighRate: 1,
          sparkChance,
          sparkHueMode: "global",
          sparkMutationRate: 1,
          sparkPropagationRate: frameNumber === 0 || frameNumber === 3 ? 0 : 1,
          whiteMutationRate: 0,
        },
      });

    update(0, 1);
    update(1, 0);
    const firstCompletionFrame = update(2, 0);
    const secondStartFrame = update(3, 1);
    const waitingFrame = update(4, 1);
    const secondCompletionFrame = update(5, 1);

    assert.ok(
      firstCompletionFrame.events?.some((event) => event.kind === "spark-complete"),
    );
    assert.ok(
      secondStartFrame.events?.some((event) =>
        event.kind === "spark-trigger-mutation",
      ),
    );
    assert.deepEqual(waitingFrame.events, []);
    assert.deepEqual(
      secondCompletionFrame.events?.filter((event) =>
        event.kind === "spark-trigger-mutation" || event.kind === "spark-trigger",
      ),
      [],
    );
    assert.deepEqual(
      secondCompletionFrame.events?.map((event) => event.kind),
      ["spark-complete", "base-mutation"],
    );
  });
});

const circularHueDistance = (a: number, b: number): number => {
  const distance = Math.abs(a - b) % 360;
  return Math.min(distance, 360 - distance);
};

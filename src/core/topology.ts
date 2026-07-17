import type { LightField, LightNode, TopologyConfig, Vec3 } from "./types.ts";

export const createLightField = (topology: TopologyConfig): LightField => {
  const nodes = createNodes(topology);
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const idByPosition = new Map(
    nodes.map((node) => [positionKey(node.position), node.id]),
  );

  return {
    topology,
    nodes,
    nodeById,
    idByPosition,
  };
};

export const positionKey = (position: Vec3): string => {
  return `${position.x},${position.y},${position.z}`;
};

const createNodes = (topology: TopologyConfig): LightNode[] => {
  if (topology.kind === "line1d") {
    assertPositiveInteger(topology.length, "line1d.length");

    return Array.from({ length: topology.length }, (_, index) => ({
      id: `node-${index}`,
      index,
      position: { x: index, y: 0, z: 0 },
    }));
  }

  assertPositiveInteger(topology.width, "matrix3d.width");
  assertPositiveInteger(topology.height, "matrix3d.height");
  assertPositiveInteger(topology.depth, "matrix3d.depth");

  const nodes: LightNode[] = [];

  for (let z = 0; z < topology.depth; z += 1) {
    for (let y = 0; y < topology.height; y += 1) {
      for (let x = 0; x < topology.width; x += 1) {
        const index = z * topology.width * topology.height + y * topology.width + x;
        nodes.push({
          id: `node-${index}`,
          index,
          position: { x, y, z },
        });
      }
    }
  }

  return nodes;
};

const assertPositiveInteger = (value: number, label: string): void => {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer`);
  }
};

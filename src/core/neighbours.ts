import { positionKey } from "./topology.ts";
import type {
  BoundaryMode,
  LightField,
  LightNode,
  NeighbourConfig,
  Vec3,
} from "./types.ts";

export const getNeighbours = (
  field: LightField,
  nodeId: string,
  config: NeighbourConfig,
): LightNode[] => {
  const node = field.nodeById.get(nodeId);
  if (!node) {
    throw new Error(`Unknown node id: ${nodeId}`);
  }

  if (config.mode === "custom") {
    const ids = config.custom?.[nodeId] ?? [];
    return ids.map((id) => {
      const neighbour = field.nodeById.get(id);
      if (!neighbour) {
        throw new Error(`Unknown custom neighbour id: ${id}`);
      }
      return neighbour;
    });
  }

  const offsets = offsetsFor(field, config);
  const seen = new Set<string>();
  const neighbours: LightNode[] = [];

  for (const offset of offsets) {
    const position = resolvePosition(field, node.position, offset, config.boundary);

    if (!position) {
      continue;
    }

    const resolvedId = field.idByPosition.get(positionKey(position));

    if (!resolvedId || seen.has(resolvedId)) {
      continue;
    }

    seen.add(resolvedId);
    neighbours.push(field.nodeById.get(resolvedId)!);
  }

  return neighbours;
};

const offsetsFor = (field: LightField, config: NeighbourConfig): Vec3[] => {
  if (config.mode === "line-left-right") {
    assertTopologyKind(field, "line1d", config.mode);
    return [
      { x: -1, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
    ];
  }

  if (config.mode === "line-radius-n") {
    assertTopologyKind(field, "line1d", config.mode);
    const radius = config.radius ?? 1;

    if (!Number.isInteger(radius) || radius < 1) {
      throw new Error("line-radius-n requires radius to be a positive integer");
    }

    const offsets: Vec3[] = [];
    for (let distance = radius; distance >= 1; distance -= 1) {
      offsets.push({ x: -distance, y: 0, z: 0 });
    }
    for (let distance = 1; distance <= radius; distance += 1) {
      offsets.push({ x: distance, y: 0, z: 0 });
    }
    return offsets;
  }

  assertTopologyKind(field, "matrix3d", config.mode);

  const offsets: Vec3[] = [];
  for (let z = -1; z <= 1; z += 1) {
    for (let y = -1; y <= 1; y += 1) {
      for (let x = -1; x <= 1; x += 1) {
        const distance = Math.abs(x) + Math.abs(y) + Math.abs(z);

        if (distance === 0) {
          continue;
        }

        if (config.mode === "cube-6" && distance === 1) {
          offsets.push({ x, y, z });
        }

        if (config.mode === "cube-18" && distance <= 2) {
          offsets.push({ x, y, z });
        }

        if (config.mode === "cube-26") {
          offsets.push({ x, y, z });
        }
      }
    }
  }

  return offsets;
};

const resolvePosition = (
  field: LightField,
  position: Vec3,
  offset: Vec3,
  boundary: BoundaryMode,
): Vec3 | null => {
  const dimensions = dimensionsFor(field);
  const x = resolveAxis(position.x + offset.x, dimensions.x, boundary);
  const y = resolveAxis(position.y + offset.y, dimensions.y, boundary);
  const z = resolveAxis(position.z + offset.z, dimensions.z, boundary);

  if (x === null || y === null || z === null) {
    return null;
  }

  return { x, y, z };
};

const resolveAxis = (
  value: number,
  size: number,
  boundary: BoundaryMode,
): number | null => {
  if (value >= 0 && value < size) {
    return value;
  }

  if (boundary === "dead-edge") {
    return null;
  }

  if (size === 1) {
    return 0;
  }

  if (boundary === "clamp") {
    return Math.max(0, Math.min(size - 1, value));
  }

  if (boundary === "wrap") {
    return mod(value, size);
  }

  const period = 2 * (size - 1);
  const reflected = mod(value, period);
  return reflected < size ? reflected : period - reflected;
};

const dimensionsFor = (field: LightField): Vec3 => {
  if (field.topology.kind === "line1d") {
    return { x: field.topology.length, y: 1, z: 1 };
  }

  return {
    x: field.topology.width,
    y: field.topology.height,
    z: field.topology.depth,
  };
};

const assertTopologyKind = (
  field: LightField,
  expected: "line1d" | "matrix3d",
  mode: string,
): void => {
  if (field.topology.kind !== expected) {
    throw new Error(`${mode} cannot be used with ${field.topology.kind}`);
  }
};

const mod = (value: number, size: number): number => {
  return ((value % size) + size) % size;
};

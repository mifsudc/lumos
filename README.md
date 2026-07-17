# Light Sculpture

Modular lighting artwork software for addressable fibre and LED installations.

Current stack:

1. TypeScript core engine for topology, neighbours, controllers, and frame data.
2. React + Three.js visualiser.
3. Raspberry Pi 3/4 TypeScript runtime planned as the installation host.
4. Rust ESP32 firmware planned for low-level LED output.

## Current Core Slice

Implemented:

1. `line1d` topology for vertical fibre arrays.
2. `matrix3d` topology for LED cubes, starting with 4x4x4.
3. Neighbour modes:
   - `line-left-right`
   - `line-radius-n`
   - `cube-6`
   - `cube-18`
   - `cube-26`
   - `custom`
4. Boundary modes:
   - `clamp`
   - `wrap`
   - `mirror`
   - `dead-edge`
5. Controller interface.
6. Mock controller.
7. Mutation lamps controller.
8. HSL/RGB frame rendering.
9. Brightness, luminance, and gamma scaling.

## Source Layout

```text
src/
  core/         shared topology, neighbour, colour, and render logic
  controllers/  controller implementations that fit the shared interface
  presets/      YAML preset parsing and serialisation
  visualiser/   local React and Three.js development visualiser
    components/ presentational UI and preview components
    hooks/      visualiser state/effect orchestration
  index.ts      public barrel export for app/test imports
```

Starter presets live in `presets/` and can be imported/exported from the visualiser.

## Commands

```powershell
corepack pnpm test
corepack pnpm dev
corepack pnpm build
```

The test suite uses Node's built-in TypeScript stripping for core tests. The visualiser runs through Vite.

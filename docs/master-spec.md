# Light Sculpture Master Specification

Status: draft
Last updated: 2026-07-16

## 1. Purpose

This project is a modular, addressable lighting artwork platform. It should support multiple physical light sculptures, beginning with:

1. A 1D array of illuminated vertical optic fibres arranged in a rectangular frame.
2. A 3D cube matrix of individually addressable LEDs.

The software must not be tied to a single artwork, topology, controller, or hardware driver. The core concept is a spatial light field driven by interchangeable controllers, rendered through themes, and sent to visualisers or physical outputs.

## 2. Guiding Principles

1. Simulation first, hardware second.
2. One shared light-field model for visualisation and host runtime.
3. Controllers decide behaviour, not hardware drivers.
4. Topology describes logical space, not wiring order.
5. Physical mapping translates logical nodes to hardware indices.
6. Colour themes should be reusable across controllers.
7. Home Assistant control should begin simple: power, brightness or max luminance, theme, preset, and optionally speed.
8. Hardware choices should preserve creative flexibility without forcing early custom firmware.
9. Microcontrollers should be treated as output devices unless a later phase explicitly ports controller logic to embedded firmware.

## 3. Initial Scope

### 3.1 In Scope

1. Expandable node dimensions.
2. Individually addressable lighting nodes.
3. 1D fibre topology.
4. 3D cube topology.
5. Finite-state automaton controller.
6. Mock/simple controller for pipeline testing.
7. Browser visualiser.
8. React-based visualiser UI.
9. Three.js 3D cube visualiser.
10. YAML preset/config format.
11. Output abstraction for real and mock hardware.
12. Home Assistant integration path.

### 3.2 Out of Scope for First Build

1. Full physical enclosure design.
2. Radio traffic input or radio decoding pipeline.
3. Advanced audio analysis beyond simple mock/manual signal inputs.
4. Editing every controller parameter directly from Home Assistant.
5. Production custom PCB design.
6. Multi-device distributed sync, unless required by final LED count.

## 4. Product Requirements

### 4.1 Functional Requirements

FR-1: The system shall model a collection of addressable lighting nodes.

FR-2: Each node shall have a stable logical ID, numeric index, coordinate position, optional controller state, and output colour.

FR-3: The system shall support topologies with variable dimensions.

FR-4: The first topology implementations shall be `line1d` and `matrix3d`.

FR-5: Controllers shall operate through a shared interface.

FR-6: A finite-state automaton shall be implemented as one controller type.

FR-7: A mock/simple controller shall be implemented alongside the FSA controller to prove the controller interface without requiring external signal hardware.

FR-8: The visualiser shall be able to run the same TypeScript controller logic as the host runtime.

FR-9: The 3D cube visualiser shall use Three.js or a comparable WebGL 3D library.

FR-10: Hardware outputs shall be replaceable without changing controller logic.

FR-11: Physical LED ordering shall be configured separately from logical topology.

FR-12: Home Assistant shall be able to turn the sculpture on/off and adjust a brightness or max luminance scaling factor.

FR-13: Home Assistant should be able to select a theme or preset.

FR-14: The runtime shall enforce global brightness, gamma, and max luminance limits before frames reach hardware.

FR-15: The system shall include test modes for setup and calibration.

### 4.2 Non-Functional Requirements

NFR-1: The core engine should be deterministic when given the same seed, topology, controller parameters, and signal inputs.

NFR-2: The runtime should recover safely after restart.

NFR-3: The hardware output path should fail dark or fail dim where practical.

NFR-4: The project should avoid locking into a single microcontroller platform.

NFR-5: Configuration should be inspectable and editable as files.

NFR-6: Visualiser performance should remain interactive for likely target sizes, beginning with a 4x4x4 cube and remaining modular enough to scale toward larger cubes.

NFR-7: The software should keep power safety visible through luminance caps and estimated current where possible.

## 5. Key Open Questions

These questions should be answered before hardware is purchased or the first physical build is finalised.

### 5.1 Artwork Dimensions

Q-1: What is the expected node count for the fibre artwork?

Q-2: Are fibre nodes strictly one LED per fibre, or can one fibre be lit by multiple LEDs?

Resolved: The first target cube size is 4x4x4, while keeping the topology implementation dimension-driven for later expansion.

Q-4: Does the cube need full per-node colour, or is monochrome/limited palette acceptable for early prototypes?

### 5.2 Physical Build

Q-5: Will the fibre frame and cube be separate installations, or should one controller support both at once?

Q-6: How far will the controller be from the first LED?

Q-7: Will the artwork run continuously or only when manually enabled?

Q-8: Is silent operation required?

Q-9: Is Wi-Fi acceptable, or should Ethernet be preferred for reliability?

### 5.3 Creative Behaviour

Q-10: Should the FSA be discrete-state only, or should it allow continuous values such as energy, phase, and decay?

Q-11: Should themes map semantic values like energy/intensity to colour, or should controllers directly emit final RGB values?

Resolved: Radio traffic is ignored for the initial build. Initial signal work should stay simple, using time, manual controls, and mock/simulated values.

### 5.4 Home Assistant

Resolved: Home Assistant should talk to the Raspberry Pi sculpture runtime first. WLED integration is optional only for WLED-based prototypes.

Q-15: Should Home Assistant be allowed to select detailed controller parameters, or only high-level presets/themes?

Resolved: The visualiser is a local development/design tool for the initial build.

## 6. Recommended Defaults Pending Answers

These are defaults to move forward with unless contradicted by answers to the open questions.

1. Use TypeScript for shared engine, visualiser, config types, and host runtime.
2. Use React plus Three.js for the visualiser.
3. Use Raspberry Pi 3/4 as the intended host runtime target.
4. Use a local development computer as the first development host, then deploy the same TypeScript runtime to the Pi.
5. Use Home Assistant integration through the Pi-hosted runtime.
6. Use the custom runtime for controller execution, theme selection, signal ingestion, and frame streaming.
7. Use YAML preset files.
8. Keep Home Assistant controls high-level at first.
9. Start cube hardware and visualisation at 4x4x4 before scaling.
10. Treat max luminance as a first-class safety and aesthetic control.
11. Treat the fibre artwork as a 1D topology.
12. Treat the visualiser as a local development/design tool, not the first runtime control UI.
13. Use Rust on ESP32 for custom microcontroller work where direct LED timing or hardware IO is needed.
14. Treat WLED as an optional prototyping path, not the primary architecture.

## 6.1 Runtime Language and Hardware Boundary

The shared engine should be written in TypeScript for the browser visualiser and the Pi-hosted runtime. It is not expected to run directly on an ESP32 or Raspberry Pi Pico.

This means the initial split is:

```text
TypeScript host runtime
  -> computes topology/controller/theme frames
  -> sends RGB frames or control messages
  -> Rust ESP32 firmware drives LEDs
```

This does not lock the project into a Raspberry Pi forever. The hardware boundary is the output driver interface plus the preset/config schema. Later host options remain possible:

1. Keep TypeScript on Raspberry Pi 3/4 and stream frames to ESP32 Rust firmware.
2. Move the TypeScript runtime to another Linux host or mini PC if the Pi becomes limiting.
3. Port selected controllers to Rust for ESP32 firmware only when standalone embedded behaviour is worth the duplicated implementation.
4. Generate lookup tables or compact rule definitions from YAML and interpret them on firmware.

Decision: For the first implementation, TypeScript runs in the visualiser and Raspberry Pi host runtime. ESP32/Rust handles microcontroller-specific LED output and hardware IO.

## 7. System Architecture

```mermaid
flowchart LR
  subgraph Signals["Signal Sources"]
    Time["Clock / Frame Time"]
    MockSignal["Mock Signal"]
    HAState["Home Assistant State"]
    Manual["Manual UI Controls"]
  end

  subgraph SignalLayer["Signal Layer"]
    Normalize["Signal Normalizer"]
    Snapshot["Shared Signal Snapshot"]
  end

  subgraph LightField["Light Field Core"]
    Topology["Topology"]
    Neighbours["Neighbour Lookup"]
    Mapping["Physical Mapping"]
    Nodes["Logical Nodes"]
  end

  subgraph Controllers["Controller Layer"]
    FSA["FSA Controller"]
    MockController["Mock Controller"]
    FutureControllers["Future Controllers"]
  end

  subgraph Render["Render Layer"]
    Theme["Theme / Palette"]
    FrameBuilder["Frame Builder"]
    Limits["Brightness / Gamma / Power Limits"]
  end

  subgraph Interfaces["Interfaces"]
    Visualiser["Browser Visualiser"]
    Presets["Preset Editor / Loader"]
    PiRuntime["Pi Runtime API"]
  end

  subgraph Outputs["Output Drivers"]
    Mock["Mock Output"]
    EspRust["Rust ESP32 Driver"]
    WLED["Optional WLED Driver"]
    Serial["Serial / USB Driver"]
    PiGPIO["Raspberry Pi GPIO"]
    ArtNet["Art-Net / DDP / E1.31"]
  end

  subgraph Hardware["Physical Artworks"]
    Fibres["1D Fibre Artwork"]
    Cube["3D LED Cube"]
    Future["Future Topologies"]
  end

  HA["Home Assistant"]

  Time --> Normalize
  MockSignal --> Normalize
  HAState --> Normalize
  Manual --> Normalize
  Normalize --> Snapshot

  Snapshot --> FSA
  Snapshot --> MockController
  Snapshot --> FutureControllers

  Topology --> Nodes
  Topology --> Neighbours
  Nodes --> FSA
  Neighbours --> FSA
  Nodes --> MockController
  Nodes --> FutureControllers

  FSA --> FrameBuilder
  MockController --> FrameBuilder
  FutureControllers --> FrameBuilder

  Theme --> FrameBuilder
  FrameBuilder --> Limits
  Mapping --> Limits

  Presets --> Topology
  Presets --> Theme
  Presets --> PiRuntime
  Visualiser --> Presets
  Limits --> Visualiser

  PiRuntime <--> HA

  Limits --> Mock
  Limits --> EspRust
  Limits --> WLED
  Limits --> Serial
  Limits --> PiGPIO
  Limits --> ArtNet

  EspRust --> Fibres
  EspRust --> Cube
  WLED --> Fibres
  WLED --> Cube
  Serial --> Fibres
  Serial --> Cube
  PiGPIO --> Fibres
  ArtNet --> Future
```

## 8. Ordered Component Specification

### 8.1 Light Field Core

Purpose: Represent logical lighting space independently of controller behaviour and physical wiring.

Responsibilities:

1. Define nodes.
2. Define topology dimensions.
3. Generate logical positions.
4. Provide neighbour lookup.
5. Provide stable logical node IDs.
6. Provide topology metadata to controllers, visualisers, and mapping tools.

Initial topologies:

```ts
type TopologyConfig =
  | { kind: "line1d"; length: number; physicalDisplay?: "verticalFibres" }
  | { kind: "matrix3d"; width: number; height: number; depth: number };
```

Initial topology decisions:

1. The fibre artwork is modelled as `line1d`.
2. The first cube configuration is `matrix3d` with `width: 4`, `height: 4`, and `depth: 4`.
3. The cube implementation must remain dimension-driven rather than hard-coded to 4x4x4.

Node model:

```ts
type Vec3 = {
  x: number;
  y: number;
  z: number;
};

type LightNode = {
  id: string;
  index: number;
  position: Vec3;
};
```

Neighbour modes:

1. `line-left-right`
2. `line-radius-n`
3. `cube-6`
4. `cube-18`
5. `cube-26`
6. `custom`

Boundary modes:

1. `clamp`
2. `wrap`
3. `mirror`
4. `dead-edge`

#### 8.1.1 Neighbour and Boundary Mode Definitions

Neighbour modes define which other nodes a controller can see from the current node.

`line-left-right`:

For a 1D line, each node sees the immediate node before it and the immediate node after it.

```text
... [i-1] [i] [i+1] ...
```

Use for classic one-dimensional cellular automata and the fibre artwork.

`line-radius-n`:

For a 1D line, each node sees all nodes within `n` positions on either side.

```text
radius 2: [i-2] [i-1] [i] [i+1] [i+2]
```

Use when a fibre should be influenced by a wider local field rather than only immediate neighbours.

`cube-6`:

For a 3D grid, each node sees its face-connected neighbours: left, right, up, down, front, and back.

```text
(x-1,y,z) (x+1,y,z)
(x,y-1,z) (x,y+1,z)
(x,y,z-1) (x,y,z+1)
```

Use for clean 3D automata where influence travels through faces only.

`cube-18`:

For a 3D grid, each node sees face-connected and edge-connected neighbours, but not corner-only neighbours.

Use when motion should spread more richly than `cube-6` but still avoid the densest possible neighbourhood.

`cube-26`:

For a 3D grid, each node sees every adjacent cell in the surrounding 3x3x3 block except itself.

```text
26 neighbours = all positions around the node in 3D
```

Use for dense diffusion, glow, cloud, and volumetric behaviours.

`custom`:

The neighbour list is supplied by a mapping/config file or custom function.

Use for irregular sculptures or when the physical layout has meaningful non-grid relationships.

Boundary modes define what happens when a neighbour lookup points outside the topology.

`clamp`:

The lookup sticks to the nearest valid edge node. In a line, the left neighbour of node 0 is node 0.

Use when edges should feel heavy, stable, or reflective without wrapping.

`wrap`:

The topology loops around. In a line, the left neighbour of node 0 is the last node. In a cube, the left edge connects to the right edge.

Use when the artwork should feel continuous with no visible edge.

`mirror`:

The lookup reflects back into the topology. In a line, looking past the left edge bounces back toward node 1.

Use when edges should feel reflective, like waves bouncing off a boundary.

`dead-edge`:

Out-of-bounds neighbours are treated as missing, dark, zero, or a fixed background state.

Use when the edge of the sculpture should behave like a true boundary.

Decision: The fibre work behaves as a purely 1D topology whose visible representation is vertical illuminated fibres.

### 8.2 Controller Core

Purpose: Provide a stable interface for behaviours that drive the light field.

The controller layer replaces the narrower automaton layer. A finite-state automaton is one controller implementation.

Controller interface:

```ts
type ControllerContext = {
  topology: TopologyConfig;
  nodes: LightNode[];
  getNeighbours: (nodeId: string) => LightNode[];
  seed: number;
};

type ControllerInput = {
  timeMs: number;
  deltaMs: number;
  frameNumber: number;
  previousFrame?: ControllerFrame;
  signals: SignalSnapshot;
  params: Record<string, unknown>;
};

type ControllerFrame = {
  nodes: ControllerNodeOutput[];
};

type ControllerNodeOutput = {
  nodeId: string;
  state?: number;
  intensity?: number;
  hueBias?: number;
  value?: number;
  hsl?: HslColor;
  rgb?: RgbColor;
};

interface LightController {
  id: string;
  label: string;
  initialise(context: ControllerContext): void;
  update(input: ControllerInput): ControllerFrame;
}
```

Initial controllers:

1. `fsa`
2. `mock`

Future controller candidates:

1. `sound-reactive`
2. `radio-traffic`
3. `noise-field`
4. `composite`

Controller output policy:

Default: controllers should emit semantic values where possible, such as `state`, `intensity`, `value`, or `hueBias`.

Exception: controllers may emit direct HSL/RGB when their effect requires exact colour control.

Open decision: Whether exact colour output should be allowed in all controllers or reserved for specific controller classes.

### 8.2.1 Mock Controller

Purpose: Provide a simple deterministic controller for testing the pipeline without needing automaton rules or external signal input.

Initial behaviours:

1. Static gradient across node position.
2. Time-based pulse.
3. Moving chase wave.

Requirements:

1. Must work on both `line1d` and `matrix3d`.
2. Must accept speed and intensity parameters.
3. Must be deterministic for a given time/frame input.
4. Should emit semantic values rather than final RGB unless testing direct-colour output.

### 8.3 FSA Controller

Purpose: Implement neighbour-driven finite-state automaton behaviour.

Requirements:

1. Must use topology neighbour lookup.
2. Must support deterministic seeded initialisation.
3. Must support discrete node states.
4. Should support configurable state count.
5. Should support rule presets.
6. Should support boundary modes through topology configuration.

Possible rule families:

1. Wolfram-style 1D cellular automata.
2. Multi-state cyclic automata.
3. Excitable media.
4. Totalistic rules.
5. Custom lookup-table rules.

Open decision: Which FSA family is the first artistic target?

### 8.4 Signal Layer

Purpose: Normalise external information into controller-readable signal snapshots.

Signal source interface:

```ts
interface SignalSource {
  id: string;
  connect(): Promise<void>;
  poll(): Promise<Partial<SignalSnapshot>>;
  disconnect(): Promise<void>;
}
```

Signal snapshot:

```ts
type SignalSnapshot = {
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
```

Initial signal sources:

1. Manual UI controls.
2. Home Assistant or MQTT controls.
3. Clock/frame time.
4. Mock/simulated values for visualiser development.

Deferred signal sources:

1. Real microphone input.
2. System audio input.
3. SDR input.
4. Real network packet observation.

Decision: Radio traffic is not part of the initial signal layer.

### 8.5 Theme and Colour Mapping

Purpose: Convert controller outputs into HSL/RGB frames.

Requirements:

1. Themes shall be selectable independently of controller where possible.
2. Themes shall support HSL mapping.
3. Themes shall support luminance limits.
4. Themes should support palette-based mapping.
5. Themes should support gamma-aware output conversion.

Theme model:

```ts
type ThemeConfig = {
  id: string;
  label: string;
  mode: "hsl-gradient" | "palette" | "monochrome" | "controller-direct";
  maxLuminance: number;
  gamma: number;
  params: Record<string, unknown>;
};
```

Open decision: Should "theme" be the Home Assistant selector, or should Home Assistant select higher-level presets that include theme plus controller plus topology?

### 8.6 Physical Mapping

Purpose: Translate logical node IDs into hardware LED indices.

Requirements:

1. Mapping shall be separate from topology.
2. Mapping shall support direct linear order.
3. Mapping shall support serpentine wiring.
4. Mapping shall support layer-based 3D mappings.
5. Mapping shall support custom node-to-LED mapping in YAML.

Mapping examples:

```ts
type MappingConfig =
  | { kind: "linear" }
  | { kind: "serpentine"; axis: "x" | "y" | "z" }
  | { kind: "layer-serpentine"; layerAxis: "z"; rowAxis: "y"; columnAxis: "x" }
  | { kind: "custom"; nodeToLed: Record<string, number> };
```

Calibration requirements:

1. Per-node brightness scale.
2. Optional per-node colour correction.
3. Disabled/dead node support.
4. Index test mode.
5. Chase test mode.
6. Single-node test mode.

Open decision: Whether calibration lives in a hardware profile, a preset, or both.

### 8.7 Render and Safety Layer

Purpose: Convert controller/theme output into hardware-safe frames.

Requirements:

1. Convert HSL to RGB.
2. Apply global max luminance.
3. Apply Home Assistant brightness scaling.
4. Apply gamma correction.
5. Apply per-node calibration.
6. Optionally estimate current draw.
7. Blackout safely on runtime shutdown.

Default luminance policy:

1. Runtime-level hard cap.
2. Preset-level recommended cap.
3. Home Assistant brightness scale.
4. Hardware/firmware brightness limit where available.

Open decision: What is the maximum desired brightness for indoor viewing?

### 8.8 Visualiser

Purpose: Design, test, debug, and tune controllers before hardware is available. The first visualiser is a local development/design tool, not a production runtime control UI.

Implementation stack:

1. React for UI.
2. Three.js for the 3D cube view.
3. Shared TypeScript engine code for topology, controller, theme, and frame generation.

Required views:

1. 1D fibre visualiser.
2. 3D cube visualiser using Three.js or equivalent.
3. Controller selection.
4. Topology dimension editor.
5. Playback controls: play, pause, step, reset, seed, speed.
6. Theme selector.
7. Signal simulator.
8. Mapping debugger.
9. Preset import/export.

1D fibre visualiser:

1. Show a rectangular frame.
2. Render vertical illuminated lines.
3. Support configurable node count.
4. Support brightness and theme preview.

3D cube visualiser:

1. Render nodes as points or emissive spheres.
2. Support orbit controls.
3. Support index inspection.
4. Support layer/slice debug mode.
5. Support transparent/ghosted view for dense cubes.

Decision: The visualiser is local-dev-only for the initial build.

### 8.9 Runtime Service

Purpose: Run selected topology, controller, signal sources, and output driver outside the browser.

Responsibilities:

1. Load config.
2. Start signal sources.
3. Initialise topology and controller.
4. Run tick loop.
5. Build frames.
6. Apply safety/render limits.
7. Send frames to outputs.
8. Expose status/control API.
9. Shut down safely.

Runtime loop:

```text
load config
connect signal sources
connect output driver
initialise topology
initialise controller
repeat:
  read signal snapshot
  update controller
  build themed frame
  apply mapping/calibration/limits
  render to output
```

Decision: The first runtime should be developed on a general computer and deployed to a Raspberry Pi 3/4 as the intended always-on host. This does not lock in later hardware because outputs are abstracted behind drivers and presets remain hardware-neutral except for mapping/output sections.

### 8.10 Output Drivers

Purpose: Deliver RGB frames to visualisers or physical hardware.

Initial drivers:

1. `mock`: logs or records frames.
2. `browser`: visualiser output.
3. `esp32-rust`: sends frames/control to custom Rust firmware on ESP32.

Candidate future drivers:

1. `wled`: sends frames/control to WLED on ESP32 for quick prototyping.
2. `serial`: USB/serial custom microcontroller firmware.
3. `raspi-gpio`: direct Raspberry Pi GPIO output.
3. `artnet`: Art-Net output.
4. `ddp`: DDP realtime output.
5. `e131`: E1.31/sACN output.

Open decision: Which transport should be used between the Pi runtime and Rust ESP32 firmware: USB serial, UDP over Wi-Fi, or Ethernet-capable ESP32 hardware.

## 9. Hardware Recommendation

### 9.1 Preferred First Hardware Path

Recommended first path:

```text
Raspberry Pi 3/4 host -> Rust ESP32 firmware -> addressable LEDs -> sculpture
```

Use the custom TypeScript runtime on Raspberry Pi 3/4 for controller execution, Home Assistant integration, YAML preset loading, and frame generation. Use Rust firmware on ESP32 for LED timing, low-level IO, and any microcontroller-specific behaviour. WLED remains useful for quick LED tests, but it is not the primary architecture.

Reasoning:

1. The Pi can run the same TypeScript runtime as local development, avoiding a duplicated embedded implementation of the creative engine.
2. The Pi can host MQTT/REST/Home Assistant-facing control directly.
3. ESP32/Rust keeps timing-sensitive LED output off Linux while avoiding dependence on WLED internals.
4. Rust gives the microcontroller layer a robust path for frame receiving, LED timing, watchdogs, and hardware diagnostics.
5. The split keeps future hardware options open because only the output driver and firmware transport need to change.

Sources:

1. Raspberry Pi 4 Model B: https://www.raspberrypi.com/products/raspberry-pi-4-model-b/
2. Raspberry Pi 3 Model B+: https://www.raspberrypi.com/products/raspberry-pi-3-model-b-plus/
3. Home Assistant MQTT integration: https://www.home-assistant.io/integrations/mqtt/
4. WLED compatible hardware docs, retained for optional prototyping: https://kno.wled.ge/basics/compatible-hardware/

### 9.2 Hardware Roles

#### Raspberry Pi 3/4 Host

Chosen host role for the first installation.

Pros:

1. Runs the TypeScript runtime directly.
2. Can host the local REST/MQTT control plane.
3. Can integrate directly with Home Assistant.
4. Can run systemd services, logs, config files, and update scripts.
5. Keeps creative code in the same language as the visualiser.

Cons:

1. Should not be the first choice for strict-timing LED protocols directly.
2. Pi 3 has less headroom than Pi 4 for future audio/signal processing.
3. Requires normal Linux maintenance.

Notes:

1. Pi 4 is preferred when available because it has more RAM options, Gigabit Ethernet, USB 3, and more CPU headroom.
2. Pi 3/3B+ is acceptable for the initial FSA/mock controller runtime if frame generation stays modest.

Sources:

1. Raspberry Pi 4 Model B: https://www.raspberrypi.com/products/raspberry-pi-4-model-b/
2. Raspberry Pi 3 Model B+: https://www.raspberrypi.com/products/raspberry-pi-3-model-b-plus/

#### ESP32 with Rust Firmware

Chosen microcontroller path for custom LED output and hardware IO.

Pros:

1. Handles LED timing and low-level IO away from Linux.
2. Gives strong control over frame protocol, watchdogs, diagnostics, and recovery.
3. Avoids bending WLED into a custom frame-controller role.
4. Keeps future embedded-only experiments possible in the same firmware language.

Cons:

1. More initial firmware work than WLED.
2. Requires maintaining a Pi-to-ESP32 protocol.
3. Home Assistant integration should stay on the Pi unless there is a specific reason to expose the ESP32 directly.

Initial firmware responsibilities:

1. Receive RGB frames or compact frame deltas from the Pi.
2. Apply final hardware brightness safety limits if configured.
3. Drive addressable LEDs.
4. Report basic status, firmware version, frame rate, and error state.
5. Blackout safely if frames stop arriving.

#### ESP32 with WLED

Optional prototyping path, not the primary architecture.

Use for:

1. Quick LED strip sanity checks.
2. Comparing physical LED appearance before custom Rust firmware is ready.
3. Borrowing known-good hardware wiring practices.

Source:

1. Home Assistant WLED integration: https://www.home-assistant.io/integrations/wled/
2. WLED compatible hardware docs: https://kno.wled.ge/basics/compatible-hardware/

#### ESP32 with ESPHome

Optional future path if Home Assistant-native custom sensors become more important than custom Rust firmware.

Pros:

1. Very Home Assistant-native.
2. Good for custom sensors and device entities.
3. Can define addressable light behaviours.

Cons:

1. Less suited to custom high-frame-rate visual frame streaming than custom Rust firmware.
2. Complex animations may be harder to iterate on than in the Pi-hosted runtime.

Source:

1. ESPHome FastLED/addressable light docs: https://esphome.io/components/light/fastled/

#### Raspberry Pi Pico / Pico W / Pico 2 W

Deferred. It remains interesting for LED timing and embedded experiments, but ESP32/Rust is the first custom microcontroller path because ESP32 networking is a better fit for Pi-to-controller communication.

Pros:

1. Good real-time microcontroller behaviour.
2. PIO is attractive for LED signalling.
3. Pico W variants include wireless capability.

Cons:

1. Home Assistant integration is not as turnkey as WLED on ESP32.
2. More custom firmware and protocol work required.

#### Classic Arduino

Best only for small isolated prototypes or when already on hand.

Pros:

1. Simple and familiar.
2. Good for basic LED tests.

Cons:

1. Typically less memory and networking flexibility.
2. Home Assistant integration usually requires another bridge.
3. Less compelling than ESP32 for this project.

### 9.3 LED Recommendations

Fibre array:

1. SK6812 or WS2812B pixels for simplicity.
2. Consider separate diffuser/fibre coupling tests before committing to a physical package.

3D cube:

1. WS2812B/SK6812 individual pixels for simplest wiring and cost.
2. APA102/DotStar-style LEDs if refresh reliability, clocked data, or higher frame rates become important.

Power:

1. Size power supplies based on worst-case current, not average artistic use.
2. Add software max luminance from the first prototype.
3. Consider fusing, injection points, wire gauge, and voltage drop early.
4. Keep full-white test modes short and deliberate.

## 10. Home Assistant Integration Spec

### 10.1 Minimum Viable Integration

Home Assistant shall expose:

1. Power on/off.
2. Brightness or max luminance scale.
3. Theme selector or preset selector.

Optional:

1. Speed.
2. Current preset.
3. Runtime status.
4. Estimated current.

### 10.2 Recommended Architecture

Start with a Pi-hosted control model:

```text
Home Assistant <-> Raspberry Pi sculpture runtime
Raspberry Pi sculpture runtime -> Rust ESP32 firmware
Rust ESP32 firmware -> LEDs
```

This keeps Home Assistant integration in the Linux/TypeScript layer, where MQTT/REST, logs, config, and future signal sources are easier to manage. The ESP32 remains focused on reliable LED output.

### 10.3 API Options

Option A: MQTT to sculpture runtime.

Use for:

1. Power.
2. Brightness or max luminance.
3. Theme selection.
4. Preset selection.
5. Runtime status.

Home Assistant MQTT docs:

1. https://www.home-assistant.io/integrations/mqtt/

Option B: REST/WebSocket API to sculpture runtime.

Use for:

1. Local UI.
2. Visualiser control.
3. Debugging.
4. Preset editing.

Option C: Native WLED integration.

Use only if WLED is used for an early hardware prototype.

1. https://www.home-assistant.io/integrations/wled/

Open decision: Whether MQTT alone is enough for Home Assistant, or whether the Pi runtime should also expose REST/WebSocket for local tooling.

### 10.4 Pi Runtime Entities

The first Home Assistant-facing controls should be:

1. `power`: on/off.
2. `maxLuminance`: scalar from 0.0 to 1.0.
3. `preset`: high-level preset selector.
4. `theme`: optional theme selector.
5. `speed`: optional scalar.

The first Home Assistant-facing sensors should be:

1. `runtimeStatus`.
2. `currentPreset`.
3. `currentFps`.
4. `esp32Connection`.
5. `lastFrameAgeMs`.

## 11. Preset and Configuration Specification

Preset format: YAML.

Preset file example:

```yaml
schemaVersion: 1
name: Cube Chase 4x4x4

topology:
  kind: matrix3d
  width: 4
  height: 4
  depth: 4

neighbours:
  mode: cube-6
  boundary: wrap

controller:
  kind: mock
  params:
    behaviour: chase-wave
    speed: 1.0
    intensity: 0.8

signals:
  - time
  - manual
  - homeAssistant

theme:
  id: spectral-soft
  mode: hsl-gradient
  maxLuminance: 0.35
  gamma: 2.2
  params:
    baseHue: 210
    hueRange: 110

mapping:
  kind: layer-serpentine
  layerAxis: z
  rowAxis: y
  columnAxis: x

output:
  driver: wled
  maxFps: 30
```

Required top-level fields:

1. `schemaVersion`
2. `name`
3. `topology`
4. `controller`
5. `theme`
6. `mapping`
7. `output`

Decision: Use YAML for hand-editable presets and hardware profiles.

## 12. Repository Structure

Recommended initial structure:

```text
light-sculpture/
  docs/
    master-spec.md
    hardware-notes.md
    home-assistant.md
  packages/
    lightfield-core/
    controller-core/
    controllers/
    signal-sources/
    themes/
    outputs/
    visualiser/
    runtime/
  presets/
  hardware/
    mappings/
    calibration/
```

Simpler first-pass structure if a monorepo is too heavy:

```text
light-sculpture/
  docs/
  src/
    lightfield/
    controllers/
    signals/
    themes/
    outputs/
    visualiser/
    runtime/
  presets/
  hardware/
```

Recommended decision: Start simple, but keep package boundaries in folder names and interfaces.

## 13. Build Roadmap

### Phase 0: Decisions and Constraints

Goal: Close enough open questions to avoid building the wrong skeleton.

Deliverables:

1. Answer first-pass dimension questions.
2. Choose first topology target.
3. Choose first controller target.
4. Confirm first hardware spike path: Raspberry Pi 3/4 host plus Rust ESP32 firmware.
5. Confirm remaining physical constraints such as node counts, cable lengths, and power budget.

Exit criteria:

1. First prototype dimensions are known.
2. First controller behaviour is chosen.
3. First output target is chosen.
4. YAML is accepted as the preset/config format.

### Phase 1: Light Field Core

Goal: Build topology, nodes, and neighbours.

Deliverables:

1. `line1d` topology.
2. `matrix3d` topology.
3. Neighbour lookup.
4. Boundary modes.
5. Unit tests.

Exit criteria:

1. A test can generate a 1D node list and expected neighbours.
2. A test can generate a 3D cube and expected neighbours.

### Phase 2: Controller Core, FSA, and Mock Controller

Goal: Prove the controller abstraction.

Deliverables:

1. Controller interface.
2. FSA controller.
3. Mock controller.
4. Seeded initialisation.
5. One or more FSA rule presets.
6. Frame output as semantic node values.

Exit criteria:

1. Same seed/config produces same frames.
2. FSA works on both 1D and 3D topologies.
3. Mock controller works on both 1D and 3D topologies.

### Phase 3: Theme and Frame Builder

Goal: Turn controller output into colour frames.

Deliverables:

1. HSL theme mapper.
2. Palette mapper.
3. HSL to RGB conversion.
4. Gamma correction.
5. Global luminance cap.

Exit criteria:

1. Controller output becomes RGB frames.
2. Luminance cap demonstrably changes output.

### Phase 4: Browser Visualiser

Goal: Make the system visible and tunable.

Deliverables:

1. React visualiser shell.
2. 1D fibre view.
3. Three.js cube view.
4. Playback controls.
5. Topology dimension controls.
6. Controller/theme selection.
7. Signal simulator panel.
8. Preset import/export.

Exit criteria:

1. User can preview a 1D fibre simulation.
2. User can preview a 3D cube simulation.
3. User can export a preset.

### Phase 5: Runtime Service

Goal: Run the same behaviour outside the browser.

Deliverables:

1. Config loader.
2. Runtime loop.
3. Mock output driver.
4. Basic API.
5. Safe blackout on stop.

Exit criteria:

1. Runtime can load exported visualiser preset.
2. Runtime can produce frames without browser.

### Phase 6: Pi Host and Rust ESP32 Hardware Spike

Goal: Run the TypeScript runtime on a Raspberry Pi 3/4 and drive real addressable LEDs through Rust firmware on ESP32.

Deliverables:

1. Raspberry Pi 3/4 running the TypeScript runtime.
2. Rust firmware on ESP32.
2. Short LED strip or small matrix.
3. Pi-to-ESP32 frame transport.
4. Home Assistant controls exposed by the Pi runtime.
5. Brightness and power limits verified on both runtime and firmware side where appropriate.

Exit criteria:

1. A visualiser preset runs on real LEDs.
2. Home Assistant can turn the sculpture runtime on/off.
3. Home Assistant or runtime can adjust brightness/max luminance.
4. ESP32 blackouts safely when frames stop arriving.

Optional parallel spike:

1. WLED receives frames on an ESP32 for comparison.
2. Raspberry Pi Pico receives frames over serial or network.
3. Compare setup complexity against Rust ESP32 firmware.

### Phase 7: Physical Mapping and Calibration

Goal: Make physical output match logical output.

Deliverables:

1. Mapping files.
2. Calibration files.
3. Index/chase/all-white/test modes.
4. Dead node handling.

Exit criteria:

1. Logical node order can be verified physically.
2. Mapping errors can be corrected without changing controller code.

### Phase 8: First Artwork Prototype

Goal: Build the fibre installation prototype.

Deliverables:

1. Fibre frame node count configured.
2. Physical LED mapping.
3. Fibre-specific visualiser mode tuned.
4. At least three presets.

Exit criteria:

1. The physical fibre artwork runs unattended.
2. HA can turn it on/off and select brightness/theme/preset.

### Phase 9: Cube Prototype

Goal: Validate 3D topology, mapping, and visualiser with real hardware.

Deliverables:

1. Small cube prototype.
2. 3D mapping debug view.
3. Cube-specific presets.
4. Scaling notes for larger cube.

Exit criteria:

1. Logical cube motion matches physical cube motion.
2. Wiring/mapping strategy is proven before larger build.

### Phase 10: Advanced Signal Controllers

Goal: Add real external signal-driven behaviours after the core runtime and hardware path are working.

Deliverables:

1. Real audio source.
2. Sound-reactive controller.
3. Signal recording/playback for repeatable testing.
4. Optional later radio/network source if the project returns to that direction.

Exit criteria:

1. Signal-driven controller can be tested with recorded input.
2. Live input produces stable, visually useful behaviour.

## 14. Testing Strategy

### 14.1 Unit Tests

1. Topology node generation.
2. Neighbour lookup.
3. Boundary modes.
4. Controller determinism.
5. Theme mapping.
6. HSL/RGB conversion.
7. Mapping conversion.

### 14.2 Visual Tests

1. 1D fibre preview renders without overlap.
2. 3D cube preview renders nonblank.
3. Playback controls work.
4. Preset import/export round-trips.

### 14.3 Hardware Tests

1. Single node test.
2. Chase test.
3. All red, green, blue, white.
4. Brightness cap test.
5. Mapping verification.
6. Power draw sanity check.
7. Restart and reconnect test.

### 14.4 Integration Tests

1. Visualiser preset loads in runtime.
2. Runtime sends frame to mock output.
3. Runtime sends frame to Rust ESP32 test device.
4. Home Assistant toggles power.
5. Home Assistant changes brightness or max luminance.

## 15. Risk Register

### R-1: Power and Heat Are Underestimated

Impact: High.

Mitigation:

1. Treat luminance cap as mandatory.
2. Size power supply conservatively.
3. Test current draw before final enclosure.
4. Avoid extended full-white tests.

### R-2: Physical Mapping Becomes Confusing

Impact: High.

Mitigation:

1. Keep mapping separate from topology.
2. Build mapping debugger early.
3. Use index/chase test modes.

### R-3: Home Assistant Scope Expands Too Early

Impact: Medium.

Mitigation:

1. Start with power, brightness, theme, preset.
2. Keep detailed controller editing in visualiser.

### R-4: Radio/Sound Inputs Become Too Open-Ended

Impact: Medium.

Mitigation:

1. Build signal abstraction first.
2. Use simulated and recorded signals before live hardware.
3. Define the first real signal source explicitly.

### R-5: Direct Hardware Driver Locks the Architecture

Impact: Medium.

Mitigation:

1. Use output driver interface.
2. Start with Rust ESP32 firmware behind an output driver.
3. Keep WLED optional for fast prototyping only.

### R-6: Visualiser Diverges from Runtime

Impact: High.

Mitigation:

1. Share core engine code.
2. Export/import the same preset format.
3. Test deterministic frame generation.

## 16. Immediate Next Questions

The next planning pass should answer these first:

1. What is the likely fibre node count?
2. Should the first implementation focus on the fibre piece or the cube visualiser?
3. Should the first Pi-to-ESP32 transport be USB serial, UDP over Wi-Fi, or something else?
4. What approximate maximum physical size do you imagine for the cube after the 4x4x4 prototype?
5. Should Home Assistant select presets, themes, or both?
6. Should detailed controller editing remain only in the visualiser?

## 17. Source Notes

The hardware and Home Assistant sections were checked against current official documentation on 2026-07-16:

1. Raspberry Pi 4 Model B: https://www.raspberrypi.com/products/raspberry-pi-4-model-b/
2. Raspberry Pi 3 Model B+: https://www.raspberrypi.com/products/raspberry-pi-3-model-b-plus/
3. Home Assistant MQTT integration: https://www.home-assistant.io/integrations/mqtt/
4. Home Assistant WLED integration, retained for optional prototypes: https://www.home-assistant.io/integrations/wled/
5. WLED compatible hardware, retained for optional prototypes: https://kno.wled.ge/basics/compatible-hardware/
6. ESPHome FastLED/addressable light, retained for optional prototypes: https://esphome.io/components/light/fastled/

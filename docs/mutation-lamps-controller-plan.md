# Mutation Lamps Controller Plan

## Goal

Build a controller inspired by a mutation/linear-reaction interpretation of
TeamLab-style resonating lamps. Nodes normally rest in a low-luminance base
colour. Rare spark events flash high, walk a single frontier through random
neighbours, optionally mutate their spark colour, and may eventually mutate the
installation's base colour.

## Ordered Implementation

1. State model
   - Track global `baseColour`, starting at white.
   - Track per-node phase: `low`, `rising`, `high`, `decaying`.
   - Track per-node energy in `[0, 1]`.
   - Track per-node spark colour, falling back to `baseColour`.
   - Track per-node rise colour, so mutated sparks tween from the current
     displayed low colour into their event colour while rising.
   - Track per-node return colour, so decaying nodes fade toward the base
     colour chosen when they were sparked rather than whatever global base
     colour is current later.
   - Track whether a node is carrying a mutated spark.

2. Deterministic random source
   - Add seeded PRNG inside `mutationLamps.ts`.
   - Re-seed when `seed` or topology signature changes.
   - Keep tests deterministic for spark creation, propagation, and mutation.

3. Spark creation
   - When no spark event is active, roll against `sparkChance`.
   - A new event chooses one random low starting node.
   - The starting node starts at low energy and enters `rising`.
   - Spark colour is decided once at event start: it starts at `baseColour`,
     then may mutate by `sparkMutationRate`.
   - Mutated sparks roll against `whiteMutationRate`; a successful roll makes
     the event white instead of hue-shifted.
   - If a mutated spark will mutate the base, roll that at spark start and
     store the event's future base colour.
   - `sparkMutationRate` is event-level, so defaults should be visibly higher
     than an old per-node mutation probability.

4. Low-to-high transition
   - Apply `lowToHighRate` while a spark is rising.
   - Blend colour from the node's stored rise colour toward the event spark
     colour as energy rises.
   - Move to `high` when energy reaches `1`.
   - Hold in `high` for `decayDelayTicks` controller steps before decay starts.
   - Render high nodes with stronger intensity and their spark colour.

5. Propagation
   - An active event rolls against `sparkPropagationRate`.
   - Values above `1` take that many guaranteed frontier steps per tick, plus
     a fractional probability for one extra step.
   - Its single frontier picks one random unvisited neighbour.
   - If the frontier has no valid unvisited neighbours, choose a random
     unvisited low node as the next starting point for the same event.
   - Continue until every node has been visited by the event.
   - Nodes receive at most one spark at a time.
   - Carry the event colour and planned return colour into every triggered node
     without further mutation.

6. High-to-low decay
   - Apply `highToLowDecayRate` while decaying.
   - Blend colour from the spark colour back toward the node's stored return
     colour as energy falls.
   - Move back to `low` when energy reaches `0`.
   - Low nodes render with low intensity and current global `baseColour`.

7. Base colour mutation
   - When a mutated spark event starts, roll against `baseColourMutationRate`.
   - When a successful base-mutating event has visited every node, permanently
     set global `baseColour` to the event's planned base colour.

8. Visualiser controls
   - Keep current controls: spark, spread, mutate, rise, base, delay, decay,
     low.
   - Add `sparkHueMode`: `global` or `bounded-drift`.
   - Add `whiteMutationRate` for the special-case white mutation roll.
   - Candidate additions: high hold time, mutation hue range, max active sparks.

9. Tests
   - Low-state test.
   - Deterministic spontaneous spark test.
   - Linear propagation-to-neighbour test.
   - Dead-end restart-until-complete test.
   - Spark hue mutation test.
   - Base hue mutation test.
   - Decay-to-low test.
   - High-state decay delay test.

## Decisions

1. Spark events choose one random neighbour per propagation roll.
2. A node can receive only one spark at a time.
3. Hue mutation is selectable: globally random or bounded drift.
4. Base colour mutation is permanent.
5. No `maxActiveSparks` guard for now; density should be controlled by spark
   and propagation rates.

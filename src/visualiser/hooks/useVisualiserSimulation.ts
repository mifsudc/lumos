import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import {
  buildRgbFrame,
  createFrequencyBandsController,
  createLightField,
  createMutationLampsController,
  createMockController,
  getNeighbours,
  type ControllerEvent,
  type ControllerFrame,
  type LightController,
  type NeighbourConfig,
  type RgbFrame,
  type SignalSnapshot,
  type ThemeConfig,
  type TopologyConfig,
} from "../../index.ts";
import {
  controllerParamsFromSettings,
  type VisualiserSettings,
} from "../settings.ts";

export type VisualiserEventLogEntry = ControllerEvent & {
  frameNumber: number;
  id: number;
  timeMs: number;
};

const maxEventLogEntries = 48;

export const useVisualiserSimulation = (
  settings: VisualiserSettings,
  isPlaying: boolean,
  signals: SignalSnapshot = {},
) => {
  const [frameNumber, setFrameNumber] = useState(0);
  const [controllerFrame, setControllerFrame] = useState<ControllerFrame>({
    nodes: [],
  });
  const [simulationError, setSimulationError] = useState<string | null>(null);
  const [eventLog, setEventLog] = useState<VisualiserEventLogEntry[]>([]);
  const controllerRef = useRef<LightController | null>(null);
  const eventSequenceRef = useRef(0);
  const lastTimeRef = useRef<number>(performance.now());
  const signalsRef = useRef<SignalSnapshot>(signals);
  const stepAccumulatorRef = useRef(0);

  const topology = useMemo<TopologyConfig>(() => {
    if (settings.topologyKind === "line1d") {
      return {
        kind: "line1d",
        length: settings.lineLength,
        physicalDisplay: "verticalFibres",
      };
    }

    return {
      kind: "matrix3d",
      width: settings.cubeSize,
      height: settings.cubeSize,
      depth: settings.cubeSize,
    };
  }, [settings.cubeSize, settings.lineLength, settings.topologyKind]);

  const field = useMemo(() => createLightField(topology), [topology]);

  const neighbourConfig = useMemo<NeighbourConfig>(() => {
    if (settings.topologyKind === "line1d") {
      return {
        mode: "line-left-right",
        boundary: settings.boundary,
      };
    }

    return {
      mode: "cube-6",
      boundary: settings.boundary,
    };
  }, [settings.boundary, settings.topologyKind]);

  const theme = useMemo<ThemeConfig>(
    () => ({
      id: "workbench-gradient",
      mode: "hsl-gradient",
      maxLuminance: 0.65,
      gamma: 2.2,
      params: {
        baseHue: settings.baseHue,
        hueRange: settings.hueRange,
        saturation: 0.92,
        lightness: 0.56,
      },
    }),
    [settings.baseHue, settings.hueRange],
  );

  const rgbFrame = useMemo<RgbFrame>(() => {
    return buildRgbFrame(controllerFrame, {
      theme,
      brightnessScale: settings.brightnessScale,
    });
  }, [controllerFrame, settings.brightnessScale, theme]);

  const appendFrameEvents = (
    frame: ControllerFrame,
    nextFrameNumber: number,
    timeMs: number,
  ) => {
    const entries = createLogEntries(
      frame.events,
      nextFrameNumber,
      timeMs,
      eventSequenceRef,
    );

    if (entries.length === 0) {
      return;
    }

    setEventLog((current) =>
      [...entries.reverse(), ...current].slice(0, maxEventLogEntries),
    );
  };

  useEffect(() => {
    signalsRef.current = signals;
  }, [signals]);

  const initialiseController = () => {
    try {
      const controller = createController(settings.controllerKind);

      controller.initialise({
        field,
        getNeighbours: (nodeId) => getNeighbours(field, nodeId, neighbourConfig),
        seed: settings.seed,
      });

      const initialFrame = controller.update({
        timeMs: 0,
        deltaMs: 0,
        frameNumber: 0,
        signals: signalsRef.current,
        params: controllerParamsFromSettings(settings),
      });

      controllerRef.current = controller;
      eventSequenceRef.current = 0;
      stepAccumulatorRef.current = 0;
      lastTimeRef.current = performance.now();
      setFrameNumber(0);
      setControllerFrame(initialFrame);
      setEventLog(createLogEntries(initialFrame.events, 0, 0, eventSequenceRef));
      setSimulationError(null);
    } catch (error) {
      controllerRef.current = null;
      setControllerFrame({ nodes: [] });
      setEventLog([]);
      setSimulationError(formatSimulationError(error));
    }
  };

  useEffect(() => {
    initialiseController();
  }, [field, neighbourConfig, settings.controllerKind, settings.seed]);

  useEffect(() => {
    if (!isPlaying) {
      lastTimeRef.current = performance.now();
      return;
    }

    let animationFrameId = 0;

    const tick = (timeMs: number) => {
      const deltaMs = timeMs - lastTimeRef.current;
      lastTimeRef.current = timeMs;

      const controller = controllerRef.current;

      if (controller) {
        if (
          settings.controllerKind === "mock" ||
          settings.controllerKind === "frequency-bands"
        ) {
          const nextFrameNumber = frameNumber + 1;
          try {
            const nextFrame = controller.update({
              timeMs,
              deltaMs,
              frameNumber: nextFrameNumber,
              signals: signalsRef.current,
              params: controllerParamsFromSettings(settings),
            });

            setFrameNumber(nextFrameNumber);
            setControllerFrame(nextFrame);
            appendFrameEvents(nextFrame, nextFrameNumber, timeMs);
            setSimulationError(null);
          } catch (error) {
            controllerRef.current = null;
            setSimulationError(formatSimulationError(error));
            return;
          }
        } else {
          stepAccumulatorRef.current += deltaMs;
          const msPerStep = 1000 / (1 + settings.speed * 8);

          if (stepAccumulatorRef.current >= msPerStep) {
            stepAccumulatorRef.current = 0;
            setFrameNumber((currentFrameNumber) => {
              const nextFrameNumber = currentFrameNumber + 1;
              try {
                const nextFrame = controller.update({
                  timeMs,
                  deltaMs,
                  frameNumber: nextFrameNumber,
                  signals: signalsRef.current,
                  params: controllerParamsFromSettings(settings),
                });

                setControllerFrame(nextFrame);
                appendFrameEvents(nextFrame, nextFrameNumber, timeMs);
                setSimulationError(null);
              } catch (error) {
                controllerRef.current = null;
                setSimulationError(formatSimulationError(error));
                return currentFrameNumber;
              }

              return nextFrameNumber;
            });
          }
        }
      }

      animationFrameId = requestAnimationFrame(tick);
    };

    animationFrameId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(animationFrameId);
  }, [frameNumber, isPlaying, settings]);

  const step = () => {
    const controller = controllerRef.current;

    if (!controller) {
      return;
    }

    const nextFrameNumber = frameNumber + 1;
    const timeMs = performance.now();
    try {
      const nextFrame = controller.update({
        timeMs,
      deltaMs: 16,
      frameNumber: nextFrameNumber,
      signals: signalsRef.current,
      params: controllerParamsFromSettings(settings),
    });

      setFrameNumber(nextFrameNumber);
      setControllerFrame(nextFrame);
      appendFrameEvents(nextFrame, nextFrameNumber, timeMs);
      setSimulationError(null);
    } catch (error) {
      controllerRef.current = null;
      setSimulationError(formatSimulationError(error));
    }
  };

  return {
    eventLog,
    field,
    frameNumber,
    initialiseController,
    rgbFrame,
    simulationError,
    step,
  };
};

const createLogEntries = (
  events: ControllerEvent[] | undefined,
  frameNumber: number,
  timeMs: number,
  eventSequenceRef: MutableRefObject<number>,
): VisualiserEventLogEntry[] => {
  return (events ?? []).map((event) => {
    eventSequenceRef.current += 1;

    return {
      ...event,
      frameNumber,
      id: eventSequenceRef.current,
      timeMs,
    };
  });
};

const createController = (controllerKind: VisualiserSettings["controllerKind"]) => {
  if (controllerKind === "mock") {
    return createMockController();
  }

  if (controllerKind === "frequency-bands") {
    return createFrequencyBandsController();
  }

  return createMutationLampsController();
};

const formatSimulationError = (error: unknown): string => {
  return error instanceof Error ? error.message : "Simulation failed.";
};

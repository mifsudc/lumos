import { useMemo, useState } from "react";
import { parsePresetYaml, stringifyPresetYaml } from "../index.ts";
import { ControlPanel } from "./components/ControlPanel.tsx";
import { PreviewPanel } from "./components/PreviewPanel.tsx";
import { useAudioSpectrum } from "./hooks/useAudioSpectrum.ts";
import { useUiThemeMode } from "./hooks/useUiThemeMode.ts";
import { useVisualiserSimulation } from "./hooks/useVisualiserSimulation.ts";
import {
  defaultSettings,
  presetFromVisualiserSettings,
  visualiserSettingsFromPreset,
  type VisualiserSettings,
} from "./settings.ts";

export const App = () => {
  const [settings, setSettings] = useState<VisualiserSettings>(defaultSettings);
  const effectiveSettings = { ...defaultSettings, ...settings };
  const [isPlaying, setIsPlaying] = useState(true);
  const [showEventLog, setShowEventLog] = useState(false);
  const {
    audioElementRef,
    audioError,
    audioFileName,
    audioSpectrum,
    audioUrl,
    clearAudioFile,
    ensureAudioGraph,
    selectAudioFile,
  } = useAudioSpectrum();
  const signalSnapshot = useMemo(
    () => ({
      audioSpectrum,
    }),
    [audioSpectrum],
  );
  const { toggleUiThemeMode, uiThemeMode } = useUiThemeMode();
  const {
    eventLog,
    field,
    frameNumber,
    initialiseController,
    rgbFrame,
    simulationError,
    step,
  } =
    useVisualiserSimulation(effectiveSettings, isPlaying, signalSnapshot);

  const updateSetting = <Key extends keyof VisualiserSettings>(
    key: Key,
    value: VisualiserSettings[Key],
  ) => {
    setSettings((current) => ({ ...defaultSettings, ...current, [key]: value }));
  };

  const importPreset = async (file: File) => {
    try {
      const preset = parsePresetYaml(await file.text());
      setSettings(visualiserSettingsFromPreset(preset));
    } catch (error) {
      window.alert(
        error instanceof Error
          ? `Could not import preset: ${error.message}`
          : "Could not import preset.",
      );
    }
  };

  const exportPreset = () => {
    const preset = presetFromVisualiserSettings(effectiveSettings);
    const blob = new Blob([stringifyPresetYaml(preset)], {
      type: "text/yaml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slugify(preset.name)}.yaml`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="app-shell" data-theme={uiThemeMode}>
      <ControlPanel
        audioElementRef={audioElementRef}
        audioError={audioError}
        audioFileName={audioFileName}
        audioUrl={audioUrl}
        frameNumber={frameNumber}
        isPlaying={isPlaying}
        nodeCount={field.nodes.length}
        settings={effectiveSettings}
        uiThemeMode={uiThemeMode}
        onAudioPlaybackStart={ensureAudioGraph}
        onClearAudioFile={clearAudioFile}
        onExportPreset={exportPreset}
        onImportPreset={(file) => void importPreset(file)}
        onReset={initialiseController}
        onSelectAudioFile={selectAudioFile}
        onStep={step}
        onTogglePlayback={() => setIsPlaying((current) => !current)}
        onToggleUiThemeMode={toggleUiThemeMode}
        onUpdateSetting={updateSetting}
      />
      <PreviewPanel
        error={simulationError}
        eventLog={eventLog}
        field={field}
        frame={rgbFrame}
        showEventLog={showEventLog}
        settings={effectiveSettings}
        onToggleEventLog={() => setShowEventLog((current) => !current)}
      />
    </div>
  );
};

const slugify = (value: string): string => {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "light-sculpture-preset"
  );
};

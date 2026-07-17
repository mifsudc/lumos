import {
  Download,
  Moon,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sun,
  Upload,
} from "lucide-react";
import { useRef } from "react";
import type { BoundaryMode } from "../../index.ts";
import type { UiThemeMode, VisualiserSettings } from "../settings.ts";
import { Metric, NumberControl, SegmentedControl } from "./basicControls.tsx";

export const ControlPanel = ({
  frameNumber,
  isPlaying,
  nodeCount,
  onReset,
  onExportPreset,
  onImportPreset,
  onStep,
  onTogglePlayback,
  onToggleUiThemeMode,
  onUpdateSetting,
  settings,
  uiThemeMode,
}: {
  frameNumber: number;
  isPlaying: boolean;
  nodeCount: number;
  onReset: () => void;
  onExportPreset: () => void;
  onImportPreset: (file: File) => void;
  onStep: () => void;
  onTogglePlayback: () => void;
  onToggleUiThemeMode: () => void;
  onUpdateSetting: <Key extends keyof VisualiserSettings>(
    key: Key,
    value: VisualiserSettings[Key],
  ) => void;
  settings: VisualiserSettings;
  uiThemeMode: UiThemeMode;
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <aside className="control-panel">
      <header className="app-header">
        <div>
          <h1>Light Sculpture</h1>
          <p>{nodeCount} nodes</p>
        </div>
        <button
          aria-label={
            uiThemeMode === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          className="icon-button"
          type="button"
          onClick={onToggleUiThemeMode}
        >
          {uiThemeMode === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>

      <section className="control-group">
        <h2>Preset</h2>
        <div className="toolbar" role="toolbar" aria-label="Preset controls">
          <button
            aria-label="Import preset"
            className="icon-button"
            type="button"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={18} />
          </button>
          <button
            aria-label="Export preset"
            className="icon-button"
            type="button"
            onClick={onExportPreset}
          >
            <Download size={18} />
          </button>
        </div>
        <input
          ref={fileInputRef}
          accept=".yaml,.yml,text/yaml,text/x-yaml"
          className="visually-hidden"
          type="file"
          onChange={(event) => {
            const file = event.target.files?.[0];

            if (file) {
              onImportPreset(file);
            }

            event.target.value = "";
          }}
        />
      </section>

    <section className="control-group">
      <h2>Playback</h2>
      <div className="toolbar" role="toolbar" aria-label="Playback controls">
        <button
          aria-label={isPlaying ? "Pause" : "Play"}
          className="icon-button primary"
          type="button"
          onClick={onTogglePlayback}
        >
          {isPlaying ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button
          aria-label="Step"
          className="icon-button"
          type="button"
          onClick={onStep}
        >
          <SkipForward size={18} />
        </button>
        <button
          aria-label="Reset"
          className="icon-button"
          type="button"
          onClick={onReset}
        >
          <RotateCcw size={18} />
        </button>
      </div>
      <Metric label="Frame" value={frameNumber.toString()} />
    </section>

    <section className="control-group">
      <h2>Topology</h2>
      <SegmentedControl
        value={settings.topologyKind}
        options={[
          ["line1d", "Fibres"],
          ["matrix3d", "Cube"],
        ]}
        onChange={(value) => onUpdateSetting("topologyKind", value)}
      />

      {settings.topologyKind === "line1d" ? (
        <NumberControl
          label="Fibres"
          max={50}
          min={8}
          step={1}
          value={settings.lineLength}
          onChange={(value) => onUpdateSetting("lineLength", value)}
        />
      ) : (
        <NumberControl
          label="Cube"
          max={10}
          min={2}
          step={1}
          value={settings.cubeSize}
          onChange={(value) => onUpdateSetting("cubeSize", value)}
        />
      )}
    </section>

    <section className="control-group">
      <h2>Controller</h2>
      <SegmentedControl
        value={settings.controllerKind}
        options={[
          ["mock", "Mock"],
          ["mutation-lamps", "Resonating Lamps"],
        ]}
        onChange={(value) => onUpdateSetting("controllerKind", value)}
      />
      <label className="select-row">
        <span>Boundary</span>
        <select
          value={settings.boundary}
          onChange={(event) =>
            onUpdateSetting("boundary", event.target.value as BoundaryMode)
          }
        >
          <option value="wrap">Wrap</option>
          <option value="dead-edge">Dead</option>
          <option value="clamp">Clamp</option>
          <option value="mirror">Mirror</option>
        </select>
      </label>
      <NumberControl
        label="Speed"
        max={4}
        min={0}
        step={0.1}
        value={settings.speed}
        onChange={(value) => onUpdateSetting("speed", value)}
      />
      {settings.controllerKind === "mutation-lamps" ? (
        <>
          <NumberControl
            label="Seed"
            max={9999}
            min={1}
            step={1}
            value={settings.seed}
            onChange={(value) => onUpdateSetting("seed", value)}
          />
          <NumberControl
            label="Spark"
            max={0.05}
            min={0}
            precision={3}
            step={0.001}
            value={settings.sparkChance}
            onChange={(value) => onUpdateSetting("sparkChance", value)}
          />
          <NumberControl
            label="Spread"
            max={5}
            min={0}
            step={0.01}
            value={settings.sparkPropagationRate}
            onChange={(value) => onUpdateSetting("sparkPropagationRate", value)}
          />
          <NumberControl
            label="Mutate"
            max={1}
            min={0}
            step={0.01}
            value={settings.sparkMutationRate}
            onChange={(value) => onUpdateSetting("sparkMutationRate", value)}
          />
          <NumberControl
            label="White"
            max={1}
            min={0}
            step={0.01}
            value={settings.whiteMutationRate}
            onChange={(value) => onUpdateSetting("whiteMutationRate", value)}
          />
          <div className="select-row">
            <span>Hue</span>
            <SegmentedControl
              value={settings.sparkHueMode}
              options={[
                ["bounded-drift", "Drift"],
                ["global", "Global"],
              ]}
              onChange={(value) => onUpdateSetting("sparkHueMode", value)}
            />
          </div>
          <NumberControl
            label="Rise"
            max={1}
            min={0}
            step={0.01}
            value={settings.lowToHighRate}
            onChange={(value) => onUpdateSetting("lowToHighRate", value)}
          />
          <NumberControl
            label="Base"
            max={0.5}
            min={0}
            step={0.01}
            value={settings.baseColourMutationRate}
            onChange={(value) => onUpdateSetting("baseColourMutationRate", value)}
          />
          <NumberControl
            label="Decay"
            max={0.1}
            min={0}
            precision={3}
            step={0.001}
            value={settings.highToLowDecayRate}
            onChange={(value) => onUpdateSetting("highToLowDecayRate", value)}
          />
          <NumberControl
            label="Low"
            max={1}
            min={0}
            step={0.01}
            value={settings.lowIntensity}
            onChange={(value) => onUpdateSetting("lowIntensity", value)}
          />
        </>
      ) : null}
    </section>

    <section className="control-group">
      <h2>Theme</h2>
      <NumberControl
        label="Hue"
        max={360}
        min={0}
        step={1}
        value={settings.baseHue}
        onChange={(value) => onUpdateSetting("baseHue", value)}
      />
      <NumberControl
        label="Range"
        max={360}
        min={0}
        step={1}
        value={settings.hueRange}
        onChange={(value) => onUpdateSetting("hueRange", value)}
      />
      <NumberControl
        label="Limit"
        max={1}
        min={0}
        step={0.01}
        value={settings.brightnessScale}
        onChange={(value) => onUpdateSetting("brightnessScale", value)}
      />
    </section>
    </aside>
  );
};

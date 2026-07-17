import { ListCollapse } from "lucide-react";
import type { HslColor, LightField, RgbFrame } from "../../index.ts";
import type { VisualiserEventLogEntry } from "../hooks/useVisualiserSimulation.ts";
import { controllerLabel, topologyLabel, type VisualiserSettings } from "../settings.ts";
import { CubeView } from "./CubeView.tsx";
import { FibreView } from "./FibreView.tsx";

export const PreviewPanel = ({
  error,
  eventLog,
  field,
  frame,
  onToggleEventLog,
  showEventLog,
  settings,
}: {
  error: string | null;
  eventLog: VisualiserEventLogEntry[];
  field: LightField;
  frame: RgbFrame;
  onToggleEventLog: () => void;
  showEventLog: boolean;
  settings: VisualiserSettings;
}) => (
  <main className={showEventLog ? "preview-area with-event-sidebar" : "preview-area"}>
    <div className="preview-toolbar">
      <div>
        <span className="mode-label">{topologyLabel(settings.topologyKind)}</span>
        <strong>{controllerLabel(settings.controllerKind)}</strong>
      </div>
      <div className="preview-toolbar-actions">
        {error ? <div className="simulation-error">{error}</div> : null}
        <button
          aria-label={showEventLog ? "Hide event log" : "Show event log"}
          className={showEventLog ? "icon-button primary" : "icon-button"}
          title={showEventLog ? "Hide event log" : "Show event log"}
          type="button"
          onClick={onToggleEventLog}
        >
          <ListCollapse size={18} />
        </button>
      </div>
    </div>
    <div className="preview-content">
      <div className="preview-stage">
        {settings.topologyKind === "line1d" ? (
          <FibreView frame={frame} />
        ) : (
          <CubeView field={field} frame={frame} />
        )}
      </div>
      {showEventLog ? <EventFeed entries={eventLog} field={field} /> : null}
    </div>
  </main>
);

const EventFeed = ({
  entries,
  field,
}: {
  entries: VisualiserEventLogEntry[];
  field: LightField;
}) => (
  <section className="event-feed" aria-label="Event log">
    <div className="event-feed-header">
      <span className="mode-label">Events</span>
      <strong>{entries.length}</strong>
    </div>
    <div className="event-feed-list">
      {entries.length === 0 ? (
        <div className="event-feed-empty">No events yet</div>
      ) : (
        entries.map((entry) => (
          <div className="event-row" key={entry.id}>
            <span className="event-frame">#{entry.frameNumber}</span>
            <span className="event-message">{formatEvent(entry, field)}</span>
            {"hsl" in entry ? <ColourSwatch hsl={entry.hsl} /> : null}
          </div>
        ))
      )}
    </div>
  </section>
);

const ColourSwatch = ({ hsl }: { hsl: HslColor }) => (
  <span
    aria-label={formatColour(hsl)}
    className="colour-swatch"
    title={formatColour(hsl)}
    style={{ backgroundColor: `hsl(${hsl.h} ${hsl.s * 100}% ${hsl.l * 100}%)` }}
  />
);

const formatEvent = (
  entry: VisualiserEventLogEntry,
  field: LightField,
): string => {
  if (entry.kind === "spark-trigger") {
    return `Spark trigger at ${formatLocation(field, entry.nodeId)}`;
  }

  if (entry.kind === "spark-trigger-mutation") {
    return `Spark trigger at ${formatLocation(field, entry.nodeId)} with ${formatColour(entry.hsl)}`;
  }

  if (entry.kind === "spark-complete") {
    return `Spark complete at ${formatLocation(field, entry.nodeId)}`;
  }

  return `Base mutation to ${formatColour(entry.hsl)}`;
};

const formatLocation = (field: LightField, nodeId: string): string => {
  const node = field.nodeById.get(nodeId);

  if (!node) {
    return nodeId;
  }

  if (field.topology.kind === "line1d") {
    return `fibre ${node.position.x + 1}`;
  }

  return `${node.position.x},${node.position.y},${node.position.z}`;
};

const formatColour = (hsl: HslColor): string => {
  return `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s * 100)}%, ${Math.round(
    hsl.l * 100,
  )}%)`;
};

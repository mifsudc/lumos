import { rgbToBytes, type RgbFrame } from "../../index.ts";

export const FibreView = ({ frame }: { frame: RgbFrame }) => {
  return (
    <div className="fibre-frame">
      <div
        className="fibre-field"
        style={{ gridTemplateColumns: `repeat(${frame.nodes.length}, 1fr)` }}
      >
        {frame.nodes.map((node) => {
          const [r, g, b] = rgbToBytes(node.rgb);
          const color = `rgb(${r} ${g} ${b})`;

          return (
            <div
              className="fibre-line"
              key={node.nodeId}
              style={{
                backgroundColor: color,
                boxShadow: `0 0 12px ${color}`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

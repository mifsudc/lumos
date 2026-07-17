export const NumberControl = ({
  label,
  max,
  min,
  onChange,
  precision,
  step,
  value,
}: {
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  precision?: number;
  step: number;
  value: number;
}) => {
  const displayValue = Number.isFinite(value) ? value : min;

  return (
    <label className="number-row">
      <span>{label}</span>
      <input
        max={max}
        min={min}
        step={step}
        type="range"
        value={displayValue}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <output>
        {Number.isInteger(displayValue)
          ? displayValue
          : displayValue.toFixed(precision ?? 2)}
      </output>
    </label>
  );
};

export const SegmentedControl = <Value extends string>({
  onChange,
  options,
  value,
}: {
  onChange: (value: Value) => void;
  options: Array<[Value, string]>;
  value: Value;
}) => (
  <div className="segmented-control">
    {options.map(([optionValue, label]) => (
      <button
        className={optionValue === value ? "active" : ""}
        key={optionValue}
        type="button"
        onClick={() => onChange(optionValue)}
      >
        {label}
      </button>
    ))}
  </div>
);

export const Metric = ({ label, value }: { label: string; value: string }) => (
  <div className="metric">
    <span>{label}</span>
    <strong>{value}</strong>
  </div>
);

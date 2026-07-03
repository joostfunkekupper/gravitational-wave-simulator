// A labelled range slider. The label sits on the left, the current value on
// the right, matching the .gw-control layout in the stylesheet.
export default function RangeControl({
  label, value, display, min, max, step, onChange, ariaLabel,
}) {
  return (
    <div className="gw-control">
      <label>
        {label}
        <span className="val">{display ?? value}</span>
      </label>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={ariaLabel ?? (typeof label === "string" ? label : undefined)}
      />
    </div>
  );
}

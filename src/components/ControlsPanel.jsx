import { DISTANCE_PRESETS } from "../physics";
import { fmtDistance } from "../format";
import RangeControl from "./RangeControl";
import Readouts from "./Readouts";

const TONE_COLORS = {
  dim: "#8A97AD",
  ok: "#7EF0D4",
  warn: "#F2C46A",
  danger: "#F27E6A",
};

// The right-hand aside: system size, mass sliders, orbit + spin, distance,
// numeric read-outs, detectability status, and playback buttons.
export default function ControlsPanel({
  numBH, setNumBH,
  masses,
  freq, setFreq,
  spin, setSpin,
  logDist, setLogDist,
  distLy,
  derived,
  eventState, running, setRunning,
  triggerMerger, resetSystem,
}) {
  const toneColor = TONE_COLORS[derived.det.tone];

  return (
    <aside className="gw-panel">
      <div>
        <div className="gw-section-label">System</div>
        <div className="gw-seg" role="group" aria-label="Number of black holes">
          {[2, 3].map((n) => (
            <button
              key={n}
              className={numBH === n ? "on" : ""}
              onClick={() => setNumBH(n)}
            >
              {n} black holes
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="gw-section-label">Masses</div>
        {masses.map(([label, val, set]) => (
          <RangeControl
            key={label}
            label={label}
            value={val}
            display={`${val} M☉`}
            min={5}
            max={100}
            step={1}
            onChange={set}
          />
        ))}
      </div>

      <div>
        <div className="gw-section-label">Orbit &amp; spin</div>
        <RangeControl
          label="Wave frequency"
          value={freq}
          display={`${freq} Hz`}
          min={20}
          max={300}
          step={5}
          onChange={setFreq}
        />
        <RangeControl
          label="Effective spin χ"
          value={spin}
          display={spin.toFixed(2)}
          min={-0.9}
          max={0.9}
          step={0.05}
          onChange={setSpin}
          ariaLabel="Effective spin"
        />
      </div>

      <div>
        <div className="gw-section-label">Distance to Earth</div>
        <RangeControl
          label="Distance"
          value={logDist}
          display={fmtDistance(distLy)}
          min={-2}
          max={10}
          step={0.01}
          onChange={setLogDist}
          ariaLabel="Distance to Earth (log scale)"
        />
        <select
          className="gw-select"
          value=""
          aria-label="Distance presets"
          onChange={(e) => {
            if (e.target.value) setLogDist(Math.log10(Number(e.target.value)));
          }}
        >
          <option value="">Jump to a known distance…</option>
          {DISTANCE_PRESETS.map((p) => (
            <option key={p.label} value={p.ly}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="gw-section-label">Measured at Earth</div>
        <Readouts
          mc={derived.mc}
          h={derived.h}
          dD={derived.dD}
          exag={derived.exag}
        />
      </div>

      <div
        className="gw-status"
        style={{ borderColor: toneColor, color: toneColor }}
      >
        {derived.det.label}
      </div>

      <div className="gw-actions">
        <button
          className="gw-btn"
          onClick={eventState === "merged" ? resetSystem : triggerMerger}
          disabled={eventState === "chirping" || eventState === "ringdown"}
        >
          {eventState === "merged"
            ? "Reset binary"
            : eventState === "inspiral"
              ? "Play the merger"
              : "Merging…"}
        </button>
        <button
          className="gw-btn secondary"
          onClick={() => setRunning((r) => !r)}
        >
          {running ? "Pause" : "Resume"}
        </button>
      </div>

      <p className="gw-note">
        Amplitudes are anchored to{" "}
        <a
          className="gw-link"
          href="https://en.wikipedia.org/wiki/GW150914"
          target="_blank"
          rel="noopener noreferrer"
        >
          GW150914
        </a>
        {" "}and scale with chirp mass, wave frequency and 1/distance. The
        wobble you see is log-scaled: every step closer or heavier looks
        visibly stronger, while the readouts report the true (usually
        microscopic) strain.
      </p>
    </aside>
  );
}

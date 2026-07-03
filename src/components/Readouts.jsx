import { fmtLength, fmtSci } from "../format";

// Numeric read-outs for the current physics: chirp mass, peak strain,
// Δ Earth diameter, and the animation exaggeration factor.
export default function Readouts({ mc, h, dD, exag }) {
  return (
    <div className="gw-readout">
      <span className="k">Chirp mass</span>
      <span className="v">{mc.toFixed(1)} M☉</span>

      <span className="k">Peak strain h</span>
      <span className="v">{fmtSci(h)}</span>

      <span className="k">Δ Earth diameter</span>
      <span className="v">{fmtLength(dD)}</span>

      <span className="k">Animation exaggerated</span>
      <span className="v gw-exag">
        {exag <= 1 ? "true scale" : `×${fmtSci(exag, 1)}`}
      </span>
    </div>
  );
}

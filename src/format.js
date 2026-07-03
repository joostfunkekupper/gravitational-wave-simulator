// ---------------------------------------------------------------------------
// Number and unit formatting helpers
// ---------------------------------------------------------------------------
const SUP = {
  "-": "⁻",
  0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴",
  5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹",
};

export const sup = (n) =>
  String(n)
    .split("")
    .map((c) => SUP[c] || c)
    .join("");

export function fmtSci(x, digits = 2) {
  if (!isFinite(x) || x === 0) return "0";
  const e = Math.floor(Math.log10(Math.abs(x)));
  const m = x / Math.pow(10, e);
  return `${m.toFixed(digits)} × 10${sup(e)}`;
}

const LENGTH_UNITS = [
  [1e9, "Gm"], [1e6, "Mm"], [1e3, "km"], [1, "m"], [1e-3, "mm"],
  [1e-6, "µm"], [1e-9, "nm"], [1e-12, "pm"], [1e-15, "fm"], [1e-18, "am"],
];

export function fmtLength(m) {
  if (!isFinite(m) || m === 0) return "0 m";
  for (const [scale, unit] of LENGTH_UNITS) {
    if (Math.abs(m) >= scale) {
      const v = m / scale;
      return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)} ${unit}`;
    }
  }
  return `${fmtSci(m)} m`;
}

export function fmtDistance(ly) {
  if (ly >= 1e9) return `${(ly / 1e9).toFixed(2)} Gly`;
  if (ly >= 1e6) return `${(ly / 1e6).toFixed(2)} Mly`;
  if (ly >= 1e3) return `${(ly / 1e3).toFixed(1)} kly`;
  if (ly >= 1) return `${ly.toFixed(2)} ly`;
  const au = ly * 63241;
  return `${ly.toFixed(3)} ly (${au >= 100 ? au.toFixed(0) : au.toFixed(1)} AU)`;
}

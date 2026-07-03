// ---------------------------------------------------------------------------
// Physics (stylized but plausible)
// Scaling anchored to GW150914: Mc ≈ 28 M☉ at ~1.34 Gly produced h ≈ 1e-21
// h ∝ Mc^(5/3) · f^(2/3) / D
// ---------------------------------------------------------------------------
export const H_REF = 1.0e-21;
export const MC_REF = 28.1; // solar masses
export const D_REF_LY = 1.337e9; // 410 Mpc in light years
export const F_REF = 150; // Hz
export const EARTH_DIAMETER_M = 1.2742e7;

// Log-compressed visual response: stronger strain -> visibly bigger wobble.
// Maps log10(h) over [1e-23, 1e-9] to a visual strain of [0.008, 0.135].
export const VIS_LOG_MIN = -23;
export const VIS_LOG_MAX = -9;
export const VIS_STRAIN_MIN = 0.008;
export const VIS_STRAIN_MAX = 0.135;

export const chirpMass = (m1, m2) =>
  Math.pow(m1 * m2, 3 / 5) / Math.pow(m1 + m2, 1 / 5);

export function peakStrain(mc, fHz, distLy, chi) {
  return (
    H_REF *
    Math.pow(mc / MC_REF, 5 / 3) *
    Math.pow(fHz / F_REF, 2 / 3) *
    (D_REF_LY / distLy) *
    (1 + 0.15 * chi)
  );
}

// Map the true strain h onto the on-screen wobble. Returns { visStrain, exag }
// where visStrain is the fraction used to deform the globe and exag is the
// factor by which reality was amplified (1 == true scale).
export function visualStrain(h) {
  const t = Math.max(
    0,
    Math.min(1, (Math.log10(h) - VIS_LOG_MIN) / (VIS_LOG_MAX - VIS_LOG_MIN)),
  );
  const visStrain =
    h >= VIS_STRAIN_MAX
      ? Math.min(h, VIS_STRAIN_MAX)
      : VIS_STRAIN_MIN + t * (VIS_STRAIN_MAX - VIS_STRAIN_MIN);
  const exag = Math.max(visStrain / h, 1);
  return { visStrain, exag, visNorm: visStrain / VIS_STRAIN_MAX };
}

export function detectability(h) {
  if (h < 1e-24) return { label: "Below detector sensitivity", tone: "dim" };
  if (h < 1e-19) return { label: "Detectable by laser interferometers", tone: "ok" };
  if (h < 1e-13) return { label: "Strong signal — loud in every detector", tone: "ok" };
  if (h < 1e-8) return { label: "Measurable with laboratory instruments", tone: "warn" };
  if (h < 1e-4) return { label: "Seismometers worldwide would ring", tone: "warn" };
  return { label: "Catastrophic tidal stresses on Earth", tone: "danger" };
}

export const DISTANCE_PRESETS = [
  { label: "GW150914 event — 1.34 Gly", ly: 1.337e9 },
  { label: "Andromeda galaxy — 2.5 Mly", ly: 2.5e6 },
  { label: "Galactic centre — 26 kly", ly: 26000 },
  { label: "Alpha Centauri — 4.4 ly", ly: 4.37 },
  { label: "One light year", ly: 1 },
  { label: "Oort cloud edge — 0.03 ly", ly: 0.03 },
];

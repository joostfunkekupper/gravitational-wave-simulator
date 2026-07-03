import { useState, useEffect, useRef, useMemo, useCallback } from "react";

// ---------------------------------------------------------------------------
// Physics (stylized but plausible)
// Scaling anchored to GW150914: Mc ≈ 28 M☉ at ~1.34 Gly produced h ≈ 1e-21
// h ∝ Mc^(5/3) · f^(2/3) / D
// ---------------------------------------------------------------------------
const H_REF = 1.0e-21;
const MC_REF = 28.1; // solar masses
const D_REF_LY = 1.337e9; // 410 Mpc in light years
const F_REF = 150; // Hz
const EARTH_DIAMETER_M = 1.2742e7;

const chirpMass = (m1, m2) => Math.pow(m1 * m2, 3 / 5) / Math.pow(m1 + m2, 1 / 5);

function peakStrain(mc, fHz, distLy, chi) {
  return (
    H_REF *
    Math.pow(mc / MC_REF, 5 / 3) *
    Math.pow(fHz / F_REF, 2 / 3) *
    (D_REF_LY / distLy) *
    (1 + 0.15 * chi)
  );
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------
const SUP = { "-": "\u207B", 0: "\u2070", 1: "\u00B9", 2: "\u00B2", 3: "\u00B3", 4: "\u2074", 5: "\u2075", 6: "\u2076", 7: "\u2077", 8: "\u2078", 9: "\u2079" };
const sup = (n) => String(n).split("").map((c) => SUP[c] || c).join("");

function fmtSci(x, digits = 2) {
  if (!isFinite(x) || x === 0) return "0";
  const e = Math.floor(Math.log10(Math.abs(x)));
  const m = x / Math.pow(10, e);
  return `${m.toFixed(digits)} \u00D7 10${sup(e)}`;
}

const LENGTH_UNITS = [
  [1e9, "Gm"], [1e6, "Mm"], [1e3, "km"], [1, "m"], [1e-3, "mm"],
  [1e-6, "\u00B5m"], [1e-9, "nm"], [1e-12, "pm"], [1e-15, "fm"], [1e-18, "am"],
];
function fmtLength(m) {
  if (!isFinite(m) || m === 0) return "0 m";
  for (const [scale, unit] of LENGTH_UNITS) {
    if (Math.abs(m) >= scale) {
      const v = m / scale;
      return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)} ${unit}`;
    }
  }
  return `${fmtSci(m)} m`;
}

function fmtDistance(ly) {
  if (ly >= 1e9) return `${(ly / 1e9).toFixed(2)} Gly`;
  if (ly >= 1e6) return `${(ly / 1e6).toFixed(2)} Mly`;
  if (ly >= 1e3) return `${(ly / 1e3).toFixed(1)} kly`;
  if (ly >= 1) return `${ly.toFixed(2)} ly`;
  const au = ly * 63241;
  return `${ly.toFixed(3)} ly (${au >= 100 ? au.toFixed(0) : au.toFixed(1)} AU)`;
}

function detectability(h) {
  if (h < 1e-24) return { label: "Below detector sensitivity", tone: "dim" };
  if (h < 1e-19) return { label: "Detectable by laser interferometers", tone: "ok" };
  if (h < 1e-13) return { label: "Strong signal \u2014 loud in every detector", tone: "ok" };
  if (h < 1e-8) return { label: "Measurable with laboratory instruments", tone: "warn" };
  if (h < 1e-4) return { label: "Seismometers worldwide would ring", tone: "warn" };
  return { label: "Catastrophic tidal stresses on Earth", tone: "danger" };
}

const PRESETS = [
  { label: "GW150914 event \u2014 1.34 Gly", ly: 1.337e9 },
  { label: "Andromeda galaxy \u2014 2.5 Mly", ly: 2.5e6 },
  { label: "Galactic centre \u2014 26 kly", ly: 26000 },
  { label: "Alpha Centauri \u2014 4.4 ly", ly: 4.37 },
  { label: "One light year", ly: 1 },
  { label: "Oort cloud edge \u2014 0.03 ly", ly: 0.03 },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function GravitationalWaveSimulator() {
  const [numBH, setNumBH] = useState(2);
  const [m1, setM1] = useState(36);
  const [m2, setM2] = useState(29);
  const [m3, setM3] = useState(15);
  const [logDist, setLogDist] = useState(Math.log10(1.337e9)); // slider is log10(ly)
  const [freq, setFreq] = useState(150); // orbital GW frequency, Hz
  const [spin, setSpin] = useState(0);
  const [running, setRunning] = useState(true);
  const [eventState, setEventState] = useState("inspiral"); // inspiral | chirping | ringdown | merged

  const distLy = Math.pow(10, logDist);

  // Derived physics
  const derived = useMemo(() => {
    const pair = numBH === 3 ? [Math.max(m1, m2, m3), [m1, m2, m3].sort((a, b) => b - a)[1]] : [m1, m2];
    const mc = chirpMass(pair[0], pair[1]);
    const h = peakStrain(mc, freq, distLy, spin);
    const dD = h * EARTH_DIAMETER_M;
    // Log-compressed visual response: stronger strain -> visibly bigger wobble.
    // Maps log10(h) over [1e-23, 1e-9] to a visual strain of [0.008, 0.135].
    const LOG_MIN = -23, LOG_MAX = -9, VIS_MIN = 0.008, VIS_MAX = 0.135;
    const t = Math.max(0, Math.min(1, (Math.log10(h) - LOG_MIN) / (LOG_MAX - LOG_MIN)));
    const visStrain = h >= VIS_MAX ? Math.min(h, VIS_MAX) : VIS_MIN + t * (VIS_MAX - VIS_MIN);
    const exag = Math.max(visStrain / h, 1);
    return { mc, h, dD, exag, visStrain, visNorm: visStrain / VIS_MAX, det: detectability(h) };
  }, [numBH, m1, m2, m3, freq, distLy, spin]);

  // Refs for the animation loop (avoid re-creating the loop on state change)
  const stateRef = useRef({});
  stateRef.current = { ...derived, numBH, freq, spin, running, eventState };

  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const wrapRef = useRef(null);
  const eventRef = useRef({ phase: "inspiral", t0: 0, fMax: 1 });
  const bufferRef = useRef(new Array(360).fill(0));
  const starsRef = useRef(null);
  const reducedMotion = useRef(false);

  useEffect(() => {
    reducedMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const triggerMerger = useCallback(() => {
    eventRef.current = { phase: "chirping", t0: performance.now() / 1000, fMax: 1 };
    setEventState("chirping");
    setRunning(true);
  }, []);

  const resetSystem = useCallback(() => {
    eventRef.current = { phase: "inspiral", t0: 0, fMax: 1 };
    setEventState("inspiral");
    setRunning(true);
  }, []);

  // -------------------------------------------------------------------------
  // Animation loop
  // -------------------------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    const chart = chartRef.current;
    if (!canvas || !chart) return;
    const ctx = canvas.getContext("2d");
    const cctx = chart.getContext("2d");
    let raf;
    let simT = 0;
    let last = performance.now() / 1000;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const wrap = wrapRef.current;
      if (!wrap) return;
      const w = wrap.clientWidth;
      const hMain = Math.max(300, Math.min(460, w * 0.62));
      canvas.width = w * dpr; canvas.height = hMain * dpr;
      canvas.style.width = w + "px"; canvas.style.height = hMain + "px";
      const hChart = 110;
      chart.width = w * dpr; chart.height = hChart * dpr;
      chart.style.width = w + "px"; chart.style.height = hChart + "px";
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrapRef.current);

    const drawFrame = () => {
      const now = performance.now() / 1000;
      const dt = Math.min(now - last, 0.05);
      last = now;
      const S = stateRef.current;
      const ev = eventRef.current;
      if (S.running) simT += dt;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = canvas.width / dpr, H = canvas.height / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // --- event state machine (visual chirp) -----------------------------
      // Map real GW frequency to a watchable oscillation rate
      const fVisBase = 0.4 + (S.freq / 300) * 1.9; // 0.4–2.3 Hz visual
      let fMult = 1, ampMult = 1, quiet = false;
      if (ev.phase === "chirping") {
        const p = Math.min((now - ev.t0) / 5.0, 1);
        fMult = 1 + 2.2 * Math.pow(p, 2.8);
        ampMult = Math.pow(fMult, 2 / 3) * (1 + 1.6 * Math.pow(p, 3));
        if (p >= 1) {
          ev.phase = "ringdown"; ev.t0 = now; ev.fMax = fMult;
          setEventState("ringdown");
        }
      } else if (ev.phase === "ringdown") {
        const tr = now - ev.t0;
        const damp = 0.32 * (1 + 0.4 * S.spin); // spin lengthens the ring
        fMult = ev.fMax * 1.12;
        ampMult = Math.pow(ev.fMax, 2 / 3) * 2.6 * Math.exp(-tr / Math.max(damp, 0.12));
        if (tr > 2.2) { ev.phase = "merged"; setEventState("merged"); }
      } else if (ev.phase === "merged") {
        quiet = true; ampMult = 0;
      }

      const fVis = fVisBase * fMult;
      const phase = 2 * Math.PI * fVis * simT;

      // strain signal this frame (visual units)
      let sig = Math.sin(phase);
      if (S.numBH === 3 && !quiet) {
        // hierarchical triple: outer companion modulates the inner binary
        sig *= 1 + 0.35 * Math.sin(2 * Math.PI * fVis * 0.23 * simT);
        sig += 0.12 * Math.sin(2 * Math.PI * fVis * 0.61 * simT + 1.3);
      }
      const A = reducedMotion.current ? S.visStrain * 0.35 : S.visStrain;
      const s = A * ampMult * sig; // instantaneous visual strain

      if (S.running) {
        const buf = bufferRef.current;
        buf.push(quiet ? 0 : ampMult * sig * S.visNorm);
        if (buf.length > 360) buf.shift();
      }

      // --- background ------------------------------------------------------
      ctx.fillStyle = "#050A16";
      ctx.fillRect(0, 0, W, H);
      if (!starsRef.current || starsRef.current.w !== W) {
        const stars = [];
        let seed = 42;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 90; i++) stars.push([rnd() * W, rnd() * H, rnd() * 1.3 + 0.3, rnd() * 0.5 + 0.15]);
        starsRef.current = { w: W, stars };
      }
      for (const [sx, sy, sr, so] of starsRef.current.stars) {
        ctx.fillStyle = `rgba(200,215,240,${so})`;
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }

      // --- geometry ---------------------------------------------------------
      const cx = W * 0.56, cy = H * 0.52;
      const R = Math.min(W, H) * 0.27;
      const srcX = -W * 0.12, srcY = -H * 0.18; // wave source, off-canvas upper-left
      const propAngle = Math.atan2(cy - srcY, cx - srcX);

      // --- incoming wavefronts ----------------------------------------------
      if (!quiet) {
        const lambda = Math.max(46, 150 / fMult) * (reducedMotion.current ? 1 : 1);
        const speed = lambda * fVis;
        const travel = (simT * speed) % lambda;
        const maxR = Math.hypot(W, H) * 1.25;
        for (let r = travel; r < maxR; r += lambda) {
          const distToEarth = Math.hypot(cx - srcX, cy - srcY);
          const near = Math.max(0, 1 - Math.abs(r - distToEarth) / (lambda * 2.2));
          const alpha = 0.05 + 0.16 * (r / maxR) + near * 0.22 * Math.min(ampMult, 2);
          ctx.strokeStyle = `rgba(126,240,212,${Math.min(alpha, 0.5)})`;
          ctx.lineWidth = 1 + near * 1.4;
          ctx.beginPath(); ctx.arc(srcX, srcY, r, 0, Math.PI * 2); ctx.stroke();
        }
      }

      // --- Earth: rest reference ring ---------------------------------------
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = "rgba(150,170,205,0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      // --- Earth: deformed globe --------------------------------------------
      // Quadrupole strain: stretch along one transverse axis, squeeze along the other
      const ax = 1 + s / 2, ay = 1 - s / 2;
      const rot = propAngle + Math.PI / 2; // deformation axes transverse to propagation
      const T = (x, y) => {
        const c = Math.cos(rot), sn = Math.sin(rot);
        let u = x * c + y * sn, v = -x * sn + y * c;
        u *= ax; v *= ay;
        return [cx + u * c - v * sn, cy + u * sn + v * c];
      };

      // ocean disc
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const [px, py] = T(R * Math.cos(a), R * Math.sin(a));
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
      const grad = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.1, cx, cy, R * 1.15);
      grad.addColorStop(0, "#3D86C9");
      grad.addColorStop(0.55, "#1F5D9C");
      grad.addColorStop(1, "#0C2C55");
      ctx.fillStyle = grad;
      ctx.fill();

      // graticule — meridians and parallels (orthographic)
      ctx.strokeStyle = "rgba(210,230,255,0.32)";
      ctx.lineWidth = 1;
      for (let lat = -60; lat <= 60; lat += 30) {
        const rr = R * Math.cos((lat * Math.PI) / 180);
        const yy = R * Math.sin((lat * Math.PI) / 180);
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const a = Math.PI * (i / 48) * 2;
          const [px, py] = T(rr * Math.cos(a), yy);
          i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      for (let lon = 0; lon < 180; lon += 30) {
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const t = -Math.PI / 2 + (i / 60) * Math.PI;
          const x = R * Math.cos(t) * Math.sin((lon * Math.PI) / 180);
          const y = R * Math.sin(t);
          const [px, py] = T(x, y);
          i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // limb highlight
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const [px, py] = T(R * Math.cos(a), R * Math.sin(a));
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = "rgba(160,210,255,0.8)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // strain axes indicators
      if (!quiet && Math.abs(s) > 0.004) {
        const stretch = s > 0 ? rot : rot + Math.PI / 2;
        ctx.strokeStyle = "rgba(126,240,212,0.75)";
        ctx.lineWidth = 1.5;
        for (const dir of [0, Math.PI]) {
          const bx = cx + Math.cos(stretch + dir) * (R * (1 + Math.abs(s) / 2) + 12);
          const by = cy + Math.sin(stretch + dir) * (R * (1 + Math.abs(s) / 2) + 12);
          ctx.beginPath();
          ctx.moveTo(bx - Math.cos(stretch + dir) * 9, by - Math.sin(stretch + dir) * 9);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx - Math.cos(stretch + dir + 0.42) * 6, by - Math.sin(stretch + dir + 0.42) * 6);
          ctx.moveTo(bx, by);
          ctx.lineTo(bx - Math.cos(stretch + dir - 0.42) * 6, by - Math.sin(stretch + dir - 0.42) * 6);
          ctx.stroke();
        }
      }

      // source label
      ctx.fillStyle = "rgba(126,240,212,0.85)";
      ctx.font = "11px 'IBM Plex Mono', monospace";
      ctx.fillText("\u2196 waves arriving from merger", 14, 22);
      if (quiet) {
        ctx.fillStyle = "rgba(200,215,240,0.8)";
        ctx.fillText("black holes merged \u2014 spacetime settled", 14, 40);
      }

      // --- strain chart ------------------------------------------------------
      const CW = chart.width / dpr, CH = chart.height / dpr;
      cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cctx.fillStyle = "#04101C";
      cctx.fillRect(0, 0, CW, CH);
      cctx.strokeStyle = "rgba(120,150,190,0.14)";
      cctx.lineWidth = 1;
      for (let gy = 0; gy <= 4; gy++) {
        cctx.beginPath(); cctx.moveTo(0, (gy / 4) * CH); cctx.lineTo(CW, (gy / 4) * CH); cctx.stroke();
      }
      for (let gx = 0; gx <= 12; gx++) {
        cctx.beginPath(); cctx.moveTo((gx / 12) * CW, 0); cctx.lineTo((gx / 12) * CW, CH); cctx.stroke();
      }
      const buf = bufferRef.current;
      const yScale = CH * 0.3;
      cctx.strokeStyle = "#7EF0D4";
      cctx.lineWidth = 1.6;
      cctx.shadowColor = "rgba(126,240,212,0.6)";
      cctx.shadowBlur = 6;
      cctx.beginPath();
      for (let i = 0; i < buf.length; i++) {
        const px = (i / (buf.length - 1)) * CW;
        const py = CH / 2 - Math.max(-1.55, Math.min(1.55, buf[i])) * yScale;
        i === 0 ? cctx.moveTo(px, py) : cctx.lineTo(px, py);
      }
      cctx.stroke();
      cctx.shadowBlur = 0;
      cctx.fillStyle = "rgba(160,185,220,0.75)";
      cctx.font = "10px 'IBM Plex Mono', monospace";
      cctx.fillText("strain h(t) at Earth \u2014 normalised", 8, 14);

      raf = requestAnimationFrame(drawFrame);
    };
    raf = requestAnimationFrame(drawFrame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  // -------------------------------------------------------------------------
  // UI
  // -------------------------------------------------------------------------
  const det = derived.det;
  const toneColor = { dim: "#8A97AD", ok: "#7EF0D4", warn: "#F2C46A", danger: "#F27E6A" }[det.tone];

  const masses = numBH === 3 ? [
    ["Black hole 1", m1, setM1], ["Black hole 2", m2, setM2], ["Black hole 3", m3, setM3],
  ] : [["Black hole 1", m1, setM1], ["Black hole 2", m2, setM2]];

  return (
    <div className="gw-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&family=IBM+Plex+Mono:wght@400;500&display=swap');
        .gw-root {
          min-height: 100vh; background: #050A16; color: #DCE6F5;
          font-family: 'Space Grotesk', system-ui, sans-serif;
          padding: 20px; box-sizing: border-box;
        }
        .gw-root *, .gw-root *::before, .gw-root *::after { box-sizing: border-box; }
        .gw-header { max-width: 1180px; margin: 0 auto 18px; }
        .gw-eyebrow { font-family: 'IBM Plex Mono', monospace; font-size: 11px; letter-spacing: 0.22em; color: #7EF0D4; text-transform: uppercase; }
        .gw-title { font-size: clamp(22px, 3.4vw, 34px); font-weight: 700; margin: 6px 0 4px; letter-spacing: -0.01em; }
        .gw-sub { color: #8A97AD; font-size: 14px; max-width: 62ch; line-height: 1.5; margin: 0; }
        .gw-grid { max-width: 1180px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr) 330px; gap: 16px; }
        @media (max-width: 900px) { .gw-grid { grid-template-columns: 1fr; } }
        .gw-stage { border: 1px solid #182640; border-radius: 10px; overflow: hidden; background: #050A16; }
        .gw-stage canvas { display: block; }
        .gw-chartlabel { border-top: 1px solid #182640; }
        .gw-panel { border: 1px solid #182640; border-radius: 10px; padding: 16px; background: #0A1324; display: flex; flex-direction: column; gap: 16px; align-self: start; }
        .gw-section-label { font-family: 'IBM Plex Mono', monospace; font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase; color: #61708C; margin-bottom: 8px; }
        .gw-control { margin-bottom: 10px; }
        .gw-control label { display: flex; justify-content: space-between; font-size: 13px; color: #B9C6DC; margin-bottom: 4px; }
        .gw-control label span.val { font-family: 'IBM Plex Mono', monospace; color: #DCE6F5; }
        .gw-root input[type=range] { width: 100%; accent-color: #7EF0D4; height: 20px; background: transparent; }
        .gw-root input[type=range]:focus-visible { outline: 2px solid #7EF0D4; outline-offset: 2px; border-radius: 4px; }
        .gw-seg { display: flex; gap: 6px; }
        .gw-seg button { flex: 1; padding: 7px 0; border-radius: 6px; border: 1px solid #24344F; background: #0E1830; color: #B9C6DC; font-family: inherit; font-size: 13px; cursor: pointer; }
        .gw-seg button.on { background: #12324A; border-color: #7EF0D4; color: #7EF0D4; }
        .gw-seg button:focus-visible { outline: 2px solid #7EF0D4; outline-offset: 1px; }
        .gw-select { width: 100%; padding: 7px 8px; border-radius: 6px; border: 1px solid #24344F; background: #0E1830; color: #DCE6F5; font-family: inherit; font-size: 13px; }
        .gw-readout { display: grid; grid-template-columns: 1fr auto; row-gap: 7px; column-gap: 12px; font-size: 13px; }
        .gw-readout .k { color: #8A97AD; }
        .gw-readout .v { font-family: 'IBM Plex Mono', monospace; text-align: right; color: #DCE6F5; }
        .gw-status { border: 1px solid #24344F; border-radius: 8px; padding: 10px 12px; font-size: 13px; line-height: 1.45; background: #0E1830; }
        .gw-actions { display: flex; gap: 8px; }
        .gw-btn { flex: 1; padding: 10px 0; border-radius: 8px; border: 1px solid #7EF0D4; background: #0F2A33; color: #7EF0D4; font-family: inherit; font-weight: 500; font-size: 14px; cursor: pointer; }
        .gw-btn.secondary { border-color: #24344F; background: #0E1830; color: #B9C6DC; }
        .gw-btn:disabled { opacity: 0.45; cursor: default; }
        .gw-btn:focus-visible { outline: 2px solid #7EF0D4; outline-offset: 2px; }
        .gw-note { font-size: 12px; color: #61708C; line-height: 1.5; margin: 0; }
        .gw-exag { font-family: 'IBM Plex Mono', monospace; color: #F2C46A; }
      `}</style>

      <header className="gw-header">
        <div className="gw-eyebrow">Spacetime strain monitor</div>
        <h1 className="gw-title">Gravitational waves at Earth</h1>
        <p className="gw-sub">
          A black hole merger sends ripples through spacetime. Set the system's masses,
          spin, and distance, then watch how the passing waves stretch and squeeze the
          planet &mdash; and how absurdly small the real effect is.
        </p>
      </header>

      <div className="gw-grid">
        <div ref={wrapRef} className="gw-stage">
          <canvas ref={canvasRef} aria-label="Animation of gravitational waves deforming Earth" />
          <div className="gw-chartlabel"><canvas ref={chartRef} aria-label="Strain waveform chart" /></div>
        </div>

        <aside className="gw-panel">
          <div>
            <div className="gw-section-label">System</div>
            <div className="gw-seg" role="group" aria-label="Number of black holes">
              {[2, 3].map((n) => (
                <button key={n} className={numBH === n ? "on" : ""} onClick={() => setNumBH(n)}>
                  {n} black holes
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="gw-section-label">Masses</div>
            {masses.map(([label, val, set]) => (
              <div className="gw-control" key={label}>
                <label>{label}<span className="val">{val} M☉</span></label>
                <input type="range" min={5} max={100} step={1} value={val}
                  onChange={(e) => set(Number(e.target.value))} aria-label={label} />
              </div>
            ))}
          </div>

          <div>
            <div className="gw-section-label">Orbit &amp; spin</div>
            <div className="gw-control">
              <label>Wave frequency<span className="val">{freq} Hz</span></label>
              <input type="range" min={20} max={300} step={5} value={freq}
                onChange={(e) => setFreq(Number(e.target.value))} aria-label="Wave frequency" />
            </div>
            <div className="gw-control">
              <label>Effective spin χ<span className="val">{spin.toFixed(2)}</span></label>
              <input type="range" min={-0.9} max={0.9} step={0.05} value={spin}
                onChange={(e) => setSpin(Number(e.target.value))} aria-label="Effective spin" />
            </div>
          </div>

          <div>
            <div className="gw-section-label">Distance to Earth</div>
            <div className="gw-control">
              <label>Distance<span className="val">{fmtDistance(distLy)}</span></label>
              <input type="range" min={-2} max={10} step={0.01} value={logDist}
                onChange={(e) => setLogDist(Number(e.target.value))} aria-label="Distance to Earth (log scale)" />
            </div>
            <select className="gw-select" value="" aria-label="Distance presets"
              onChange={(e) => { if (e.target.value) setLogDist(Math.log10(Number(e.target.value))); }}>
              <option value="">Jump to a known distance…</option>
              {PRESETS.map((p) => <option key={p.label} value={p.ly}>{p.label}</option>)}
            </select>
          </div>

          <div>
            <div className="gw-section-label">Measured at Earth</div>
            <div className="gw-readout">
              <span className="k">Chirp mass</span><span className="v">{derived.mc.toFixed(1)} M☉</span>
              <span className="k">Peak strain h</span><span className="v">{fmtSci(derived.h)}</span>
              <span className="k">Δ Earth diameter</span><span className="v">{fmtLength(derived.dD)}</span>
              <span className="k">Animation exaggerated</span>
              <span className="v gw-exag">{derived.exag <= 1 ? "true scale" : `×${fmtSci(derived.exag, 1)}`}</span>
            </div>
          </div>

          <div className="gw-status" style={{ borderColor: toneColor, color: toneColor }}>
            {det.label}
          </div>

          <div className="gw-actions">
            <button className="gw-btn" onClick={eventState === "merged" ? resetSystem : triggerMerger}
              disabled={eventState === "chirping" || eventState === "ringdown"}>
              {eventState === "merged" ? "Reset binary" : eventState === "inspiral" ? "Play the merger" : "Merging…"}
            </button>
            <button className="gw-btn secondary" onClick={() => setRunning((r) => !r)}>
              {running ? "Pause" : "Resume"}
            </button>
          </div>

          <p className="gw-note">
            Amplitudes are anchored to GW150914 and scale with chirp mass, wave
            frequency and 1/distance. The wobble you see is log-scaled: every
            step closer or heavier looks visibly stronger, while the readouts
            report the true (usually microscopic) strain.
          </p>
        </aside>
      </div>
    </div>
  );
}

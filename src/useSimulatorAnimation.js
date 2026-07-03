import { useCallback, useEffect, useRef, useState } from "react";

// ---------------------------------------------------------------------------
// Canvas animation hook
// Owns the requestAnimationFrame loop, the inspiral → chirping → ringdown
// state machine, and the strain buffer. The React component just renders the
// panel and hands live physics numbers in through the returned `sync` fn.
// ---------------------------------------------------------------------------
export function useSimulatorAnimation() {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const wrapRef = useRef(null);

  const stateRef = useRef({
    numBH: 2, freq: 150, spin: 0, running: true,
    visStrain: 0.01, visNorm: 0.1,
  });
  const eventRef = useRef({ phase: "inspiral", t0: 0, fMax: 1 });
  const bufferRef = useRef(new Array(360).fill(0));
  const starsRef = useRef(null);
  const reducedMotion = useRef(false);

  const [eventState, setEventState] = useState("inspiral");
  const [running, setRunning] = useState(true);

  // Push live physics + control state into the loop without re-creating it.
  const sync = useCallback((next) => {
    stateRef.current = { ...stateRef.current, ...next };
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

  useEffect(() => {
    reducedMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const chart = chartRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !chart || !wrap) return;
    const ctx = canvas.getContext("2d");
    const cctx = chart.getContext("2d");
    let raf;
    let simT = 0;
    let last = performance.now() / 1000;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    ro.observe(wrap);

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
        for (let i = 0; i < 90; i++)
          stars.push([rnd() * W, rnd() * H, rnd() * 1.3 + 0.3, rnd() * 0.5 + 0.15]);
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
        const lambda = Math.max(46, 150 / fMult);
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
      const grad = ctx.createRadialGradient(
        cx - R * 0.35, cy - R * 0.35, R * 0.1, cx, cy, R * 1.15,
      );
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
      ctx.fillText("↖ waves arriving from merger", 14, 22);
      if (quiet) {
        ctx.fillStyle = "rgba(200,215,240,0.8)";
        ctx.fillText("black holes merged — spacetime settled", 14, 40);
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
      cctx.fillText("strain h(t) at Earth — normalised", 8, 14);

      raf = requestAnimationFrame(drawFrame);
    };
    raf = requestAnimationFrame(drawFrame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return {
    canvasRef, chartRef, wrapRef,
    eventState, running, setRunning,
    triggerMerger, resetSystem, sync,
  };
}

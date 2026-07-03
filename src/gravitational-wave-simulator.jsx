import { useEffect, useMemo, useState } from "react";
import {
  chirpMass,
  peakStrain,
  visualStrain,
  detectability,
  EARTH_DIAMETER_M,
} from "./physics";
import { useSimulatorAnimation } from "./useSimulatorAnimation";
import SimulatorStage from "./components/SimulatorStage";
import ControlsPanel from "./components/ControlsPanel";
import "./gravitational-wave-simulator.css";

// Top-level simulator component. Owns the user-facing state (masses, spin,
// frequency, distance) and derived physics; delegates drawing to the
// useSimulatorAnimation hook and rendering to SimulatorStage / ControlsPanel.
export default function GravitationalWaveSimulator() {
  const [numBH, setNumBH] = useState(2);
  const [m1, setM1] = useState(36);
  const [m2, setM2] = useState(29);
  const [m3, setM3] = useState(15);
  const [logDist, setLogDist] = useState(Math.log10(1.337e9)); // slider is log10(ly)
  const [freq, setFreq] = useState(150); // orbital GW frequency, Hz
  const [spin, setSpin] = useState(0);

  const distLy = Math.pow(10, logDist);

  // Derived physics — recomputed whenever the user changes an input.
  const derived = useMemo(() => {
    const pair =
      numBH === 3
        ? [Math.max(m1, m2, m3), [m1, m2, m3].sort((a, b) => b - a)[1]]
        : [m1, m2];
    const mc = chirpMass(pair[0], pair[1]);
    const h = peakStrain(mc, freq, distLy, spin);
    const dD = h * EARTH_DIAMETER_M;
    const { visStrain, exag, visNorm } = visualStrain(h);
    return { mc, h, dD, exag, visStrain, visNorm, det: detectability(h) };
  }, [numBH, m1, m2, m3, freq, distLy, spin]);

  const {
    canvasRef, chartRef, wrapRef,
    eventState, running, setRunning,
    triggerMerger, resetSystem, sync,
  } = useSimulatorAnimation();

  // Push the latest state into the animation loop's ref every render.
  useEffect(() => {
    sync({
      numBH, freq, spin, running,
      visStrain: derived.visStrain,
      visNorm: derived.visNorm,
    });
  }, [sync, numBH, freq, spin, running, derived.visStrain, derived.visNorm]);

  const masses = numBH === 3
    ? [
        ["Black hole 1", m1, setM1],
        ["Black hole 2", m2, setM2],
        ["Black hole 3", m3, setM3],
      ]
    : [
        ["Black hole 1", m1, setM1],
        ["Black hole 2", m2, setM2],
      ];

  return (
    <div className="gw-root">
      <header className="gw-header">
        <div className="gw-eyebrow">Spacetime strain monitor</div>
        <h1 className="gw-title">Gravitational waves at Earth</h1>
        <p className="gw-sub">
          A black hole merger sends ripples through spacetime. Set the system's
          masses, spin, and distance, then watch how the passing waves stretch
          and squeeze the planet &mdash; and how absurdly small the real effect
          is.
        </p>
      </header>

      <div className="gw-grid">
        <SimulatorStage
          wrapRef={wrapRef}
          canvasRef={canvasRef}
          chartRef={chartRef}
        />
        <ControlsPanel
          numBH={numBH}
          setNumBH={setNumBH}
          masses={masses}
          freq={freq}
          setFreq={setFreq}
          spin={spin}
          setSpin={setSpin}
          logDist={logDist}
          setLogDist={setLogDist}
          distLy={distLy}
          derived={derived}
          eventState={eventState}
          running={running}
          setRunning={setRunning}
          triggerMerger={triggerMerger}
          resetSystem={resetSystem}
        />
      </div>
    </div>
  );
}

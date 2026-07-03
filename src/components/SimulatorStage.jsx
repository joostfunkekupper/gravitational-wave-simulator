// The animated canvas + strain chart. All drawing happens inside the
// useSimulatorAnimation hook; this component just holds the refs and layout.
export default function SimulatorStage({ wrapRef, canvasRef, chartRef }) {
  return (
    <div ref={wrapRef} className="gw-stage">
      <canvas
        ref={canvasRef}
        aria-label="Animation of gravitational waves deforming Earth"
      />
      <div className="gw-chartlabel">
        <canvas ref={chartRef} aria-label="Strain waveform chart" />
      </div>
    </div>
  );
}

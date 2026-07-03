# Gravitational Wave Simulator

An interactive, browser-based visualiser that shows how a black hole merger's ripples through spacetime stretch and squeeze the Earth. Set the masses, spin, and distance of the merging system, then watch (and hear the shape of) the resulting strain — with readouts that report the *actual* microscopic effect alongside a log-scaled animation you can actually see.

Built with React 19 and Vite, rendered on plain 2D canvas — no WebGL, no external chart or animation libraries.

## What it does

The simulator anchors its physics to **GW150914** — the first direct detection of gravitational waves — and scales from there:

- Peak strain follows `h ∝ Mc^(5/3) · f^(2/3) / D`, where `Mc` is the chirp mass, `f` the wave frequency, and `D` the distance.
- Chirp mass is computed from the two dominant black hole masses; a third companion modulates the inner binary hierarchically.
- The animation runs a small state machine (`inspiral → chirping → ringdown → merged`) so you can trigger a merger and watch the frequency sweep and ring-down.

The Earth is drawn as an orthographic globe with a graticule, and deformed along the transverse quadrupole axes of the arriving wave. A live strain chart `h(t)` plots the normalised waveform underneath.

## Controls

| Control | What it does |
| --- | --- |
| **2 / 3 black holes** | Toggle between a binary and a hierarchical triple |
| **Masses (5 – 100 M☉)** | Individual black hole masses; feed into the chirp mass |
| **Wave frequency (20 – 300 Hz)** | Gravitational-wave frequency at Earth |
| **Effective spin χ (-0.9 – 0.9)** | Aligned-spin parameter; nudges strain and lengthens ring-down |
| **Distance (0.01 ly – 10 Gly)** | Log-scale slider plus jump-to presets (GW150914, Andromeda, galactic centre, Alpha Centauri, …) |
| **Play the merger** | Runs the chirp → ring-down sequence |
| **Pause / Resume** | Freezes the animation without resetting the event state |

## Read-outs

- **Chirp mass** in solar masses
- **Peak strain h** in scientific notation
- **Δ Earth diameter** — the actual displacement of Earth's diameter from the passing wave, formatted from `Gm` down to `am`
- **Animation exaggeration** — the factor by which the visible wobble is amplified over reality (usually many, many orders of magnitude)
- **Detectability band** — coloured status from *"below detector sensitivity"* through *"catastrophic tidal stresses on Earth"*

## Why the wobble looks so big

Real strains at Earth are around `10⁻²¹` — a fraction of a proton's width across Earth's diameter. To keep the visualisation useful across the whole slider range, the on-screen deformation is **log-scaled**: `log₁₀(h)` over `[10⁻²³, 10⁻⁹]` maps to a visual strain of `[0.008, 0.135]`. The read-outs always report the true physical strain, and the panel tells you the exaggeration factor for the current settings.

The simulator honours `prefers-reduced-motion` and dampens the amplitude when the user has requested reduced motion.

## Getting started

Requires Node.js 20+.

```bash
npm install
npm run dev      # start the Vite dev server with HMR
npm run build    # production build to dist/
npm run preview  # serve the production build locally
npm run lint     # run ESLint
```

The app entry is [src/main.jsx](src/main.jsx), and the entire simulator lives in a single component at [src/gravitational-wave-simulator.jsx](src/gravitational-wave-simulator.jsx).

## Project layout

```
├── index.html                              Vite entry document
├── public/                                 Static assets (favicon, icons)
├── src/
│   ├── main.jsx                            React root
│   └── gravitational-wave-simulator.jsx    Physics, canvas rendering, and UI
├── vite.config.js
└── eslint.config.js
```

## Caveats

The physics is stylised but plausible: a Newtonian-inspired scaling law anchored to a real detection, sufficient for building intuition about how mass, frequency, and distance shape what LIGO/Virgo see. It is *not* a numerical relativity solver, and it doesn't model detector response, antenna patterns, or noise. Treat it as a teaching visualiser, not a data-analysis tool.

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import GravitationalWaveSimulator from "./gravitational-wave-simulator.jsx";

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <GravitationalWaveSimulator />
  </StrictMode>,
)

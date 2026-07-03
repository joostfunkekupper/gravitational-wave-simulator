import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// The base path is set at build time so GitHub Pages can serve the app from
// /<repo>/. The workflow passes VITE_BASE=/<repo>/; local dev keeps '/'.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
})

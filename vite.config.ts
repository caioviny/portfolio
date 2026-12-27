import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // No GitHub Pages o site fica em /portfolio/; no Netlify e no desenvolvimento, na raiz.
  base: process.env.GITHUB_PAGES ? '/portfolio/' : '/',
  plugins: [react(), tailwindcss()],
})

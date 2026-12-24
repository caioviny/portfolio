import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

import viteImagemin from 'vite-plugin-imagemin'

export default defineConfig({
  // No GitHub Pages o site fica em /portfolio/; no Netlify e no desenvolvimento, na raiz.
  base: process.env.GITHUB_PAGES ? '/portfolio/' : '/',
  plugins: [
    react(),
    tailwindcss(),
    viteImagemin({
      gifsicle: { optimizationLevel: 7, interlaced: false },
      optipng: { optimizationLevel: 7 },
      mozjpeg: { quality: 60 },
      pngquant: { quality: [0.6, 0.8], speed: 4 },
      svgo: {
        plugins: [{ name: 'removeViewBox' }, { name: 'removeEmptyAttrs', active: false }],
      },
    }),
  ],
})

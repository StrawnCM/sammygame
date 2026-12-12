import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Everything (TS, CSS) is inlined into one self-contained HTML file so the
// game can be uploaded to any static host (cPanel public_html) as-is.
export default defineConfig({
  plugins: [viteSingleFile()],
  build: {
    target: 'es2020',
  },
})

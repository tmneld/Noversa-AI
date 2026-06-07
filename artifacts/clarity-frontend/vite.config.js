import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const BASE = process.env.BASE_PATH ?? '/clarity'
const PORT = parseInt(process.env.PORT ?? '5173', 10)

const trailingSlashRedirect = {
  name: 'trailing-slash-redirect',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const bare = BASE.endsWith('/') ? BASE.slice(0, -1) : BASE
      if (req.url === bare || req.url === bare + '?') {
        res.writeHead(301, { Location: BASE.endsWith('/') ? BASE : BASE + '/' })
        res.end()
        return
      }
      next()
    })
  },
}

export default defineConfig({
  plugins: [react(), trailingSlashRedirect],
  base: BASE,
  build: {
    outDir: 'dist/public',
  },
  server: {
    port: PORT,
    host: true,
    allowedHosts: true,
  },
})

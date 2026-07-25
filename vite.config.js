import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Dev-only: страница может прислать кадр (dataURL) на /__shot,
 * и он сохранится в .shots/ — удобно смотреть на сцену без ручных скриншотов.
 */
function devScreenshot() {
  return {
    name: 'dev-screenshot',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__shot', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          return res.end()
        }
        let body = ''
        req.on('data', (c) => (body += c))
        req.on('end', () => {
          const m = /^data:image\/(png|jpeg);base64,(.*)$/s.exec(body.trim())
          if (!m) {
            res.statusCode = 400
            return res.end('bad payload')
          }
          const dir = path.resolve(process.cwd(), '.shots')
          fs.mkdirSync(dir, { recursive: true })
          const name = (req.headers['x-shot-name'] || 'shot') + (m[1] === 'png' ? '.png' : '.jpg')
          const file = path.join(dir, String(name).replace(/[^\w.-]/g, '_'))
          fs.writeFileSync(file, Buffer.from(m[2], 'base64'))
          res.end(file)
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), devScreenshot()],
  base: './',
  server: { port: 5180 },
})

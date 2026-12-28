import { createServer } from 'node:http'
import qr from 'qrcode/lib/core/qrcode.js'
import compact from 'qrcode/lib/renderer/terminal/terminal-small.js'
import fs from 'node:fs'
import path from 'node:path'
import { networkInterfaces } from 'node:os'
import { pathToFileURL, fileURLToPath } from 'node:url'

const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const names = {
  'index.html': 'text/html; charset=UTF-8',
  'icon-192.png': 'image/png',
  'icon-512.png': 'image/png',
  'apple-touch-icon.png': 'image/png',
  'manifest.webmanifest': 'application/manifest+json',
  'sw.js': 'text/javascript; charset=UTF-8',
}
export function server(dir, zip) {
  return createServer((req, res) => {
    const url = (req.url ?? '').split('?')[0]
    const key = url === '/' ? 'index.html' : url.slice(1)
    const binary = key === 'ipad' && zip && fs.existsSync(zip)
    if ((req.method !== 'GET' && req.method !== 'HEAD') || (!binary && !Object.hasOwn(names, key))) {
      res.writeHead(404)
      res.end('Not found')
      return
    }
    if (binary) res.setHeader('Content-Disposition', 'attachment; filename="' + path.basename(zip) + '"')
    const file = binary ? zip : path.join(dir, key)
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404)
      res.end()
      return
    }
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; worker-src 'self'; img-src 'self' data:; font-src data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    )
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cache-Control', 'no-cache')
    res.writeHead(200, {
      'Content-Type': binary ? 'application/zip' : names[key],
      'Content-Length': fs.statSync(file).size,
    })
    if (req.method === 'HEAD') res.end()
    else
      fs.createReadStream(file)
        .on('error', () => res.destroy())
        .pipe(res)
  })
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.env.KATALYST_SITE ?? path.join(base, 'dist')
  if (!fs.existsSync(dir + '/index.html')) {
    console.error('请先执行 npm run build')
    process.exit(1)
  }
  const port = Number(process.env.PORT ?? 4178)
  const lan = process.argv.includes('--lan')
  const addresses = Object.values(networkInterfaces())
    .flat()
    .filter(
      (n) =>
        n.family === 'IPv4' &&
        !n.internal &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address),
    )
    .map((x) => x.address)
  const web = server(dir, process.env.KATALYST_IPAD)
  function showAddresses(available) {
    console.log('本机　http://127.0.0.1:' + port + '/')
    if (lan)
      for (const ip of available) {
        const url = 'http://' + ip + ':' + port + '/'
        if (process.stdout.isTTY && (!process.stdout.columns || process.stdout.columns >= 35)) {
          console.log('用同一网络的 iPad 扫码打开练习')
          console.log(compact.render(qr.create(url, { errorCorrectionLevel: 'M' })))
        }
        console.log('同一网络的 iPad　' + url)
        if (process.env.KATALYST_IPAD) console.log('下载离线包　http://' + ip + ':' + port + '/ipad')
      }
  }
  web.on('error', async (error) => {
    if (error.code === 'EADDRINUSE') {
      async function sameRelease(ip) {
        try {
          const response = await fetch('http://' + ip + ':' + port + '/manifest.webmanifest', {
            signal: AbortSignal.timeout(2500),
            redirect: 'error',
          })
          if (
            !response.ok ||
            response.headers.get('Content-Length') !==
              String(fs.statSync(path.join(dir, 'manifest.webmanifest')).size)
          )
            return false
          return (await response.text()) === fs.readFileSync(path.join(dir, 'manifest.webmanifest'), 'utf8')
        } catch {
          return false
        }
      }
      if (await sameRelease('127.0.0.1')) {
        const online = lan
          ? (await Promise.all(addresses.map(async (ip) => ((await sameRelease(ip)) ? ip : null)))).filter(
              Boolean,
            )
          : []
        if (!lan || online.length) {
          console.log('本版本已在运行。可直接使用原入口。')
          showAddresses(online)
          return
        }
      }
      console.error('端口 ' + port + ' 已使用。请先关闭占用此端口的服务，或用 PORT 指定其他端口。')
    } else console.error(error)
    process.exitCode = 1
  })
  web.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
    showAddresses(addresses)
    console.log('按 Control + C 停止服务。')
  })
}

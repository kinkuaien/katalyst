import { networkInterfaces } from 'node:os'
import fs from 'node:fs'
import QRCode from 'qrcode'

const { version } = JSON.parse(fs.readFileSync('package.json'))
const candidates = (networkInterfaces()[process.env.INTERFACE || 'en0'] ?? []).filter(
  (n) => n.family === 'IPv4' && !n.internal,
)
const ip = candidates[0]?.address
if (!ip || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)) throw Error('未发现可用的局域网地址。')
for (const suffix of ['', 'ipad']) {
  const url = 'http://' + ip + ':' + (process.env.PORT || 4178) + '/' + suffix
  const response = await fetch(url, { method: 'HEAD' })
  if (!response.ok) throw Error('无法连接 ' + url)
  const dir = suffix ? 'artifacts/离线包入口' : 'artifacts/网页入口'
  fs.mkdirSync(dir, { recursive: true })
  await QRCode.toFile(dir + '/katalyst v' + version + '.png', url, {
    errorCorrectionLevel: 'M',
    margin: 4,
    width: 264,
  })
  console.log(dir, url)
}

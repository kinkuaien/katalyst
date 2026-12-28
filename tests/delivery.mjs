// Smoke-test the same LAN entry point as an iPad. The optional address must be a private IPv4.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { networkInterfaces } from 'node:os'
import { launch, runner, config } from './helpers.mjs'
const { name, version } = JSON.parse(fs.readFileSync('package.json'))
const label = name + ' v' + version
const ip = (networkInterfaces()[process.env.INTERFACE || 'en0'] ?? []).find(
  (n) => n.family === 'IPv4',
)?.address
if (!ip || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)) throw Error('请先连接局域网。')
const base = 'http://' + ip + ':' + Number(process.env.PORT || 4178) + '/'
const dir = 'releases/' + label + '/'
for (const x of [
  '',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'sw.js',
  'apple-touch-icon.png',
  'ipad',
]) {
  const res = await fetch(base + x)
  assert.equal(res.status, 200)
  const local = fs.readFileSync(
    dir + (x === 'ipad' ? label + '.swiftpm.zip' : 'web/' + (x || 'index.html')),
  )
  assert.ok(local.equals(Buffer.from(await res.arrayBuffer())), x)
}
for (const x of [
  'README.md',
  'package.json',
  'src/data/knowledge.json',
  'index.ts',
  'data',
  'backup.json',
]) {
  assert.equal((await fetch(base + x, { method: 'HEAD' })).status, 404)
}
console.log('✓ 局域网逐文件相符，安装包可下载，非公开文件不提供')
const b = await launch('webkit')
try {
  const p = await b.newPage(config)
  const a = runner(p)
  await a.goto(base)
  await a.expect('.storage', '需联网启动')
  await a.click('设置')
  await a.expect('dialog', label)
  await a.expect('.ipad-option', '下载 iPad 离线包')
  await a.snap('20-局域网离线包')
  const waiting = p.waitForEvent('download')
  await a.tap('.ipad-option a')
  const dl = await waiting
  assert.equal(dl.suggestedFilename(), label + '.swiftpm.zip')
  assert.ok(fs.readFileSync(await dl.path()).equals(fs.readFileSync(dir + label + '.swiftpm.zip')))
  await a.click('关闭对话框')
  await a.begin()
  await a.finishGly()
  a.clean()
  console.log('PASS 局域网 WebKit 核对版本、安装包下载、十步独立重建和收支')
} finally {
  await b.close()
}

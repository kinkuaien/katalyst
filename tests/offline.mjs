import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { runner, site, config } from './helpers.mjs'
import { gly } from './answers.mjs'
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'katalyst-restart-'))
let profile, web
const issues = []
const boot = async (url, offline = false) => {
  profile = await chromium.launchPersistentContext(tmp, {
    ...config,
    channel: process.env.CHROME_CHANNEL || 'chrome',
    headless: true,
    offline,
  })
  const p = profile.pages()[0] || (await profile.newPage())
  const r = runner(p)
  p.on('pageerror', (e) => issues.push(e.message))
  await r.goto(url)
  await r.expect('.storage', '可离线启动')
  return { p, ...r }
}
try {
  web = await site()
  const url = web.url
  let a = await boot(url)
  // Real pinch on Chromium's touch device emulation. No synthetic answer events.
  const cdp = await a.p.context().newCDPSession(a.p)
  const box = await a.$('.map-box').boundingBox()
  const cx = box.x + box.width / 2,
    cy = box.y + box.height / 2
  const initial = parseInt(await a.text('.zoom-label'))
  const touch = (type, extent) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: extent
        ? [
            { x: cx - extent, y: cy, id: 1 },
            { x: cx + extent, y: cy, id: 2 },
          ]
        : [],
    })
  await touch('touchStart', 48)
  for (const i of [65, 75, 85, 93]) await touch('touchMove', i)
  await touch('touchEnd')
  await a.p.waitForTimeout(300)
  const zoom = parseInt(await a.text('.zoom-label'))
  assert.ok(zoom > initial, 'pinch should enlarge the pathway')
  assert.equal((await a.state()).events.length, 0)
  console.log('✓ 双指缩放', initial, zoom)
  await a.begin('single')
  await a.fill({ enzyme: '己糖激酶' })
  await a.submit()
  await a.tap('.clue button')
  await a.tap('.clue button')
  await a.fill({ enzyme: 'PFK-1' })
  await a.submit()
  await a.expect('.finish', '提示后完成')
  const before = await a.state()
  await profile.close()
  await web.stop()
  web = null
  await assert.rejects(fetch(url, { signal: AbortSignal.timeout(2000) }))
  a = await boot(url, true)
  assert.equal(await a.p.evaluate(() => navigator.onLine), false)
  const after = await a.state()
  assert.deepEqual(after.events, before.events)
  assert.deepEqual(after.session, before.session)
  assert.equal(after.session.cards.G03.hint, 3)
  assert.equal(after.events[0].raw, '己糖激酶')
  assert.equal(after.events[1].corrected, true)
  assert.equal(after.rounds[0].independent, false)
  assert.equal(parseInt(await a.text('.zoom-label')), zoom)
  console.log('✓ 关闭浏览器与服务，离线冷启动后保留提示、原答、已纠正状态和视口')
  await a.snap('08-断网重启')
  await a.click('换问法复测', false)
  await a.expect('.question', '第二份 ATP')
  await a.fill({ enzyme: 'PFK1' })
  await a.p.keyboard.press('Enter')
  await a.expect('.finish', '练习完成')
  assert.equal((await a.state()).events.at(-1).independent, true)
  await a.click('返回地图')
  await a.click('全图适配')
  await a.begin()
  await a.finishGly()
  const complete = await a.state()
  assert.equal(complete.rounds.filter((r) => r.independent).length, 1)
  console.log('✓ 离线复测、键盘提交、独立十步与总账通过')
  await profile.close()
  web = await site('dist', Number(new URL(url).port))
  a = await boot(url)
  const final = await a.state()
  assert.deepEqual(final.rounds, complete.rounds)
  assert.deepEqual(final.events, complete.events)
  console.log('✓ 联网重开无重复写入')
  // Make a required resource missing, then verify that offline readiness is revoked.
  await a.p.evaluate(async () => {
    const name = (await caches.keys()).find((k) => k.startsWith('katalyst@'))
    await (await caches.open(name)).delete(new URL('icon-192.png', location.href))
    window.dispatchEvent(new Event('pageshow'))
  })
  await a.expect('.storage', '未缓存完整')
  assert.deepEqual(issues, [])
  console.log('✓ 缺失必需文件后停止显示可离线')
} finally {
  await profile?.close().catch(() => {})
  if (web) await web.stop()
  fs.rmSync(tmp, { recursive: true, force: true })
}

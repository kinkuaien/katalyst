import assert from 'node:assert/strict'
import { routes } from '../src/data/routes.ts'
import { solutions } from '../src/domain/courseStudy.ts'
import { backup, readBackup } from '../src/domain/backup.ts'
import { config, launch, runner, site } from './helpers.mjs'

const web = await site()
async function exercise(engine, viewport) {
  const browser = await launch(engine)
  try {
    const touch = engine === 'webkit'
    const p = await browser.newPage({ ...config, viewport, serviceWorkers: 'block' })
    const r = runner(p, touch)
    const dialog = p.locator('.network-dialog')
    const route = dialog.locator('.network-tools select')
    const choose = (id) => route.selectOption(routes[id].key)
    const selected = '.network-map .atlas-place[data-current]'
    const first = dialog.locator('.sugar-lab form input').first()
    const style = dialog.getByLabel('遮挡方式')
    const steps = dialog.locator('.network-steps select').first()
    const fit = () => r.tap('.network-frames button:first-child')
    const active = p.locator(selected + ' .active-step')
    const jump = (n) => steps.selectOption(String(n))
    const point = async (el) => {
      const b = await el.boundingBox()
      return [b.x + b.width / 2, b.y + b.height / 2]
    }
    const restore = async () => {
      await r.settle()
      await p.context().setOffline(false)
      await p.reload()
      await dialog.waitFor()
      await active.waitFor()
      await p.context().setOffline(true)
    }
    await r.goto(web.url)
    await p.context().setOffline(true)
    await r.tap('.map-tools button[title="代谢关系总图"]')
    await p.locator('.network-sheet').waitFor()
    if (!touch) {
      const cdp = await p.context().newCDPSession(p)
      const anchor = (id) => dialog.locator('.network-link[data-route-key="' + routes[id].key + '"]')
      await r.settle()
      await p.waitForFunction(
        () => parseInt(document.querySelector('.network-camera output').textContent) < 50,
      )
      const [x, y] = await point(anchor(3))
      const pinch = (type, d) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: d
            ? [
                { x: x - d, y, id: 1 },
                { x: x + d, y, id: 2 },
              ]
            : [],
        })
      await pinch('touchStart', 24)
      for (const d of [36, 55, 75, 90, 105, 120]) await pinch('touchMove', d)
      await pinch('touchEnd')
      await active.waitFor()
      assert.equal(await route.inputValue(), routes[3].key, '双指放大了错误的通路')
      await fit()
      const [u, v] = await point(anchor(30))
      await p.mouse.move(u, v)
      await p.mouse.wheel(0, -1150)
      await active.waitFor()
      await p.waitForFunction(
        (key) => document.querySelector('.network-tools select').value === key,
        routes[30].key,
      )
      await r.settle()
      // The touch recognizer ignores compatibility mouse events for 500 ms.
      // Start a distinct physical mouse drag once that window has ended.
      await p.waitForTimeout(550)
      const origin = (await r.state()).network.view
      const box = await dialog.locator('.network-map').boundingBox()
      await p.mouse.move(box.x + 24, box.y + 80)
      await p.mouse.down()
      await p.waitForTimeout(180)
      assert.ok(await dialog.isVisible())
      await p.mouse.move(box.x + 80, box.y + 121, { steps: 9 })
      await p.mouse.up()
      await p.waitForTimeout(240)
      const next = (await r.state()).network.view
      assert.ok(next.x > origin.x + 40 && next.y > origin.y + 25, JSON.stringify({ origin, next }))
      await restore()
      assert.deepEqual((await r.state()).network.view, next)
      await r.tap('.network-frames button:nth-child(2)')
      await p.locator(selected + ' .atlas-sketch').waitFor()
      assert.ok((await dialog.locator('.atlas-place').count()) > 1)
      await r.safety()
      await r.tap(selected + ' .atlas-sketch')
      await active.waitFor()
      await p.mouse.move(box.x + 150, box.y + 200)
      await p.mouse.wheel(0, 2000)
      await p.locator('.network-sheet').waitFor()
      console.log('PASS touch pinch, wheel to detail, drag, reload and zoom out')
    }
    await choose(0)
    await r.tap('.network-go')
    await active.waitFor()
    const before = await point(active)
    await r.tap('.network-modes button:last-child')
    assert.deepEqual(await point(active), before)
    await first.fill('保存这行')
    await jump(1)
    await first.fill('另一题')
    await style.selectOption('enzyme')
    await first.fill('只遮酶')
    await style.selectOption('products')
    await first.fill('单项产物')
    await style.selectOption('gap')
    await first.fill('三步草稿')
    assert.equal(await p.locator(selected + ' .map-gate.unsolved').count(), 3)
    await style.selectOption('full')
    assert.equal(await first.inputValue(), '另一题')
    const zero = p.locator(selected + ' .map-pool.empty[title="第 1 步产物空位"]')
    const slot = await point(zero)
    await r.tap(selected + ' .map-pool.empty[title="第 1 步产物空位"]')
    assert.deepEqual(await point(zero), slot)
    assert.equal(await first.inputValue(), '保存这行')
    const partial = solutions(routes[0].key, 0)
    await first.fill(partial[0])
    await r.tap('.network-info .sugar-lab form .primary')
    assert.equal(await p.locator(selected + ' .map-pool.empty[title="第 1 步产物空位"]').count(), 1)
    assert.ok((await active.getAttribute('aria-label')).includes(partial[0]))
    const saved = await r.state()
    assert.equal(saved.recall[routes[0].key + '#0'].attempts, 1)
    await fit()
    const poster = p.locator('.network-sheet')
    await poster.waitFor()
    assert.doesNotMatch(await poster.innerHTML(), /己糖激酶|柠檬酸合酶|PFK-1|G6P|marker-end/)
    assert.equal(await dialog.locator('.map-gate,.map-outlet,.map-links,.sugar-lab').count(), 0)
    await choose(30)
    await jump(7)
    await style.selectOption('enzyme')
    await first.fill('跨通路草稿')
    await restore()
    assert.equal(await first.inputValue(), '跨通路草稿')
    await choose(0)
    assert.equal(await first.inputValue(), partial[0])
    await jump(1)
    assert.equal(await first.inputValue(), '另一题')
    for (const [kind, draft] of [
      ['enzyme', '只遮酶'],
      ['products', '单项产物'],
      ['gap', '三步草稿'],
    ]) {
      await style.selectOption(kind)
      assert.equal(await first.inputValue(), draft)
    }
    await style.selectOption('full')
    await restore()
    assert.equal(await first.inputValue(), '另一题')
    const after = await r.state()
    assert.deepEqual(after.recall, saved.recall)
    assert.deepEqual(readBackup(backup(after)).network, after.network)
    assert.deepEqual(readBackup(backup(after)).mapDrills, after.mapDrills)
    await r.safety()
    await choose(30)
    assert.equal(await style.inputValue(), 'enzyme')
    assert.equal(await first.inputValue(), '跨通路草稿')
    await choose(0)
    assert.equal(await style.inputValue(), 'full')
    assert.equal(await first.inputValue(), '另一题')
    const overflow = await dialog
      .locator('.network-tools,.network-info,.network-steps,.modal-head,.network-rail')
      .evaluateAll((es) => es.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className))
    assert.deepEqual(overflow, [])
    await r.click('关闭对话框')
    assert.equal((await r.state()).network.open, false)
    await p.context().setOffline(false)
    await p.reload()
    await p.locator('.diagram.glycolysis').waitFor()
    assert.equal(await dialog.count(), 0)
    r.clean()
    console.log('PASS', engine, viewport.width, '总图原位草稿、四种遮挡、切换通路、刷新与离线进度')
  } finally {
    await browser.close()
  }
}
try {
  await exercise('chrome', { width: 1180, height: 820 })
  await exercise('webkit', { width: 390, height: 844 })
  await exercise('webkit', { width: 820, height: 1180 })
} finally {
  await web.stop()
}

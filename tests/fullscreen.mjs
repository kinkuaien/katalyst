import assert from 'node:assert/strict'
import { config, site, launch, runner } from './helpers.mjs'

const web = await site()
const settle = (p) =>
  p.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 5
        const tick = () => (--frames ? requestAnimationFrame(tick) : resolve())
        requestAnimationFrame(tick)
      }),
  )

async function exercise(engine, width, height, fallback) {
  const browser = await launch(engine)
  const touch = !!fallback || engine === 'webkit'
  const p = await browser.newPage({
    ...config,
    hasTouch: touch,
    isMobile: touch,
    viewport: { width, height },
    serviceWorkers: 'block',
  })
  const r = runner(p, touch)
  if (fallback)
    await p.addInitScript((failure) => {
      Object.defineProperty(document, 'fullscreenEnabled', { value: failure === 'reject' })
      if (failure === 'reject')
        Element.prototype.requestFullscreen = () => Promise.reject(new Error('embedded'))
    }, fallback)
  try {
    await r.goto(web.url)
    await p.context().setOffline(true)
    const press = (el) => (touch ? el.tap() : el.click())
    const shot = (name) => r.snap('fullscreen-' + engine + '-' + width + '-' + name)
    const active = p.locator('[data-full-map]')
    const exit = p.getByRole('button', { name: '退出全屏', exact: true })
    const view = (node) =>
      node.evaluate((el) => {
        const t = new DOMMatrixReadOnly(
          getComputedStyle(el.querySelector('.react-flow__viewport')).transform,
        )
        return { x: el.clientWidth / 2 - t.e, y: el.clientHeight / 2 - t.f, z: t.a }
      })
    const same = (a, b, msg) => {
      for (const k of ['x', 'y', 'z'])
        assert.ok(
          Math.abs(a[k] - b[k]) < (k === 'z' ? 0.001 : 3),
          msg + ' ' + k + ' ' + JSON.stringify([a, b]),
        )
    }
    const verify = async (name) => {
      await settle(p)
      const result = await active.evaluate((el) => {
        const area = el.querySelector('.react-flow').getBoundingClientRect()
        const b = el.getBoundingClientRect()
        const rect = (r) => [r.x, r.y, r.right - innerWidth, r.bottom - innerHeight]
        const top = [
          ...document.querySelectorAll(
            '[data-map-frame] > :not([data-map-frame],[data-full-map]),[data-full-map] :is(.route-locator,.map-return,.react-flow__controls,.react-flow__minimap)',
          ),
        ]
        return {
          edges: [...rect(b), ...rect(area)],
          around: top.filter((e) => e.getClientRects().length).map((e) => e.className),
          owner: !document.fullscreenElement || document.fullscreenElement === el,
          native: !!document.fullscreenElement,
          outside: document.elementFromPoint(2, innerHeight - 3)?.closest('[data-full-map]') !== el,
        }
      })
      assert.deepEqual(result.around, [], name)
      assert.ok(
        result.edges.every((x) => Math.abs(x) <= 1) && result.owner && !result.outside,
        name + ' ' + JSON.stringify(result),
      )
      if (fallback) assert.equal(result.native, false)
      const b = await exit.boundingBox()
      assert.ok(b && b.width >= 40 && b.height >= 40, name)
      return result.native
    }
    async function screen(selector, name, how, options = {}) {
      const map = p.locator(selector)
      await map.locator('.react-flow__viewport').first().waitFor({ state: 'attached' })
      const parent = p.locator(selector === '.network-map' ? '.network-dialog' : '.study')
      const trigger = parent.getByRole('button', { name: '全屏看图', exact: true })
      await r.settle()
      await settle(p)
      const bounds = await map.boundingBox()
      const original = await view(map)
      await press(trigger)
      await exit.waitFor()
      const system = await verify(name)
      if (options.keep) same(original, await view(map), name + ' enter')
      if (options.inspect) await r.safety()
      if (options.rotate) {
        await p.setViewportSize({ width: height, height: width })
        await verify('rotate ' + name)
        await p.setViewportSize({ width, height })
        await verify('restore ' + name)
      }
      if (options.pan) {
        const pane = await map.boundingBox()
        const start = await view(map)
        await p.mouse.move(24, pane.height / 2)
        await p.mouse.down()
        await p.mouse.move(82, pane.height / 2 + 48, { steps: 7 })
        await p.mouse.up()
        await settle(p)
        const end = await view(map)
        assert.ok(Math.hypot(end.x - start.x, end.y - start.y) > 20, name + ' pan')
      }
      if (options.shot) await shot(name)
      const beforeExit = await view(map)
      if (how === 'back')
        assert.ok(
          await p.evaluate(() => !window.dispatchEvent(new Event('katalyst-back', { cancelable: true }))),
        )
      else if (how === 'esc') await p.keyboard.press('Escape')
      else if (how === 'native' && system) await p.evaluate(() => document.exitFullscreen())
      else await press(exit)
      await trigger.waitFor()
      await settle(p)
      assert.equal(await p.locator('[data-full-map],[data-map-frame],.leave-full-map').count(), 0)
      assert.ok(await p.evaluate(() => !document.fullscreenElement))
      const final = await map.boundingBox()
      for (const k of ['x', 'y', 'width', 'height'])
        assert.ok(Math.abs(final[k] - bounds[k]) <= 2, name + ' bounds ' + k)
      if (options.keep) same(beforeExit, await view(map), name + ' exit')
      console.log('PASS', engine, width, name, system ? 'browser' : 'window', how)
    }
    await screen('.atlas .map-box', 'main', 'native', { inspect: true, shot: true })
    await r.click('放大')
    await r.click('专注读图')
    await screen('.atlas .map-box', 'zoom', 'esc', { keep: true, pan: !touch })
    await r.click('退出专注')
    await r.click('完整重建')
    await p.getByLabel('遮挡方式').selectOption('pair')
    const detail = p.locator('#route-inspector')
    const first = detail.locator('form input').first()
    await first.fill('PFK-1')
    await first.blur()
    await detail.getByText('核对答案', { exact: true }).click()
    const saved = await r.state()
    await screen('.fixed-map', 'correction', 'back', {
      keep: true,
      inspect: true,
      rotate: touch,
      shot: true,
    })
    assert.equal(await first.inputValue(), 'PFK-1')
    assert.deepEqual((await r.state()).mapDrills, saved.mapDrills)
    assert.equal(await p.locator('.fixed-map .map-pool[data-mark=wrong]').count(), 1)
    await r.click('总图重建')
    await p.locator('.network-info .piece-rack').waitFor()
    await screen('.network-map', 'network', 'esc', { keep: true, inspect: true, shot: true })
    assert.ok(await p.locator('.network-dialog').isVisible())
    assert.deepEqual((await r.state()).mapDrills, saved.mapDrills)
    await r.tap('.network-frames button:first-child')
    await p.locator('.network-sheet').waitFor()
    assert.ok(await p.locator('.network-link[data-route-key] [data-mark=wrong]').count())
    await screen('.network-map', 'poster', 'button', { rotate: touch })
    await r.click('关闭对话框')
    await r.click('自由画布')
    await p.locator('.free-map .react-flow__node').first().waitFor()
    await screen('.free-map', 'free', 'button', { keep: true })
    r.clean()
  } finally {
    await browser.close()
  }
}

try {
  await exercise('chrome', 1366, 890)
  await exercise('webkit', 390, 844, 'disabled')
  await exercise('chrome', 360, 740, 'reject')
  await exercise('webkit', 1024, 768)
} finally {
  await web.stop()
}

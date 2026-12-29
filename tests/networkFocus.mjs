import assert from 'node:assert/strict'
import { routes } from '../src/data/routes.ts'
import { network } from '../src/map/network.ts'
import { siteFor } from '../src/map/networkLayout.ts'
import { config, launch, runner, site } from './helpers.mjs'

const web = await site()
async function check(engine) {
  const touch = engine === 'webkit'
  const browser = await launch(engine)
  try {
    const p = await browser.newPage({
      ...config,
      viewport: { width: 1366, height: 880 },
      hasTouch: touch,
      isMobile: touch,
      serviceWorkers: 'block',
    })
    const r = runner(p, touch)
    const dialog = p.locator('.network-dialog')
    const sheet = dialog.locator('.network-sheet')
    const selector = dialog.locator('.network-tools select')
    const press = dialog.locator('.network-focus')
    const art = dialog.locator('.atlas-place[data-current]')
    const key = (name) => routes.find((x) => x.name === name).key
    const plus = () => r.tap('.network-camera button:last-child')
    const view = async () => (await r.state()).network.view
    const hit = async (d) =>
      sheet.locator('.network-pick path[d="' + d + '"]').evaluate((el) => {
        const point = el.getPointAtLength(el.getTotalLength() / 2).matrixTransform(el.getScreenCTM())
        return [point.x, point.y, document.elementFromPoint(point.x, point.y) === el]
      })
    const checkLabels = async () => {
      const [count, overlaps] = await sheet.evaluate((el) => {
        const boxes = [...el.querySelectorAll('text')]
          .map((n) => [n.textContent, n.getBoundingClientRect()])
          .filter(([, b]) => b.width && b.height)
        const overlaps = []
        for (const [i, [name, b]] of boxes.entries())
          for (const [other, c] of boxes.slice(i + 1)) {
            if (
              Math.min(b.right, c.right) - Math.max(b.x, c.x) > 1 &&
              Math.min(b.bottom, c.bottom) - Math.max(b.y, c.y) > 1
            )
              overlaps.push(name + ' / ' + other)
          }
        return [boxes.length, overlaps]
      })
      assert.deepEqual(overlaps, [])
      return count
    }
    await r.goto(web.url)
    await p.context().setOffline(true)
    await r.tap('.map-tools button[title="代谢关系总图"]')
    await sheet.waitFor()
    await p.waitForFunction(() => document.querySelector('.network-sheet')?.dataset.scale < 0.5)
    // Every printed endpoint extended at small scale must belong to a real
    // line, including the ones in cubic and quadratic paths.
    const ends = await sheet.locator('.network-line').evaluateAll((paths) =>
      paths.flatMap((el) =>
        [0, el.getTotalLength()].map((d) => {
          const q = el.getPointAtLength(d)
          return [Math.round(q.x), Math.round(q.y)].join(',')
        }),
      ),
    )
    for (const l of network.labels)
      for (const port of l.ports ?? []) assert.ok(ends.includes(port.join(',')), l.text)
    const start = await view()
    assert.equal(await press.getAttribute('aria-pressed'), 'true')
    for (const [name, d] of [
      ['磷酸戊糖途径 · 氧化阶段', 'M1095 174L1325 174'],
      ['IMP 生成 AMP', 'M1743 53L1822 53'],
    ]) {
      await selector.selectOption(key(name))
      await r.tap('.network-frames button:first-child')
      await sheet.waitFor()
      assert.ok((await hit(d))[2], name + ' 的标题不得遮住短箭头')
    }
    const route = key('三羧酸循环')
    const [x, y, ready] = await hit('M1354 1210L1354 1290')
    assert.ok(ready, '反应线须能直接点选')
    if (touch) await p.touchscreen.tap(x, y)
    else await p.mouse.click(x, y)
    await p.waitForFunction((k) => document.querySelector('.network-sheet')?.dataset.focus === k, route)
    assert.equal(await selector.inputValue(), route)
    assert.deepEqual(await view(), start)
    const paths = await sheet
      .locator('.network-line[data-lit]')
      .evaluateAll((es) => es.map((e) => e.getAttribute('d')))
    assert.deepEqual(
      paths,
      network.lines.filter((w) => w.owners.includes(route)).map((w) => w.d),
    )
    const contrast = () =>
      sheet
        .locator('.network-line:not([data-lit])')
        .first()
        .evaluate((e) => Number(getComputedStyle(e).opacity))
    assert.ok((await contrast()) < 0.5)
    await r.tap('.network-focus')
    assert.equal(await contrast(), 1)
    assert.deepEqual(await view(), start)
    await r.tap('.network-focus')
    if (!touch) {
      const [u, v, hitLine] = await hit('M1050 80L1050 151')
      assert.ok(hitLine)
      await p.mouse.move(u, v)
      await p.mouse.down()
      await p.mouse.move(u + 75, v + 55, { steps: 8 })
      await p.mouse.up()
      await p.waitForFunction(
        (x) =>
          document.querySelector('.network-map .react-flow__viewport').getBoundingClientRect().left >
          x + 30,
        start.x,
      )
      assert.equal(await selector.inputValue(), route)
      await r.tap('.network-frames button:first-child')
    }
    if (!touch) {
      // The acetyl-CoA entry to the cycle sits over the neighbouring
      // pyruvate oxidation drawing. Zooming its ink must keep the cycle.
      const [u, v, ready] = await hit('M1050 1046L1050 1082')
      assert.ok(ready)
      await p.mouse.move(u, v)
      await p.mouse.wheel(0, -1150)
      await art.locator('.active-step').waitFor()
      assert.equal(await selector.inputValue(), route)
      await r.tap('.network-frames button:first-child')
      await sheet.waitFor()
    }
    const far = await checkLabels()
    await plus()
    const midway = await checkLabels()
    await plus()
    const close = await checkLabels()
    assert.ok(
      far < midway && midway < close && close === network.labels.length,
      [far, midway, close].join(','),
    )
    await r.tap('.network-frames button:nth-child(2)')
    await art.locator('.atlas-sketch').waitFor()
    const lines = await art.locator('.sketch-wire.material').count()
    assert.equal(lines, siteFor(route).map.lines.filter((l) => l.kind === 'material').length)
    assert.ok(await art.locator('.sketch-wire[marker-end]').count())
    const faded = dialog.locator('.atlas-place:not([data-current]) :is(.atlas-model,.atlas-detail)').first()
    assert.ok(await faded.evaluate((el) => Number(getComputedStyle(el).opacity) < 0.5))
    await r.tap('.network-go')
    await art.locator('.active-step').waitFor()
    const focus = await view()
    assert.equal(await art.locator('.route-wire.material').count(), lines)
    await r.tap('.network-modes button:last-child')
    const answer = dialog.locator('.sugar-lab form input').first()
    await answer.fill('示例草稿')
    await answer.blur()
    await r.tap('.network-focus')
    await r.tap('.network-dialog .theme-key')
    await r.tap('.network-focus')
    assert.equal(await answer.inputValue(), '示例草稿')
    assert.deepEqual(await view(), focus)
    await r.tap('.network-frames button:first-child')
    await sheet.waitFor()
    assert.doesNotMatch(
      await sheet.innerHTML(),
      /草酰乙酸酶|己糖激酶|柠檬酸合酶|PFK-1|G6P|marker-end|marker-start/,
    )
    await r.tap('.network-go')
    assert.equal(await answer.inputValue(), '示例草稿')
    await r.tap('.network-modes button:first-child')
    await p.setViewportSize({ width: 390, height: 844 })
    await selector.selectOption(key('进食后的储能'))
    await art.locator('.active-step').waitFor()
    await r.tap('.network-frames button:nth-child(2)')
    await art.locator('.atlas-sketch').waitFor()
    for (let i = 0; i < 6; i++) {
      await plus()
      await r.settle()
      const inside = await art.evaluate((a) => {
        const box = a.closest('.network-map').getBoundingClientRect()
        return [...a.querySelectorAll('.atlas-model circle,.map-gate')].some((n) => {
          const r = n.getBoundingClientRect()
          return r.x >= box.left && r.right <= box.right && r.y >= box.top && r.bottom <= box.bottom
        })
      })
      assert.ok(inside, '连续放大第 ' + (i + 1) + ' 次时丢失反应')
      assert.equal(await selector.inputValue(), key('进食后的储能'))
    }
    await p.setViewportSize({ width: 520, height: 360 })
    assert.equal(await press.innerText(), '高亮')
    assert.ok(await press.locator('span').isVisible())
    r.clean()
    console.log('PASS', engine, '点线选路、闭环、分级显示、遮挡和长图连续放大')
  } finally {
    await browser.close()
  }
}
try {
  for (const engine of ['chrome', 'webkit']) await check(engine)
} finally {
  await web.stop()
}

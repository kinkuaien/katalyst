// Exercise the actual touch controls in a fresh profile. No slides or imported
// account data are needed for the course references or molecular diagrams.
import assert from 'node:assert/strict'
import { config, launch, runner, site } from './helpers.mjs'
import { routes } from '../src/data/routes.ts'
import { siteFor } from '../src/map/networkLayout.ts'

const nonOx = '磷酸戊糖途径 · 非氧化阶段'
const oxid = '磷酸戊糖途径 · 氧化阶段'
const entry = routes.find((r) => r.name === nonOx)
const web = await site()
try {
  for (const [engine, width, height] of [
    ['chrome', 1024, 768],
    ['webkit', 390, 844],
    ['webkit', 820, 1180],
  ]) {
    const browser = await launch(engine)
    const p = await browser.newPage({ ...config, serviceWorkers: 'block', viewport: { width, height } })
    const r = runner(p),
      map = p.locator('.fixed-map')
    const settle = async () => {
      await r.settle()
      await p.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))))
    }
    const select = async (name, query = name) => {
      if (!(await p.getByRole('searchbox').isVisible())) await r.click('通路导航')
      await p.getByRole('searchbox').fill(query)
      await p.locator('.route-entry').filter({ hasText: name }).first().tap()
      await map.locator('.map-gate.active-step').waitFor()
      await settle()
    }
    const verify = async () => {
      const issues = await map.evaluate((m) => {
        const rect = m.getBoundingClientRect(),
          bad = []
        for (const e of m.querySelectorAll(
          '.map-pool,.map-gate,.gate-caption,.map-endnote,.map-repeat,.flow-stops button',
        )) {
          const a = e.getBoundingClientRect()
          if (
            [rect.left - a.left, a.right - rect.right, rect.top - a.top, a.bottom - rect.bottom].some(
              (x) => x > 1,
            )
          )
            bad.push('超出视野 ' + e.textContent)
          for (const n of e.querySelectorAll(
            '.pool-name > *, .gate-caption > *, .map-endnote > *, strong, small',
          )) {
            if (n.scrollWidth > n.clientWidth + 2) bad.push('文字截断 ' + n.textContent)
          }
        }
        return bad
      })
      assert.deepEqual(issues, [])
    }
    const choose = async (field, text, to) => {
      const rack = p.locator('.dedicated-map .piece-rack')
      await rack.locator('button[title="' + field + '"]').tap()
      const tile = rack.locator('.piece').filter({ hasText: text }).first()
      if (!(await tile.isVisible())) {
        if (!(await rack.locator('.piece-search').isVisible())) await r.click('搜索卡片')
        await rack.locator('.piece-search').fill(text)
        await rack.locator('.piece-search').blur()
      }
      await tile.tap()
      await to.tap()
    }
    try {
      await r.goto(web.url)
      await p.context().setOffline(true)
      await p.setViewportSize({ width: 390, height: 844 })
      await r.click('通路导航')
      await p.getByRole('searchbox').fill('11:55')
      const row = p.locator('.nav-dialog .route-entry').filter({ hasText: nonOx })
      // Simulate both viewport resizing and an offset visual viewport, as
      // used by Android WebView and WKWebView with the software keyboard.
      for (const [w, h, visible, offset] of [
        [402, 874, 404, 67],
        [320, 568, 264, 50],
        [667, 213, 213, 0],
        [390, 385, 385, 0],
      ]) {
        await p.setViewportSize({ width: w, height: h })
        await settle()
        await p.evaluate(
          ([visible, offset]) => {
            document.documentElement.style.setProperty('--vh', visible + 'px')
            document.documentElement.style.setProperty('--vo', offset + 'px')
          },
          [visible, offset],
        )
        await settle()
        assert.ok(
          await row.evaluate(
            (e, [v, dy]) => {
              const b = e.getBoundingClientRect()
              return (
                b.top >= dy &&
                b.bottom <= dy + v &&
                [0.1, 0.5, 0.9].every(
                  (t) =>
                    document
                      .elementFromPoint(b.x + b.width / 2, b.y + b.height * t)
                      ?.closest('.route-entry') === e,
                )
              )
            },
            [visible, offset],
          ),
          'search result is tappable at ' + [w, h, visible, offset],
        )
      }
      await r.click('关闭对话框')
      await p.setViewportSize({ width, height })
      await settle()
      await select(oxid, '11:54')
      await verify()
      assert.equal(await map.locator('.gate-caption').filter({ hasText: 'NADPH' }).count(), 2)
      assert.match(await map.locator('.map-endnote').innerText(), /5-磷酸核糖/)
      if (width === 390) await p.setViewportSize({ width, height: 480 })
      await select(nonOx, '第 11 讲第 55 页')
      if (width === 390) {
        // A new route can mount under a search keyboard. Closing it and
        // opening fullscreen must leave the complete drawing in view.
        await p.setViewportSize({ width, height: 756 })
        await settle()
        assert.ok(
          await map.evaluate((m) => {
            const pane = m.getBoundingClientRect()
            return [...m.querySelectorAll('.map-pool')].slice(0, 4).every((el) => {
              const b = el.getBoundingClientRect()
              return (
                b.left >= pane.left && b.right <= pane.right && b.top >= pane.top && b.bottom <= pane.bottom
              )
            })
          }),
          'all three pentoses are visible when the keyboard closes',
        )
        await map.locator('.map-repeat').tap()
        await r.click('下一步')
        await settle()
        assert.equal(await p.getByLabel('选择步骤', { exact: true }).inputValue(), '2')
        await r.click('全屏看图')
        await settle()
        await verify()
        await r.click('退出全屏')
        await settle()
        await p.setViewportSize({ width, height })
        await settle()
        await p.getByLabel('选择步骤', { exact: true }).selectOption('0')
        await settle()
      }
      await verify()
      assert.match(await p.locator('.lesson-summary h4').innerText(), /第 11 讲第 55 页/)
      assert.equal(await map.locator('.map-pool').filter({ hasText: '5-磷酸木酮糖' }).count(), 2)
      assert.equal(await map.locator('.map-repeat').count(), 1)
      const coords = () =>
        map.locator('.map-pool,.map-gate,.map-repeat').evaluateAll((xs) => xs.map((el) => el.style.cssText))
      const positions = await coords()
      if (width === 390) {
        await p.setViewportSize({ width, height: 756 })
        await settle()
        await r.click('查看全图')
        await settle()
        await map.locator('.flow-stops').waitFor()
      }
      await p.getByLabel('地图图层').selectOption('碳数图')
      await map.locator('[data-numbers]').waitFor()
      assert.equal(await map.locator('[data-atoms="6"]').count(), 2)
      assert.equal(await map.locator('[data-atoms="5"]').count(), 4)
      assert.deepEqual(await coords(), positions)
      if (width === 390) {
        await settle()
        assert.equal(await map.locator('.flow-stops').count(), 0)
        assert.equal(
          await map.locator('[data-atoms] .pool-name strong:visible').count(),
          await map.locator('[data-atoms]').count(),
        )
        await verify()
        await p.setViewportSize({ width, height })
        await settle()
      }
      await p.getByLabel('选择步骤', { exact: true }).selectOption('2')
      await settle()
      assert.match(await p.locator('.balance-reading').innerText(), /5C\s*\+\s*5C\s*⇌\s*3C\s*\+\s*7C/)
      await verify()
      const scale = () =>
        map
          .locator('.react-flow__viewport')
          .evaluate((v) => new DOMMatrixReadOnly(getComputedStyle(v).transform).a)
      await r.click('查看全图')
      await settle()
      const fit = await scale()
      const traceReturn = async (root) => {
        const note = root.locator('.pentose-return')
        await note.locator('summary').tap()
        await settle()
        const graph = note.locator('svg')
        await graph.waitFor()
        assert.deepEqual(
          await graph
            .locator('[data-count]')
            .evaluateAll((nodes) => nodes.map((n) => Number(n.dataset.count) * Number(n.dataset.carbon))),
          [15, 15, 12, 3, 3, 12, 3, 6, 6, 30, 30],
        )
        assert.match(await graph.textContent(), /磷酸己糖异构酶/)
        assert.ok(
          await graph.evaluate((svg) => {
            const box = svg.getBoundingClientRect()
            return [...svg.querySelectorAll('text')].every((text) => {
              const b = text.getBoundingClientRect()
              return (
                b.left >= box.left && b.right <= box.right && b.top >= box.top && b.bottom <= box.bottom
              )
            })
          }),
        )
        await note.locator('summary').tap()
      }
      await traceReturn(p.locator('.dedicated-map'))
      await r.click('全屏看图')
      await settle()
      await verify()
      assert.ok(await map.locator('[data-numbers]').isVisible())
      assert.ok((await scale()) >= fit - 0.001, 'a fitted reading view can grow with the canvas')
      await r.click('退出全屏')
      await settle()
      assert.ok(Math.abs((await scale()) - fit) < 0.001, 'original fit is restored')
      await p.locator('.study-tools').getByText('完整重建', { exact: true }).tap()
      await p.getByLabel('遮挡方式').selectOption('pair')
      if (width === 390) {
        const submit = p.locator('.route-info .sugar-lab form .primary')
        for (const [w, h] of [
          [393, 768],
          [320, 740],
          [width, height],
        ]) {
          await p.setViewportSize({ width: w, height: h })
          await settle()
          await p.waitForTimeout(125)
          assert.ok(
            await submit.evaluate((el) => {
              const b = el.getBoundingClientRect()
              const rail = el.closest('.route-info').getBoundingClientRect()
              return (
                b.top >= rail.top &&
                b.bottom <= rail.bottom + 1 &&
                document.elementFromPoint(b.x + b.width / 2, b.bottom - 4)?.closest('button') === el
              )
            }),
            'check button is visible without scrolling below the TKT cards at ' + w,
          )
        }
        await r.click('查看全图')
        await settle()
      }
      await p.getByLabel('跳到未完成的步骤').selectOption('1')
      await settle()
      assert.equal(
        await map.locator('.map-endnote,.map-summary,.extension,.flow-stops,[data-atoms]').count(),
        0,
      )
      assert.deepEqual(await coords(), positions)
      assert.equal(await p.locator('.pentose-return').count(), 0)
      assert.doesNotMatch(await map.ariaSnapshot(), /转酮醇酶|木酮糖|磷酸己糖异构酶/)
      const left = map.locator('[data-copy]')
      const right = map.locator('[data-pool="' + siteFor(entry.key).map.gates[1].outputs[0] + '"]')
      await choose('酶与过程', 'RPI', map.locator('.map-repeat'))
      await choose('物质', 'R5P', left)
      for (const el of [left, right]) assert.match(await el.innerText(), /R5P|5-磷酸核糖/)
      await r.click('核对答案')
      for (const el of [left, right, map.locator('.map-repeat')])
        assert.equal(await el.getAttribute('data-mark'), 'wrong')
      await choose('酶与过程', 'RPE', map.locator('.map-repeat'))
      await choose('物质', 'Xu5P', right)
      await r.click('核对答案')
      for (const el of [left, right]) {
        assert.equal(await el.getAttribute('data-mark'), null)
        assert.match(await el.innerText(), /Xu5P|5-磷酸木酮糖/)
      }
      await select('视觉循环')
      assert.equal(await p.locator('.lesson-summary h4').innerText(), '补充学习')
      await select('进食后的储能')
      await r.click('查看全图')
      await settle()
      const stops = map.locator('.flow-stops button')
      assert.equal(await stops.count(), 9)
      await verify()
      await stops.last().tap()
      await map.locator('.map-gate.active-step[data-id="76"]').waitFor()
      await map.locator('.flow-stops').waitFor({ state: 'detached' })
      await r.click('查看代谢关系总图')
      await p.locator('.network-tools select').selectOption(entry.key)
      const here = p.locator('.atlas-place[data-current][data-route-key="' + entry.key + '"]')
      await here.locator('.map-repeat').waitFor()
      assert.equal(await here.locator('[data-copy]').count(), 1)
      assert.equal(await here.locator('.extension').count(), 1)
      const side = p.locator('.network-info')
      await traceReturn(side)
      await side.getByText('读图提示与通路总收支', { exact: true }).tap()
      await side.locator('.lesson-steps button').last().tap()
      await here.locator('.map-gate.active-step[data-id="4"]').waitFor()
      await r.tap('.network-modes button:last-child')
      await p.locator('.network-dialog .sugar-lab').waitFor()
      assert.equal(await side.locator('.balance-reading,.pentose-return,.lesson-steps').count(), 0)
      assert.equal(
        await here.locator('.map-endnote,.map-summary,.extension,.flow-stops,[data-atoms]').count(),
        0,
      )
      r.clean()
      console.log('PASS', engine, width, '课堂页码、碳数、转碳、双份空位与改错、缩放、总图及补充主题')
    } finally {
      await browser.close()
    }
  }
} finally {
  await web.stop()
}

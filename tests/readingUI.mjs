import assert from 'node:assert/strict'
import sharp from 'sharp'
import { config, launch, runner, site } from './helpers.mjs'

const web = await site()
const settleLayout = async (p) =>
  p.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
      ),
  )

async function fitControls(page, selector) {
  await settleLayout(page)
  const problems = await page.locator(selector).evaluateAll((rows) => {
    const errors = []
    for (const row of rows) {
      if (!row.offsetWidth || getComputedStyle(row).visibility === 'hidden') continue
      if (row.scrollWidth > row.clientWidth + 2) errors.push(row.className + ' overflow')
      const visible = [...row.querySelectorAll('button,input,select')].filter(
        (b) => b.offsetWidth && getComputedStyle(b).visibility !== 'hidden',
      )
      for (const [i, item] of visible.entries()) {
        const a = item.getBoundingClientRect()
        const label = item.getAttribute('aria-label') || item.innerText || item.className
        if (a.width < 24 || a.height < 24 || a.left < -1 || a.right > innerWidth + 1)
          errors.push(label + ' target ' + a.width + ' x ' + a.height)
        for (const other of visible.slice(i + 1)) {
          const b = other.getBoundingClientRect()
          if (
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
          )
            errors.push(label + ' overlap')
        }
      }
    }
    return errors
  })
  assert.deepEqual(problems, [], JSON.stringify(page.viewportSize()) + ' ' + problems.join(' / '))
}

const home = '.bar,.study-tools,.atlas-title,.canvas-footer,.reading-tools'
const detail = '.bar,.study-tools,.route-heading,.route-controls,.route-foot,.piece-tabs,.piece-nav'
const network =
  '.network-dialog .modal-head,.network-tools,.network-steps,.network-rail .piece-tabs,.network-rail .piece-nav'
const sizes = [
  [320, 640],
  [390, 844],
  [568, 320],
  [844, 390],
  [768, 1024],
  [900, 502],
  [1024, 768],
  [1366, 880],
]
const rect = (p, q) => p.locator(q).first().boundingBox()
const same = (before, after) => {
  for (const k of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(before[k] - after[k]) < 2, k + ' moved')
}

// Hold the native progress read open without a timer. The placeholder must
// yield to both a ready map and the existing recovery screen.
async function checkOpening(browser, night, failed) {
  const page = await browser.newPage({
    ...config,
    viewport: { width: 390, height: 844 },
    colorScheme: night ? 'dark' : 'light',
    serviceWorkers: 'block',
  })
  await page.addInitScript((night) => {
    const katalyst = {
      postMessage: async ({ task }) => {
        if (task === 'appearance') return night ? 'night' : 'day'
        if (task !== 'load') return ''
        return new Promise((resolve) => {
          window.finishReading = (error) => resolve(error ? 'invalid-json' : 'null')
        })
      },
    }
    Object.defineProperty(window, 'webkit', { value: { messageHandlers: { katalyst } } })
  }, night)
  await page.goto(web.url)
  await page.waitForFunction(() => !!window.finishReading)
  const opening = page.locator('.opening')
  assert.ok(await opening.isVisible())
  assert.equal(
    await opening.evaluate((el) => getComputedStyle(el).backgroundColor),
    night ? 'rgb(14, 27, 37)' : 'rgb(245, 250, 249)',
  )
  await page.evaluate((failed) => window.finishReading(failed), failed)
  await page.locator(failed ? '.failed' : '.diagram').waitFor()
  assert.equal(await opening.count(), 0)
  await page.close()
}

// Resize after focus, as a software keyboard would. Tapping the original
// coordinates must submit once, even when the input blurs on mouse-down.
async function checkKeyboard(browser) {
  const page = await browser.newPage({
    ...config,
    viewport: { width: 1180, height: 774 },
    serviceWorkers: 'block',
  })
  const r = runner(page)
  await r.goto(web.url)
  await r.begin('single')
  await r.fill({ enzyme: 'HK' })
  await r.submit()
  await r.tap('.clue button')
  await r.fill({ enzyme: 'PFK1' })
  await page.keyboard.press('Enter')
  await r.click('换问法复测', false)
  await r.expect('.question', '第二份 ATP')
  await r.fill({ enzyme: 'PFK1' })
  const field = page.locator('.exercise-panel input').first()
  await field.focus()
  for (const height of [363, 314, 272, 380]) {
    await page.setViewportSize({ width: 1180, height })
    await settleLayout(page)
    const box = await field.boundingBox()
    const body = await rect(page, '.exercise-panel .inspector-body')
    const button = await rect(page, '.exercise-panel .submit')
    assert.ok(box.y >= body.y && box.y + box.height <= body.y + body.height)
    assert.ok(button.y >= box.y + box.height && button.y + button.height <= height)
  }
  const button = await rect(page, '.exercise-panel .submit')
  await page.touchscreen.tap(button.x + button.width / 2, button.y + button.height / 2)
  await r.expect('.finish', '练习完成')
  assert.equal((await r.state()).events.at(-1).independent, true)
  r.clean()
  await page.close()
}

async function checkOutlet(browser, width) {
  const page = await browser.newPage({
    ...config,
    viewport: { width, height: 778 },
    serviceWorkers: 'block',
  })
  const r = runner(page)
  await r.goto(web.url)
  await r.tap('.detail-open')
  await page.locator('.fixed-map .active-step').waitFor()
  await settleLayout(page)
  const outlet = page.locator('.fixed-map .map-outlet[title^="磷酸戊糖途径 · 氧化阶段"]')
  const caption = outlet.locator('.outlet-caption')
  assert.match(await outlet.getAttribute('aria-label'), /磷酸戊糖 · 氧化/)
  const map = await rect(page, '.fixed-map')
  // The folded glycolysis drawing leaves room for two lines even at 320.
  assert.match(await caption.innerText(), /磷酸戊糖\n氧化/)
  if (width <= 360) {
    const b = await caption.boundingBox()
    const zoom = await caption.evaluate((el) => el.getBoundingClientRect().width / el.offsetWidth)
    const x = map.x + 18,
      y = map.y + 14
    const end = map.x + map.width - (width === 320 ? -18 : 49) * zoom
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + end - b.x, y, { steps: 9 })
    await page.mouse.up()
    await settleLayout(page)
  }
  if (width === 320) {
    // Keyboard focus still brings a completely offscreen link into view.
    assert.equal(await caption.isVisible(), false)
    await page.keyboard.press('Tab')
    await outlet.focus()
    await settleLayout(page)
    assert.match(await caption.innerText(), /磷酸戊糖 · 氧化/)
  } else if (width === 360) {
    assert.equal((await caption.innerText()).trim(), '↗')
  }
  const b = await caption.boundingBox()
  assert.ok(b && b.x > map.x && b.x + b.width < map.x + map.width)
  assert.ok(b.width >= 24 && b.height <= 42)
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
  await page.locator('.route-heading h2').filter({ hasText: '磷酸戊糖途径 · 氧化阶段' }).waitFor()
  r.clean()
  await page.close()
}

async function checkLongTitle(browser) {
  const page = await browser.newPage({
    ...config,
    viewport: { width: 1366, height: 880 },
    serviceWorkers: 'block',
  })
  const r = runner(page)
  await r.goto(web.url)
  await page.getByRole('searchbox').fill('磷酸戊糖')
  await page.locator('.route-entry').filter({ hasText: '非氧化阶段' }).first().tap()
  await page.locator('.fixed-map .active-step').waitFor()
  const switchTo = async (name) => {
    await page.locator('.study-tools').getByText(name, { exact: true }).tap()
    await fitControls(page, detail)
  }
  for (const [width, height] of [
    [320, 640],
    [360, 740],
    [568, 320],
    [667, 375],
  ]) {
    await page.setViewportSize({ width, height })
    await fitControls(page, detail)
    const before = await rect(page, '.fixed-map')
    await switchTo('完整重建')
    same(before, await rect(page, '.fixed-map'))
    await switchTo('探索地图')
    same(before, await rect(page, '.fixed-map'))
  }
  r.clean()
  await page.close()
}

try {
  for (const engine of ['chrome', 'webkit']) {
    const browser = await launch(engine)
    try {
      const page = await browser.newPage({
        ...config,
        viewport: { width: 390, height: 844 },
        serviceWorkers: 'block',
      })
      const r = runner(page)
      const { tap, click, state, expect } = r
      const view = async (width, height) => {
        await page.setViewportSize({ width, height })
        await settleLayout(page)
      }
      const escape = () => page.keyboard.press('Escape')
      const back = () =>
        page.evaluate(() => !window.dispatchEvent(new Event('katalyst-back', { cancelable: true })))
      const focus = page.locator('.map-focus')
      const focused = async (active) => {
        await settleLayout(page)
        assert.equal(await focus.getAttribute('aria-pressed'), String(active))
        assert.equal(await page.locator('.bar').isVisible(), !active)
        assert.equal(await page.locator('.study-tools').isVisible(), !active)
      }
      await page.addInitScript(() => {
        window.cspViolations = []
        document.addEventListener('securitypolicyviolation', (e) =>
          window.cspViolations.push(e.violatedDirective),
        )
      })
      await r.goto(web.url)
      await page.locator('.diagram').waitFor()
      assert.deepEqual(await page.evaluate(() => window.cspViolations), [])
      assert.match(await page.locator('.step-peek').ariaSnapshot(), /磷酸果糖激酶/)
      await page.context().setOffline(true)
      const original = await rect(page, '.atlas .map-box')
      assert.ok(original.y + original.height <= 844 && original.height >= 500)
      await click('专注读图')
      await focused(true)
      const expanded = await rect(page, '.atlas .map-box')
      assert.ok(expanded.height > original.height + 90)
      await tap('.layer-toggle')
      if (engine === 'chrome') await r.safety()
      await tap('[data-layer=energy]')
      assert.equal(await page.locator('.token.atp').count(), 0)
      same(expanded, await rect(page, '.atlas .map-box'))
      await escape()
      await focused(true)
      assert.equal(await page.locator('.layer-toggle').getAttribute('aria-expanded'), 'false')
      assert.ok(await page.locator('.layer-toggle').evaluate((e) => e === document.activeElement))
      await tap('.layer-toggle')
      await tap('[data-layer=energy]')
      assert.ok((await page.locator('.token.atp').count()) > 0)
      assert.ok(await back())
      await focused(true)
      await tap('.map-tools button[title="通路图例"]')
      await page.locator('.map-key').waitFor()
      await escape()
      await page.locator('.map-key').waitFor({ state: 'hidden' })
      await focused(true)
      assert.ok(await back())
      await focused(false)
      same(original, await rect(page, '.atlas .map-box'))
      await tap('.layer-toggle')
      await tap('.path-title')
      assert.equal(await page.locator('.layer-toggle').getAttribute('aria-expanded'), 'false')
      for (const [w, h] of sizes) {
        await view(w, h)
        await fitControls(page, home)
        if (w === 844 && h === 390) {
          await click('专注读图')
          await focused(true)
          await fitControls(page, home)
          const play = await rect(page, '.canvas-footer .playback')
          const zoom = await rect(page, '.canvas-footer .zoom-controls')
          // Stale header pixels can appear between the groups without any
          // duplicate DOM elements or overlapping hit targets.
          const x = Math.ceil(play.x + play.width + 30)
          const width = Math.floor(zoom.x - 30) - x
          assert.ok(width > 60)
          const clip = { x, width, y: Math.round(play.y + 5), height: Math.floor(play.height - 10) }
          const pixels = await sharp(await page.screenshot({ clip, scale: 'css' })).stats()
          for (const c of pixels.channels.slice(0, 3))
            assert.ok(c.max - c.min < 16, '横屏底部工具之间出现残影')
          await escape()
          await focused(false)
        }
        const map = await rect(page, '.atlas .map-box')
        for (const node of ['glc', 'pyr', 'pool']) {
          const label = await rect(page, '.diagram [data-node="' + node + '"] .mol-text')
          assert.ok(
            label.y >= map.y - 1 && label.y + label.height <= map.y + map.height + 1,
            w + ' clips ' + node,
          )
        }
      }
      if (await page.locator('.rail.mini').isVisible()) await click('展开通路')
      await click('折叠通路')
      await click('专注读图')
      await focused(true)
      await escape()
      await focused(false)
      assert.ok(await page.locator('.rail.mini').isVisible())
      await click('展开通路')
      const search = page.getByRole('searchbox')
      await search.fill('no_such_pathway')
      await expect('.path-tree', '找到 0 条通路')
      await click('清空搜索')
      assert.equal(await search.inputValue(), '')
      assert.ok(await search.evaluate((e) => e === document.activeElement))
      await tap('[data-step=G02]')
      await expect('.details', 'GPI')
      assert.ok(await page.locator('.details .flow-names .lucide-arrow-left-right').isVisible())
      assert.ok(await page.locator('.step-trace').isVisible())
      await tap('.detail-open')
      await page.locator('.fixed-map').waitFor()
      await settleLayout(page)
      const initial = await rect(page, '.fixed-map')
      await click('收起反应详情')
      await settleLayout(page)
      assert.ok((await rect(page, '.fixed-map')).width > initial.width + 200)
      await click('展开反应详情')
      await settleLayout(page)
      same(initial, await rect(page, '.fixed-map'))
      await view(390, 844)
      await click('收起反应详情')
      await click('专注读图')
      await focused(true)
      assert.equal(await page.locator('#route-inspector').isVisible(), false)
      await click('退出专注')
      await page.locator('.study-tools').getByText('完整重建', { exact: true }).tap()
      const card = page.locator('.piece[title="己糖激酶 · HK"]')
      await card.waitFor()
      const edge = await card.evaluate((el) => {
        const { color, borderBottomColor, boxShadow } = getComputedStyle(el)
        return { color, borderBottomColor, boxShadow }
      })
      assert.notEqual(edge.borderBottomColor, edge.color)
      assert.ok(!edge.boxShadow.includes(edge.color))
      await card.tap()
      assert.equal(await card.getAttribute('aria-pressed'), 'true')
      await click('专注读图')
      await focused(true)
      assert.equal(await card.getAttribute('aria-pressed'), 'true')
      await tap('.active-step .gate-caption')
      const answer = page.locator('#route-inspector form input').first()
      assert.equal(await answer.inputValue(), '己糖激酶')
      const progress = await state()
      await escape()
      await focused(false)
      assert.deepEqual((await state()).sugarRounds, progress.sugarRounds)
      for (const [w, h] of sizes) {
        await view(w, h)
        await fitControls(page, detail)
      }
      await tap('.network-practice')
      await page.locator('#network-inspector .piece').first().waitFor()
      const draft = page.locator('#network-inspector form input').first()
      assert.equal(await draft.inputValue(), '己糖激酶')
      assert.equal(await page.locator('.network-dialog .details-toggle').count(), 0)
      for (const [w, h] of sizes) {
        await view(w, h)
        await fitControls(page, network)
      }
      await tap('.network-modes button:first-child')
      await page.locator('#network-inspector .reaction-details').waitFor()
      for (const [w, h] of [
        [1366, 880],
        [390, 844],
      ]) {
        await view(w, h)
        const before = await rect(page, '.network-map')
        await click('收起反应详情')
        await settleLayout(page)
        const wide = await rect(page, '.network-map')
        assert.ok(wide.width * wide.height > before.width * before.height)
        await click('展开反应详情')
        await settleLayout(page)
        same(before, await rect(page, '.network-map'))
      }
      await click('收起反应详情')
      await tap('.network-modes button:last-child')
      await draft.waitFor()
      assert.equal(await draft.inputValue(), '己糖激酶')
      await r.settle()
      await page.context().setOffline(false)
      await page.reload()
      await draft.waitFor()
      assert.equal(await draft.inputValue(), '己糖激酶')
      assert.deepEqual(await page.evaluate(() => window.cspViolations), [])
      await focused(false)
      r.clean()
      await page.close()
      await checkOpening(browser, false, false)
      await checkOpening(browser, true, true)
      await checkLongTitle(browser)
      await checkKeyboard(browser)
      for (const width of [320, 360, 390, 402]) await checkOutlet(browser, width)
      console.log(
        engine,
        '启动与异常、专注、图层、反应详情、触屏布局、长标题原位切换、边缘通路名、键盘提交、草稿和离线操作通过',
      )
    } finally {
      await browser.close()
    }
  }
} finally {
  await web.stop()
}

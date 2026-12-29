import assert from 'node:assert/strict'
import { network } from '../src/map/network.ts'
import { routes } from '../src/data/routes.ts'
import { config, launch, runner, site } from './helpers.mjs'

const web = await site()
try {
  for (const [engine, width, height] of [
    ['chrome', 1366, 960],
    ['webkit', 390, 844],
  ]) {
    const browser = await launch(engine)
    try {
      const p = await browser.newPage({ ...config, viewport: { width, height }, serviceWorkers: 'block' })
      const r = runner(p)
      const dialog = p.locator('.network-dialog')
      const sheet = dialog.locator('.network-sheet')
      const answer = dialog.locator('.sugar-lab form input').first()
      const theme = async (name) => {
        await p.locator(name === 'dark' ? 'html[data-night]' : 'html:not([data-night])').waitFor()
        assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme), name)
        const bar = await p.locator('meta[name="theme-color"]').getAttribute('content')
        assert.equal(bar, name === 'dark' ? '#142530' : '#ffffff')
      }
      const checkFrame = async () => {
        const frame = await dialog.evaluate((el) => {
          const { x, y, width, height } = el.getBoundingClientRect()
          const css = getComputedStyle(el)
          return [x, y, width, height, css.borderTopWidth, css.borderRadius, css.boxShadow]
        })
        assert.deepEqual(frame, [0, 0, width, height, '0px', '0px', 'none'])
      }
      const inks = async () => {
        const fill = await sheet
          .locator('text')
          .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('fill')))
        assert.equal(fill.length, network.labels.length)
        for (const [i, label] of network.labels.entries()) {
          if (label.style === 'molecule' || label.style === 'enzyme')
            assert.equal(fill[i], 'var(--print-ink)')
          if (label.style === 'key') assert.equal(fill[i], 'var(--print-key)')
        }
        const paper = await dialog
          .locator('.network-map')
          .evaluate((el) => getComputedStyle(el).backgroundColor)
        const text = await sheet
          .locator('text')
          .first()
          .evaluate((el) => getComputedStyle(el).fill)
        return { paper, text }
      }

      await r.goto(web.url)
      await theme('light')
      const marker = p.locator('.diagram .edge-hit.selected .number').first()
      assert.equal(await marker.evaluate((node) => getComputedStyle(node).borderRadius), '50%')
      await r.tap('.map-tools button[title="代谢关系总图"]')
      await sheet.waitFor()
      await checkFrame()
      const day = await inks()
      await r.tap('.network-dialog .theme-key')
      await theme('dark')
      await checkFrame()
      const night = await inks()
      assert.notEqual(day.paper, night.paper)
      assert.notEqual(day.text, night.text)

      const route = routes.find((route) => route.name === '尿素循环')
      await dialog.locator('.network-tools select').selectOption(route.key)
      await dialog.locator('.network-rail').waitFor()
      await dialog.locator('.network-steps select').first().selectOption('2')
      await dialog.locator('.reaction-details .reaction-terms').first().waitFor()
      const step = dialog.locator('.active-step').first()
      await step.waitFor()
      const before = await r.state()
      await r.tap('.network-dialog .theme-key')
      await theme('light')
      assert.deepEqual((await r.state()).network, before.network)
      await dialog.getByRole('button', { name: '原位重建', exact: true }).tap()
      await answer.fill('CPS1')
      await answer.blur()
      const practice = await r.state()
      await r.tap('.network-dialog .theme-key')
      await theme('dark')
      await r.settle()
      // The first application frame must already be the saved atlas.
      await p.addInitScript(() => {
        function recordFrame() {
          if (document.querySelector('.app')) {
            window.firstAtlasFrame = !!document.querySelector('.network-dialog[open]')
          } else requestAnimationFrame(recordFrame)
        }
        requestAnimationFrame(recordFrame)
      })
      await p.reload()
      await answer.waitFor()
      await p.waitForFunction(() => typeof window.firstAtlasFrame === 'boolean')
      assert.ok(await p.evaluate(() => window.firstAtlasFrame))
      await theme('dark')
      assert.equal(await answer.inputValue(), 'CPS1')
      assert.equal(await dialog.locator('.reaction-details').count(), 0)
      const restored = await r.state()
      for (const key of ['sugarRounds', 'recall', 'selected', 'network'])
        assert.deepEqual(restored[key], practice[key], key)
      // Cross the side-inspector breakpoint, then shrink the map without
      // hiding its inspector. A visible gate alone is not enough to answer.
      await p.setViewportSize({ width: 1180, height: 820 })
      await r.tap('.network-go')
      await r.settle()
      await p.setViewportSize({ width: 820, height: 1100 })
      await p.waitForFunction(() => {
        const map = document.querySelector('.network-map').getBoundingClientRect()
        const items = document.querySelectorAll(
          '.network-map .atlas-place[data-current] :is(.map-pool.highlight, .map-gate.active-step, .active-step .gate-caption)',
        )
        return (
          items.length >= 4 &&
          [...items].every((node) => {
            const b = node.getBoundingClientRect()
            return Math.min(b.x - map.x, map.right - b.right, b.y - map.y, map.bottom - b.bottom) >= 3
          })
        )
      })
      assert.equal(await answer.inputValue(), 'CPS1')
      await p.setViewportSize({ width, height })
      await dialog.getByRole('button', { name: '关闭对话框' }).tap()
      await r.tap('.bar .theme-key')
      await theme('light')
      if (width === 390) await p.setViewportSize({ width: 320, height: 568 })
      await r.click('设置')
      await p.getByLabel('夜间模式', { exact: true }).check()
      await theme('dark')
      await p.keyboard.press('Escape')
      await p.reload()
      await p.locator('.diagram').waitFor()
      await theme('dark')
      assert.deepEqual((await r.state()).sugarRounds, practice.sugarRounds)
      r.clean()
      console.log(engine, '全屏、图例配色、夜间模式、重启和练习草稿通过')
    } finally {
      await browser.close()
    }
  }
} finally {
  await web.stop()
}

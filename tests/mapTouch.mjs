import assert from 'node:assert/strict'
import { routes } from '../src/data/routes.ts'
import { config, launch, runner, site } from './helpers.mjs'
import { solutions } from '../src/domain/courseStudy.ts'

const browser = await launch(),
  web = await site()
try {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1024, height: 768 },
    { width: 768, height: 1024 },
  ]) {
    const p = await browser.newPage({ ...config, viewport, serviceWorkers: 'block' })
    const r = runner(p)
    await r.goto(web.url)
    await p.context().setOffline(true)
    const tap = (t) => p.getByRole('button', { name: t, exact: true }).first().tap()
    const open = async (name) => {
      if (viewport.width < 900) await tap('通路导航')
      await p.getByRole('searchbox').fill(name)
      await p.locator('.route-entry').filter({ hasText: name }).first().tap()
      if (routes.find((r) => r.name === name).full) await tap('分步详图')
      await p.locator('.fixed-map .active-step').waitFor()
      await p.waitForFunction(() =>
        document.querySelector('.fixed-map .react-flow__viewport').style.transform.includes('translate('),
      )
      await p.evaluate(
        () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res()))),
      )
    }
    const positions = () =>
      p.evaluate(() => {
        const rect = (e) => {
          const { x, y, width, height } = e.getBoundingClientRect()
          return [x, y, width, height].map((v) => Math.round(v * 100) / 100)
        }
        return [...document.querySelectorAll('.fixed-map,.map-pool,.map-gate,.map-zone,.gate-caption')].map(
          rect,
        )
      })
    const style = p.getByLabel('遮挡方式')
    for (const route of routes) {
      const msg = viewport.width + ' ' + route.name
      await open(route.name)
      const before = await positions()
      const clearInset = await p.locator('.fixed-map').evaluate((area) => {
        const inset = area.querySelector('.route-locator')?.getBoundingClientRect()
        if (!inset) return true
        return [
          ...area.querySelectorAll(
            '.map-gate,.map-pool,.map-outlet,.gate-caption,.map-regulator,.map-zone span',
          ),
        ].every((node) => {
          const b = node.getBoundingClientRect()
          return (
            b.top >= inset.bottom || b.bottom <= inset.top || b.left >= inset.right || b.right <= inset.left
          )
        })
      })
      assert.ok(clearInset, msg + ' 缩略图挡住文字或触控区')
      await p.locator('.study-tools').getByText('完整重建').tap()
      await style.waitFor()
      assert.equal(
        await p.locator('.map-outlet,.map-regulator,.map-links,.compartments,.control-step').count(),
        0,
        msg + ' 练习中仍有提示',
      )
      assert.deepEqual(await positions(), before, msg + ' 位置变化')
      const layout = await p.evaluate(() => {
        const g = document.querySelector('.map-gate.active-step'),
          box = g.getBoundingClientRect()
        return {
          hit:
            document
              .elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
              ?.closest('.map-gate') === g,
          overflow: [...document.querySelectorAll('.route-controls,.route-info,.route-foot')].some(
            (e) => e.scrollWidth > e.clientWidth + 1,
          ),
        }
      })
      assert.ok(layout.hit && !layout.overflow, msg + ' ' + JSON.stringify(layout))
      const n = route.steps.length - 1
      await p.getByLabel('跳到未完成的步骤').selectOption(String(n))
      assert.equal(await p.locator('.fixed-map .active-step').getAttribute('data-id'), String(n), msg)
      await style.selectOption('products')
      assert.ok(await p.locator('.map-pool.empty').count(), msg + ' 末步缺少空位')
      assert.equal(await p.locator('.map-gate.unsolved').count(), 1, msg)
      await p.locator('.sugar-lab form input').fill(solutions(route.key, n)[1])
      await tap('核对答案')
      assert.equal(await p.locator('.map-pool.empty').count(), 0, msg)
      await tap('完成练习')
      await style.selectOption('full')
      assert.equal(await p.locator('.fixed-map .active-step').getAttribute('data-id'), String(n), msg)
      await p.locator('.study-tools').getByText('自由画布', { exact: true }).tap()
      await p.locator('.free-map .route-node').first().waitFor()
      const fitsCanvas = () =>
        p.locator('.free-map').evaluate(async (area) => {
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          const box = area.getBoundingClientRect()
          const covers = [...area.querySelectorAll('.react-flow__controls,.react-flow__minimap')].map((e) =>
            e.getBoundingClientRect(),
          )
          return [...area.querySelectorAll('.route-node')].every((node) => {
            const b = node.getBoundingClientRect()
            return (
              b.width > 0 &&
              b.left >= box.left + 8 &&
              b.top >= box.top + 8 &&
              b.bottom <= box.bottom - 8 &&
              b.right <= box.right - 8 &&
              covers.every(
                (c) => b.right <= c.left || b.left >= c.right || b.bottom <= c.top || b.top >= c.bottom,
              )
            )
          })
        })
      assert.ok(await fitsCanvas(), msg + ' 初次打开自由画布时反应被挡住')
      if (route.steps.length >= 40) {
        await p.getByLabel('画布定位反应').selectOption(String(n))
        await p.locator('.free-map .react-flow__controls button').nth(2).tap()
        assert.ok(await fitsCanvas(), msg + ' 适配画布后有反应被挡住')
      }
      r.clean()
    }
    await p.close()
    console.log(
      'PASS WebKit 离线触屏',
      viewport.width,
      viewport.height,
      '55 张图原位切换、末步跳题、单项练习和画布边界',
    )
  }
} finally {
  await browser.close()
  await web.stop()
}

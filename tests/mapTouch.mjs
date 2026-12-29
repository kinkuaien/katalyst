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
    for (const route of routes.filter((t) => !t.full)) {
      const msg = viewport.width + ' ' + route.name
      await open(route.name)
      const before = await positions()
      await p.locator('.study-tools').getByText('完整重建').tap()
      await style.waitFor()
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
      r.clean()
    }
    await p.close()
    console.log(
      'PASS WebKit 离线触屏',
      viewport.width,
      viewport.height,
      '52 张图原位切换、末步跳题和单项练习',
    )
  }
} finally {
  await browser.close()
  await web.stop()
}

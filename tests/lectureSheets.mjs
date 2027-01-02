import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { program } from '../src/domain/catalog.ts'
import { routes } from '../src/data/routes.ts'
import { launch } from './helpers.mjs'

const folder = 'artifacts/maps/' + program
const files = readdirSync(folder)
  .filter((s) => s.endsWith('.svg'))
  .sort()
assert.equal(files.length, routes.length)
const browser = await launch()
try {
  const p = await browser.newPage({ viewport: { width: 1120, height: 1190 } })
  await p.context().setOffline(true)
  const all = []
  for (const [i, name] of files.entries()) {
    const route = routes[i],
      xml = readFileSync(folder + '/' + name, 'utf8')
    assert.ok(name.endsWith(' ' + route.name + '.svg'))
    assert.ok(!/<(script|image|foreignObject)|href=/.test(xml))
    await p.setContent(xml.substring(xml.indexOf('<svg')))
    await p.evaluate(() => document.fonts.ready)
    assert.equal(await p.locator('svg > title').textContent(), route.name)
    assert.equal(await p.locator('[data-reaction]').count(), route.steps.length)
    const issues = await p.locator('svg').evaluate((svg) => {
      const outer = svg.getBoundingClientRect()
      const texts = [...svg.querySelectorAll('text')].map((e) => ({
        label: e.textContent,
        b: e.getBoundingClientRect(),
        size: parseFloat(getComputedStyle(e).fontSize),
      }))
      const issues = []
      for (const [i, { label, b, size }] of texts.entries()) {
        if (
          size < 10 ||
          b.left < outer.left ||
          b.top < outer.top ||
          b.right > outer.right ||
          b.bottom > outer.bottom
        )
          issues.push([label, '越界或字号过小', size])
        for (const { label: l, b: r } of texts.slice(0, i)) {
          const u = Math.min(b.right, r.right) - Math.max(b.left, r.left)
          const v = Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top)
          if (u > 2 && v > 3) issues.push([l, label, Math.round(u), Math.round(v)])
        }
      }
      return issues
    })
    if (issues.length) all.push([route.name, issues])
    if (process.env.SHEET_PROOF && [3, 5, 6, 11, 30, 34, 43, 45].includes(i)) {
      await p.locator('svg').screenshot({ path: process.env.SHEET_PROOF + '/' + (i + 1) + '.png' })
    }
  }
  assert.deepEqual(all, [])
  console.log('PASS WebKit 离线绘制 ' + files.length + ' 张 SVG 详图，核对步骤、字号、边界和文字交叠')
} finally {
  await browser.close()
}

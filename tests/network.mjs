import assert from 'node:assert/strict'
import fs from 'node:fs'
import { planFor } from '../src/map/plans/index.ts'
import { arrange } from '../src/map/plans/geometry.ts'
import { sugars, molecule } from '../src/data/sugars.ts'
import { routes } from '../src/data/routes.ts'
import { program } from '../src/domain/catalog.ts'
import { runner, launch, site, config } from './helpers.mjs'

const web = await site()
const select = '.network-tools select'
async function checkDrawing(page, poster) {
  const result = await page.evaluate((poster) => {
    const svg = document.querySelector(poster ? 'svg.network-sheet' : 'svg')
    const bounds = svg.viewBox.baseVal
    const boxes = [...svg.querySelectorAll('text')].map((n) => {
      const v = n.getBBox()
      const offset = n.parentNode.transform?.baseVal?.[0]?.matrix
      const translate = n.closest('g[transform]')?.transform.baseVal[0].matrix ?? offset
      const x = v.x + (translate?.e ?? 0),
        y = v.y + (translate?.f ?? 0)
      return { x, y, right: x + v.width, bottom: y + v.height, text: n.textContent }
    })
    const errors = []
    for (const [i, a] of boxes.entries()) {
      if (a.x < 0 || a.y < 0 || a.right > bounds.width || a.bottom > bounds.height)
        errors.push('超出图面 ' + a.text)
      for (const b of boxes.slice(i + 1)) {
        if (
          Math.min(a.right, b.right) - Math.max(a.x, b.x) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 1
        )
          errors.push('文字重叠 ' + a.text + ' / ' + b.text)
      }
    }
    const paths = poster
      ? '.network-line,g[aria-hidden=true]>path:first-child'
      : 'g[transform] path, g[transform] polyline'
    for (const path of svg.querySelectorAll(paths)) {
      const length = path.getTotalLength()
      const offset = path.closest('g[transform]')?.transform.baseVal[0].matrix
      for (let j = 0; j < length; j += 2) {
        const point = path.getPointAtLength(j)
        const x = point.x + (offset?.e ?? 0),
          y = point.y + (offset?.f ?? 0)
        const hit = boxes.find((b) => x > b.x && x < b.right && y > b.y && y < b.bottom)
        if (hit) {
          errors.push('连线穿字 ' + hit.text)
          break
        }
      }
    }
    return errors
  }, poster)
  assert.deepEqual(result, [])
}

async function exported(browser) {
  const p = await browser.newPage()
  await p.context().setOffline(true)
  const dir = 'artifacts/maps/' + program
  const files = fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.svg'))
    .sort()
  assert.equal(files.length, routes.length)
  for (const [i, name] of files.entries()) {
    const svg = fs.readFileSync(dir + '/' + name, 'utf8')
    assert.ok(svg.includes('<title>' + routes[i].name + '</title>'), name)
    assert.equal((svg.match(/data-reaction=/g) ?? []).length, routes[i].steps.length, name)
    const map = arrange(planFor(routes[i]))
    assert.deepEqual(
      [...svg.matchAll(/data-outlet="([^"]+)"/g)].map((m) => m[1]),
      map.outlets.map((o) => o.key),
    )
    assert.doesNotMatch(svg, /<script|<image|foreignObject|href=/)
    await p.setContent(svg)
    await checkDrawing(p, false)
  }
  await p.setContent(fs.readFileSync('artifacts/' + program + '.svg', 'utf8'))
  await checkDrawing(p, true)
  await p.close()
  console.log('PASS 总图及 55 张 SVG 文字范围、反应数和离线依赖')
}
async function network(engine) {
  const b = await launch(engine)
  const touch = engine === 'webkit'
  try {
    await exported(b)
    const viewport = touch ? { width: 390, height: 844 } : { width: 1366, height: 940 }
    const p = await b.newPage({
      ...config,
      hasTouch: touch,
      isMobile: touch,
      viewport,
      serviceWorkers: 'block',
    })
    const r = runner(p, touch)
    await r.goto(web.url)
    await p.context().setOffline(true)
    await r.tap('.map-tools button[title="通路图例"]')
    await p.locator('.map-key').waitFor()
    await r.safety()
    await r.click('关闭对话框')
    const open = async () => {
      await r.tap('.map-tools button[title="代谢关系总图"]')
      await p.locator('.network-sheet').waitFor()
      await p.waitForFunction(
        () => parseInt(document.querySelector('.network-camera output').textContent) < 100,
      )
    }
    await open()
    const links = p.locator('.network-link')
    assert.equal(await links.count(), 55)
    const keys = await links.evaluateAll((l) => l.map((n) => n.dataset.routeKey))
    assert.deepEqual(keys.slice().sort(), routes.map((r) => r.key).sort())
    await checkDrawing(p, true)
    await r.safety()
    if (!touch) {
      const transform = () =>
        p.locator('.network-map .react-flow__viewport').evaluate((e) => e.style.transform)
      const before = await transform()
      const box = await p.locator('.network-map').boundingBox()
      await p.mouse.move(box.x + 15, box.y + 15)
      await p.mouse.down()
      await p.mouse.move(box.x + 88, box.y + 84, { steps: 6 })
      await p.mouse.up()
      assert.notEqual(await transform(), before)
      await r.click('全图 · 总图适配屏幕')
    }
    if (touch) {
      const scale = () => p.locator('.network-camera output').evaluate((el) => parseInt(el.textContent))
      assert.ok((await scale()) >= 70)
      await r.click('全图 · 总图适配屏幕')
      await p.waitForFunction(
        () => parseInt(document.querySelector('.network-camera output').textContent) < 30,
      )
    }
    const stateBefore = await r.state()
    const cases = routes.map((_, i) => i)
    const selected = '.network-map .atlas-place[data-current]'
    for (const i of cases) {
      const route = routes[i]
      const link = links.nth(keys.indexOf(route.key))
      if (i !== 0) await r.click('全图 · 总图适配屏幕')
      // Tabbing to an off-screen entry must bring the name onto the visible
      // paper without leaving the dialog. Test all 55 anchors in touch mode too.
      await p.keyboard.press('Tab')
      if (!touch && i === 1) {
        await links.nth(keys.indexOf(route.key) - 1).focus()
        await p.keyboard.press('Tab')
      } else {
        await link.focus()
      }
      await p.waitForFunction(
        (key) => document.querySelector('.network-tools select').value === key,
        route.key,
      )
      await p.waitForFunction(
        () => parseInt(document.querySelector('.network-camera output').textContent) >= 100,
      )
      assert.ok(
        await link.evaluate((el) => {
          const r = el.getBoundingClientRect(),
            v = el.closest('.network-map').getBoundingClientRect()
          return (
            r.left >= v.left - 1 && r.right <= v.right + 1 && r.top >= v.top - 1 && r.bottom <= v.bottom + 1
          )
        }),
        route.name,
      )
      if (!touch && i === 1) await p.keyboard.press('Enter')
      else if (touch) await link.tap()
      else await link.click()
      const active = p.locator(selected + ' .map-gate.active-step')
      await active.waitFor()
      assert.equal(await p.locator(selected).getAttribute('data-route-key'), route.key)
      assert.equal(await p.locator(selected + ' .map-gate').count(), route.steps.length)
      assert.equal(await p.locator('.network-map').count(), 1)
      const captions = await p
        .locator(selected + ' .map-gate')
        .evaluateAll((es) => es.map((e) => [e.title, e.querySelector('.gate-caption > span')?.textContent]))
      for (const [n, step] of sugars[route.key].steps.entries()) {
        assert.ok(captions[n][0].includes(step.cat[0]), route.name + ' ' + n)
        assert.equal(captions[n][1], step.flow, route.name + ' ' + n)
      }
      for (const j of [0, route.steps.length - 1]) {
        if (j) await p.locator('.network-steps select').selectOption(String(j))
        const s = sugars[route.key].steps[j]
        assert.equal(await active.getAttribute('data-id'), String(j))
        const info = await p.locator('.network-info').innerText()
        for (const word of [s.cat[0], s.flow, ...[...s.inputs, ...s.outputs].map((id) => molecule(id).zh)])
          assert.ok(info.includes(word), route.name + ' ' + word)
        assert.ok(
          await active.evaluate((g) => {
            const b = g.getBoundingClientRect()
            return (
              document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('.map-gate') === g
            )
          }),
          route.name + ' ' + j + ' 定位',
        )
      }
      if (i === 0 || i === 30) await r.safety()
    }
    await p.locator(select).selectOption(routes[30].key)
    const target = p.locator(selected + ' .map-outlet').filter({ hasText: '三羧酸循环' })
    const anchor = Number((await target.getAttribute('title')).match(/第 (\d+) 步/)[1]) - 1
    await target.focus()
    await p.keyboard.press('Enter')
    assert.equal(await p.locator(select).inputValue(), routes[3].key)
    assert.equal(await p.locator('.network-steps select').inputValue(), String(anchor))
    await r.tap('.network-modes button:last-child')
    await p.locator('.network-info .sugar-lab').waitFor()
    await r.safety()
    assert.equal(
      await p.locator('.network-map :is(.map-outlet,.map-regulator,.compartments,.control-step)').count(),
      0,
    )
    await r.click('关闭对话框')
    const stateAfter = await r.state()
    for (const k of ['path', 'selected', 'study', 'mapViews', 'recall', 'sugarRounds', 'coursePositions'])
      assert.deepEqual(stateAfter[k], stateBefore[k], k)
    assert.equal(stateAfter.network.open, false)
    await p.locator('.diagram.glycolysis').waitFor()
    await r.tap('.map-tools button[title="代谢关系总图"]')
    await p.locator('.network-info .sugar-lab').waitFor()
    assert.equal(await p.locator(select).inputValue(), routes[3].key)
    await r.click('关闭对话框')
    // Follow the fumarate reference in both directions, including the
    // expanded TCA map. An explicit jump must override an older camera.
    if (!touch) {
      const selectRoute = async (name) => {
        await p.getByRole('searchbox').fill(name)
        await p.locator('.route-entry').filter({ hasText: name }).first().click()
      }
      await selectRoute('三羧酸循环')
      await r.click('分步详图')
      await p.locator('.map-gate.active-step[data-id="0"]').waitFor()
      await r.click('定位当前步骤')
      await r.settle()
      await selectRoute('尿素循环')
      await p.locator('.map-outlet').first().waitFor()
      const follow = async (name) => {
        // A near-edge caption may wrap between the molecule and “循环”.
        // Its full title and accessible name must still identify the route.
        const outlet = p.locator('.route-drawing .map-outlet[title^="' + name + ' · 第 "]')
        const title = await outlet.getAttribute('title')
        assert.ok((await outlet.getAttribute('aria-label')).startsWith(name + ' · '))
        assert.equal((await outlet.textContent()).replace(/\s+/g, ''), name + '↗')
        const i = Number(title.match(/第 (\d+) 步/)[1]) - 1
        await outlet.focus()
        await p.keyboard.press('Enter')
        await p.locator('.route-heading h2').filter({ hasText: name }).waitFor()
        const gate = p.locator('.map-gate.active-step[data-id="' + i + '"]')
        await gate.waitFor()
        await p.waitForFunction(() => {
          const g = document.querySelector('.map-gate.active-step')
          const b = g.getBoundingClientRect()
          return (
            document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('.map-gate') === g
          )
        })
      }
      await follow('三羧酸循环')
      await follow('尿素循环')
      assert.equal(await p.getByLabel('选择步骤').inputValue(), '8')
    }
    r.clean()
    console.log('PASS', engine, '离线总图、定位、跳转、图例、读屏与遮挡', cases.length)
  } finally {
    await b.close()
  }
}
try {
  await network('chrome')
  await network('webkit')
} finally {
  await web.stop()
}

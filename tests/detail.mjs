import assert from 'node:assert/strict'
import { launch, site } from './helpers.mjs'
import { routes } from '../src/data/routes.ts'
import { sugars, totals, matches, molecule } from '../src/data/sugars.ts'
import { defaults, nextDay } from '../src/domain/session.ts'
import { cardsFor, paper, finish, solutions } from '../src/domain/courseStudy.ts'
import { backup, readBackup } from '../src/domain/backup.ts'
const now = Date.now()
let count = 0
assert.equal(routes.length, 55)
for (const { name, key, steps } of routes) {
  const lesson = sugars[key]
  assert.ok(lesson.net && totals[key].length)
  assert.equal(steps.length, lesson.steps.length)
  for (const [i, x] of lesson.steps.entries()) {
    assert.ok(x.cat[0] && x.place && x.note && x.flow && [1, 2].includes(x.runs), name + i)
    assert.ok(matches(x, solutions(key, i)).every(Boolean), name + i)
    assert.ok(!matches(x, ['?', '?', '?', '?']).some(Boolean))
    count++
  }
  const m = defaults()
  m.examPlan = false
  const order = Array.from({ length: steps.length + 1 }, (_, i) => i)
  m.paper = paper(key, order, now + 60000)
  m.paper.answers = order.map((i) => solutions(key, i))
  const copy = readBackup(backup(m))
  finish(copy, now)
  assert.equal(copy.results[0].score, order.length, name)
  assert.equal(cardsFor(copy, nextDay(now)).length, order.length)
}
console.log('PASS', routes.length, count)
for (const [name, n] of [
  ['糖酵解', 10],
  ['丙酮酸氧化', 5],
  ['三羧酸循环', 15],
  ['尿素循环', 10],
  ['脂肪酸 β 氧化', 28],
]) {
  assert.equal(routes.find((r) => r.name === name).steps.length, n)
}
const byName = (name) => sugars[routes.find((r) => r.name === name).key].steps
const beta = byName('脂肪酸 β 氧化')
const carbon = (ids) => ids.reduce((sum, id) => sum + molecule(id).carbon, 0)
for (const [i, x] of beta.entries()) {
  assert.equal(carbon(x.inputs), 16 - 2 * Math.floor(i / 4))
  assert.equal(carbon(x.outputs), carbon(x.inputs))
  if (i) assert.ok(beta[i - 1].outputs.includes(x.inputs[0]))
}
assert.equal(beta.flatMap((s) => s.outputs).filter((id) => ['accoa', 'acet2'].includes(id)).length, 8)
const tca = byName('三羧酸循环')
assert.equal(tca.filter((s) => s.outputs.includes('co2')).length, 2)
assert.equal(tca.at(-1).outputs[0], 'oaa')
assert.deepEqual(
  tca.slice(2, 4).map((x) => x.outputs[0]),
  ['acon', 'icit'],
)
assert.equal(byName('尿素循环').filter((x) => x.flow.includes('ATP')).length, 3)
assert.equal(byName('尿素循环').filter((x) => x.inputs.includes('asp')).length, 1)
assert.equal(byName('进食后的储能').filter((x) => x.outputs.includes('branch')).length, 2)
const web = await site(),
  b = await launch()
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    hasTouch: true,
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(5000)
  await p.goto(web.url)
  await p.context().setOffline(true)
  for (const r of routes) {
    await p.locator('.tour-open').click()
    await p.locator('.sugar-picker').selectOption(r.key)
    const box = p.locator('.volume canvas')
    await box.waitFor()
    assert.ok(
      await p.locator('.course .modal-body').evaluate((el) => el.scrollWidth <= el.clientWidth),
      r.name,
    )
    if (r.name === '尿素循环') {
      const shot = () => box.evaluate((el) => el.toDataURL())
      const before = await shot()
      await p.getByLabel('放大场景').click()
      assert.notEqual(await shot(), before)
      await p.getByLabel('播放动画').click()
      await p.waitForTimeout(350)
      await p.getByLabel('暂停动画').click()
      await p.getByText('二维对照', { exact: true }).click()
      await p.locator('.reaction-scene').waitFor()
      await p.getByText('三维动画', { exact: true }).click()
      await box.waitFor()
    }
    await p.locator('.course').getByRole('button', { name: '自由画布' }).click()
    await p.locator('.free-map .route-node').first().waitFor()
    assert.equal(await p.locator('.free-map .route-node').count(), r.steps.length, r.name)
    await p.getByRole('button', { name: '关闭对话框' }).click()
  }
  assert.deepEqual(errors, [])
  console.log('PASS 离线三维与自由画布', routes.length)
} finally {
  await b.close()
  await web.stop()
}

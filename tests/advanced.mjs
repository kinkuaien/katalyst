import assert from 'node:assert/strict'
import { launch, site } from './helpers.mjs'
import { advanced } from '../src/data/advanced.ts'
import { routes } from '../src/data/routes.ts'
import { sugars, totals, matches } from '../src/data/sugars.ts'
import { defaults, nextDay } from '../src/domain/session.ts'
import { cardsFor, paper, finish, solutions } from '../src/domain/courseStudy.ts'
import { backup, readBackup } from '../src/domain/backup.ts'
const u = sugars['尿素循环'].steps
assert.deepEqual(
  u.map((s) => s.outputs),
  [['氨基甲酰磷酸'], ['瓜氨酸'], ['瓜氨酸'], ['精氨酸代琥珀酸'], ['精氨酸', 'fum'], ['尿素', '鸟氨酸']],
)
assert.deepEqual(
  totals['尿素循环'].map((x) => x[1]),
  [3, 4, 1],
)
assert.ok(matches(u[0], ['CPS I', 'CP', '→', '1']).every(Boolean))
assert.equal(matches(u[0], ['CPS II', 'CP', '→', '1'])[0], false)
assert.equal(matches(u[5], ['ARG1', '尿素', '→', '1'])[1], false)
assert.equal(Object.keys(advanced).length, 32)
assert.ok(routes.every((r) => r.full || sugars[r.name]))
assert.equal(sugars['嘌呤从头合成'].steps.length, 11)
assert.ok(matches(sugars['嘧啶从头合成'].steps[0], ['CPS II', 'CP', '→', '1']).every(Boolean))
assert.equal(matches(sugars['嘧啶从头合成'].steps[0], ['CPS I', 'CP', '→', '1'])[0], false)
assert.deepEqual(
  totals['嘌呤从头合成'].map((x) => x[1]),
  [5, 6, 2],
)
assert.equal(sugars['甲硫氨酸循环'].steps.at(-1).outputs[0], '甲硫氨酸')
for (const name of Object.keys(advanced)) {
  assert.ok(
    routes.some((r) => r.name === name),
    name,
  )
  const m = defaults(),
    now = Date.now()
  m.examPlan = false
  const order = Array.from({ length: sugars[name].steps.length + 1 }, (_, i) => i)
  m.paper = paper(name, order, now + 60000)
  m.paper.answers = order.map((i) => solutions(name, i))
  const copy = readBackup(backup(m))
  finish(copy, now)
  assert.equal(copy.results[0].score, order.length, name)
  assert.equal(cardsFor(copy, nextDay(now)).length, order.length)
}
const b = await launch('chrome'),
  web = await site()
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } })
  p.setDefaultTimeout(4000)
  await p.goto(web.url)
  const tap = (name) => p.locator('.course').getByRole('button', { name, exact: true }).click()
  for (const name of Object.keys(advanced)) {
    await p.locator('.tour-open').click()
    await p.locator('.sugar-picker').selectOption(name)
    await tap('二维对照')
    await p.locator('.reaction-scene').waitFor()
    await tap('遮挡自测')
    await p.locator('.reaction-quiz button').first().click()
    await p.locator('.reaction-quiz [role=status]').waitFor()
    await tap('自由画布')
    await p.locator('.free-map .route-node').first().waitFor()
    assert.equal(await p.locator('.free-map .route-node').count(), sugars[name].steps.length)
    await tap('限时考试')
    await p.locator('[role=timer]').waitFor()
    await tap('交卷')
    await tap('确认交卷')
    await tap('结束')
  }
  await p
    .getByRole('button', { name: /今日复习/ })
    .first()
    .click()
  await p.getByText(/通路复测 · 尿素循环/).click()
  await p.getByText('通路复测', { exact: true }).waitFor()
  console.log('PASS', Object.keys(advanced).length, '路线分子之旅、自由画布、考试与复习')
} finally {
  await b.close()
  await web.stop()
}

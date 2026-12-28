import assert from 'node:assert/strict'
import { launch, site } from './helpers.mjs'
import { cardsFor, markStep, paper, finish } from '../src/domain/courseStudy.ts'
import { backup, readBackup } from '../src/domain/backup.ts'
import { defaults, nextDay } from '../src/domain/session.ts'
const m = defaults(),
  name = '草酰乙酸补充',
  t = Date.now()
m.examPlan = false
markStep(m, name, 0, false, t)
assert.equal(cardsFor(m, t).length, 1)
markStep(m, name, 0, true, t)
assert.equal(cardsFor(m, t).length, 0)
markStep(m, name, 0, true, nextDay(t))
assert.equal(cardsFor(m, nextDay(t, 3)).length, 0)
assert.equal(cardsFor(m, nextDay(t, 4)).length, 1)
m.paper = paper(name, [0, 1], t + 1000)
m.paper.answers = [
  ['PC', 'OAA', '→', '1', 'ATP → ADP + Pi'],
  ['1', '1'],
]
const restored = readBackup(backup(m))
finish(restored, t + 1001)
finish(restored, t + 2000)
assert.equal(restored.results.length, 1)
assert.equal(restored.results[0].score, 2)
const web = await site(),
  b = await launch('chrome')
try {
  const p = await b.newPage({ viewport: { width: 1320, height: 950 } })
  p.setDefaultTimeout(4000)
  const tap = (n) => p.getByRole('button', { name: n, exact: true }).first().click()
  await p.goto(web.url)
  await tap('分子之旅')
  await p.locator('.sugar-picker').selectOption('糖异生')
  await tap('自由画布')
  await p.locator('.free-map .route-node').first().waitFor()
  assert.equal(await p.locator('.free-map .route-node').count(), 11)
  const pane = p.locator('.free-map .react-flow__pane')
  const box = await pane.boundingBox()
  await p.mouse.move(box.x + 22, box.y + 25)
  await p.mouse.down()
  await p.mouse.move(box.x + 92, box.y + 52, { steps: 6 })
  assert.deepEqual(await pane.boundingBox(), box)
  await p.mouse.up()
  await p.locator('.course').getByText('复位').click()
  await p.waitForTimeout(450)
  if (process.env.KAT_SHOT) await p.locator('.course').screenshot({ path: process.env.KAT_SHOT })
  await tap('限时考试')
  await p.locator('.course input').first().fill('PC')
  await p.getByText('已保存', { exact: true }).last().waitFor()
  await p.reload()
  await p.locator('[role=timer]').waitFor()
  assert.equal(await p.locator('.course input').first().inputValue(), 'PC')
  await tap('下一题')
  await tap('交卷')
  await tap('确认交卷')
  await p.getByText(/已提交 · 0/).waitFor()
  await tap('结束')
  await p
    .getByRole('button', { name: /今日复习/ })
    .first()
    .click()
  await p.getByText(/课件复测 · 糖异生/).click()
  await tap('交卷')
  await tap('确认交卷')
  await tap('结束')
  await p.getByRole('button', { name: '通路地图' }).click()
  await tap('分子之旅')
  await p.locator('.sugar-picker').selectOption(name)
  await p.locator('.lab-tools select').selectOption('1')
  await p.clock.install()
  await tap('限时考试')
  await p.locator('[role=timer]').waitFor()
  await p.clock.fastForward(62000)
  await p.getByText(/到时自动交卷/).waitFor()
  console.log('PASS 画布拖动、计时续考、交卷、今日复测、跨日间隔、备份')
} finally {
  await b.close()
  await web.stop()
}

const previous = defaults()
previous.version = 'katalyst v0.6.0'
previous.sugarRounds = {
  [name]: {
    order: [0],
    index: 0,
    ledger: [],
    submitted: false,
    answers: ['PC', '', '', '', ''],
    checked: false,
    hint: 0,
    assisted: false,
    missed: [0],
  },
}
const upgrade = readBackup(backup(previous))
assert.equal(cardsFor(upgrade)[0].name, name)
assert.equal(upgrade.sugarRounds[name].answers[0], 'PC')

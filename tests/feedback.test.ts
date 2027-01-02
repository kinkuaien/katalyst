import assert from 'node:assert/strict'
import test from 'node:test'
import { routes } from '../src/data/routes'
import { checkProducts, sugars } from '../src/data/sugars'
import { backup, readBackup } from '../src/domain/backup'
import { solutions } from '../src/domain/courseStudy'
import { pendingErrors, sessionProducts } from '../src/domain/grading'
import {
  chooseQuestion,
  drillKey,
  gradeRound,
  mapRound,
  markRevealed,
  nextQuestion,
  recordRound,
  savedRound,
  startRound,
  stepFeedback,
  testField,
  withAnswer,
} from '../src/domain/rebuild'
import { defaults, enter, start, submit, updateDraft, undo } from '../src/domain/session'
import { masks } from '../src/map/RouteDrawing'
import { siteFor } from '../src/map/networkLayout'

const key = routes[0].key
const answer = solutions(key, 0)
const branch = sugars[key].steps[3]

test('两项模式逐步验证 55 条通路，遮挡与判错均限于酶和产物', () => {
  let checked = 0
  for (const r of routes) {
    const map = siteFor(r.key).map
    const m = defaults()
    let round = mapRound(m, r.key, r.steps.length, 0, 'pair')
    for (const [i, gate] of map.gates.entries()) {
      const note = r.name + ' 第 ' + (i + 1) + ' 步'
      const mask = masks(map, r.key, round, 'pair')
      assert.deepEqual(mask.fields[i], [true, true, false, false, false], note)
      assert.ok(!mask.mistakes.some(Boolean))
      for (const pool of gate.outputs) assert.equal(mask.slots[pool], i, note)
      const empty = masks(map, r.key, { ...round, checked: true }, 'pair')
      assert.deepEqual(empty.feedback[i]?.wrong, [true, true, false, false, false], note)
      for (const pool of gate.outputs) assert.equal(empty.products[pool]?.mark, 'wrong', note)
      const [enzyme, products] = solutions(r.key, i)
      const passed = stepFeedback(
        r.key,
        { ...round, checked: true, answers: [enzyme, products, '', '', ''] },
        i,
        'pair',
      )
      assert.ok(!passed.hidden.some(Boolean) && !passed.wrong.some(Boolean), note)
      round = nextQuestion(round)
      checked++
    }
    assert.equal(round.index, r.steps.length)
    assert.equal(round.ledger.length, 0)
  }
  assert.equal(checked, 669)
  for (const i of [0, 1, 2, 3, 4]) assert.equal(testField('pair', i), i < 2)
})

test('手填匹配任意顺序，分支放置检查位置，同名产物逐项消耗', () => {
  const outputs = solutions(key, 3)[1].split(' + ')
  const reversed = outputs.toReversed().join(' + ')
  assert.ok(checkProducts(branch, reversed).correct)
  assert.deepEqual(
    checkProducts(branch, reversed, true).slots.map((s) => s.correct),
    [false, false],
  )
  for (const [value, placed] of [
    ['PEP + ' + outputs[0], false],
    [outputs[0] + ' + PEP', true],
  ] as const) {
    const review = checkProducts(branch, value, placed)
    assert.deepEqual(review.slots, [
      { correct: true, value: outputs[0] },
      { correct: false, value: 'PEP' },
    ])
  }
  const extra = checkProducts(branch, reversed + ' + PEP')
  assert.ok(!extra.correct && extra.extra === 1 && extra.slots.every((x) => x.correct))
  const repeated = { ...branch, outputs: [branch.outputs[0], branch.outputs[0]] }
  assert.deepEqual(
    checkProducts(repeated, outputs[0]).slots.map((s) => s.correct),
    [true, false],
  )
  assert.ok(checkProducts(repeated, [outputs[0], outputs[0]].join(' + ')).correct)
})

test('错项仅在核对后出现，编辑、跳题、提示与备份不会把历史错误当成当前错误', () => {
  const m = defaults()
  const r = { ...startRound([0, 1]), answers: ['错误', answer[1], '⇌', '2', '其他'], missed: [0] }
  assert.ok(!stepFeedback(key, r, 0).wrong.some(Boolean))
  r.checked = true
  assert.deepEqual(stepFeedback(key, r, 0).wrong, [true, false, true, true, true])
  const next = withAnswer(r, 0, [answer[0], ...r.answers.slice(1)])
  assert.deepEqual(stepFeedback(key, next, 0).wrong, [false, false, true, true, true])
  assert.deepEqual(stepFeedback(key, next, 0).hidden, [true, false, true, true, true])
  const jump = chooseQuestion(next, 1)
  assert.ok(!jump.checkedFields)
  recordRound(m, key, jump)
  const restored = readBackup(backup(m)).sugarRounds![key]
  assert.deepEqual(stepFeedback(key, restored, 0).wrong, [false, false, true, true, true])
  const back = chooseQuestion(restored, 0)
  assert.deepEqual(back.checkedFields, [1, 2, 3, 4])
  for (const draft of [
    { ...back, hint: 2 },
    { ...back, answers: answer, checked: true },
    nextQuestion(back),
  ]) {
    assert.ok(!stepFeedback(key, draft, 0).wrong.some(Boolean))
  }
  restored.checkedFields = [9]
  assert.throws(() => readBackup(backup({ ...m, sugarRounds: { [key]: restored } })))
})

test('两项整轮只有一个跨图草稿，保存当前步骤，保留完整重建和单项复习', () => {
  const m = defaults()
  const full = { ...startRound([0, 1, 2]), answers: answer }
  recordRound(m, key, full)
  m.study = { key, step: 8, mode: 'practice', drill: 'pair' }
  m.network = { key, step: 0, mode: 'practice', open: false }
  const r = mapRound(m, key, 10, 8, 'pair')
  assert.deepEqual(r.order, [8, 9, 0, 1, 2, 3, 4, 5, 6, 7])
  recordRound(m, key, nextQuestion(r), 'pair', 8)
  assert.equal(m.study.step, 9)
  assert.equal(m.network.step, 0)
  const resume = mapRound(m, key, 10, 0, 'pair')
  assert.equal(resume.index, 1)
  const p = { ...resume, answers: ['HK', 'PEP', '', '', ''], checked: true }
  recordRound(m, key, p, 'pair', 9)
  assert.ok(!savedRound(m, key, 'products', 9))
  gradeRound(m, key, 9, true, 'pair')
  assert.ok(!m.recall?.[key + '#9'])
  gradeRound(m, key, 9, false, 'pair')
  assert.ok(m.recall?.[key + '#9'])
  markRevealed(m, m.study)
  const restored = readBackup(backup(m))
  assert.deepEqual(savedRound(restored, key, 'pair', 1), p)
  assert.deepEqual(restored.sugarRounds?.[key], full)
  const drills = restored.mapDrills!
  assert.deepEqual(Object.keys(drills), [drillKey(key, 'pair', 0)])
  drills[drillKey(key, 'pair', 0)].order.pop()
  assert.throws(() => readBackup(backup(restored)))
})

test('经典图按核对时的草稿标记，改酶不抹掉分叉和计量错误，撤销后恢复', () => {
  const m = defaults()
  const s = start('glycolysis', 'full', 'G04')
  enter(m, s)
  const card = s.cards.G04
  updateDraft(card, { enzyme: 'GPI', products: 'G6P + DHAP', direction: '→', atp: '1', nadh: '0' })
  assert.deepEqual(pendingErrors(card), [])
  submit(m, 'G04')
  assert.deepEqual(pendingErrors(card), ['products', 'enzyme', 'direction', 'atp'])
  // The classic step lists GAP before DHAP, while the drawing puts DHAP on the left.
  assert.deepEqual(sessionProducts(s, 'G04', 'products').slots, [
    { correct: false, value: 'G6P' },
    { correct: true, value: 'DHAP' },
  ])
  updateDraft(card, { enzyme: 'ALDO' })
  assert.deepEqual(pendingErrors(card), ['products', 'direction', 'atp'])
  undo(card)
  assert.ok(pendingErrors(card).includes('enzyme'))
})

test('共享产物按当前反应判定，循环起点不会显示另一题的错误', () => {
  const map = siteFor(key).map
  const shared = map.pools.findIndex((p) => p.madeBy.includes(3) && p.madeBy.includes(4))
  assert.notEqual(shared, -1)
  const first = { ...startRound([3, 4]), checked: true, answers: ['ALDO', 'DHAP + PEP', '', '', ''] }
  const second = chooseQuestion(first, 4)
  assert.equal(masks(map, key, second, 'pair').slots[shared], 4)
  const current = masks(map, key, { ...second, checked: true, answers: solutions(key, 4) }, 'pair')
  assert.equal(current.slots[shared], undefined)
  assert.equal(current.products[shared], undefined)
  assert.equal(current.mistakes[3], true)
  const restored = masks(map, key, chooseQuestion(second, 3), 'pair')
  assert.equal(restored.products[shared]?.mark, 'wrong')
  let cycles = 0
  for (const r of routes) {
    const layout = siteFor(r.key).map
    const start = layout.pools.findIndex((p) => p.anchor && p.madeBy.length && !p.madeBy.includes(0))
    if (start < 0) continue
    const last = layout.pools[start].madeBy[0]
    const closing = { ...startRound([last, 0]), checked: true }
    assert.equal(masks(layout, r.key, closing, 'pair').products[start]?.mark, 'wrong')
    const other = masks(layout, r.key, chooseQuestion(closing, 0), 'pair')
    assert.equal(other.slots[start], undefined)
    assert.equal(other.mistakes[last], true)
    cycles++
  }
  assert.ok(cycles > 0)
})

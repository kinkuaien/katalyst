import test from 'node:test'
import assert from 'node:assert/strict'
import { data, steps, balance, tally, paths, equation } from '../src/domain/catalog'
import { validate } from '../src/domain/validate'
import { grade, verify, fields } from '../src/domain/grading'
import {
  defaults,
  start,
  submit,
  handIn,
  dueEvents,
  updateDraft,
  undo,
  reviewSession,
  enter,
} from '../src/domain/session'

const gly = paths.glycolysis
const full = () => start(gly.id, 'full', 'G03')
const sum = { cost: '2', yield: '4', atp: '2', nadh: '2', pyr: '2' }
const right = { enzyme: 'PFK-1', products: 'F1,6BP', direction: '→', atp: '-1', nadh: '0' }
test('课程基准 · 第 11 讲第 26 页，逐步核算及回退', () => {
  assert.deepEqual(validate(data), [])
  assert.deepEqual(
    gly.steps.map((s) => s.runs),
    [1, 1, 1, 1, 1, 2, 2, 2, 2, 2],
  )
  assert.deepEqual(
    gly.steps.map((_, i) => tally(gly, i + 1).atp),
    [-1, -1, -2, -2, -2, -2, 0, 0, 0, 2],
  )
  assert.equal(tally(gly, 6).nadh, 2)
  assert.equal(tally(gly, 5).gap, 2)
  assert.equal(tally(gly, 5).dhap, 0)
  assert.equal(balance([steps.G07], 'unit').atp, 1)
  for (const [k, n] of Object.entries(sum)) assert.equal(tally(gly)[k], +n)
  assert.equal(tally(gly, 7).atp, 0)
  assert.deepEqual(equation(steps.G03, 'unit'), ['F6P + ATP', '→', 'F1,6BP + ADP'])
  assert.equal(equation(steps.G06, 'glucose')[2], '2 1,3-BPG + 2 NADH')
})
test('同义词、歧义澄清及数字位置', () => {
  const s = full()
  for (const term of ['PFK-1', 'PFK1', 'phosphofructokinase-1', '磷酸果糖激酶-1', 'ＰＦＫ－１'])
    assert.ok(grade(s, 'G03', 'enzyme', term).correct)
  for (const term of ['己糖激酶', 'PFK-2', 'PFK11']) assert.ok(!grade(s, 'G03', 'enzyme', term).correct)
  assert.deepEqual(grade(s, 'G03', 'enzyme', 'PFK').choices, ['PFK-1', 'PFK-2'])
  assert.equal(grade(s, 'G03', 'products', 'F2,6BP').correct, false)
  assert.equal(grade(s, 'G03', 'products', '果糖-1，6-二磷酸').correct, true)
  assert.ok(grade(s, 'G04', 'products', 'DHAP + GAP').correct)
  assert.ok(grade(s, 'G04', 'products', '3-磷酸甘油醛、磷酸二羟丙酮').correct)
  assert.ok(!grade(s, 'G04', 'products', 'GAP + GAP').correct)
  assert.ok(!grade(s, 'G07', 'atp', '1').correct)
  assert.ok(grade({ ...s, scope: 'unit' }, 'G07', 'atp', '1').correct)
  assert.ok(!grade(s, 'G10', 'direction', '←').correct)
  assert.ok(!grade(s, 'G05', 'direction', '→').correct)
  assert.ok(grade(s, 'G06', 'products', '2 × 1,3-BPG').correct)
  assert.equal(grade(s, 'G06', 'products', '1 × 1,3-BPG').category, '计量')
  assert.deepEqual(verify(s, 'G03', { ...right, enzyme: '己糖激酶' }).wrong, ['enzyme'])
})
test('先澄清再判定，提示、首次错误和纠正分别保存，隔两题复测', () => {
  const m = defaults(),
    s = full()
  m.session = s
  const c = s.cards.G03
  c.draft = { ...right, enzyme: 'PFK' }
  submit(m, 'G03')
  assert.equal(m.events.length, 0)
  updateDraft(c, { enzyme: '己糖激酶' })
  submit(m, 'G03')
  assert.deepEqual(c.wrong, ['enzyme'])
  assert.equal(c.hint, 1)
  c.hint = 3
  undo(c)
  assert.equal(c.hint, 3)
  updateDraft(c, { enzyme: 'PFK1' })
  submit(m, 'G03')
  assert.equal(c.success, true)
  assert.equal(m.events.find((e) => !e.correct)?.raw, '己糖激酶')
  assert.equal(m.events.at(-1)?.corrected, true)
  assert.equal(dueEvents(m).length, 0)
  s.cards.G04.draft = { enzyme: 'ALDO', products: 'DHAP+GAP', direction: '⇌', atp: '0', nadh: '0' }
  submit(m, 'G04')
  assert.equal(dueEvents(m).length, 0)
  s.cards.G05.draft = { enzyme: 'TPI', products: 'GAP', direction: '⇌', atp: '0', nadh: '0' }
  submit(m, 'G05')
  const due = dueEvents(m)
  assert.equal(due.length, 1)
  const retry = reviewSession(m, due)
  enter(m, retry)
  assert.deepEqual(fields(retry, retry.current), ['enzyme'])
  retry.cards[retry.current].draft.enzyme = 'PFK1'
  submit(m, retry.current)
  assert.equal(m.events.at(-1)?.independent, true)
  assert.equal(dueEvents(m).length, 0)
  assert.equal(m.rounds[0].independent, false)
})
test('限时交卷后汇总空题，不能独立记分', () => {
  const m = defaults(),
    s = start(gly.id, 'full', 'G01', 'glucose', true)
  m.session = s
  s.cards.G03.draft = right
  submit(m, 'G03')
  assert.equal(m.events.length, 0)
  handIn(m)
  assert.ok(s.cards.G03.success)
  assert.ok(s.cards.G02.wrong.length)
  assert.equal(m.rounds.length, 0)
  const count = m.events.length
  handIn(m)
  assert.equal(m.events.length, count)
})
test('破坏性测试仅改动副本，错误应阻断构建', () => {
  for (const [edit, msg] of [
    [(d: typeof data) => d.enzymes.push(d.enzymes[0]), /重复/],
    [(d: typeof data) => (d.reactions[0].pages = ''), /来源/],
    [(d: typeof data) => (d.reactions[0].enzyme = 'ghost'), /悬空酶/],
    [(d: typeof data) => (d.reactions[2].products[0][1] = -1), /系数错误/],
    [(d: typeof data) => d.pathways[0].steps[3].outputs.pop(), /分支/],
    [(d: typeof data) => (d.pathways[0].steps[4].runs = 2), /上游断开/],
  ] as const) {
    const copy = structuredClone(data)
    edit(copy)
    assert.match(validate(copy).join(' '), msg)
  }
})

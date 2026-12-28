import test from 'node:test'
import assert from 'node:assert/strict'
import { data, paths, steps, reaction, program, balance, equation } from '../src/domain/catalog'
import { ledger, metrics } from '../src/domain/ledger'
import {
  defaults,
  enter,
  submit,
  start,
  latestEvents,
  handIn,
  reviewSession,
  park,
  resume,
} from '../src/domain/session'
import { fields, grade, verify, solution } from '../src/domain/grading'
import { readBackup, backup, migrate } from '../src/domain/backup'
import { validate } from '../src/domain/validate'

test('按课程独立核对 6 组净额，连接反应与氧化磷酸化不混算', () => {
  assert.deepEqual(metrics, ['atp', 'nadh', 'fadh', 'gtp', 'co2'])
  const totals = {
    gly: [2, 2, 0, 0, 0],
    bridge: [0, 1, 0, 0, 1],
    once: [0, 3, 1, 1, 2],
    twice: [0, 6, 2, 2, 4],
    coupled: [0, 8, 2, 2, 6],
    all: [2, 10, 2, 2, 6],
  }
  for (const [id, want] of Object.entries(totals)) {
    const got = ledger(id)
    assert.deepEqual(
      metrics.map((k) => got[k] ?? 0),
      want,
      id,
    )
    assert.equal(got.qh2, undefined)
  }
  assert.deepEqual([ledger('bridge').pyr, ledger('bridge').accoa], [-1, 1])
  assert.equal(ledger('once').oaa, 0)
  assert.equal(ledger('twice').oaa, 0)
  for (const k of ['oaa', 'accoa', 'pyr', 'coa', 'mal', 'akg']) assert.equal(ledger('all')[k], 0, k)
  assert.equal(ledger('all').glc, -1)
  assert.deepEqual(
    paths.tca.steps.map((t) => t.runs),
    Array(8).fill(2),
  )
  assert.deepEqual(
    paths.tca.steps.filter((t) => !reaction(t).reversible).map((t) => t.code),
    ['T01', 'T03', 'T04'],
  )
  assert.deepEqual(
    reaction('P01').roles?.map((r) => [r.factor, r.part]),
    [
      ['tpp', 'E1'],
      ['lip', 'E2'],
      ['coa', 'E2'],
      ['fad', 'E3'],
      ['nad', 'E3'],
    ],
  )
  assert.equal(reaction('T02').via?.met, 'acon')
  assert.match(reaction('T06').compartment, /内膜/)
  assert.match(equation(steps.T06, 'unit')[2], /QH₂/)
  assert.equal(balance([steps.T06], 'unit').fadh, 1)
})
test('TCA 补环外底物，区分第 8 步再生与总账净生成，不接回锚点不能完成', () => {
  const m = defaults(),
    s = start('tca', 'full', 'T01', 'unit', true)
  enter(m, s)
  assert.deepEqual(s.keys, ['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'sum'])
  assert.ok(fields(s, 'T01').includes('entry'))
  assert.equal(grade(s, 'T01', 'entry', '乙酰辅酶A').correct, true)
  assert.equal(grade(s, 'T01', 'entry', '草酰乙酸').correct, false)
  assert.equal(grade(s, 'T03', 'products', 'alpha-ketoglutarate').correct, true)
  assert.equal(grade(s, 'T04', 'enzyme', 'alpha-KGDH').correct, true)
  assert.equal(grade(s, 'T08', 'products', 'OAA').correct, true)
  assert.equal(grade(s, 'sum', 'oaa', '1').correct, false)
  assert.equal(grade(s, 'sum', 'oaa', '0').correct, true)
  for (const k of s.keys) {
    const draft = s.cards[k].draft
    for (const f of fields(s, k)) draft[f] = solution(s, k, f)
    assert.deepEqual(verify(s, k, draft).wrong, [], k)
  }
  s.cards.T08.draft.products = '柠檬酸'
  handIn(m)
  assert.deepEqual(s.cards.T08.wrong, ['products'])
  assert.equal(m.rounds.length, 0)
  assert.equal(s.current, 'T08')
  s.cards.T08.draft.products = '草酰乙酸'
  submit(m, 'T08')
  assert.ok(s.finished)
  assert.equal(m.rounds.length, 1)
  assert.equal(m.rounds[0].independent, false)
})
test('专项题所有正确选项均可通过，长名称、上标和下标与干扰项分别验证', () => {
  assert.equal(data.questions.length, 19)
  for (const q of data.questions) {
    const s = start(q.path, 'drill', q.code)
    for (const option of q.options)
      assert.equal(grade(s, q.id, 'choice', option).correct, option === q.correct, q.id + ' ' + option)
  }
})
test('连接终点与 TCA 入口共享知识点，原答保留，复习队列去重', () => {
  const m = defaults(),
    a = start('bridge', 'full', 'P01'),
    b = start('tca', 'full', 'T01')
  enter(m, a)
  a.cards.P01.draft = { enzyme: 'PDHc', products: '乙酰辅酶A', direction: '→', co2: '1', nadh: '1' }
  submit(m, 'P01')
  assert.ok(a.cards.P01.success)
  park(m, true)
  enter(m, b)
  b.cards.T01.draft = {
    entry: '丙酮酸',
    enzyme: 'CS',
    products: '柠檬酸',
    direction: '→',
    co2: '0',
    nadh: '0',
    fadh: '0',
    gtp: '0',
  }
  submit(m, 'T01')
  const key = 'met.accoa.name'
  assert.deepEqual(
    m.events.filter((e) => e.concept === key).map((e) => [e.path, e.field, e.correct]),
    [
      ['bridge', 'products', true],
      ['tca', 'entry', false],
    ],
  )
  const latest = latestEvents(m).filter((e) => e.concept === key)
  assert.equal(latest.length, 1)
  assert.deepEqual(reviewSession(m, latest).keys, ['T01:entry'])
  park(m, true)
  resume(m, 'bridge')
  assert.equal(m.session?.id, a.id)
  assert.ok(m.session?.cards.P01.success)
})
test('旧学习记录迁移到三个通路，升级时拒绝陌生版本和损坏字段', () => {
  const m = defaults()
  m.knowledge = '2026.12.28.1'
  m.version = 'katalyst v0.1.0'
  m.selected = { glycolysis: 'G03' }
  const s = start('glycolysis', 'full', 'G08')
  enter(m, s)
  s.cards.G08.draft.enzyme = 'PGA'
  const updated = readBackup(backup(m))
  assert.equal(updated.version, program)
  assert.equal(updated.knowledge, data.version)
  assert.deepEqual(updated.session, s)
  assert.deepEqual(updated.selected, { glycolysis: 'G08', bridge: 'P01', tca: 'T01' })
  assert.throws(() => migrate({ ...m, knowledge: '2099.1' }), /不兼容/)
  assert.throws(() => migrate({ ...m, focus: 'nonsense' }))
  assert.throws(() => migrate({ ...m, session: { ...s, finished: 1 } }))
  assert.throws(() =>
    migrate({
      ...m,
      session: {
        ...s,
        keys: ['G08:entry'],
        current: 'G08:entry',
        mode: 'review',
        cards: { 'G08:entry': s.cards.G08 },
      },
    }),
  )
})
test('循环与连接反应的错误引用必须阻断构建', () => {
  for (const [edit, msg] of [
    [(d: typeof data) => (d.reactions[10].roles![0].factor = 'unknown'), /分工/],
    [(d: typeof data) => (d.reactions[12].via!.met = 'unknown'), /中间体/],
    [(d: typeof data) => (d.reactions[16].equivalent!.as = 'qh2'), /当量/],
    [(d: typeof data) => (d.pathways[2].steps[7].outputs = ['cit']), /闭环/],
    [(d: typeof data) => (d.pathways[1].end = 'oaa'), /衔接/],
  ] as const) {
    const copy = structuredClone(data)
    edit(copy)
    assert.match(validate(copy).join(' '), msg)
  }
})

test('在同一通路暂停一轮复测并重启，两份草稿可以分别恢复', () => {
  const m = defaults(),
    s = start('tca', 'full', 'T01')
  enter(m, s)
  s.cards.T01.draft = {
    entry: '丙酮酸',
    enzyme: 'CS',
    products: 'Cit',
    direction: '→',
    co2: '0',
    nadh: '0',
    fadh: '0',
    gtp: '0',
  }
  submit(m, 'T01')
  park(m, true)
  const r = reviewSession(
    m,
    m.events.filter((e) => !e.correct),
  )
  enter(m, r)
  r.cards[r.current].draft = { entry: '乙酰' }
  park(m, true)
  const again = readBackup(backup(m))
  assert.equal(Object.keys(again.parked).length, 2)
  resume(again, 'tca', r.id)
  assert.equal(again.session?.cards['T01:entry'].draft.entry, '乙酰')
  park(again)
  resume(again, 'tca')
  assert.equal(again.session?.cards.T01.draft.entry, '丙酮酸')
  assert.equal(again.session?.exposed, true)
})

test('跨通路查阅不增加独立重建，首次答对的字段不立即重复出题', () => {
  const m = defaults(),
    s = start('bridge', 'full', 'P01')
  enter(m, s)
  park(m, true)
  resume(m, 'bridge')
  s.cards.P01.draft = { enzyme: 'PDHc', products: 'Acetyl-CoA', direction: '→', nadh: '1', co2: '1' }
  s.cards.sum.draft = { accoa: '1', nadh: '1', co2: '1' }
  submit(m, 'P01')
  submit(m, 'sum')
  assert.equal(m.rounds.at(-1)?.independent, false)
  assert.ok(m.events.every((e) => e.due > e.time))
})
test('单项练习可以只回忆终点，首轮和复测结果都能迁移', () => {
  const m = defaults(),
    s = start('glycolysis', 'single', 'G10')
  s.singleTarget = 'products'
  enter(m, s)
  s.cards.G10.draft.products = 'PEP'
  submit(m, 'G10')
  s.cards.G10.draft.products = '丙酮酸'
  submit(m, 'G10')
  assert.equal(s.cards.G10.success, true)
  const r = reviewSession(m, m.events)
  enter(m, r)
  assert.equal(r.current, 'G10:products')
  r.cards[r.current].draft.products = 'Pyr'
  submit(m, r.current)
  const recalled = readBackup(backup(m))
  assert.equal(recalled.session?.cards[r.current].success, true)
  assert.equal(recalled.rounds.length, 2)
})

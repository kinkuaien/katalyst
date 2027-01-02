import assert from 'node:assert/strict'
import test from 'node:test'
import { lessons, matchesPage, sourceLabel } from '../src/data/lessons'
import { routes } from '../src/data/routes'
import { checkProducts, molecule, matches } from '../src/data/sugars'
import { defaults } from '../src/domain/session'
import { backup, readBackup } from '../src/domain/backup'
import { correctFields, paper, solutions } from '../src/domain/courseStudy'
import { drillKey, startRound } from '../src/domain/rebuild'
import { masks } from '../src/map/RouteDrawing'
import { intervals, placeStops, readingScale } from '../src/map/FlowStops'
import { framing } from '../src/map/useRouteCamera'
import { arrange, overlap } from '../src/map/plans/geometry'
import { planFor } from '../src/map/plans'
import { controlPoint } from '../src/map/marks'

const oxidative = '磷酸戊糖途径 · 氧化阶段'
const exchange = '磷酸戊糖途径 · 非氧化阶段'
const get = (name: string) => routes.find((r) => r.name === name)!
const mapFor = (name: string) => arrange(planFor(get(name)))
const thymine = '嘧啶分解 · 胸腺嘧啶'
const uracil = '嘧啶分解 · 尿嘧啶'

test('按授课讲次与页码定位，相关内容和补充内容不冒充讲义原图', () => {
  const lastPage: Record<number, number> = { 11: 59, 12: 65, 13: 56, 14: 51, 15: 75, 16: 112, 19: 110 }
  assert.deepEqual(Object.keys(lessons).sort(), routes.map((r) => r.name).sort())
  const count = { 主线: 0, 相关: 0, 补充: 0 }
  for (const { name, reading: r } of routes) {
    count[r.scope]++
    assert.equal(r.refs.length === 0, r.scope === '补充')
    assert.ok(r.takeaway.length > 10 && r.short)
    for (const { no, pages } of r.refs) {
      assert.match(pages, /^\d+(–\d+)?$/)
      const [a, b = a] = pages.split('–').map(Number)
      assert.ok(a >= 1 && a <= b && b <= lastPage[no], name)
      for (let i = a; i <= b; i++) {
        assert.ok(matchesPage(name, no + ':' + i))
        assert.ok(matchesPage(name, '第 ' + no + ' 讲第 ' + i + ' 页'))
      }
    }
  }
  assert.deepEqual(count, { 主线: 43, 相关: 10, 补充: 2 })
  assert.equal(sourceLabel('视觉循环'), '补充学习')
  assert.match(sourceLabel('糖原合成'), /^相关课件/)
  assert.equal(matchesPage(oxidative, '11：55'), false)
  assert.equal(matchesPage(exchange, '11：55'), true)
  assert.equal(matchesPage(exchange, '55页'), true)
  assert.equal(matchesPage(exchange, '12:55'), false)
  assert.equal(matchesPage(exchange, '11:55000'), false)
})

test('240 个阶段连续覆盖 669 步，换当前步骤后小屏概览仍能逐个点选', () => {
  let stages = 0,
    steps = 0
  for (const r of routes) {
    const g = arrange(planFor(r)),
      groups = intervals(g)
    stages += groups.length
    assert.equal(groups[0].start, 0)
    for (const { start, end, title } of groups) {
      assert.ok(end > start && end <= g.steps.length && title, r.name)
      steps += end - start
    }
    for (const [width, height] of [
      [320, 213],
      [372, 268],
      [533, 470],
    ]) {
      const { zoom, x, y } = framing(g, width, height)
      if (zoom >= readingScale) continue
      for (const { start } of groups) {
        const stops = placeStops(g, zoom, start, width, height)
        assert.equal(stops.length, groups.length, r.name + ' ' + width)
        assert.equal(stops.find((s) => s.current)?.start, start)
        for (const { box: b, start: n } of stops) {
          const cx = x + g.x1 * zoom + b.x,
            cy = y + g.y1 * zoom + b.y
          assert.ok(
            cx >= b.w / 2 && cx + b.w / 2 <= width && cy >= b.h / 2 && cy + b.h / 2 <= height,
            r.name,
          )
          assert.ok(stops.every((s) => s.box === b || !overlap(b, s.box, 2)))
          const close = framing(g, width, height, n),
            gate = g.gates[n].box
          assert.ok(close.zoom >= readingScale)
          assert.ok(
            Math.abs(gate.x * close.zoom + close.x - width / 2) < width / 2 &&
              Math.abs(gate.y * close.zoom + close.y - height / 2) < height / 2,
          )
        }
      }
    }
  }
  assert.equal(stages, 240)
  assert.equal(steps, 669)
})

test('戊糖途径两阶段的分子、碳数、方向与延伸线分开验证', () => {
  const oxid = mapFor(oxidative),
    flow = mapFor(exchange)
  const atoms = (ids: string[]) => ids.map((k) => molecule(k).carbon)
  assert.deepEqual(
    oxid.steps.map((s) => atoms(s.outputs)),
    [[6], [6], [6], [5, 1]],
  )
  assert.equal(oxid.steps.filter((s) => s.flow.includes('NADPH')).length, 2)
  assert.deepEqual(
    flow.steps.map((s) => [atoms(s.inputs), atoms(s.outputs), s.runs]),
    [
      [[5], [5], 1],
      [[5], [5], 2],
      [[5, 5], [3, 7], 1],
      [[7, 3], [6, 4], 1],
      [[5, 4], [6, 3], 1],
    ],
  )
  assert.deepEqual(
    flow.steps.slice(2).map((s) => s.cat[0]),
    ['转酮醇酶', '转醛醇酶', '转酮醇酶'],
  )
  assert.deepEqual(
    flow.pools
      .filter((p) => !p.usedBy.length)
      .map((p) => p.id)
      .sort(),
    ['f6p', 'f6p', 'gap'],
  )
  for (const g of [flow, oxid]) {
    assert.ok(g.traceCarbon)
    const total = (ids: string[]) => atoms(ids).reduce((a, b) => a + b, 0)
    for (const s of g.steps) assert.equal(total(s.inputs), total(s.outputs))
    assert.equal(g.lines.filter((l) => l.reading === 'both' && l.step < 0).length, 1)
  }
  assert.deepEqual(
    flow.steps.map((s) => s.rev),
    Array(5).fill(true),
  )
  const arms = flow.lines.filter((l) => l.exchange)
  assert.equal(arms.length, 12)
  for (const l of arms) {
    const points = l.port < 0 ? l.points : l.points.slice().reverse()
    assert.equal(points[0][0], points[1][0], '箭头垂直接入物质框')
  }
  assert.equal(molecule('sed').zh, '景天庚酮糖-7-磷酸')
  assert.ok(checkProducts(flow.steps[2], '3-磷酸甘油醛 + 7-磷酸景天庚酮糖').correct)
})

test('两份木酮糖进不同的反应，共用一次作答和错误反馈', () => {
  const g = mapFor(exchange),
    k = get(exchange).key
  const a = g.gates[2].inputs[0],
    b = g.gates[4].inputs[0]
  assert.notEqual(a, b)
  assert.equal(g.pools[b].copyOf, a)
  const q = startRound([1, 2, 3, 4, 0])
  q.checked = true
  q.answers = solutions(k, 1)
  q.answers[1] = 'R5P'
  const bad = masks(g, k, q)
  assert.equal(bad.products[a]?.mark, 'wrong')
  assert.deepEqual(bad.products[b], bad.products[a])
  q.answers[1] = '木酮糖-5-磷酸'
  const good = masks(g, k, q)
  assert.equal(good.slots[a], undefined)
  assert.equal(good.slots[b], undefined)
  assert.ok(!good.mistakes.some(Boolean))
})
test('讲义术语保留旧别名，调控标记随同一反应保留', () => {
  const urea = mapFor('尿素循环')
  assert.equal(molecule(urea.steps[2].outputs[0]).zh, '氨甲酰磷酸')
  assert.equal(molecule(urea.steps[6].outputs[0]).zh, '精氨代琥珀酸')
  assert.match(controlPoint(urea.steps[0])!, /N-乙酰谷氨酸/)
  for (const [i, cat, product] of [
    [2, '氨基甲酰磷酸合成酶I', '氨基甲酰磷酸'],
    [6, '精氨酸代琥珀酸合成酶', '精氨酸代琥珀酸'],
  ] as const) {
    assert.deepEqual(matches(urea.steps[i], [cat, product]).slice(0, 2), [true, true])
  }
  assert.ok(matches(mapFor('三羧酸循环').steps[2], ['乌头酸酶'])[0])
  assert.equal(molecule('tag').zh, '三酰甘油')
  const neo = mapFor('糖异生')
  assert.deepEqual(
    neo.steps.slice(11, 15).map((s) => s.outputs),
    [['dhap'], ['f16bp'], ['f6p'], ['g6p']],
  )
  assert.equal(neo.steps[14].cat[0], '磷酸己糖异构酶')
  assert.ok(matches(neo.steps[14], ['磷酸葡萄糖异构酶'])[0])
  assert.match(controlPoint(neo.steps[13])!, /AMP/)
  assert.ok(matches(neo.steps[13], ['果糖-1,6-二磷酸酶'])[0])
})

test('只转换旧版胸腺嘧啶末步，当前版本、尿嘧啶和其他草稿不混用两种碳产物', () => {
  const old = defaults()
  old.version = 'katalyst v0.17.0'
  const before = solutions(thymine, 2)
  before[1] = 'BAIBA + NH₄⁺ + CO₂'
  before[4] = '水解并释放氨与 CO₂'
  const drill = drillKey(thymine, 'products', 2)
  const q = startRound([1, 2, 0])
  q.answers[1] = '保留这份草稿'
  q.drafts = { 2: { ...startRound([2]), answers: before, checked: true } }
  old.sugarRounds = { [thymine]: q, [uracil]: { ...startRound([2]), answers: solutions(uracil, 2) } }
  old.mapDrills = { [drill]: { ...startRound([2]), answers: before } }
  old.paper = paper(thymine, [2, 1])
  old.paper.answers[0] = before
  const updated = readBackup(backup(old))
  const expected = solutions(thymine, 2)
  assert.match(expected[1], /HCO₃⁻/)
  assert.deepEqual(updated.sugarRounds![thymine].drafts![2].answers, expected)
  assert.equal(updated.sugarRounds![thymine].answers[1], q.answers[1])
  assert.deepEqual(updated.sugarRounds![uracil].answers, solutions(uracil, 2))
  assert.deepEqual(updated.mapDrills![drill].answers, expected)
  assert.deepEqual(updated.paper!.answers[0], expected)
  assert.deepEqual(correctFields(thymine, 2, before), [true, false, true, true, false])
  updated.paper!.answers[0] = before
  assert.deepEqual(readBackup(backup(updated)).paper!.answers[0], before)
})

test('第 16 讲两条核苷水解支路均释放核糖，旧磷酸解答案只在升级时迁移', () => {
  for (const [name, i, base] of [
    ['嘌呤分解 · AMP', 2, 'Hyp'],
    ['嘌呤分解 · GMP', 1, 'Gua'],
  ] as const) {
    const flow = mapFor(name)
    const step = flow.steps[i]
    assert.equal(step.cat[0], '核苷水解')
    assert.equal(step.rev, false)
    assert.equal(step.flow, '消耗 H₂O')
    assert.deepEqual(
      step.outputs.map((k) => molecule(k).short),
      [base, 'Rib'],
    )
    assert.equal(flow.gates[i].outputs.length, 2)
    assert.equal(flow.steps.at(-1)?.cat[0], '黄嘌呤氧化酶')
    assert.equal(flow.steps.at(-1)?.flow, 'H₂O + O₂ → H₂O₂')
    const old = defaults()
    old.version = 'katalyst v0.17.0'
    const prev = ['PNP', base, '⇌', '1', '磷酸解，生成核糖-1-磷酸']
    const expected = solutions(name, i)
    const end = flow.steps.length - 1
    const other = i === 2 ? 1 : 2
    old.paper = paper(name, [end, other, i, 0, end + 1])
    old.paper.answers[0] = ['黄嘌呤氧化还原酶', 'UA', '→', '1', '第二个氧化位点']
    old.paper.answers[1] = solutions(name, other)
    old.paper.answers[1][4] = '水解脱氨'
    old.paper.answers[2] = prev
    old.paper.answers[3] = prev
    old.sugarRounds = { [name]: { ...startRound([i]), answers: ['手填草稿', 'R5P', '', '', ''] } }
    const saved = readBackup(backup(old))
    assert.deepEqual(saved.paper!.answers[0], solutions(name, end))
    assert.deepEqual(saved.paper!.answers[1], solutions(name, other))
    assert.deepEqual(saved.paper!.answers[2], expected)
    assert.deepEqual(saved.paper!.answers[3], prev)
    assert.deepEqual(saved.sugarRounds![name].answers, old.sugarRounds[name].answers)
    assert.deepEqual(correctFields(name, i, prev), [false, false, false, true, false])
    saved.paper!.answers[2] = prev
    assert.deepEqual(readBackup(backup(saved)).paper!.answers[2], prev)
  }
})

test('课堂图中的脂质去向和内膜转运不会增加题号，原有酶名仍可手填', () => {
  const respiration = mapFor('氧化磷酸化')
  assert.equal(respiration.steps.length, 22)
  assert.deepEqual(
    respiration.continuations.map((n) => n.via),
    ['腺嘌呤核苷酸转位酶', '磷酸转位酶'],
  )
  assert.equal(mapFor('脂质消化与吸收').continuations[0].via, '脂蛋白脂肪酶')
  assert.match(mapFor('脂肪动员').continuations[0].via, /血清白蛋白/)
  for (const [name, i, legacy, term] of [
    ['甘油代谢', 1, '甘油-3-磷酸脱氢酶', '3-磷酸甘油脱氢酶'],
    ['甘油-3-磷酸穿梭', 0, '胞质甘油-3-磷酸脱氢酶', '胞质3-磷酸甘油脱氢酶'],
    ['甘油-3-磷酸穿梭', 2, '线粒体甘油-3-磷酸脱氢酶', '线粒体3-磷酸甘油脱氢酶'],
    ['脂肪酸 β 氧化', 2, 'L-β-羟脂酰辅酶A脱氢酶', 'β-羟脂酰辅酶A脱氢酶'],
    ['酮体生成', 1, 'HMG-CoA合酶', '羟甲基戊二酰辅酶A合酶'],
    ['酮体利用', 0, 'β-羟丁酸脱氢酶', 'D-β-羟丁酸脱氢酶'],
    ['嘌呤从头合成', 0, '磷酸核糖焦磷酸合成酶', '磷酸核糖焦磷酸激酶'],
  ] as const) {
    const step = mapFor(name).steps[i]
    assert.equal(step.cat[0], term)
    assert.ok(matches(step, [legacy])[0])
  }
})

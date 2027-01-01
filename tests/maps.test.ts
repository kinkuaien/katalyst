import test from 'node:test'
import assert from 'node:assert/strict'
import { minimumCanvasZoom } from '../src/domain/types'
import { routes } from '../src/data/routes'
import { sugars } from '../src/data/sugars'
import { defaults } from '../src/domain/session'
import { backup, readBackup } from '../src/domain/backup'
import { solutions, markStep } from '../src/domain/courseStudy'
import {
  chooseQuestion,
  nextQuestion,
  recordRound,
  startRound,
  mapRound,
  drillKey,
  gradeRound,
} from '../src/domain/rebuild'
import { planFor, designs } from '../src/map/plans'
import { arrange } from '../src/map/plans/geometry'
import { compactOutlet } from '../src/map/plans/outlets'
import { masks } from '../src/map/RouteDrawing'
import { framing } from '../src/map/useRouteCamera'
import { validateMaps } from '../scripts/validateMaps'

const mapped = routes
const layout = (name: string) => planFor(mapped.find((r) => r.name === name)!)

test('55 条通路逐步覆盖，端口、连通性、位置和文字互不冲突', () => {
  assert.equal(mapped.length, 55)
  assert.equal(
    mapped.reduce((n, r) => n + r.steps.length, 0),
    669,
  )
  assert.deepEqual(Object.keys(designs).sort(), mapped.map((r) => r.name).sort())
  const errors: string[] = []
  validateMaps(errors)
  assert.deepEqual(errors, [])
})

test('边缘关联通路名保留文字、数字和希腊字母，紧凑标签仍在预留宽度内', () => {
  const words = (s: string) => s.replace(/[·\s]/g, '')
  for (const route of mapped) {
    for (const { label, box } of arrange(planFor(route)).outlets) {
      const { text, width } = compactOutlet(label)
      assert.equal(words(text), words(label))
      assert.ok(text.split('\n').length <= 2 && width <= box.w, label)
    }
  }
  assert.equal(compactOutlet('谷氨酰胺运氨').text, '谷氨酰胺\n运氨')
  assert.equal(compactOutlet('磷酸戊糖 · 氧化').text, '磷酸戊糖\n氧化')
})

test('长整合图的画布缩放下限可以跨设备备份和恢复', () => {
  const m = defaults()
  const key = routes.find((r) => r.name === '进食后的储能')!.key
  m.courseViews = { [key]: { x: 101, y: 23, zoom: minimumCanvasZoom } }
  assert.deepEqual(readBackup(backup(m)).courseViews, m.courseViews)
  m.courseViews[key].zoom = 0
  assert.throws(() => readBackup(backup(m)))
})

test('闭环回到同一物质池，跨膜的同名物质分属两处，调节和供料不会串成假反应', () => {
  const urea = layout('尿素循环'),
    u = urea.gates
  assert.equal(u[9].outputs[1], u[3].inputs[1])
  assert.equal(urea.pools[u[9].outputs[1]].anchor, true)
  assert.notEqual(u[4].inputs[0], u[4].outputs[0])
  assert.equal(urea.pools[u[4].inputs[0]].id, urea.pools[u[4].outputs[0]].id)
  assert.equal(u[5].outputs[1], u[7].inputs[0])
  const q = layout('氧化磷酸化').gates
  assert.equal(q[2].outputs[0], q[3].inputs[0])
  assert.equal(q[3].inputs[0], q[8].inputs[0])
  assert.equal(q[12].outputs[0], q[2].outputs[0])
  assert.notEqual(q[16].outputs[0], q[17].inputs[0])
  const prpp = layout('嘌呤补救合成').gates
  for (const branch of [1, 3, 4]) assert.equal(prpp[0].outputs[0], prpp[branch].inputs[1])
  const visual = layout('视觉循环').gates
  assert.equal(visual[10].outputs[0], visual[0].inputs[0])
  assert.equal(visual[2].inputs[0], visual[6].inputs[0])
  const beta = layout('脂肪酸 β 氧化').gates
  for (let i = 3; i < 27; i += 4) assert.equal(beta[i].outputs[1], beta[i + 1].inputs[0])
  const feed = layout('进食后的储能').gates
  assert.notEqual(feed[75].outputs[0], feed[76].inputs[0])
  const fast = layout('空腹时的血糖维持')
  assert.ok(fast.lines.some((l) => l.kind === 'signal'))
  assert.ok(fast.lines.some((l) => l.kind === 'carrier'))
})

test('669 步逐一遮挡、部分答对、揭晓、前进和独立单项遮挡', () => {
  for (const r of mapped) {
    const map = arrange(planFor(r)),
      steps = sugars[r.key].steps
    let round = startRound(steps.map((_, i) => i))
    const before = JSON.stringify(map)
    for (const [i, gate] of map.gates.entries()) {
      const msg = r.name + ' / ' + (i + 1)
      const fields = masks(map, r.key, round).fields
      assert.ok(fields[i].every(Boolean), msg)
      if (i)
        assert.ok(
          fields[i - 1].every((a) => !a),
          msg,
        )
      const single = startRound([i])
      const product = masks(map, r.key, single, 'products')
      assert.deepEqual(product.fields[i], [false, true, false, false, false])
      for (const pool of gate.outputs) assert.equal(product.slots[pool], i, msg)
      const enzyme = masks(map, r.key, single, 'enzyme')
      assert.deepEqual(enzyme.fields[i], [true, false, false, false, false])
      assert.ok(enzyme.slots.every((i) => i === undefined))
      const answers = solutions(r.key, i)
      const partial = { ...round, answers: answers.map((a, j) => (j === 0 ? a : '')), checked: true }
      assert.deepEqual(masks(map, r.key, partial).fields[i], [false, true, true, true, true], msg)
      const solved = { ...round, answers, checked: true }
      assert.ok(
        masks(map, r.key, solved).fields[i].every((a) => !a),
        msg,
      )
      round = nextQuestion(solved)
    }
    assert.deepEqual(masks(map, r.key, round).pending, [])
    assert.equal(JSON.stringify(map), before, '遮挡和作答不改变坐标 ' + r.name)
  }
})

test('所有反应在手机、平板与桌面取景范围内，最长通路全图可以缩小到横屏手机', () => {
  for (const r of mapped) {
    const g = arrange(planFor(r))
    for (const [w, h] of [
      [302, 150],
      [372, 321],
      [495, 165],
      [543, 493],
      [756, 642],
    ]) {
      for (const [i, gate] of g.gates.entries()) {
        const v = framing(g, w, h, i),
          x = gate.box.x * v.zoom + v.x,
          y = gate.box.y * v.zoom + v.y
        assert.ok(x >= 18 && x <= w - 18 && y >= 18 && y <= h - 18, r.name + ' ' + i + ' ' + [w, h, x, y])
      }
      const fit = framing(g, w, h)
      assert.ok(fit.zoom * (g.width - g.x1) <= w + 0.01)
      assert.ok(fit.zoom * (g.height - g.y1) <= h + 0.01)
    }
  }
})

test('全程、局部、单项的存档隔离，保留旧版乱序草稿、错题、画布、收支和复习', () => {
  const m = defaults(),
    r = mapped.find((r) => r.name === '尿素循环')!,
    key = r.key
  const order = r.steps.map((_, i) => i)
  const first = {
    ...startRound(order),
    missed: [0],
    answers: ['CPS1', '', '', '', ''],
    checked: true,
    hint: 1,
    assisted: true,
  }
  const jumped = chooseQuestion(first, 6)
  m.study = { key, mode: 'practice', step: 6 }
  m.version = 'katalyst v0.10.0'
  m.sugarRounds = { [key]: jumped }
  m.courseViews = { [key]: { x: 40, y: -20, zoom: 1 } }
  m.coursePositions = { [key]: order.map((i) => ({ x: i * 232, y: 100 })) }
  markStep(m, key, 0, false)
  const old = readBackup(backup(m))
  assert.deepEqual(old.sugarRounds, m.sugarRounds)
  assert.equal(chooseQuestion(mapRound(old, key, 10, 2), 0).answers[0], 'CPS1')
  for (const kind of ['gap', 'products', 'enzyme'] as const) {
    old.study = { key, mode: 'practice', step: 8, drill: kind }
    const drill = mapRound(old, key, 10, 8, kind)
    assert.deepEqual(drill.order, kind === 'gap' ? [7, 8, 9] : [8])
    recordRound(old, key, { ...drill, answers: ['保存' + kind, '', '', '', ''] }, kind)
  }
  gradeRound(old, key, 0, true, 'enzyme')
  old.mapViews = { [key]: { x: 5, y: 3, zoom: 0.25, w: 375, h: 500 } }
  const migrated = readBackup(backup(old))
  for (const field of ['courseViews', 'coursePositions', 'sugarRounds', 'recall'] as const)
    assert.deepEqual(migrated[field], m[field])
  assert.deepEqual(migrated.mapDrills, old.mapDrills)
  assert.deepEqual(migrated.mapViews, old.mapViews)
  for (const kind of ['gap', 'products', 'enzyme'] as const)
    assert.equal(mapRound(migrated, key, 10, 8, kind).answers[0], '保存' + kind)
  const invalid = structuredClone(migrated)
  invalid.mapDrills![drillKey(key, 'gap', 8)].order = [9, 10, 11]
  assert.throws(() => readBackup(backup(invalid)))
  const net = { ...first, index: order.length, ledger: ['4', '2'], submitted: true }
  old.sugarRounds![key] = net
  assert.deepEqual(readBackup(backup(old)).sugarRounds?.[key], net)
})

test('总图的专项起点独立于背景通路，共用完整重建与复习，备份校验缩放和题号', () => {
  const m = defaults()
  const { key } = routes.find((r) => r.name === '尿素循环')!
  const original = routes.find((r) => r.name === '乳酸循环')!
  m.study = { key: original.key, mode: 'practice', step: 7, drill: 'enzyme' }
  const full = mapRound(m, key, 10, 2)
  recordRound(m, key, full)
  const view = { x: -58000, y: -25000, zoom: 29, w: 460, h: 700 }
  m.network = { key, mode: 'practice', step: 3, drill: 'gap', view, detail: true, open: true }
  const drill = mapRound(m, key, 10, 3, 'gap')
  drill.answers[0] = '局部题'
  recordRound(m, key, drill, 'gap', 3)
  gradeRound(m, key, 3, false, 'gap')
  const restored = readBackup(backup(m))
  assert.deepEqual(restored.network, m.network)
  assert.deepEqual(restored.study, m.study)
  assert.deepEqual(restored.sugarRounds?.[key], full)
  assert.equal(restored.mapDrills?.[drillKey(key, 'gap', 3)].answers[0], '局部题')
  assert.equal(restored.recall?.[key + '#3'].attempts, 1)
  delete restored.network!.drill
  recordRound(restored, key, nextQuestion(full))
  assert.equal(restored.network!.step, full.order[1])
  assert.deepEqual(restored.study, m.study)
  for (const patch of [
    { step: 10 },
    { mode: 'explore' },
    { view: { ...view, zoom: 101 } },
    { view: { ...view, x: Infinity } },
  ]) {
    assert.throws(() =>
      readBackup(backup({ ...m, network: { ...m.network, ...patch } as typeof m.network })),
    )
  }
})

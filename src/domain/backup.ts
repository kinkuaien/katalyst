import { drillKey, drillOrder } from './rebuild'
import { routes } from '../data/routes'
import { molecule, sugars, totals } from '../data/sugars'
import { z } from 'zod'
import { data, paths, steps, prompts, program } from './catalog'
import { defaults } from './session'
import { clean, fields, verify } from './grading'
import { minimumCanvasZoom, type Memory, type Session } from './types'

// Use the same validator even when a WebView or the offline server forbids
// dynamic compilation. This also avoids a CSP violation during Zod's probe.
z.config({ jitless: true })

const name = z
  .string()
  .min(1)
  .max(200)
  .refine((x) => !Object.hasOwn(Object.prototype, x) && x !== 'prototype')
const date = z.number().nonnegative().finite()
const scope = z.enum(['glucose', 'unit'])
const mode = z.enum(['single', 'gap', 'full', 'drill', 'review'])
const draft = z.record(name, z.string().max(500))
const routeName = name.refine((n) => Object.hasOwn(sugars, n))
const pos = z.number().int().nonnegative().max(100)
const checkedFields = z.array(z.number().int().min(0).max(4)).max(5).optional()
const reconstruction = z.object({
  drafts: z
    .record(
      z.string().regex(/^(0|[1-9][0-9]?)$/),
      z.object({
        answers: z.array(z.string().max(150)).length(5),
        checked: z.boolean(),
        checkedFields,
        hint: z.number().int().min(0).max(2),
        assisted: z.boolean(),
        placedProducts: z.boolean().optional(),
      }),
    )
    .optional(),
  ledger: z.array(z.string().max(4)).max(3),
  submitted: z.boolean(),
  index: z.number().int().min(0).max(100),
  order: z.array(z.number().int().nonnegative()).max(100),
  answers: z.array(z.string().max(150)).max(6),
  missed: z.array(z.number().int().nonnegative()).max(100),
  checked: z.boolean(),
  checkedFields,
  hint: z.number().int().min(0).max(2),
  assisted: z.boolean(),
  placedProducts: z.boolean().optional(),
})
const view = z.object({
  x: z.number(),
  y: z.number(),
  zoom: z.number().positive().max(6),
  w: z.number().positive(),
  h: z.number().positive(),
})
const drill = z.enum(['gap', 'enzyme', 'products', 'pair'])
const record = z.object({
  network: z
    .object({
      key: routeName,
      mode: z.enum(['explore', 'practice']),
      step: pos,
      drill: drill.optional(),
      open: z.boolean(),
      detail: z.boolean().optional(),
      drills: z.record(routeName, z.object({ step: pos, kind: drill })).optional(),
      view: view
        .extend({
          x: z.number().min(-1e6).max(1e6),
          y: z.number().min(-1e6).max(1e6),
          zoom: z.number().min(0.065).max(100),
        })
        .optional(),
    })
    .optional(),
  study: z
    .object({
      key: routeName,
      drill: drill.optional(),
      mode: z.enum(['explore', 'tour', 'practice', 'canvas', 'exam', 'review', 'outline']),
      step: pos,
    })
    .optional(),
  coursePositions: z
    .record(routeName, z.array(z.object({ x: z.number().finite(), y: z.number().finite() })).max(100))
    .optional(),
  courseViews: z
    .record(
      routeName,
      z.object({
        x: z.number().finite(),
        y: z.number().finite(),
        zoom: z.number().min(minimumCanvasZoom).max(4),
      }),
    )
    .optional(),
  paper: z
    .object({
      name: routeName,
      index: pos,
      order: z.array(pos).min(1).max(100),
      answers: z.array(z.array(z.string().max(150)).max(5)).max(100),
      end: date,
      finished: date.optional(),
    })
    .optional(),
  recall: z
    .record(
      name,
      z.object({
        name: routeName,
        step: pos,
        due: date,
        at: date,
        streak: z.number().int().min(0).max(5),
        attempts: z.number().int().positive(),
      }),
    )
    .optional(),
  results: z
    .array(z.object({ name: routeName, score: pos, total: pos, at: date, exam: z.boolean() }))
    .max(100)
    .optional(),
  format: z.literal(1),
  sugarRounds: z.record(name, reconstruction).optional(),
  mapDrills: z.record(name, reconstruction).optional(),
  mapViews: z.record(routeName, view.extend({ step: pos.optional(), drawing: pos.optional() })).optional(),
  knowledge: name,
  version: name,
  tab: z.enum(['atlas', 'review']),
  path: name,
  lang: z.enum(['bi', 'en', 'zh']),
  layers: z.array(z.enum(['energy', 'carbon', 'redox', 'regulation'])).max(4),
  scope,
  scopes: z.record(name, scope).optional(),
  selected: z.record(name, name),
  views: z.record(name, view),
  reduced: z.boolean(),
  exam: z.iso.date(),
  examPlan: z.boolean(),
  focus: name.optional(),
  updated: date,
  events: z.array(
    z.object({
      id: name,
      session: name,
      knowledge: name,
      concept: name,
      path: name,
      question: name,
      field: name,
      category: z.enum(['计量', '名称', '酶', '方向', '调控', '碳追踪', '区室', '辅酶', '反应']),
      time: date,
      raw: z.string().max(500),
      normalized: z.string().max(1000),
      correct: z.boolean(),
      first: z.boolean(),
      hint: z.number().int().min(0).max(3),
      bank: z.boolean(),
      exposed: z.boolean(),
      corrected: z.boolean(),
      due: date,
      scope,
      independent: z.boolean(),
      serial: z.number().int().nonnegative(),
      alt: z.boolean(),
    }),
  ),
  rounds: z.array(
    z.object({
      id: name,
      path: name,
      mode,
      time: date,
      scope,
      independent: z.boolean(),
      first: z.number(),
      total: z.number(),
      assisted: z.number(),
    }),
  ),
})
const round = z.object({
  id: name,
  path: name,
  mode,
  scope,
  keys: z.array(name).min(1).max(200),
  current: name,
  singleTarget: z.enum(['enzyme', 'products']).optional(),
  started: date,
  endAt: date.optional(),
  handed: date.optional(),
  finished: date.optional(),
  independent: z.boolean().optional(),
  exposed: z.boolean(),
  cards: z.record(
    name,
    z.object({
      draft,
      tried: draft.optional(),
      wrong: z.array(name),
      success: z.boolean(),
      hint: z.number().int().min(0).max(3),
      usedBank: z.boolean(),
      attempts: z.number().int().nonnegative(),
      history: z.array(draft).max(20),
      spent: z.boolean().optional(),
    }),
  ),
})
const schema = record.extend({ session: round.optional(), parked: z.record(name, round) })
function assert(ok: unknown, message: string) {
  if (!ok) throw new Error(message)
}
function validKey(path: string, k: string) {
  const p = paths[path]
  if (!p) return false
  if (k === 'sum' || prompts[k]?.path === path) return true
  const [code, field] = k.split(':')
  const step = p.steps.find((t) => t.code === code)
  return (
    !!step &&
    (k === code ||
      (k === code + ':' + field &&
        (field === 'products' || fields({ path, mode: 'full' } as Session, code).includes(field))))
  )
}
function checkSession(s: Session) {
  const p = paths[s.path]
  const err = '练习内容已变化，请保留原文件，在原版本中复核。'
  assert(p && s.keys.includes(s.current) && new Set(s.keys).size === s.keys.length, err)
  for (const k of s.keys) {
    const [code, field] = k.split(':')
    assert(validKey(s.path, k), err)
    assert(
      k === 'sum'
        ? s.mode === 'full' || s.mode === 'review'
        : prompts[k]
          ? s.mode === 'drill' || s.mode === 'review'
          : field
            ? s.mode === 'review'
            : s.mode !== 'review' && s.mode !== 'drill',
      err,
    )
    assert(
      s.cards[k] && (k === 'sum' || prompts[k]?.path === s.path || p.steps.some((t) => t.code === code)),
      err,
    )
    assert(!field || ['products', 'direction', 'enzyme', 'entry', ...p.counts].includes(field), err)
    if (s.cards[k].success) {
      const result = verify(s, k, s.cards[k].draft)
      assert(!result.unready && !result.wrong.length, err)
    }
    assert(
      s.cards[k].wrong.every((f) => fields(s, k).includes(f)),
      err,
    )
  }
  assert(s.mode === 'single' || !s.singleTarget, err)
  assert(!s.finished || s.keys.every((k) => s.cards[k].success), err)
  assert(Object.keys(s.cards).length === s.keys.length, err)
  if (s.mode === 'full')
    assert(
      (s.path !== 'glycolysis' || s.scope === 'glucose') &&
        s.keys.length === p.steps.length + 1 &&
        s.keys.includes('sum') &&
        p.steps.every((t) => s.keys.includes(t.code)),
      err,
    )
}
// Only translate known old answers to the corresponding response for the
// lecture route. Do not teach the grader that the two mechanisms are synonyms.
// Preserve unanswered fields, wrong attempts and unrelated exam questions.
function upgradeLectureAnswer(version: string, name: string, index: number, answers: string[]) {
  const prior = /^katalyst v0\.(\d+)\./.exec(version)
  if (!prior || +prior[1] >= 18 || !sugars[name].steps[index]) return
  const step = sugars[name].steps[index]
  const amp = name === '嘌呤分解 · AMP'
  if (amp || name === '嘌呤分解 · GMP') {
    if (index === (amp ? 2 : 1)) {
      if (['pnp', '嘌呤核苷磷酸化酶'].includes(clean(answers[0]))) answers[0] = step.cat[0]
      const base = molecule(step.outputs[0])
      if ([base.zh, base.short, ...base.aliases].some((s) => clean(s) === clean(answers[1])))
        answers[1] = base.short + ' + ' + molecule(step.outputs[1]).short
      if (answers[2] === '⇌') answers[2] = '→'
      if (answers[4] === '磷酸解，生成核糖-1-磷酸') answers[4] = step.flow
    } else if (index === (amp ? 1 : 2)) {
      if (answers[4] === '水解脱氨') answers[4] = step.flow
    } else if (index >= 3) {
      if (['黄嘌呤氧化还原酶', 'xdh'].includes(clean(answers[0]))) answers[0] = step.cat[0]
      if (answers[4] === (amp && index === 3 ? '第一次氧化' : '第二个氧化位点')) answers[4] = step.flow
    }
    return
  }
  // Until v0.17 the last thymine step used CO₂. Other pathways still produce CO₂.
  if (index !== 2 || name !== '嘧啶分解 · 胸腺嘧啶') return
  const products = answers[1]
    .split(/([+＋、;])/)
    .map((part) =>
      ['co2', '二氧化碳', 'carbondioxide'].includes(clean(part))
        ? part.replace(/\S.*\S|\S/u, 'HCO₃⁻')
        : part,
    )
    .join('')
  if (products.length <= 150) answers[1] = products
  if (answers[4] === '水解并释放氨与 CO₂') answers[4] = sugars[name].steps[index].flow
}

export function migrate(raw: unknown): Memory {
  const parsed = schema.safeParse(raw)
  assert(parsed.success, '记录格式不完整，数据没有替换。')
  const m = parsed.data!
  if (m.study)
    assert(
      !m.session &&
        routes.some((r) => r.key === m.study?.key && (!r.full || r.full === m.path)) &&
        m.study.step < sugars[m.study.key].steps.length,
      '通路位置无效。',
    )
  const p = m.paper
  if (p) {
    const len = sugars[p.name].steps.length
    assert(
      !m.session &&
        p.index < p.order.length &&
        p.order.length === p.answers.length &&
        new Set(p.order).size === p.order.length &&
        p.order.every(
          (v, i) => v <= len && p.answers[i].length === (v === len ? totals[p.name].length : 5),
        ),
      '课件答卷无效。',
    )
    p.order.forEach((step, j) => upgradeLectureAnswer(m.version, p.name, step, p.answers[j]))
  }
  for (const [key, c] of Object.entries(m.recall ?? {}))
    assert(key === c.name + '#' + c.step && c.step <= sugars[c.name].steps.length, '课件复习记录无效。')
  function checkRound(key: string, r: z.infer<typeof reconstruction>) {
    const sugar = sugars[key]
    assert(
      sugar &&
        r.order.length > 0 &&
        r.index <= r.order.length &&
        r.answers.length === 5 &&
        Object.keys(r.drafts ?? {}).every((k) => r.order.slice(r.index + 1).includes(+k)) &&
        new Set(r.order).size === r.order.length &&
        r.order.every((i) => !!sugar.steps[i]) &&
        r.missed.every((i) => r.order.includes(i)),
      '通路重建记录无效。',
    )
    upgradeLectureAnswer(m.version, key, r.order[r.index], r.answers)
    for (const [i, draft] of Object.entries(r.drafts ?? {}))
      upgradeLectureAnswer(m.version, key, +i, draft.answers)
  }
  for (const [key, r] of Object.entries(m.sugarRounds ?? {})) checkRound(key, r)
  const dedicated = (key: string) => routes.some((r) => r.key === key)
  if (m.network) {
    const { key, step, mode, drill, open } = m.network
    for (const [name, cursor] of Object.entries(m.network.drills ?? {}))
      assert(
        dedicated(name) &&
          cursor.step < sugars[name].steps.length &&
          (cursor.kind !== 'gap' || sugars[name].steps.length >= 3),
        '总图专项位置无效。',
      )
    assert(
      dedicated(key) &&
        step < sugars[key].steps.length &&
        (!open || (!m.session && !m.paper)) &&
        (!drill || (mode === 'practice' && (drill !== 'gap' || sugars[key].steps.length >= 3))),
      '总图位置无效。',
    )
  }
  if (m.study?.drill)
    assert(
      m.study.mode === 'practice' &&
        dedicated(m.study.key) &&
        (m.study.drill !== 'gap' || sugars[m.study.key].steps.length >= 3),
      '地图练习位置无效。',
    )
  for (const [key, v] of Object.entries(m.mapViews ?? {}))
    assert(
      dedicated(key) &&
        (v.step ?? 0) < sugars[key].steps.length &&
        v.zoom >= 0.0125 &&
        v.zoom <= 3 &&
        Math.abs(v.x) < 1e6 &&
        Math.abs(v.y) < 1e6,
      '地图视野无效。',
    )
  for (const [id, r] of Object.entries(m.mapDrills ?? {})) {
    const [key, kind, index] = id.split('#')
    const parsed = drill.safeParse(kind),
      origin = Number(index)
    assert(
      dedicated(key) &&
        parsed.success &&
        Number.isInteger(origin) &&
        origin >= 0 &&
        origin < sugars[key].steps.length &&
        id === drillKey(key, parsed.data, origin),
      '地图练习编号无效。',
    )
    checkRound(key, r)
    const order = drillOrder(sugars[key].steps.length, parsed.data!, origin)
    assert(r.order.length === order.length && r.order.every((i) => order.includes(i)), '地图练习范围无效。')
  }
  if (!m.recall && m.version.endsWith('0.6.0')) {
    for (const [key, r] of Object.entries(m.sugarRounds ?? {})) {
      for (const step of r.missed)
        (m.recall ??= {})[key + '#' + step] = {
          name: key,
          step,
          at: m.updated,
          due: m.updated,
          streak: 0,
          attempts: 1,
        }
    }
  }
  // Version 2 only extends the catalog. All prior reaction and concept identifiers are unchanged.
  assert(
    m.knowledge === data.version || m.knowledge === '2026.12.28.1',
    '知识版本不兼容。请保留备份，在原版本中复核。',
  )
  assert(paths[m.path] && (!m.session || m.session.path === m.path), '记录中的通路无效。')
  assert(
    new Set(m.events.map((e) => e.id)).size === m.events.length &&
      new Set(m.rounds.map((r) => r.id)).size === m.rounds.length,
    '备份中有重复记录。',
  )
  assert(
    !m.focus ||
      paths[m.path].steps.some((t) => t.inputs.includes(m.focus!) || t.outputs.includes(m.focus!)),
    '无法识别该代谢物。',
  )
  assert(
    m.rounds.every((r) => paths[r.path] && r.total > 0 && r.first <= r.total && r.assisted <= r.total),
    '练习汇总不完整。',
  )
  assert(
    Object.keys({ ...m.views, ...m.scopes }).every((k) => paths[k]),
    '记录中的地图不存在。',
  )
  if (m.session) {
    checkSession(m.session)
    if (m.session.finished)
      assert(
        m.rounds.some((r) => r.id === m.session!.id && r.path === m.session!.path),
        '已完成的练习缺少汇总。',
      )
  }
  for (const [path, s] of Object.entries(m.parked)) {
    assert(
      !s.finished && (s.path === path || (s.mode === 'review' && path === 'review@' + s.id)),
      '续练位置异常。',
    )
    checkSession(s)
  }
  for (const [path, key] of Object.entries(m.selected))
    assert(
      (paths[path] && key === 'reset') || (steps[key] && paths[path]?.steps.some((s) => s.code === key)),
      '选择位置已变化。',
    )
  for (const e of m.events)
    assert(
      validKey(e.path, e.question) &&
        (fields({ path: e.path, mode: 'full' } as Session, e.question).includes(e.field) ||
          (e.field === 'products' && steps[e.question])),
      '记录包含本版本无法识别的知识点，请用更新版本复核。',
    )
  return {
    ...m,
    selected: { ...defaults().selected, ...m.selected },
    version: program,
    knowledge: data.version,
  }
}
// A checksum catches accidental truncation and changes. It is not an authentication token.
function checksum(payload: unknown) {
  let value = 0x811c9dc5
  for (const c of new TextEncoder().encode(JSON.stringify(payload))) value = Math.imul(value ^ c, 16777619)
  return (value >>> 0).toString(16)
}
export function backup(m: Memory) {
  return JSON.stringify({
    type: 'katalyst-backup',
    schema: 1,
    created: new Date().toISOString(),
    checksum: checksum(m),
    payload: m,
  })
}
export function readBackup(text: string) {
  assert(text.length < 50_000_000, '文件过大，请选择导出的学习记录。')
  const obj = JSON.parse(text)
  assert(
    obj &&
      obj.type === 'katalyst-backup' &&
      obj.schema === 1 &&
      obj.payload &&
      obj.checksum === checksum(obj.payload),
    '文件受损或格式不符，学习记录没有替换。',
  )
  return migrate(obj.payload)
}

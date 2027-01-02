import type { SugarStep } from '../../data/sugars'

// Coordinates are authored in reaction spans. A pool is an occurrence at a
// particular location, not a global metabolite id: a shuttle needs both sides.
export type Point = [number, number]
type Ports = Point | Point[]
export type Tone = 'jade' | 'blue' | 'violet' | 'amber' | 'rose'
export const dx = 330,
  dy = 166
export const poolWidth = 186,
  poolHeight = 60,
  gateSize = 40
export type Pool = {
  at: Point
  id: string
  count: number
  madeBy: number[]
  usedBy: number[]
  anchor: boolean
  // A second physical portion of the same answer. Never a new grading slot.
  copyOf?: number
  hint?: string
  width?: number
}
export type Gate = {
  at: Point
  caption?: { at: Point; width: number; height: number }
  action?: string
  brief?: string
  inputs: number[]
  outputs: number[]
}
export type Zone = { title: string; tone: Tone; start: Point; end: Point }
export type Line = {
  // Direct wires belong to one step. Auxiliary connections never add a question.
  step: number
  port: number
  kind: 'material' | 'carrier' | 'signal' | 'context'
  points: Point[]
  exchange?: boolean
  reading?: 'forward' | 'both'
}
export type Blueprint = {
  name: string
  steps: SugarStep[]
  story: string
  pools: Pool[]
  gates: Gate[]
  repeats: { at: Point; step: number }[]
  summaries: { at: Point; width: number; heading: string; balance: string; result: string }[]
  drawing?: number
  traceCarbon: boolean
  continuations: { at: Point; title: string; via: string }[]
  lines: Line[]
  zones: Zone[]
  chapters: { start: number; title: string }[]
}
export type Design = (b: Builder) => void
export type Catalog = Record<string, Design>
type Context = { name: string; steps: SugarStep[]; layout: Blueprint }
export const pointKey = ([x, y]: Point) => Math.round(x * 10000) + ',' + Math.round(y * 10000)
const asPorts = (p: Ports): Point[] => (typeof p[0] === 'number' ? [p as Point] : (p as Point[]))
const directions: Record<string, Point> = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }

// Step numbers in the designs are the printed, one-based lesson numbers.
// The resulting pool memberships, gates and storage keys are all zero-based.
export class Builder {
  constructor(
    private ctx: Context,
    private offset = 0,
    private x = 0,
    private y = 0,
    private sx = 1,
    private sy = 1,
  ) {}
  private absolute = ([x, y]: Point): Point => [this.x + x * this.sx, this.y + y * this.sy]
  private get map() {
    return this.ctx.layout
  }
  private check(valid: unknown, message: string): asserts valid {
    if (!valid) throw Error(this.ctx.name + ' · ' + message)
  }
  group(first: number, x: number, y: number, sx = 1, sy = 1) {
    const [left, top] = this.absolute([x, y])
    return new Builder(this.ctx, this.offset + first - 1, left, top, this.sx * sx, this.sy * sy)
  }
  story(text: string) {
    this.map.story = text
  }
  chapter(n: number, title: string) {
    this.map.chapters.push({ start: this.offset + n - 1, title })
  }
  zone(title: string, tone: Tone, from: Point, to: Point) {
    const [x, y] = this.absolute(from),
      [a, b] = this.absolute(to)
    this.map.zones.push({
      title,
      tone,
      start: [Math.min(x, a), Math.min(y, b)],
      end: [Math.max(x, a), Math.max(y, b)],
    })
  }
  private lookup(p: Point) {
    return this.map.pools.findIndex((pool) => pointKey(pool.at) === pointKey(p))
  }
  private pool(p: Point, id: string, step: number, source: boolean, count: number) {
    let i = this.lookup(p)
    if (i < 0) {
      i = this.map.pools.push({ at: p, id, count, madeBy: [], usedBy: [], anchor: false }) - 1
    }
    const pool = this.map.pools[i]
    this.check(
      id === pool.id,
      '第 ' + (step + 1) + ' 步 ' + pointKey(p) + ' 的 ' + pool.id + ' 与 ' + id + ' 不能共用节点',
    )
    pool.count = Math.max(pool.count, count)
    const links = source ? pool.usedBy : pool.madeBy
    if (!links.includes(step)) links.push(step)
    return i
  }
  // A short reading aid in an empty region. Reserve space before laying out enzyme labels.
  summary(at: Point, width: number, heading: string, balance: string, result: string) {
    this.map.summaries.push({ at: this.absolute(at), width, heading, balance, result })
  }
  reframe() {
    this.map.drawing = 18
  }
  carbon() {
    this.reframe()
    this.map.traceCarbon = true
  }
  hint(point: Point, hint: string, count = 1, width?: number) {
    const pool = this.map.pools[this.lookup(this.absolute(point))]
    this.check(pool, '缺少标注物质 ' + point)
    pool.hint = hint
    if (width) pool.width = width
    pool.count = Math.max(count, pool.count)
  }
  // Show where two equal portions go. The repeated wire and badge are drawn
  // from the original substrate. The product resolves to the same answer.
  repeat(n: number, at: Point, target: Point) {
    const step = this.offset + n - 1
    const gate = this.map.gates[step]
    this.check(
      gate && gate.inputs.length === 1 && gate.outputs.length === 1 && this.ctx.steps[step].runs > 1,
      '不能拆分这一步 ' + n,
    )
    const pivot = this.absolute(at)
    const end = this.absolute(target)
    this.check(this.lookup(end) === -1, '重复标注位置已占用 ' + target)
    const copyOf = gate.outputs[0]
    const i = this.pool(end, this.map.pools[copyOf].id, step, false, 1)
    this.map.pools[i].copyOf = copyOf
    this.map.repeats.push({ at: pivot, step })
    this.map.lines.push(
      { step, port: -1, kind: 'material', points: [this.map.pools[gate.inputs[0]].at, pivot] },
      { step, port: 1, kind: 'material', points: [pivot, end] },
    )
  }
  // The two incoming and outgoing arms of a carbon exchange meet at one
  // enzyme. Curve each arm to the middle of the corresponding molecule.
  exchange(n: number) {
    for (const line of this.map.lines) {
      if (line.step === this.offset + n - 1) line.exchange = true
    }
  }
  caption(
    n: number,
    at: Point,
    width: number,
    {
      action,
      brief,
      height = 46,
    }: {
      action?: string
      brief?: string
      height?: number
    } = {},
  ) {
    const gate = this.map.gates[this.offset + n - 1]
    this.check(gate, '缺少待标注的反应 ' + n)
    gate.caption = { at: this.absolute(at), width, height }
    gate.action = action
    gate.brief = brief
  }
  // Reading extensions can join a pool from another route or show a
  // destination. They never enter the question order or the saved canvas.
  private extension(
    pool: Point,
    extra: Point,
    title: string,
    via: string,
    direction: 'in' | 'out' | 'both',
    bends: Point[],
  ) {
    const source = this.absolute(pool)
    const at = this.absolute(extra)
    this.check(this.lookup(source) >= 0, '延伸支路没有接入物质 ' + pool)
    this.check(this.lookup(at) < 0, '延伸支路占用题位 ' + extra)
    this.map.continuations.push({ at, title, via })
    const viaPoints = bends.map(this.absolute)
    this.map.lines.push({
      step: -1,
      port: 0,
      kind: 'context',
      reading: direction === 'both' ? 'both' : 'forward',
      points: direction === 'in' ? [at, ...viaPoints, source] : [source, ...viaPoints, at],
    })
  }
  continuation(from: Point, to: Point, title: string, via: string, reversible = false, ...bend: Point[]) {
    this.extension(from, to, title, via, reversible ? 'both' : 'out', bend)
  }
  inlet(from: Point, to: Point, title: string, via: string, ...bend: Point[]) {
    this.extension(to, from, title, via, 'in', bend)
  }
  anchor(point: Point) {
    const pool = this.map.pools[this.lookup(this.absolute(point))]
    this.check(pool, '循环锚点缺失 ' + point)
    pool.anchor = true
  }
  r(n: number, from: Ports, to: Ports, pivot?: Point) {
    const i = this.offset + n - 1,
      s = this.ctx.steps[i]
    this.check(s && !this.map.gates[i], '步骤重复或不存在 ' + (i + 1))
    const a = asPorts(from),
      b = asPorts(to)
    const gate = pivot ?? ([(a[0][0] + b[0][0]) / 2, (a[0][1] + b[0][1]) / 2] as Point)
    const at = this.absolute(gate)
    const side = (points: Point[], ids: string[], input: boolean) => {
      if (points.length === 1 && ids.every((id) => id === ids[0])) points = ids.map(() => points[0])
      this.check(points.length === ids.length, '第 ' + (i + 1) + ' 步端口数不符 ' + ids)
      return points.map((point, k) => {
        const spot = this.absolute(point)
        const shared = points.filter((p) => pointKey(p) === pointKey(point)).length
        if (points.findIndex((p) => pointKey(p) === pointKey(point)) === k)
          this.map.lines.push({
            step: i,
            port: (input ? -1 : 1) * (k + 1),
            kind: 'material',
            points: input ? [spot, at] : [at, spot],
          })
        return this.pool(spot, ids[k], i, input, shared)
      })
    }
    this.map.gates[i] = { at, inputs: side(a, s.inputs, true), outputs: side(b, s.outputs, false) }
  }
  // A traced run is allowed only where successive molecules actually match.
  run(first: number, start: Point, path: string) {
    let p = start
    for (const [j, dir] of Array.from(path).entries()) {
      const [x, y] = directions[dir]
      const q: Point = [p[0] + x, p[1] + y]
      this.r(first + j, p, q)
      p = q
    }
    return p
  }
  // Negative ports enter a reaction, positive ports leave it, in equation order.
  bend(n: number, port: number, ...via: Point[]) {
    const wire = this.map.lines.find(
      (l) => l.step === this.offset + n - 1 && l.port === port && l.kind === 'material',
    )
    this.check(wire, '找不到端口 ' + n + ' / ' + port)
    wire.points.splice(1, 0, ...via.map(this.absolute))
  }
  connect(kind: Exclude<Line['kind'], 'material'>, a: Point | number, b: Point | number, ...via: Point[]) {
    const endpoint = (v: Point | number): Point => {
      if (typeof v === 'number') {
        const gate = this.map.gates[this.offset + v - 1]
        this.check(gate, '缺少连接反应 ' + v)
        return gate.at
      }
      const p = this.absolute(v)
      this.check(this.lookup(p) >= 0, '缺少连接节点 ' + v)
      return p
    }
    this.map.lines.push({
      step: -1,
      port: 0,
      kind,
      points: [endpoint(a), ...via.map(this.absolute), endpoint(b)],
    })
  }
}
export function drawPlan(name: string, steps: SugarStep[], design: Design) {
  const layout: Blueprint = {
    name,
    steps,
    story: '',
    pools: [],
    gates: [],
    repeats: [],
    summaries: [],
    traceCarbon: false,
    continuations: [],
    lines: [],
    zones: [],
    chapters: [],
  }
  design(new Builder({ layout, name, steps }))
  for (let i = 0; i < steps.length; i++)
    if (!layout.gates[i]) throw Error(name + ' 缺少第 ' + (i + 1) + ' 步')
  if (!layout.story) throw Error(name + ' 缺少读图说明')
  layout.chapters.sort((a, b) => a.start - b.start)
  if (!layout.chapters.length) layout.chapters.push({ start: 0, title: name })
  if (
    layout.chapters[0].start !== 0 ||
    layout.chapters.some((s, i) => s.start >= steps.length || s.start === layout.chapters[i - 1]?.start)
  )
    throw Error(name + ' 分段错误')
  return layout
}

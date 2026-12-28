import { data, paths, program, prompts, steps, stepFor } from './catalog'
import { concept, fields, verify } from './grading'
import type { Memory, Session, StudyEvent, CardState, Mode, Scope, Draft } from './types'

export function uid() {
  if (typeof globalThis.crypto?.randomUUID === 'function') return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('-')
}
export function defaults(): Memory {
  return {
    format: 1,
    knowledge: data.version,
    version: program,
    tab: 'atlas',
    path: 'glycolysis',
    lang: 'bi',
    layers: ['carbon', 'energy', 'redox', 'regulation'],
    scope: 'glucose',
    selected: Object.fromEntries(
      data.pathways.map((p) => [p.id, p.steps[p.id === 'glycolysis' ? 2 : 0].code]),
    ),
    views: {},
    reduced: false,
    events: [],
    rounds: [],
    parked: {},
    exam: '2027-01-07',
    examPlan: true,
    updated: Date.now(),
  }
}
export const emptyCard = (): CardState => ({
  draft: {},
  wrong: [],
  attempts: 0,
  success: false,
  hint: 0,
  usedBank: false,
  history: [],
})
export function start(
  path: string,
  mode: Mode,
  active: string,
  scope: Scope = path === 'glycolysis' ? 'glucose' : 'unit',
  timed = false,
  custom?: string[],
  now = Date.now(),
): Session {
  const p = paths[path]
  const codes = p.steps.map((x) => x.code)
  const gapStart = Math.max(0, Math.min(codes.length - 3, codes.indexOf(active)))
  const keys =
    custom ??
    (mode === 'single'
      ? [active]
      : mode === 'gap'
        ? codes.slice(gapStart, gapStart + 3)
        : mode === 'drill'
          ? data.questions.filter((q) => q.path === path).map((q) => q.id)
          : [...codes, 'sum'])
  const length = Math.max(2, Math.ceil(keys.length * 0.85))
  return {
    id: uid(),
    path,
    mode,
    scope: mode === 'full' && path === 'glycolysis' ? 'glucose' : scope,
    keys,
    current: custom ? keys[0] : keys.includes(active) ? active : keys[0],
    cards: Object.fromEntries(keys.map((k) => [k, emptyCard()])),
    started: now,
    ...(timed ? { endAt: now + length * 60000 } : {}),
    exposed: false,
  }
}
export const examActive = (s: Session) => !!s.endAt && !s.handed
export function updateDraft(c: CardState, changes: Draft) {
  c.history = [...c.history.slice(-19), c.draft]
  c.draft = { ...c.draft, ...changes }
}
export function undo(c: CardState) {
  c.draft = c.history.pop() ?? c.draft
}
export function dateKey(time: number) {
  const d = new Date(time)
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export function nextDay(time: number, days = 1) {
  const d = new Date(time)
  d.setDate(d.getDate() + days)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
export function examDays(date: string, now = Date.now()) {
  const toUTC = (d: string) => Date.parse(d + 'T00:00:00Z')
  return Math.round((toUTC(date) - toUTC(dateKey(now))) / 86400000)
}
export function successful(c: CardState) {
  return c.success && c.attempts === 1 && !c.usedBank && !c.hint
}
export function summarize(s: Session, now: number) {
  const cards = s.keys.map((k) => s.cards[k])
  const first = cards.filter((c) => c.attempts === 1 && c.success).length
  const assisted = cards.filter((c) => c.hint || c.usedBank).length
  const independent = s.mode === 'full' && cards.every(successful) && !s.exposed
  return {
    id: s.id,
    mode: s.mode,
    path: s.path,
    time: now,
    scope: s.scope,
    independent,
    first,
    total: cards.length,
    assisted,
  }
}

export function submit(m: Memory, key: string, now = Date.now(), handIn = false) {
  const s = m.session!
  const c = s.cards[key]
  if (!c || c.success || s.finished || (examActive(s) && !handIn)) return
  const { marks, unready, wrong } = verify(s, key, c.draft)
  if (unready && !handIn) return unready
  c.attempts++
  c.success = !wrong.length
  c.tried = { ...c.draft }
  c.wrong = wrong
  const priorHint = c.hint
  if (!handIn && wrong.includes('enzyme') && stepFor(key)?.code === 'G03') c.hint = Math.max(c.hint, 1)
  const serial = (m.events.at(-1)?.serial ?? 0) + 1
  const latest = new Map(m.events.map((e) => [e.concept, e]))
  for (const [field, mark] of Object.entries(marks)) {
    const id = concept(s, key, field)
    const prev = latest.get(id)
    const previousAnswer = m.events.findLast(
      (e) => e.session === s.id && e.question === key && e.field === field,
    )
    if (previousAnswer?.correct && mark.correct && previousAnswer.raw === c.draft[field]) continue
    const hint = mark.correct ? priorHint : c.hint
    const independent = mark.correct && !previousAnswer && !hint && !c.usedBank && !s.exposed
    const due = independent
      ? nextDay(now, prev?.independent ? 3 : 1)
      : (s.mode === 'review' || (s.exposed && !previousAnswer && !hint && !c.usedBank)) && mark.correct
        ? nextDay(now)
        : now
    m.events.push({
      id: uid(),
      session: s.id,
      knowledge: data.version,
      path: s.path,
      question: key,
      field,
      concept: id,
      category: mark.category,
      time: now,
      raw: c.draft[field] ?? '',
      normalized: mark.normalized,
      first: !previousAnswer,
      correct: mark.correct,
      hint,
      bank: c.usedBank,
      exposed: s.exposed,
      corrected: !!previousAnswer && !previousAnswer.correct && mark.correct,
      due,
      scope: s.scope,
      independent,
      serial,
      alt: s.mode === 'review',
    })
  }
  if (!handIn) finishIfReady(m, now)
}
function finishIfReady(m: Memory, now: number) {
  const s = m.session!
  if (s.keys.every((k) => s.cards[k].success) && !s.finished) {
    const round = summarize(s, now)
    m.rounds.push(round)
    s.finished = now
    s.independent = round.independent
  }
}
export function handIn(m: Memory, now = Date.now()) {
  const s = m.session!
  if (!examActive(s)) return
  for (const key of s.keys) submit(m, key, now, true)
  s.handed = now
  s.current = s.keys.find((k) => !s.cards[k].success) ?? s.current
  finishIfReady(m, now)
}
export function nextKey(s: Session) {
  const i = s.keys.indexOf(s.current)
  const ordered = [...s.keys.slice(i + 1), ...s.keys.slice(0, i)]
  return (
    ordered.find((k) => !s.cards[k].success && (!examActive(s) || !s.cards[k].spent)) ??
    ordered[0] ??
    s.current
  )
}
export function point(m: Memory, key: string) {
  const s = m.session!
  if (!s.keys.includes(key)) return
  s.current = key
  if (key !== 'sum') m.selected[s.path] = stepFor(key).code
}
export function switchPath(m: Memory, id: string) {
  delete m.study
  m.scopes = { ...m.scopes, [m.path]: m.scope }
  m.path = id
  m.scope = m.scopes[id] ?? (id === 'glycolysis' ? 'glucose' : 'unit')
}
export function enter(m: Memory, s: Session) {
  m.tab = 'atlas'
  switchPath(m, s.path)
  m.session = s
  delete m.focus
  point(m, s.current)
}
export function park(m: Memory, expose = false) {
  if (m.session && !m.session.finished) {
    if (expose) m.session.exposed = true
    const key = m.session.mode === 'review' ? 'review@' + m.session.id : m.session.path
    m.parked[key] = m.session
  }
  delete m.session
}
export function pending(m: Memory, path: string) {
  return m.parked[path] ?? Object.values(m.parked).findLast((s) => s.path === path)
}
export function resume(m: Memory, path: string, id?: string) {
  const target = id ?? pending(m, path)?.id
  const pair = Object.entries(m.parked).find(([, s]) => s.path === path && s.id === target)
  if (pair) {
    delete m.parked[pair[0]]
    enter(m, pair[1])
  }
}

export function independentEnzymes(m: Memory, path: string) {
  return new Set(
    m.events.filter((e) => e.independent && e.path === path && e.field === 'enzyme').map((e) => e.concept),
  )
}
export function latestEvents(m: Memory) {
  return [...new Map(m.events.map((e) => [e.concept, e])).values()]
}
export function reviewKey(e: StudyEvent) {
  if (e.question === 'sum' || prompts[e.question]) return e.question
  return stepFor(e.question).code + ':' + e.field
}
export function dueEvents(m: Memory, now = Date.now()) {
  const finalDay = m.examPlan && examDays(m.exam, now) === 1
  return latestEvents(m)
    .filter((e) => {
      if (
        !paths[e.path] ||
        (!prompts[e.question] && e.question !== 'sum' && !steps[e.question.split(':')[0]])
      )
        return false
      if (finalDay && dateKey(e.time) < dateKey(now)) return true
      if (e.due > now) return false
      const s = [m.session, ...Object.values(m.parked)].find((ss) => ss?.id === e.session)
      if (!s || s.finished) return true
      if (!s.cards[e.question]?.success) return false
      const other = new Set(
        m.events
          .filter(
            (other) => other.session === s.id && other.serial > e.serial && other.question !== e.question,
          )
          .map((x) => x.question),
      )
      return other.size >= 2 || s.keys.filter((k) => !s.cards[k].success).length === 0
    })
    .sort((a, b) => Number(a.independent) - Number(b.independent) || a.due - b.due)
}
export function reviewSession(m: Memory, ev: StudyEvent[]) {
  const e = ev[0]
  const keys = [
    ...new Set(ev.filter((item) => item.path === e.path && item.scope === e.scope).map(reviewKey)),
  ]
  return start(e.path, 'review', m.selected[e.path], e.scope, false, keys)
}
export function canReveal(s: Session | undefined, code: string) {
  if (!s) return true
  if (s.mode === 'drill' || s.mode === 'review') return false
  return !s.keys.includes(code) || s.cards[code]?.success
}
export function firstError(m: Memory, s: Session, key: string) {
  return m.events.find((e) => e.session === s.id && e.question === key && !e.correct)
}
export function filled(s: Session, k: string) {
  return fields(s, k).every((f) => s.cards[k].draft[f]?.trim())
}

import { ChoiceRack, ChoiceToggle } from './ChoiceRack'
import type { ChoiceBoard } from './useChoiceBoard'
import type { ChoiceField } from '../domain/choiceBank'
import { Stage3D } from './Stage3D'
import { prefix } from '../data/detail'
import { ReactionScene } from './ReactionScene'
import { advanced } from '../data/advanced'
import { InnerMembrane } from './InnerMembrane'
import { FreeMap } from './FreeMap'
import { paper } from '../domain/courseStudy'
import {
  startRound as start,
  chooseQuestion,
  nextQuestion,
  recordRound,
  gradeRound,
  testField,
  wasChecked,
  withAnswer,
  drillOrder,
} from '../domain/rebuild'
import { useLayoutEffect, useRef, useState } from 'react'
import { CarbonScene } from './CarbonScene'
import { useApp } from '../ui/context'
import { membraneNames, totals, matches, molecule, type Sugar } from '../data/sugars'
import type { MapDrill, SugarRound } from '../domain/types'
type Mode = 'tour' | 'map' | 'practice'
export type MapPractice = {
  board: ChoiceBoard
  round: SugarRound
  kind?: MapDrill
  origin: number
  inputs: string
  jump: (i: number) => void
  setKind: (kind?: MapDrill, step?: number) => void
}
export function PracticeMode({
  kind,
  length,
  setKind,
}: {
  kind?: MapDrill
  length: number
  setKind: MapPractice['setKind']
}) {
  return (
    <select
      className="map-mode"
      aria-label="遮挡方式"
      value={kind ?? 'full'}
      onChange={(e) => setKind(e.target.value === 'full' ? undefined : (e.target.value as MapDrill))}
    >
      <option value="full">完整重建</option>
      <option value="pair">酶和产物</option>
      {length >= 3 && <option value="gap">局部缺口 · 三步</option>}
      <option value="enzyme">只遮酶或过程</option>
      <option value="products">只遮产物</option>
    </select>
  )
}
// A learner may have panned to another part of the route or zoomed out to
// the poster. On a failed check, bring missing feedback into view once.
function feedbackOffscreen(panel: HTMLElement) {
  const surface = panel.closest('.route-explore,.network-stage')?.querySelector('.fixed-map,.network-map')
  if (!surface) return false
  const view = surface.getBoundingClientRect()
  const marks = surface.querySelectorAll(
    '.active-step[data-mark="wrong"] .gate-caption, .destination[data-mark="wrong"]',
  )
  return (
    !marks.length ||
    Array.from(marks).some((el) => {
      const box = el.getBoundingClientRect()
      const x = box.left + box.width / 2,
        y = box.top + box.height / 2
      return box.height < 16 || x < view.left || x > view.right || y < view.top || y > view.bottom
    })
  )
}
const quantities = [...new Set(Object.values(totals).flatMap((items) => items.map(([, n]) => n)))].sort(
  (a, b) => a - b,
)
const formula = (ids: string[], long = false) =>
  ids.map((id) => (long ? molecule(id).zh : molecule(id).short)).join(' + ')
export function SugarLab({
  embedded = false,
  mapPractice,
  name,
  pages,
  sugar,
  mode,
  switchMode,
  back,
}: {
  embedded?: boolean
  mapPractice?: MapPractice
  name: string
  pages: string
  sugar: Sugar
  mode: Mode
  switchMode: (m: Mode) => void
  back: () => void
}) {
  const [minutes, time] = useState(sugar.steps.length > 35 ? 45 : 10)
  const [canvas, toggleCanvas] = useState(false)
  const { m, revise, saving, show, play } = useApp()
  const { steps, net } = sugar
  const [local, setLocal] = useState(0)
  const { study } = useApp()
  const i = embedded ? (m.study?.step ?? 0) : local
  function move(next: number) {
    if (embedded) study(name, 'tour', next)
    else setLocal(next)
  }
  const [bank, showBank] = useState(false)
  const [hidden, hide] = useState(false)
  const [answer, choose] = useState('')

  const [reset, confirm] = useState(false)
  const anchor = useRef<HTMLDivElement>(null)
  const all = steps.map((_, j) => j)
  const kind = mapPractice?.kind
  const initialOrder = kind && kind !== 'pair' ? drillOrder(steps.length, kind, mapPractice!.origin) : all
  const round = mapPractice?.round ?? m.sugarRounds?.[name] ?? start(all)
  const { order, index, answers, checked, hint, missed } = round
  const n = mode === 'practice' ? order[index] : i
  const s = steps[n]
  const questions = totals[name]
  const netOK = round.submitted && questions.every(([, v], k) => round.ledger[k] === String(v))

  const done = mode === 'practice' && index === order.length
  useLayoutEffect(() => {
    const body = anchor.current?.closest('.route-scroll,.modal-body,.route-info')
    if (body) body.scrollTop = 0
    if (anchor.current) anchor.current.scrollTop = 0
    confirm(false)
    showBank(false)
    choose('')
  }, [mode, n, kind])
  function save(patch: Partial<Omit<SugarRound, 'order'>> | SugarRound, score?: boolean) {
    revise((d) => {
      if (score !== undefined) gradeRound(d, name, done ? steps.length : n, score, kind)
      const next = 'order' in patch ? patch : { ...round, ...patch }
      recordRound(d, name, next, kind, mapPractice?.origin)
    })
  }
  function selectQuestion(target: number) {
    if (mapPractice) mapPractice.jump(target)
    else save(chooseQuestion(round, target))
  }
  function advance() {
    save(nextQuestion(round))
  }
  function setAmount(k: number, value: string) {
    const ledger = questions.map((_, j) => (j === k ? value : (round.ledger[j] ?? '')))
    save({ ledger, submitted: false })
  }
  function change(k: number, v: string) {
    const a = [...answers]
    a[k] = v
    const next = withAnswer(round, k, a, kind)
    if (k === 1) delete next.placedProducts
    save(next)
  }
  const correct = s ? [...matches(s, answers, round.placedProducts), answers[4] === s.flow] : []
  const swapped = s && round.placedProducts && !correct[1] && matches(s, answers)[1]
  const right = correct.every((ok, k) => ok || !testField(kind, k))
  const passed = checked && right
  const locateFeedback = useRef(false)
  useLayoutEffect(() => {
    if (!locateFeedback.current) return
    locateFeedback.current = false
    if (anchor.current && mapPractice && checked && !right && feedbackOffscreen(anchor.current))
      mapPractice.jump(n)
  }, [checked, right, mapPractice, n])
  const board = mapPractice?.board
  const dragMode = board?.enabled
  const fieldKey = (k: number): ChoiceField | undefined =>
    k === 0 ? 'enzyme' : k === 1 ? 'product' : k === 4 ? 'flow' : undefined
  const fields = [
    s?.cat[0] === '血液运输'
      ? '运输方式'
      : advanced[name] || name.startsWith(prefix)
        ? '酶、介导物或过程'
        : name === '脂质消化与吸收'
          ? '酶或介导物'
          : '催化酶',
    advanced[name] || name.startsWith(prefix)
      ? '图中下一站（多项用 + 分隔）'
      : membraneNames.includes(name)
        ? '电子或能量的下一站'
        : '主产物（脱羧时含 CO₂）',
    '反应方向',
    '本路线执行次数',
    '辅因子或关键变化',
  ]
  const revealRound = () => {
    if (mode === 'practice' && !done)
      save({ assisted: true, missed: [...new Set([...missed, ...order.slice(index)])] })
  }
  const missedHere = () => (missed.includes(n) ? missed : [...missed, n])
  const choices = [
    ...new Set([
      ...steps.map((t) => t.flow),
      'ATP → ADP',
      'NADH + H⁺ → NAD⁺',
      '消耗 H₂O',
      '无净辅因子变化',
    ]),
  ].sort()
  const diagram = !mapPractice && embedded && mode === 'practice' && !done
  return (
    <div className={diagram ? 'rebuild-split' : 'lab-shell'}>
      {diagram && (
        <div className="rebuild-graph">
          <FreeMap
            name={name}
            focus={n}
            pending={order.slice(index + (passed ? 1 : 0))}
            visit={selectQuestion}
          />
          <small>点按待填写的步骤可跳题，已填内容自动保存。</small>
        </div>
      )}
      <div
        className="sugar-lab"
        data-drag={dragMode || undefined}
        data-pair={(kind === 'pair' && !done) || undefined}
        ref={anchor}
      >
        {!embedded && (
          <>
            <div className="course-tools">
              <button
                onClick={() => {
                  revealRound()
                  back()
                }}
              >
                返回概览
              </button>
              <small>
                课件 {pages} 页 · 含补充说明 · {saving}
              </small>
            </div>
            <h3>{name}</h3>
            {name.startsWith(prefix) && <small>按图示追踪主要变化 · 转运和并行支路分别计步</small>}
            <div className="course-tools lab-tools">
              <button
                onClick={() => {
                  if (mode === 'practice') revealRound()
                  switchMode('map')
                  toggleCanvas(true)
                }}
              >
                自由画布
              </button>
              <select aria-label="考试时长" value={minutes} onChange={(e) => time(Number(e.target.value))}>
                {[1, 5, 10, 15, 30, 45, 60, 90].map((v) => (
                  <option value={v} key={v}>
                    {v} 分钟
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  play(false)
                  show(null)
                  revise((d) => {
                    d.paper = paper(name, [...all, steps.length], Date.now() + minutes * 60000)
                  })
                }}
              >
                限时考试
              </button>
            </div>
            <div className="chapters sugar-tabs">
              {(['map', 'tour', 'practice'] as const).map((x, k) => (
                <button
                  key={x}
                  aria-pressed={mode === x}
                  onClick={() => {
                    if (x !== 'practice') revealRound()
                    toggleCanvas(false)
                    switchMode(x)
                  }}
                >
                  {['逐步地图', '分子之旅', '完整重建'][k]}
                </button>
              ))}
            </div>
          </>
        )}
        {mode === 'map' && canvas ? (
          <FreeMap
            name={name}
            visit={(k) => {
              move(k)
              switchMode('tour')
            }}
          />
        ) : mode === 'map' ? (
          <>
            <p>{net}</p>
            {steps.map((t, k) => (
              <button
                key={k}
                className="sugar-line"
                onClick={() => {
                  move(k)
                  switchMode('tour')
                }}
              >
                <small>
                  {k + 1} · {t.place} · ×{t.runs}
                </small>
                <b>
                  {formula(t.inputs)} {t.rev ? '⇌' : '→'} {formula(t.outputs)}
                </b>
                <span>
                  {t.cat[0]} · {t.flow}
                </span>
              </button>
            ))}
          </>
        ) : done && kind && mapPractice ? (
          <div role="status">
            <h3>{kind === 'pair' ? '酶和产物练习完成' : '本组已完成'}</h3>
            <p>
              {order.length} 步中有 {order.length - missed.length} 步首次无提示答对。完整重建的草稿已保留。
            </p>
            {Math.max(...order) + 1 < steps.length && (
              <button className="primary" onClick={() => mapPractice.setKind(kind, Math.max(...order) + 1)}>
                继续下一组
              </button>
            )}
            <button className="ghost" onClick={() => save(start(initialOrder))}>
              再练一次
            </button>
            <button className="ghost" onClick={() => mapPractice.setKind()}>
              返回完整重建
            </button>
          </div>
        ) : done && !netOK ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              save(
                { submitted: true },
                !round.submitted && questions.every(([, v], k) => round.ledger[k] === String(v)),
              )
            }}
          >
            <div className="answer-head">
              <h3>收支核对</h3>
              {board && <ChoiceToggle board={board} />}
            </div>
            <small>按题目所示口径填写数量，消耗也填正数。</small>
            {questions.map(([label, v], k) => (
              <div key={label} className="amount-question">
                <label>
                  <span>
                    {label}
                    {round.submitted && (round.ledger[k] === String(v) ? ' ✓' : ' · 再想想')}
                  </span>
                  <input
                    inputMode="numeric"
                    maxLength={4}
                    value={round.ledger[k] ?? ''}
                    onChange={(e) => setAmount(k, e.target.value)}
                  />
                </label>
                {board?.dragMode && (
                  <div className="amount-options" role="group" aria-label={label + '可选数量'}>
                    {quantities.map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={round.ledger[k] === String(value)}
                        onClick={() => setAmount(k, String(value))}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <button className="primary">核对收支</button>
            {round.submitted && <p>{net}</p>}
          </form>
        ) : done ? (
          <div role="status">
            <h3>重建完成</h3>
            <p>
              本轮 {order.length} 步，{order.length - missed.length} 步首次无提示答对。
            </p>
            <p>{net}</p>
            {missed.length > 0 && (
              <button className="primary" onClick={() => save(start(missed))}>
                重练 {missed.length} 个易错步骤
              </button>
            )}
            <button className="ghost" onClick={() => save(start(all))}>
              从头重建
            </button>
          </div>
        ) : (
          <>
            <div className="answer-head">
              <small>
                第 {n + 1} 步 / {steps.length} · {s.place}
              </small>
              {board && <ChoiceToggle board={board} />}
            </div>
            {mode === 'tour' ? (
              <>
                <div className="scene">
                  <Stage3D key={n} inputs={s.inputs} outputs={s.outputs} place={s.place}>
                    {' '}
                    {advanced[name] || name.startsWith(prefix) ? (
                      <ReactionScene name={name} s={s} index={n} />
                    ) : membraneNames.includes(name) ? (
                      <InnerMembrane name={name} index={n} />
                    ) : (
                      <CarbonScene key={n} step={s} out={s.outputs} lookup={molecule} />
                    )}
                  </Stage3D>{' '}
                  <b>
                    {formula(s.inputs, true)} {s.rev ? '⇌' : '→'} {formula(s.outputs, true)}
                  </b>
                  <small>
                    {advanced[name] || name.startsWith(prefix)
                      ? '路线示意，非完整配平方程'
                      : membraneNames.includes(name)
                        ? '追踪电子或能量流，不表示原子转化'
                        : '单次反应 · 仅示意所追踪的碳数'}{' '}
                    · 本路线 ×{s.runs}
                  </small>
                  <strong>{s.flow}</strong>
                </div>
                <button
                  className="ghost"
                  onClick={() => {
                    choose('')
                    hide(!hidden)
                  }}
                >
                  {hidden
                    ? '揭晓答案'
                    : advanced[name] || name.startsWith(prefix)
                      ? '遮挡自测'
                      : '遮住酶名自测'}
                </button>
                {hidden ? (
                  <>
                    <p>这一步由哪种酶、介导物或过程完成？</p>
                    {(advanced[name] || name.startsWith(prefix)) && (
                      <div className="reaction-quiz">
                        {[
                          ...new Set([
                            s.cat[0],
                            ...steps.map((t) => t.cat[0]),
                            '转氨基作用',
                            '膜转运',
                            '自发水解',
                          ]),
                        ]
                          .slice(0, 3)
                          .sort()
                          .map((v) => (
                            <button key={v} aria-pressed={answer === v} onClick={() => choose(v)}>
                              {v}
                            </button>
                          ))}
                        {answer && (
                          <p role="status">
                            {answer === s.cat[0] ? '答对了。' + s.note : '再想想。' + s.flow}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <b>{s.cat[0] === s.cat[1] ? s.cat[0] : s.cat.slice(0, 2).join(' · ')}</b>
                    <p>{s.note}</p>
                  </>
                )}
                <div className="tour-nav">
                  <button disabled={!i} onClick={() => move(i - 1)}>
                    上一步
                  </button>
                  <button className="primary" onClick={() => move((i + 1) % steps.length)}>
                    {i === steps.length - 1 ? '从头看' : '下一步'}
                  </button>
                </div>
              </>
            ) : (
              <>
                {embedded && !mapPractice && (
                  <select
                    aria-label="跳到未完成的步骤"
                    value={n}
                    onChange={(e) => selectQuestion(Number(e.target.value))}
                  >
                    {order.slice(index).map((k) => (
                      <option value={k} key={k}>
                        第 {k + 1} 步 {k === n ? '· 当前' : round.drafts?.[k] ? '· 已存草稿' : ''}
                      </option>
                    ))}
                  </select>
                )}
                <progress aria-label="本轮重建进度" value={index + (passed ? 1 : 0)} max={order.length} />
                <p>
                  底物　<b>{mapPractice?.inputs ?? formula(s.inputs, true)}</b>
                </p>
                {dragMode && board ? (
                  passed ? (
                    <p className="piece-success" role="status">
                      本步正确
                    </p>
                  ) : (
                    <ChoiceRack board={board} />
                  )
                ) : mapPractice ? (
                  <small className="question-help">
                    {kind === 'pair'
                      ? '只填酶和产物，多个产物用 + 分隔。'
                      : kind === 'enzyme'
                        ? '只填写当前步骤的酶或过程。'
                        : kind === 'products'
                          ? '只填写当前步骤的产物，多项用 + 分隔。'
                          : '按单次反应填写，多项用 + 分隔。次数按整条路线计算。'}
                    {kind ? ' 进度单独保存。' : ' 查看原图会把未完成步骤列入重练。'}
                  </small>
                ) : (
                  <small>
                    {name === '脂肪酸 β 氧化'
                      ? '步骤按棕榈酰辅酶 A 第一轮，收支按全部七轮。'
                      : '切换到地图或分子之旅，未完成步骤会列入重练。'}
                    按单次反应填写，多个产物用 +
                    分开。次数按整条路线计算。酶促步骤按生理可逆性，其他过程按图示方向。
                  </small>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    locateFeedback.current = !!mapPractice && !right
                    if (dragMode && board && !right) {
                      const k = [0, 1, 4, 2, 3].find((j) => testField(kind, j) && !correct[j])!
                      board.show(
                        fieldKey(k) ?? board.tab,
                        k === 1 && swapped
                          ? '产物选对了，请检查分支上的位置。'
                          : '请检查' + ['酶或过程', '产物', '方向', '次数', '辅因子与变化'][k] + '。',
                      )
                    } else board?.cancel()
                    if (passed) advance()
                    else
                      save(
                        { checked: true, checkedFields: undefined, missed: right ? missed : missedHere() },
                        right && !missed.includes(n),
                      )
                  }}
                >
                  {!dragMode && (
                    <span className="check-status" role="status">
                      {checked &&
                        (right
                          ? '本步正确'
                          : '请检查' +
                            ['酶或过程', '产物', '方向', '次数', '辅因子与变化']
                              .filter((_, k) => testField(kind, k) && !correct[k])
                              .join('、'))}
                    </span>
                  )}
                  {fields.map(
                    (label, k) =>
                      testField(kind, k) && (
                        <label
                          key={k}
                          data-rack-slot={dragMode && !passed ? fieldKey(k) : undefined}
                          data-rack-step={dragMode && fieldKey(k) ? n : undefined}
                          data-k={k}
                          data-mark={wasChecked(round, k) ? (correct[k] ? 'right' : 'wrong') : undefined}
                          data-armed={
                            (dragMode &&
                              board?.armed &&
                              board.armed.pool === undefined &&
                              board.armed.field === fieldKey(k)) ||
                            undefined
                          }
                          onPointerDown={(e) => {
                            const field = fieldKey(k)
                            if (dragMode && !passed && board?.selected && field) {
                              e.preventDefault()
                              board.tap(e.currentTarget, field)
                            }
                          }}
                          onKeyDown={(e) => {
                            const field = fieldKey(k)
                            if (
                              dragMode &&
                              !passed &&
                              board?.selected &&
                              field &&
                              (e.key === 'Enter' || e.key === ' ')
                            ) {
                              e.preventDefault()
                              e.stopPropagation()
                              board.tap(e.currentTarget, field)
                            }
                          }}
                        >
                          <span>
                            {dragMode || kind === 'pair'
                              ? [
                                  '酶或过程',
                                  s.outputs.length === 1 ? '产物' : '产物 · ' + s.outputs.length + ' 项',
                                  '方向',
                                  '次数',
                                  '辅因子与变化',
                                ][k]
                              : label}
                            {wasChecked(round, k) &&
                              (correct[k]
                                ? ' ✓'
                                : k === 1 && swapped
                                  ? ' · 检查位置'
                                  : kind === 'pair'
                                    ? ' ×'
                                    : ' · 再想想')}
                          </span>
                          {k < 2 ? (
                            <input
                              aria-invalid={(wasChecked(round, k) && !correct[k]) || undefined}
                              placeholder={
                                dragMode && kind === 'pair'
                                  ? k
                                    ? '产物'
                                    : '酶'
                                  : dragMode
                                    ? k
                                      ? '放入物质'
                                      : '放入酶或过程'
                                    : k
                                      ? '中文或缩写'
                                      : '名称或缩写'
                              }
                              autoComplete="off"
                              maxLength={140}
                              value={answers[k]}
                              onChange={(e) => change(k, e.target.value)}
                            />
                          ) : (
                            <select
                              aria-invalid={(wasChecked(round, k) && !correct[k]) || undefined}
                              value={answers[k]}
                              onChange={(e) => change(k, e.target.value)}
                            >
                              <option value="">
                                {dragMode && k < 4 ? (k === 2 ? '方向' : '次数') : '请选择'}
                              </option>
                              {(k === 2 ? ['→', '⇌'] : k === 3 ? ['1', '2'] : choices).map((v) => (
                                <option key={v}>{v}</option>
                              ))}
                            </select>
                          )}
                        </label>
                      ),
                  )}
                  <button className="primary">
                    {passed
                      ? index + 1 === order.length
                        ? kind
                          ? '完成练习'
                          : '进入收支核对'
                        : '下一步'
                      : '核对答案'}
                  </button>
                </form>
                {!dragMode && (
                  <button
                    className="ghost"
                    aria-expanded={bank}
                    onClick={() => {
                      if (!bank) save({ missed: missedHere(), assisted: true })
                      showBank(!bank)
                    }}
                  >
                    {bank ? '收起词库' : '借助词库（计入重练）'}
                  </button>
                )}
                {bank && !dragMode && (
                  <div className="bank">
                    {kind !== 'products' && (
                      <>
                        <p>点选酶名、介导物或过程</p>
                        {[...new Set(steps.map((t) => t.cat[0]))].sort().map((v) => (
                          <button key={v} onClick={() => change(0, v)}>
                            {v}
                          </button>
                        ))}
                      </>
                    )}
                    {kind !== 'enzyme' && (
                      <>
                        <p>点选产物，再点一次移除</p>
                        {[...new Set(steps.flatMap((t) => t.outputs.map((id) => molecule(id).short)))]
                          .sort()
                          .map((v) => {
                            const items = answers[1]
                              .split(/[+＋、;]/)
                              .map((x) => x.trim())
                              .filter(Boolean)
                            return (
                              <button
                                key={v}
                                aria-pressed={items.includes(v)}
                                onClick={() => {
                                  const next = (
                                    items.includes(v) ? items.filter((x) => x !== v) : [...items, v]
                                  ).join(' + ')
                                  if (next.length <= 140) change(1, next)
                                }}
                              >
                                {v}
                              </button>
                            )
                          })}
                        {s.outputs.some((t, j) => s.outputs.indexOf(t) !== j) && (
                          <button
                            onClick={() => {
                              const extra = answers[1]
                                .split(/[+＋、;]/)
                                .at(-1)
                                ?.trim()
                              if (extra && answers[1].length + extra.length <= 137)
                                change(1, answers[1] + ' + ' + extra)
                            }}
                          >
                            重复最后一项
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
                {!passed && hint < 2 && (
                  <button
                    className="ghost"
                    onClick={() => save({ hint: hint + 1, missed: missedHere(), assisted: true })}
                  >
                    {hint ? '展开答案' : '给我提示'}
                  </button>
                )}
                {(hint > 0 || passed) && <p>{s.note}</p>}
                {(hint === 2 || passed) && (
                  <p>
                    {s.cat[0]} · {s.rev ? '⇌' : '→'} {formula(s.outputs, true)} · ×{s.runs} · {s.flow}
                  </p>
                )}
                <button
                  className="ghost"
                  onClick={() => (reset ? (confirm(false), save(start(initialOrder))) : confirm(true))}
                >
                  {reset ? '确认清空本轮' : '重新开始'}
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}

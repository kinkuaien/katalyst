import { Stage3D } from './Stage3D'
import { prefix } from '../data/detail'
import { ReactionScene } from './ReactionScene'
import { advanced } from '../data/advanced'
import { InnerMembrane } from './InnerMembrane'
import { FreeMap } from './FreeMap'
import { markStep, paper } from '../domain/courseStudy'
import { useLayoutEffect, useRef, useState } from 'react'
import { CarbonScene } from './CarbonScene'
import { useApp } from '../ui/context'
import { membraneNames, totals, matches, molecule, type Sugar } from '../data/sugars'
import type { SugarRound } from '../domain/types'
type Mode = 'tour' | 'map' | 'practice'
const start = (order: number[]): SugarRound => ({
  order,
  drafts: {},
  ledger: [],
  submitted: false,
  index: 0,
  missed: [],
  answers: ['', '', '', '', ''],
  checked: false,
  hint: 0,
  assisted: false,
})
const formula = (ids: string[], long = false) =>
  ids.map((id) => (long ? molecule(id).zh : molecule(id).short)).join(' + ')
export function SugarLab({
  embedded = false,
  name,
  pages,
  sugar,
  mode,
  switchMode,
  back,
}: {
  embedded?: boolean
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
  const round = m.sugarRounds?.[name] ?? start(all)
  const { order, index, answers, checked, hint, missed } = round
  const n = mode === 'practice' ? order[index] : i
  const s = steps[n]
  const questions = totals[name]
  const netOK = round.submitted && questions.every(([, v], k) => round.ledger[k] === String(v))

  const done = mode === 'practice' && index === order.length
  useLayoutEffect(() => {
    const body = anchor.current?.closest('.route-scroll,.modal-body')
    if (body) body.scrollTop = 0
    if (anchor.current) anchor.current.scrollTop = 0
    confirm(false)
    showBank(false)
    choose('')
  }, [mode, n])
  function save(patch: Partial<SugarRound>, score?: boolean) {
    revise((d) => {
      if (score !== undefined) markStep(d, name, done ? steps.length : n, score)
      d.sugarRounds ??= {}
      d.sugarRounds[name] = { ...round, ...patch }
    })
  }
  function selectQuestion(target: number) {
    const at = order.indexOf(target)
    if (at <= index) return
    const drafts = { ...round.drafts, [n]: { answers, checked, hint, assisted: round.assisted } }
    const next = drafts[target] ?? start(order)
    delete drafts[target]
    const nextOrder = [...order]
    nextOrder.splice(at, 1)
    nextOrder.splice(index, 0, target)
    save({
      order: nextOrder,
      drafts,
      answers: next.answers,
      checked: next.checked,
      hint: next.hint,
      assisted: next.assisted,
    })
  }
  function advance() {
    const drafts = { ...round.drafts }
    const next = drafts[order[index + 1]]
    delete drafts[order[index + 1]]
    save({ ...start(order), ...next, index: index + 1, missed, drafts })
  }
  function change(k: number, v: string) {
    const a = [...answers]
    a[k] = v
    save({ answers: a, checked: false })
  }
  const correct = s ? [...matches(s, answers), answers[4] === s.flow] : []
  const passed = checked && correct.every(Boolean)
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
  const diagram = embedded && mode === 'practice' && !done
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
      <div className="sugar-lab" ref={anchor}>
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
            <h3>收支核对</h3>
            <small>按题目所示口径填写数量，消耗也填正数。</small>
            {questions.map(([label, v], k) => (
              <label key={label}>
                <span>
                  {label}
                  {round.submitted && (round.ledger[k] === String(v) ? ' ✓' : ' · 再想想')}
                </span>
                <input
                  inputMode="numeric"
                  maxLength={4}
                  value={round.ledger[k] ?? ''}
                  onChange={(e) => {
                    const ledger = questions.map((_, j) =>
                      j === k ? e.target.value : (round.ledger[j] ?? ''),
                    )
                    save({ ledger, submitted: false })
                  }}
                />
              </label>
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
            <small>
              第 {n + 1} 步 / {steps.length} · {s.place}
            </small>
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
                {embedded && (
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
                <progress value={index} max={order.length} />
                <p>
                  底物　<b>{formula(s.inputs, true)}</b>
                </p>
                <small>
                  {name === '脂肪酸 β 氧化'
                    ? '步骤按棕榈酰辅酶 A 第一轮，收支按全部七轮。'
                    : '切换到地图或分子之旅，未完成步骤会列入重练。'}
                  按单次反应填写，多个产物用 +
                  分开。次数按整条路线计算。酶促步骤按生理可逆性，其他过程按图示方向。
                </small>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (passed) advance()
                    else
                      save(
                        { checked: true, missed: correct.every(Boolean) ? missed : missedHere() },
                        correct.every(Boolean) && !missed.includes(n),
                      )
                  }}
                >
                  {fields.map((label, k) => (
                    <label key={k}>
                      <span>
                        {label}
                        {checked && (correct[k] ? ' ✓' : ' · 再想想')}
                      </span>
                      {k < 2 ? (
                        <input
                          placeholder={k ? '中文或缩写' : '名称或缩写'}
                          autoComplete="off"
                          maxLength={140}
                          value={answers[k]}
                          onChange={(e) => change(k, e.target.value)}
                        />
                      ) : (
                        <select value={answers[k]} onChange={(e) => change(k, e.target.value)}>
                          <option value="">请选择</option>
                          {(k === 2 ? ['→', '⇌'] : k === 3 ? ['1', '2'] : choices).map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      )}
                    </label>
                  ))}
                  <button className="primary">
                    {passed ? (index + 1 === order.length ? '进入收支核对' : '下一步') : '核对答案'}
                  </button>
                </form>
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
                {bank && (
                  <div className="bank">
                    <p>点选酶名、介导物或过程</p>
                    {[...new Set(steps.map((t) => t.cat[0]))].sort().map((v) => (
                      <button key={v} onClick={() => change(0, v)}>
                        {v}
                      </button>
                    ))}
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
                  onClick={() => (reset ? (confirm(false), save(start(all))) : confirm(true))}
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

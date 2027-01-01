import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  Check,
  Clock3,
  CircleCheck,
  Lightbulb,
  X,
  TriangleAlert,
  BookOpen,
  RotateCcw,
} from 'lucide-react'
import { useApp, modeName } from './context'
import {
  stepTitle,
  scopeTitle,
  reaction,
  enzyme,
  equation,
  stepFor,
  prompts,
  label,
  reference,
  paths,
} from '../domain/catalog'
import { fields, verify, solution, variantQuestion } from '../domain/grading'
import {
  point,
  submit,
  examActive,
  firstError,
  filled,
  nextKey,
  start,
  reviewSession,
  park,
  resume,
  dueEvents,
} from '../domain/session'
import { Comparison, SectionContent } from './Details'
import { Inputs } from './Inputs'
import { Icon } from './Common'
import type { Session } from '../domain/types'

export function ExamClock({ end }: { end: number }) {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 500)
    return () => clearInterval(id)
  }, [])
  const t = Math.max(0, Math.ceil((end - now) / 1000))
  return (
    <div className="timer mono" role="timer">
      <Clock3 size={14} />
      {Math.floor(t / 60)}:{String(t % 60).padStart(2, '0')}
    </div>
  )
}
function Explanation({ s, k }: { s: Session; k: string }) {
  const q = prompts[k]
  if (q)
    return (
      <section className="explain">
        <h4>{q.correct}</h4>
        <p>{q.reason}</p>
        <p className="fine">{q.source}</p>
      </section>
    )
  if (k === 'sum')
    return (
      <>
        <div className="facts">
          {fields(s, k).map((f) => (
            <div key={f}>
              <span>{label(f)}</span>
              <b>{solution(s, k, f)}</b>
            </div>
          ))}
        </div>
        {s.path === 'glycolysis' && (
          <p className="fine">
            第 11 讲第 26 页的简式省略了水。教材第 4 版下册第 65 页另列 2 H₂O，均不影响这里的净额。
          </p>
        )}
        {s.path !== 'glycolysis' && (
          <p className="fine">
            {s.path === 'bridge'
              ? '第 12 讲第 9–16 页'
              : '第 12 讲第 51–52 页。循环再生草酰乙酸，净变化为 0。'}
          </p>
        )}
      </>
    )
  return (
    <>
      <Comparison step={stepFor(k)} />
      <SectionContent step={stepFor(k)} condensed />
    </>
  )
}
function Clue({ s }: { s: Session }) {
  const k = s.current,
    c = s.cards[k],
    q = prompts[k]
  const r = k === 'sum' ? undefined : reaction(stepFor(k))
  const hint = c.hint
  const { revise, path } = useApp()
  if (examActive(s) || c.success) return null
  return (
    <div className="clue">
      {hint > 0 && (
        <div className="thought">
          <h4>
            <Lightbulb size={17} />
            先想一想
          </h4>
          <p>
            {q
              ? '回忆课件中对应反应的碳骨架、方向和底物。'
              : (r?.think ?? '你选的是逐步收支，还是整条通路的净值？')}
          </p>
          {hint >= 2 && (
            <p>
              {q
                ? '对照 ' + q.source + '，再检查选项中的位置和计量。'
                : (r?.clue ??
                  (path.id === 'glycolysis'
                    ? '前两次投入分别计入，第 6 至 10 步各发生两次。'
                    : '每分子葡萄糖生成两份丙酮酸。留意是否包含连接反应。'))}
            </p>
          )}
        </div>
      )}
      {hint < 3 ? (
        <button
          className="ghost wide"
          type="button"
          onClick={() =>
            revise((d) => {
              d.session!.cards[k].hint = Math.min(3, hint + 1)
            })
          }
        >
          {hint === 2 ? <BookOpen size={17} /> : <Lightbulb size={17} />}
          {['给我提示', '查看局部线索', '展开完整解析'][hint]}
          <span className="fine">{hint + 1}/3</span>
        </button>
      ) : (
        <div className="full-clue">
          <Explanation s={s} k={k} />
        </div>
      )}
    </div>
  )
}
function Summary({ s }: { s: Session }) {
  const { m, review, launch, revise, go, path } = useApp()
  const round = m.rounds.find((r) => r.id === s.id)!
  const repeats = dueEvents(m).filter((e) => e.session === s.id)
  const total = s.mode === 'full'
  return (
    <div className="finish">
      <div className="finish-icon">
        <CircleCheck size={32} />
      </div>
      <h2>{s.independent ? '独立重建完成' : total ? '通路已补全' : '练习完成'}</h2>
      <p>
        {round.first} / {round.total} 项首次正确，{round.assisted} 项借助了提示或词库。
      </p>
      {total && !s.independent && <p>本轮经过纠正或查看过资料。重新从空图一次答对，就能记为独立重建。</p>}
      {total && <Explanation s={s} k="sum" />}
      {s.keys
        .filter((k) => k !== 'sum')
        .map((k) => (
          <details className="answer-recap" key={k} open={s.keys.length === 1}>
            <summary>
              {stepTitle(k)} ·{' '}
              {s.cards[k].hint
                ? '提示后完成'
                : s.cards[k].attempts > 1
                  ? '纠正后完成'
                  : s.cards[k].usedBank
                    ? '词库辅助'
                    : '首次答对'}
            </summary>
            {firstError(m, s, k) && <p>首次作答　{firstError(m, s, k)?.raw}</p>}
            <Explanation s={s} k={k} />
          </details>
        ))}
      {repeats.length > 0 ? (
        <button className="wide primary" onClick={() => launch(reviewSession(m, repeats))}>
          换问法复测 {repeats.length} 项<ArrowRight size={17} />
        </button>
      ) : (
        <p className="good">本轮已计入学习记录，可在今日复习查看安排。</p>
      )}
      {m.parked[s.path] ? (
        <button className="secondary wide" onClick={() => revise((d) => resume(d, s.path))}>
          <RotateCcw size={16} />
          继续原练习
        </button>
      ) : (
        <button
          className="secondary wide"
          onClick={() => launch(start(s.path, 'full', path.steps[0].code, s.scope))}
        >
          <RotateCcw size={16} />
          从头独立重建
        </button>
      )}
      <button className="secondary wide" onClick={review}>
        查看今日复习
      </button>
      <button className="ghost wide" onClick={() => revise((d) => park(d))}>
        返回地图
      </button>
      {path.id === 'bridge' && (
        <button className="jump" onClick={() => go('tca', 'T01')}>
          下一段 · 三羧酸循环
          <ArrowRight size={16} />
        </button>
      )}
      {path.id === 'glycolysis' && paths.bridge && (
        <button className="jump" onClick={() => go('bridge', 'P01')}>
          下一段 · 丙酮酸氧化
          <ArrowRight size={16} />
        </button>
      )}
    </div>
  )
}
function Form({ s }: { s: Session }) {
  const { revise, m, select, show, path } = useApp()
  const [error, setError] = useState('')
  const [focusError, focus] = useState('')
  const k = s.current,
    c = s.cards[k],
    trial = examActive(s)
  const q = prompts[k],
    sum = k === 'sum'
  const t = stepFor(k)
  const first = firstError(m, s, k)
  const ref = useRef<HTMLDivElement>(null)
  const composing = useRef(false)
  useEffect(() => {
    const body = ref.current?.closest<HTMLElement>('.inspector-body')
    if (!body) return
    // The keyboard can open after the browser has scrolled to the input.
    // Correct only this panel, without moving the adjacent map.
    const showField = () => {
      const field = document.activeElement
      if (!(field instanceof HTMLInputElement) || !body.contains(field)) return
      const view = body.getBoundingClientRect()
      const box = field.getBoundingClientRect()
      if (box.bottom > view.bottom - 5) body.scrollTop += box.bottom - view.bottom + 8
      else if (box.top < view.top + 5) body.scrollTop += box.top - view.top - 8
    }
    const observer = new ResizeObserver(showField)
    observer.observe(body)
    body.addEventListener('focusin', showField)
    return () => {
      observer.disconnect()
      body.removeEventListener('focusin', showField)
    }
  }, [])
  const clear = () => {
    setError('')
    focus('')
  }
  const move = () => {
    const next = nextKey(s)
    if (next !== k) select(next)
  }
  function answer() {
    if (c.success) {
      move()
      return
    }
    const hold = verify(s, k, c.draft).unready
    if (hold) {
      setError(hold[1].choices ? '请先选择具体名称。' : '请填写' + label(hold[0]) + '。')
      focus(hold[0])
      const panel = ref.current
      const input = panel?.querySelector<HTMLElement>('[data-answer="' + hold[0] + '"]')
      const target =
        input ?? panel?.querySelector<HTMLElement>(hold[0] === 'direction' ? '.directions' : '.options')
      if (input instanceof HTMLInputElement) {
        input.focus({ preventScroll: true })
      } else if (document.activeElement instanceof HTMLInputElement) {
        document.activeElement.blur()
      }
      requestAnimationFrame(() => target?.scrollIntoView({ block: 'center' }))
      return
    }
    clear()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    if (trial) {
      const next = nextKey(s)
      const ready = s.keys.every((x) => x === k || s.cards[x].spent)
      revise((d) => {
        d.session!.cards[k].spent = true
        if (!ready) point(d, next)
      })
      if (ready) show('handin')
      return
    }
    revise((d) => submit(d, k))
    requestAnimationFrame(() => {
      const target = ref.current?.querySelector<HTMLElement>('.feedback,.success')
      target?.scrollIntoView({ block: 'nearest' })
    })
  }
  const explain = s.mode === 'review' || s.mode === 'drill'
  const scope = scopeTitle(path, s.scope)
  const stillWrong = c.wrong.filter((f) => c.tried?.[f] === c.draft[f])
  const unresolved = s.keys.filter((x) => !s.cards[x].success && x !== 'sum')
  const allowSum = !sum || !unresolved.length || trial
  return (
    <div ref={ref}>
      <div className="question-kicker">
        <span>{stepTitle(k)}</span>
        <span>{scope}</span>
      </div>
      {s.handed && !c.success && <p className="fine">已交卷 · 请纠正标出的字段</p>}
      {explain ? (
        <h2 className="question">{variantQuestion(s, k)}</h2>
      ) : sum ? (
        <h2 className="question">核对整条通路的收支</h2>
      ) : s.mode === 'single' ? (
        <>
          <h2 className="question">
            {s.singleTarget === 'products' ? '写出这一步的主产物' : '哪种酶催化这一步？'}
          </h2>
          <div className="given">
            {s.singleTarget === 'products'
              ? enzyme(t).short + ' · ' + equation(t, s.scope).slice(0, 2).join(' ') + ' ?'
              : equation(t, s.scope).join(' ')}
          </div>
        </>
      ) : (
        <h2 className="question">
          {t.outputs.length > 1
            ? '补全分叉反应'
            : path.anchor && k === path.steps.at(-1)?.code
              ? '补出产物，让循环闭合'
              : '补全这一步反应'}
        </h2>
      )}
      {sum && (
        <p className="fine">
          {path.id === 'glycolysis'
            ? '投入与生成均填正数，净值按生成减投入计算。'
            : path.anchor
              ? (s.scope === 'glucose' ? '按两轮' : '按一轮') + '计算，不含丙酮酸氧化，GTP 单列。'
              : s.scope === 'glucose'
                ? '按两分子丙酮酸计算。'
                : '按一分子丙酮酸计算。'}
        </p>
      )}
      {c.success ? (
        <div className="success">
          <div className="feedback good" role="status">
            <Check size={18} />
            {c.hint ? '提示后完成' : c.usedBank ? '借助词库完成' : c.attempts > 1 ? '已纠正' : '首次答对'}
          </div>
          {first && (
            <p className="fine">
              首次作答　{first.raw || '漏填'} · {first.category}
            </p>
          )}
          {(first || c.hint > 0 || c.usedBank) && (
            <p className="fine">
              {s.mode === 'review' ? '明天再测。' : '隔两题换问法复测，题量不足时放在本轮末尾。'}
            </p>
          )}
          {!s.finished && (
            <button className="primary wide" onClick={move}>
              继续下一项 <ArrowRight size={17} />
            </button>
          )}
          <Explanation s={s} k={k} />
        </div>
      ) : !allowSum ? (
        <div className="unresolved">
          <p>还有 {unresolved.length} 步需要完成。先补齐箭头，再来核对总账。</p>
          <button className="secondary wide" onClick={() => select(unresolved[0])}>
            回到 {unresolved[0]}
          </button>
        </div>
      ) : (
        <form
          onCompositionStart={() => {
            composing.current = true
          }}
          onCompositionEnd={() => {
            composing.current = false
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return
            e.stopPropagation()
            if (composing.current || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
            e.preventDefault()
            if (!e.repeat) answer()
          }}
          onSubmit={(e) => {
            e.preventDefault()
            if (!composing.current) answer()
          }}
        >
          <Inputs focusError={focusError} clearError={clear} />
          {error && (
            <p role="alert" className="warn">
              {error}
            </p>
          )}
          {stillWrong.length > 0 && (
            <div className="feedback" role="alert">
              <TriangleAlert size={18} />
              <div>
                <b>请检查{stillWrong.map(label).join('、')}</b>
                {stillWrong.some((f) => path.counts.includes(f)) && !sum && (
                  <p>按{scope}计算。留意本步执行的次数。</p>
                )}
                {first && (
                  <p>
                    首次{first.category}作答　{first.raw || '漏填'}
                  </p>
                )}
              </div>
            </div>
          )}
          <button className="primary wide submit" type="submit">
            {trial ? '暂存并继续' : c.attempts ? '重新核对' : sum ? '核对总账' : '核对答案'}
            <ArrowRight size={18} />
          </button>
          {trial ? (
            <button className="secondary wide" type="button" onClick={() => show('handin')}>
              交卷 · {s.keys.filter((x) => filled(s, x)).length}/{s.keys.length}
            </button>
          ) : (
            <Clue s={s} />
          )}
          {c.hint > 0 && <p className="fine center">已用 {c.hint} 级提示，撤销不影响提示记录。</p>}
        </form>
      )}
      {!sum && !q && c.success && (
        <p className="fine">
          {enzyme(t).short} · {reference(reaction(t))}
        </p>
      )}
    </div>
  )
}
export function Exercise() {
  const { session: s, small, setPanel, show, path, select } = useApp()
  if (!s) return null
  const index = s.keys.indexOf(s.current)
  return (
    <aside className="inspector exercise-panel" aria-label="重建面板">
      <div className="inspector-top">
        <Icon label="上一项" disabled={index < 1} onClick={() => select(s.keys[index - 1])}>
          <ChevronLeft />
        </Icon>
        <span>{modeName(s, path)}</span>
        <small className="mono">
          {index + 1} / {s.keys.length}
        </small>
        <Icon
          label={small ? '收起练习' : '离开练习'}
          onClick={() => (small ? setPanel(false) : show('exit'))}
        >
          <X />
        </Icon>
      </div>
      <div className="inspector-body" key={s.finished ? 'summary' : s.current}>
        {s.finished ? <Summary s={s} /> : <Form s={s} />}
      </div>
    </aside>
  )
}

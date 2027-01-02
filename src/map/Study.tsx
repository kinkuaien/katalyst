import { useState, type ReactNode } from 'react'
import { BookOpen, Map, Orbit, PencilLine, Network, Timer, History } from 'lucide-react'
import { sourceLabel } from '../data/lessons'
import { routes } from '../data/routes'
import { DedicatedMap } from './DedicatedMap'
import { sugars } from '../data/sugars'
import { useApp } from '../ui/context'
import { cardsFor, paper } from '../domain/courseStudy'
import { dueEvents, pending } from '../domain/session'
import { FreeMap } from './FreeMap'
import { Outline } from './Course'
import { SugarLab } from './SugarLab'

type Route = (typeof routes)[number]
const tools = [
  ['explore', '探索地图', Map],
  ['tour', '分子之旅', Orbit],
  ['practice', '完整重建', PencilLine],
  ['canvas', '自由画布', Network],
  ['exam', '限时考试', Timer],
  ['review', '复习', History],
] as const

function Assess({ route, exam }: { route: Route; exam: boolean }) {
  const { m, revise, review, study, go } = useApp()
  const { key, name, steps, full } = route
  const [minutes, time] = useState(steps.length > 35 ? 45 : 10)
  const current = cardsFor(m).filter((c) => c.name === key)
  const past = Object.values(m.recall ?? {}).filter((c) => c.name === key)
  const results = m.results?.filter((r) => r.name === key) ?? []
  const start = (order: number[], end = 0) =>
    revise((d) => {
      d.paper = paper(key, order, end)
    })
  if (exam)
    return (
      <section className="assessment">
        <h3>{name} · 限时考试</h3>
        <p>{steps.length} 道步骤题和 1 道收支题。开始后持续计时，到时自动交卷，答题进度独立保存。</p>
        <div className="course-tools">
          <select aria-label="考试时长" value={minutes} onChange={(e) => time(+e.target.value)}>
            {[1, 5, 10, 15, 30, 45, 60, 90].map((v) => (
              <option key={v} value={v}>
                {v} 分钟
              </option>
            ))}
          </select>
          <button
            className="primary"
            onClick={() =>
              start(
                Array.from({ length: steps.length + 1 }, (_, i) => i),
                Date.now() + minutes * 60000,
              )
            }
          >
            开始考试
          </button>
        </div>
      </section>
    )
  const legacy = key !== name && sugars[name] && m.sugarRounds?.[name]
  return (
    <section className="assessment">
      <h3>{name} · 复习</h3>
      <p>
        已练 {past.length} 项　·　今日到期 {current.length} 项
      </p>
      <div className="course-tools">
        {current.length > 0 && (
          <button className="primary" onClick={() => start(current.map((c) => c.step))}>
            复习到期项
          </button>
        )}
        <button onClick={() => start(steps.map((_, i) => i))}>全程复测</button>
        <button onClick={() => study(key, 'outline')}>逐步说明与遮挡自测</button>
        <button onClick={review}>全部复习记录</button>
      </div>
      {full && (
        <p>
          原主图 · 待复习 {dueEvents(m).filter((x) => x.path === full).length} 项{' '}
          {pending(m, full) && <button onClick={() => go(full)}>继续主图练习</button>}
        </p>
      )}
      {legacy && (
        <details>
          <summary>
            继续旧版重建 · {legacy.index} / {legacy.order.length} 步
          </summary>
          <Legacy name={name} pages={sourceLabel(route.name)} />
        </details>
      )}
      {results.map((r, i) => (
        <p key={i}>
          {new Date(r.at).toLocaleDateString()} · {r.exam ? '考试' : '复测'}　{r.score} / {r.total}
        </p>
      ))}
      {past
        .sort((a, b) => a.due - b.due)
        .map((c) => (
          <button className="sugar-line" key={c.step} onClick={() => start([c.step])}>
            {c.step === steps.length ? '收支核对' : '第 ' + (c.step + 1) + ' 步'} · 已练 {c.attempts} 次 ·{' '}
            {new Date(c.due).toLocaleDateString()} 复习
          </button>
        ))}
    </section>
  )
}
function Legacy({ name, pages }: { name: string; pages: string }) {
  const [mode, set] = useState<'practice' | 'map' | 'tour'>('practice')
  const { study } = useApp()
  return (
    <SugarLab
      name={name}
      pages={pages}
      sugar={sugars[name]}
      mode={mode}
      switchMode={set}
      back={() => study(routes.find((r) => r.name === name)!.key)}
    />
  )
}
export function Study({ children }: { children: ReactNode }) {
  const { m, study } = useApp()
  const route = routes.find((r) => (m.study ? r.key === m.study.key : r.full === m.path))!
  const { key } = route
  const pages = sourceLabel(route.name)
  const mode = m.study?.mode ?? 'explore'
  const { path, step } = useApp()
  const coreIndex = Math.max(0, path.steps.indexOf(step))
  const startIndex = path.id === 'tca' ? [0, 2, 4, 6, 11, 12, 13, 14][coreIndex] : coreIndex
  return (
    <div className="study">
      {m.session ? (
        <div role="region" aria-label="练习进度" className="study-tools during-session">
          <span>
            {route.name} · {m.session.finished ? '练习结束' : '正在练习'}
          </span>
          <span>
            {m.session.keys.filter((k) => m.session!.cards[k].success).length} / {m.session.keys.length}
          </span>
        </div>
      ) : (
        <nav className="study-tools" aria-label="通路学习方式">
          {tools.map(([id, title, Icon]) => (
            <button
              key={id}
              aria-pressed={mode === id}
              onClick={() =>
                study(
                  key,
                  id,
                  !m.study && route.full && id === 'tour'
                    ? startIndex
                    : mode === 'practice' && route.full && id === 'explore'
                      ? (m.mapViews?.[key]?.step ?? m.study?.step)
                      : undefined,
                )
              }
            >
              <Icon size={16} />
              {title}
            </button>
          ))}
          <button
            className="references"
            aria-label={route.reading.short + ' · 逐步说明和遮挡自测'}
            title={pages + ' · 查看逐步说明和遮挡自测'}
            aria-pressed={mode === 'outline'}
            onClick={() => study(key, 'outline')}
          >
            <BookOpen size={15} />
            <span className="page-number">{route.reading.short}</span>
            <span className="page-label">说明</span>
          </button>
        </nav>
      )}
      {mode === 'explore' && route.full && !m.study ? (
        <div className="study-main">{children}</div>
      ) : mode === 'explore' || mode === 'practice' ? (
        <DedicatedMap key={key} route={route} practice={mode === 'practice'} />
      ) : (
        <main className="route-body course" key={key + mode}>
          <div className="route-heading">
            <h2>{route.name}</h2>
            <small>
              {route.steps.length} 步 · {route.reading.short}
            </small>
          </div>
          <div className={'route-scroll ' + mode}>
            {mode === 'outline' ? (
              <Outline route={route} back={() => study(key)} />
            ) : mode === 'canvas' ? (
              <FreeMap name={key} visit={(i) => study(key, 'tour', i)} />
            ) : mode === 'review' || mode === 'exam' ? (
              <Assess route={route} exam={mode === 'exam'} />
            ) : (
              <>
                <SugarLab
                  embedded
                  name={key}
                  pages={pages}
                  sugar={sugars[key]}
                  mode={mode}
                  switchMode={(x) => study(key, x === 'map' ? 'explore' : x)}
                  back={() => study(key)}
                />
              </>
            )}
          </div>
        </main>
      )}
    </div>
  )
}

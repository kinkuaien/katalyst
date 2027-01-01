import { routes } from '../data/routes'
import { cardsFor, paper } from '../domain/courseStudy'
import { pending, independentEnzymes } from '../domain/session'
import { useState } from 'react'
import { ArrowRight, ChevronRight, Filter, History, Play, RotateCcw } from 'lucide-react'
import { useApp, modeName } from './context'
import { Glyph } from './Common'
import {
  dueEvents,
  reviewSession,
  latestEvents,
  dateKey,
  examDays,
  resume,
  reviewKey,
  start,
} from '../domain/session'
import { data, paths, stepTitle, label, stepFor, enzyme, prompts, scopeTitle } from '../domain/catalog'
import { solution } from '../domain/grading'
import type { StudyEvent } from '../domain/types'

export function Review() {
  const { m, launch, revise, go } = useApp()
  const [path, filterPath] = useState('')
  const [category, filterCategory] = useState('')
  const [minutes, limit] = useState(5)
  const [tab, choose] = useState<'due' | 'weak' | 'history'>('due')
  const [opened, open] = useState('')
  const due = dueEvents(m)
  const more = cardsFor(m)
  const groups = Object.values(m.recall ?? {}).sort((a, b) => a.due - b.due)
  const courseCards = (
    tab === 'due' ? more : tab === 'weak' ? groups.filter((c) => !c.streak) : groups
  ).filter((c) => !path || path === c.name)

  const all = latestEvents(m)
  const weak = all.filter((e) => !e.independent)
  const matches = (e: StudyEvent) => (!category || e.category === category) && (!path || e.path === path)
  const list = (
    tab === 'history'
      ? [...m.events].reverse().filter((x) => !x.correct || x.hint || x.bank || x.corrected || x.alt)
      : tab === 'weak'
        ? weak
        : due
  ).filter(matches)
  const today = m.events.filter((e) => dateKey(e.time) === dateKey(Date.now()) && e.first)
  const days = examDays(m.exam)
  const batch = list
    .filter((e) => e.path === list[0]?.path && e.scope === list[0]?.scope)
    .slice(0, minutes * 2)
  const recent = m.rounds.slice(-8).reverse()
  function run(group: StudyEvent[]) {
    const first = group[0]
    if (!first) return
    launch(reviewSession(m, group))
  }
  return (
    <main className="review">
      <div className="review-inner">
        <div className="review-title">
          <div>
            <h1>今日复习</h1>
            <p className="muted">
              {m.examPlan && days >= 0 ? '距考试 ' + days + ' 天 · ' : ''}今日已作答{' '}
              {new Set(today.map((e) => e.serial)).size +
                groups.filter((c) => dateKey(c.at) === dateKey(Date.now())).length}{' '}
              项
            </p>
          </div>
          {tab !== 'history' && !!batch.length && (
            <button className="primary" onClick={() => run(batch)}>
              <Play size={15} />
              开始复测 · {new Set(batch.map(reviewKey)).size} 项
            </button>
          )}
        </div>
        {more.length > 0 && (
          <button
            className="resume"
            onClick={() => {
              const first = more[0]
              revise((d) => {
                d.paper = paper(
                  first.name,
                  more
                    .filter((c) => c.name === first.name)
                    .slice(0, minutes * 2)
                    .map((c) => c.step),
                )
              })
            }}
          >
            通路复测 · {more[0].name} · 待复习 {more.length} 项
          </button>
        )}
        {Object.values(m.parked).map((s) => (
          <button key={s.id} className="resume" onClick={() => revise((d) => resume(d, s.path, s.id))}>
            <RotateCcw size={20} />
            <span>
              <b>
                {paths[s.path].zh} · {modeName(s, paths[s.path])}
              </b>
              <small>
                已完成 {s.keys.filter((k) => s.cards[k].success).length}/{s.keys.length} 项
              </small>
            </span>
            <b>继续练习</b>
            <ChevronRight size={18} />
          </button>
        ))}
        <div className="review-stats">
          {data.pathways.map((p) => {
            const mastered = independentEnzymes(m, p.id)
            return (
              <section key={p.id}>
                <h2>
                  <Glyph id={p.id} />
                  {p.zh}
                </h2>
                <div className="progress-bars">
                  {p.steps.map((t) => (
                    <i key={t.id} className={mastered.has(t.reaction + '.enzyme') ? 'done' : ''} />
                  ))}
                </div>
                <p>
                  独立答对酶名 {mastered.size}/{p.steps.length} · 独立重建{' '}
                  {m.rounds.filter((r) => r.path === p.id && r.independent).length} 次
                </p>
                <button
                  className="link"
                  onClick={() =>
                    pending(m, p.id)
                      ? revise((d) => resume(d, p.id))
                      : launch(start(p.id, 'full', p.steps[0].code))
                  }
                >
                  {pending(m, p.id) ? '继续练习' : '从头重建'}
                  <ArrowRight size={14} />
                </button>
              </section>
            )
          })}
        </div>
        <div className="review-tabs">
          <button aria-pressed={tab === 'due'} onClick={() => choose('due')}>
            到期 {due.length + more.length}
          </button>
          <button aria-pressed={tab === 'weak'} onClick={() => choose('weak')}>
            薄弱项 {weak.length + groups.filter((c) => !c.streak).length}
          </button>
          <button aria-pressed={tab === 'history'} onClick={() => choose('history')}>
            错题与复测
          </button>
        </div>
        <div className="filters">
          <Filter size={17} />
          <select aria-label="通路筛选" value={path} onChange={(e) => filterPath(e.target.value)}>
            <option value="">全部通路</option>
            <optgroup label="代谢通路">
              {routes.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="旧版续练">
              {[...new Set(groups.map((c) => c.name))]
                .filter((n) => !routes.some((r) => r.key === n))
                .map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
            </optgroup>
            <optgroup label="原主图练习">
              {data.pathways.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.zh}
                </option>
              ))}
            </optgroup>
          </select>
          <select aria-label="错因筛选" value={category} onChange={(e) => filterCategory(e.target.value)}>
            <option value="">全部类型</option>
            {[...new Set(m.events.map((e) => e.category))].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <select aria-label="复习时长" value={minutes} onChange={(e) => limit(+e.target.value)}>
            {[2, 5, 10, 15].map((i) => (
              <option key={i} value={i}>
                {i} 分钟
              </option>
            ))}
          </select>
        </div>
        {!category && courseCards.length > 0 && (
          <div className="course-review">
            {Array.from(new Set(courseCards.map((c) => c.name))).map((name) => {
              const group = courseCards.filter((c) => c.name === name)
              return (
                <button
                  className="resume"
                  key={name}
                  onClick={() =>
                    revise((d) => {
                      d.paper = paper(
                        name,
                        group.slice(0, minutes * 2).map((c) => c.step),
                      )
                    })
                  }
                >
                  {name} · {group.length} 项 · 复测
                </button>
              )
            })}
          </div>
        )}
        {!category && groups.some((c) => !path || c.name === path) && (
          <details className="paper-result">
            <summary>通路复习计划与成绩 · {groups.length} 项</summary>
            {m.results
              ?.filter((r) => !path || r.name === path)
              .reverse()
              .map((r, i) => (
                <p key={i}>
                  {dateKey(r.at)} · {r.name} · {r.exam ? '考试' : '复测'} {r.score}/{r.total}
                </p>
              ))}
            {groups
              .filter((c) => !path || c.name === path)
              .map((c) => (
                <p key={c.name + c.step}>
                  {c.name} · 第 {c.step + 1} 题 · 下次 {dateKey(c.due)} · 连续答对 {c.streak} 次
                </p>
              ))}
          </details>
        )}
        {!list.length && courseCards.length && !category ? null : !list.length ? (
          <div className="empty">
            <History size={28} />
            <h2>{tab === 'due' ? '当前没有到期项' : '当前没有对应记录'}</h2>
            <p>按首次作答安排复测。隔天独立答对后，下一次间隔三天。</p>
          </div>
        ) : (
          <div className="questions-list">
            {tab !== 'history' && <p className="fine">按每项约半分钟安排，同一通路、同一口径一起练。</p>}
            {list.slice(0, 100).map((e) => {
              const k = reviewKey(e)
              const code = k === 'sum' ? 'sum' : stepFor(k).code
              return (
                <section key={e.id}>
                  <button
                    className="review-item"
                    aria-expanded={opened === e.id}
                    onClick={() => open(opened === e.id ? '' : e.id)}
                  >
                    <span>
                      <small>
                        {paths[e.path].zh} · {stepTitle(k)} · {scopeTitle(paths[e.path], e.scope)}
                      </small>
                      <b>
                        {e.category} · {label(e.field)}
                      </b>
                    </span>
                    <span className={e.independent ? 'good' : !e.correct ? 'warn' : ''}>
                      {!e.correct
                        ? '答错'
                        : e.alt
                          ? '已复测'
                          : e.hint
                            ? '提示后完成'
                            : e.bank
                              ? '借助词库'
                              : e.corrected
                                ? '已纠正'
                                : e.exposed
                                  ? '查阅后答对'
                                  : '已答对'}
                    </span>
                    <ChevronRight size={17} />
                  </button>
                  {opened === e.id && (
                    <div className="review-history">
                      <p>
                        {new Date(e.time).toLocaleString()} · {e.hint} 级提示
                      </p>
                      <p>原答　{e.raw || '未填写'}</p>
                      <p>
                        参考　{solution(reviewSession(m, [e]), k, e.field)}{' '}
                        {e.field === 'enzyme' && enzyme(code).zh}
                      </p>
                      {prompts[k] && <p>{prompts[k].reason}</p>}
                      <p>复测日期　{dateKey(e.due)}</p>
                      <div className="tools">
                        <button
                          className="secondary"
                          onClick={() =>
                            go(e.path, code === 'sum' ? paths[e.path].steps.at(-1)!.code : code)
                          }
                        >
                          回到原图
                        </button>
                        <button className="primary" onClick={() => run([e])}>
                          换问法复测
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        )}
        <section className="recent">
          <h2>重建记录</h2>
          {recent.length ? (
            recent.map((r) => (
              <div key={r.id}>
                <span>
                  {paths[r.path].zh} · {modeName(r, paths[r.path])}
                  <small>{new Date(r.time).toLocaleString()}</small>
                </span>
                <b>
                  {r.independent
                    ? '独立重建'
                    : r.assisted
                      ? '提示后完成'
                      : r.first === r.total
                        ? '完成'
                        : '纠正后完成'}
                </b>
                <span>
                  首次 {r.first}/{r.total}
                </span>
              </div>
            ))
          ) : (
            <p className="muted">完成练习后可回看每一轮的结果。</p>
          )}
        </section>
      </div>
    </main>
  )
}

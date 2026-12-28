import { SugarLab } from './SugarLab'
import { sugars } from '../data/sugars'
import { useState, useRef, useLayoutEffect } from 'react'
import { ArrowLeft, ArrowDown, ChevronRight, Search } from 'lucide-react'
import { routes } from '../data/routes'
import { ModalBox } from '../ui/Common'
import { useApp } from '../ui/context'
const chapters = [...new Set(routes.map((r) => r.chapter))]
type Route = (typeof routes)[number]
function Path({ route, back }: { route: Route; back: () => void }) {
  const { go, m } = useApp()
  const [lab, setLab] = useState<'map' | 'tour' | 'practice'>()
  const [quiz, toggle] = useState(false)
  const [count, set] = useState(0)
  const [shown, reveal] = useState(false)
  const [missed, mark] = useState<number[]>([])
  const [retry, repeat] = useState(false)
  const order = retry ? missed : route.steps.map((_, i) => i)
  const current = order[count]
  const done = count >= order.length
  function reset(test: boolean, redo = false) {
    toggle(test)
    set(0)
    reveal(false)
    repeat(redo)
    if (!redo) mark([])
  }
  const sugar = sugars[route.key]
  if (lab && sugar)
    return (
      <SugarLab
        key={route.key}
        name={route.key}
        pages={route.pages}
        sugar={sugar}
        mode={lab}
        switchMode={setLab}
        back={() => setLab(undefined)}
      />
    )
  return (
    <>
      <div className="course-tools">
        <button onClick={back}>
          <ArrowLeft size={16} />
          目录
        </button>
        <button aria-pressed={quiz} onClick={() => reset(!quiz)}>
          {quiz ? '退出自测' : '遮挡自测'}
        </button>
      </div>
      <h3>{route.name}</h3>
      <small>
        {route.location} · 课件第 {route.pages} 页 · {route.steps.length} 步（含补充机制）
      </small>
      {sugar && !quiz && (
        <div className="chapters sugar-tabs">
          <button onClick={() => setLab('map')}>逐步地图</button>
          <button onClick={() => setLab('tour')}>分子之旅</button>
          <button onClick={() => setLab('practice')}>
            {m.sugarRounds?.[route.key] ? '继续重建' : '完整重建'}
          </button>
        </div>
      )}
      {quiz && !done ? (
        <div className="course-card" aria-live="polite">
          <small>
            {retry ? '再练' : '回忆'} {count + 1} / {order.length}　·　第 {current + 1} 步
          </small>
          <b>{route.steps[current].from}</b>
          <span>
            <ArrowDown size={17} />
            {route.steps[current].via}
          </span>
          {shown ? (
            <>
              <b>{route.steps[current].to}</b>
              <div className="course-tools">
                {!retry && (
                  <button
                    onClick={() => {
                      mark([...missed, current])
                      set(count + 1)
                      reveal(false)
                    }}
                  >
                    再练一次
                  </button>
                )}
                <button
                  className="primary"
                  onClick={() => {
                    set(count + 1)
                    reveal(false)
                  }}
                >
                  {retry ? '继续' : '记住了'}
                </button>
              </div>
            </>
          ) : (
            <button className="primary" onClick={() => reveal(true)}>
              回想下一站，查看答案
            </button>
          )}
        </div>
      ) : (
        <>
          {quiz && (
            <div className="course-tools" role="status">
              本轮完成
              {missed.length > 0 ? (
                <button onClick={() => reset(true, true)}>重练 {missed.length} 步</button>
              ) : (
                <button onClick={() => reset(true)}>重新自测</button>
              )}
            </div>
          )}
          <div className="course-card">
            <b>{route.start}</b>
            {route.steps.map(({ via, to, from, note, flow, rev }, i) => (
              <div key={i}>
                <span>
                  <ArrowDown size={17} />
                  {from} {rev ? '⇌' : '→'} {via}
                </span>
                <b>{to}</b>
                <small>
                  {flow} · {note}
                </small>
              </div>
            ))}
          </div>
          <p>{route.note}</p>
          {route.full && (
            <button
              className="primary"
              onClick={() =>
                go(
                  route.full!,
                  route.full === 'glycolysis' ? 'G01' : route.full === 'bridge' ? 'P01' : 'T01',
                )
              }
            >
              打开完整地图
            </button>
          )}
        </>
      )}
    </>
  )
}
export function Course() {
  const [query, search] = useState('')
  const [chapter, filter] = useState('')
  const [route, open] = useState<Route>()
  const anchor = useRef<HTMLDivElement>(null)
  const scroll = useRef(0)
  useLayoutEffect(() => {
    const el = anchor.current?.parentElement
    if (el) el.scrollTop = route ? 0 : scroll.current
  }, [route])
  const q = query.trim().toLowerCase()
  const results = routes.filter(
    (r) =>
      (!chapter || r.chapter === chapter) &&
      (!q ||
        JSON.stringify([r, sugars[r.key]]).toLowerCase().includes(q) ||
        (+q >= Number(r.pages.split('–')[0]) && +q <= Number(r.pages.split('–')[1]))),
  )
  return (
    <ModalBox title="课件通路" extra="course">
      <div ref={anchor} />
      {route ? (
        <Path route={route} back={() => open(undefined)} />
      ) : (
        <>
          <label className="course-find">
            <Search size={18} />
            <input
              type="search"
              aria-label="搜索通路"
              placeholder="搜通路、酶、代谢物或课件页码"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <div className="course-filter">
            {['', ...chapters].map((c) => (
              <button key={c} aria-pressed={chapter === c} onClick={() => filter(c)}>
                {c || '全部'}
              </button>
            ))}
          </div>
          <small aria-live="polite">{results.length} 条路线 · 逐步练习，含机制补充，支持遮挡自测</small>
          {!results.length && <p>没有匹配的路线。试试切换到全部，或输入「乳酸」。</p>}
          {results.map((r) => (
            <button
              className="course-link"
              key={r.name}
              onClick={() => {
                scroll.current = anchor.current?.parentElement?.scrollTop ?? 0
                open(r)
              }}
            >
              <span>
                {r.name}
                <small>
                  {r.chapter} · 第 {r.pages} 页 · {r.steps.length} 步 · 可完整重建
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
        </>
      )}
    </ModalBox>
  )
}

import { useState } from 'react'
import { ArrowLeft, ArrowDown } from 'lucide-react'
import { sourceLabel } from '../data/lessons'
import type { routes } from '../data/routes'
type Route = (typeof routes)[number]
export function Outline({ route, back }: { route: Route; back: () => void }) {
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
  return (
    <>
      <div className="course-tools">
        <button onClick={back}>
          <ArrowLeft size={16} />
          返回地图
        </button>
        <button aria-pressed={quiz} onClick={() => reset(!quiz)}>
          {quiz ? '退出自测' : '遮挡自测'}
        </button>
      </div>
      <h3>{route.name}</h3>
      <small>
        {route.location} · {sourceLabel(route.name)} · {route.steps.length} 步（含补充机制）
      </small>
      {!quiz && <p className="lesson-summary">{route.reading.takeaway}</p>}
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
        </>
      )}
    </>
  )
}

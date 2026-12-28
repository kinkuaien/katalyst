import { prefix } from '../data/detail'
import { advanced } from '../data/advanced'
import { useEffect, useState, useLayoutEffect, useRef } from 'react'
import { ModalBox } from '../ui/Common'
import { useApp } from '../ui/context'
import { membraneNames, molecule, sugars, totals } from '../data/sugars'
import { finish, paper, correctFields, solutions } from '../domain/courseStudy'
export function CourseExam() {
  const { m, revise, saving } = useApp()
  const p = m.paper!
  const { index, order, name, end, finished } = p
  const [ask, setAsk] = useState(false)
  const [now, setNow] = useState(Date.now)
  const root = useRef<HTMLDivElement>(null)
  const i = order[index],
    route = sugars[name],
    s = route.steps[i]
  const remaining = Math.max(0, Math.ceil((end - now) / 1000))
  useLayoutEffect(() => {
    const body = root.current?.closest('.modal-body')
    if (body) body.scrollTop = 0
  }, [index, finished])
  useEffect(() => {
    if (!end || finished) return
    const tick = () => {
      const time = Date.now()
      setNow(time)
      if (time >= end) revise((d) => finish(d, time))
    }
    tick()
    const timer = setInterval(tick, 500)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [end, finished, revise])
  const close = () => {
    if (finished || !end)
      revise((d) => {
        delete d.paper
      })
    else setAsk(true)
  }
  const marks = order.map((step, k) => correctFields(name, step, p.answers[k]))
  const wrong = order.filter((_, k) => !marks[k].every(Boolean))
  const title = (j: number) => (j === route.steps.length ? '收支核对' : '第 ' + (j + 1) + ' 步')
  const fields = s
    ? [
        s.cat[0] === '血液运输'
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
            : '主产物（多个用 + 分开，含脱羧的 CO₂）',
        '方向',
        '本路线执行次数',
        '辅因子或关键变化',
      ]
    : totals[name].map((x) => x[0])
  const choices = [
    ...new Set([...route.steps.map((t) => t.flow), '消耗 H₂O', 'ATP → ADP', '无净辅因子变化']),
  ].sort()
  return (
    <ModalBox title={end ? '限时考试' : '课件复测'} extra="course" close={close}>
      <div className="sugar-lab" ref={root}>
        <div className="course-tools">
          <b>{name}</b>
          <small>{saving}</small>
        </div>
        {finished ? (
          <>
            <h3>
              {end && finished === end ? '到时自动交卷' : '已提交'} · {order.length - wrong.length} /{' '}
              {order.length}
            </h3>
            <p>每题所有字段正确计 1 分。错题已加入今日复习。</p>
            <div className="course-tools">
              <button onClick={close}>结束</button>
              {!!wrong.length && (
                <button
                  className="primary"
                  onClick={() => {
                    setAsk(false)
                    revise((d) => {
                      d.paper = paper(name, wrong)
                    })
                  }}
                >
                  重练错题
                </button>
              )}
            </div>
            {order.map((j, k) => (
              <details key={j} className="paper-result">
                <summary>
                  {title(j)} · {marks[k].every(Boolean) ? '正确' : '需复习'}
                </summary>
                <small>你的答案　{p.answers[k].map((a) => a || '未填').join(' · ')}</small>
                <b>参考　{solutions(name, j).join(' · ')}</b>
                <p>{route.steps[j]?.note ?? route.net}</p>
              </details>
            ))}
          </>
        ) : (
          <>
            <div className="course-tools">
              <strong>
                {title(i)} · {index + 1}/{order.length}
              </strong>
              {!!end && (
                <b role="timer">
                  {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
                </b>
              )}
            </div>
            {ask ? (
              <>
                <p>
                  还有 {p.answers.filter((a) => a.some((v) => !v.trim())).length} 题未填完，确认提交吗？
                </p>
                <div className="course-tools">
                  <button onClick={() => setAsk(false)}>继续作答</button>
                  <button className="primary" onClick={() => revise((d) => finish(d))}>
                    确认交卷
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="paper-grid">
                  {order.map((j, k) => (
                    <button
                      key={j}
                      aria-label={'定位' + title(j)}
                      aria-pressed={index === k}
                      onClick={() =>
                        revise((d) => {
                          d.paper!.index = k
                        })
                      }
                    >
                      {j === route.steps.length ? '总' : j + 1}
                      {p.answers[k].every(Boolean) ? ' ✓' : ''}
                    </button>
                  ))}
                </div>
                {name === '脂肪酸 β 氧化' && <small>步骤按棕榈酰辅酶 A 第一轮，收支按全部七轮。</small>}
                {s && (
                  <p>
                    {s.place} · {s.inputs.map((id) => molecule(id).zh).join(' + ')}
                  </p>
                )}
                {fields.map((field, k) => {
                  const value = p.answers[index][k]
                  const change = (v: string) =>
                    revise((d) => {
                      if (end && Date.now() >= end) finish(d)
                      else d.paper!.answers[index][k] = v
                    })
                  return (
                    <label key={i + '-' + k}>
                      {field}
                      {!s || k < 2 ? (
                        <input
                          value={value}
                          maxLength={140}
                          autoComplete="off"
                          onChange={(e) => change(e.target.value)}
                        />
                      ) : (
                        <select value={value} onChange={(e) => change(e.target.value)}>
                          <option value="">请选择</option>
                          {(k === 2 ? ['→', '⇌'] : k === 3 ? ['1', '2'] : choices).map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      )}
                    </label>
                  )
                })}
                <div className="course-tools">
                  <button
                    disabled={!index}
                    onClick={() =>
                      revise((d) => {
                        d.paper!.index--
                      })
                    }
                  >
                    上一题
                  </button>
                  <button
                    disabled={index === order.length - 1}
                    onClick={() =>
                      revise((d) => {
                        d.paper!.index++
                      })
                    }
                  >
                    下一题
                  </button>
                  <button className="primary" onClick={() => setAsk(true)}>
                    交卷
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </ModalBox>
  )
}

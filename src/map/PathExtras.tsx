import { useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Orbit } from 'lucide-react'
import {
  reaction,
  mets,
  paths,
  tally,
  scopeTitle,
  stepFor,
  enzyme,
  reference,
  termName,
} from '../domain/catalog'
import { canReveal } from '../domain/session'
import { useApp } from '../ui/context'

export function RingCenter() {
  const { m, session: s, step, active, show } = useApp()
  const shown = !s || s.finished
  const scope = s?.scope ?? m.scope
  const total = tally(paths.tca, 8, scope)
  const n = paths.tca.steps.filter((t) => s?.cards[t.code]?.success).length
  return (
    <div className="ring-info">
      <svg width="292" height="292" viewBox="0 0 292 292" aria-hidden="true">
        <circle
          cx="146"
          cy="146"
          r="140"
          fill="none"
          stroke="#244150"
          strokeWidth="1"
          strokeDasharray="1 6"
        />
        {paths.tca.steps.map((t, i) => {
          const a = (Math.PI / 4) * i
          const selected = s ? stepFor(s.current)?.code === t.code : step === t
          const complete = s?.cards[t.code]?.success
          return (
            <circle
              key={t.code}
              cx={146 + 140 * Math.sin(a)}
              cy={146 - 140 * Math.cos(a)}
              r={selected ? 5.5 : 3.1}
              fill={complete || selected ? '#62e2c5' : '#415669'}
            />
          )
        })}
      </svg>
      <div className="ring-inside">
        <span className="mono">TCA</span>
        <b>
          {!shown
            ? s.mode === 'full'
              ? '补齐八步，回到锚点'
              : '回忆当前反应'
            : scopeTitle(paths.tca, scope)}
        </b>
        {shown ? (
          <div className="ring-values">
            {paths.tca.counts
              .filter((k) =>
                k === 'co2' ? active('carbon') : k === 'gtp' ? active('energy') : active('redox'),
              )
              .map((k) => (
                <span className={k} key={k}>
                  <strong>{total[k]}</strong>
                  {mets[k].short}
                  {k === 'fadh' ? ' 当量' : ''}
                </span>
              ))}
          </div>
        ) : s.mode === 'full' ? (
          <div className="closed">
            {n === 8 ? (
              <>
                <Check size={17} /> 已闭环
              </>
            ) : (
              n + ' / 8 步'
            )}
          </div>
        ) : null}
        {!s && (
          <button className="nopan nodrag" onClick={() => show('overview')}>
            <Orbit size={17} />
            对比收支
            <ArrowUpRight size={14} />
          </button>
        )}
      </div>
    </div>
  )
}

export function BridgeNotes() {
  const { m, session: s, go, show } = useApp()
  const r = reaction('P01')
  const visible = canReveal(s, 'P01')
  const [index, choose] = useState(0)
  const roles = r.roles!
  const item = roles[index]
  return (
    <>
      <div className="membrane-zone" />
      <svg className="transport" aria-hidden="true" viewBox="0 0 800 722">
        <defs>
          <pattern id="lipids" width="18" height="47" patternUnits="userSpaceOnUse" x="0" y="137">
            <path
              d="M7 10L7 15L9 21M11 10L11 16L13 22M7 37L7 32L9 26M11 37L11 32L13 26"
              stroke="#3d677c"
              strokeWidth="1.5"
              fill="none"
            />
            <circle cx="9" cy="7" r="4" fill="#4e8197" />
            <circle cx="9" cy="40" r="4" fill="#4e8197" />
          </pattern>
        </defs>
        <rect x="14" y="137" width="772" height="47" fill="url(#lipids)" opacity=".85" />
        <rect x="375" y="130" width="50" height="61" rx="15" fill="#10282e" stroke="#4ba18e" />
        <path
          d="M400 88V216"
          fill="none"
          stroke="#75ceb9"
          strokeWidth="2.4"
          strokeDasharray="5 4"
          markerEnd="url(#arrow-mint)"
        />
        {visible && (
          <g fill="none" stroke="#5f7387" strokeWidth="1.8">
            <path d="M177 318H345Q394 318 400 374M177 474H345Q394 474 400 414" strokeDasharray="4 5" />
            <path
              d="M414 346C450 322 463 318 498 318H647M414 444C450 470 463 474 498 474H647"
              strokeDasharray="4 5"
            />
          </g>
        )}
      </svg>
      <div className="zone cytosol">
        胞质 <span>Cytosol</span>
      </div>
      <div className="zone matrix">
        线粒体基质 <span>Matrix</span>
      </div>
      <span className="transport-title">跨膜转运 · 不计步数</span>
      {!s && (
        <button className="from-gly nodrag nopan" onClick={() => go('glycolysis')}>
          返回糖酵解 <ArrowUpRight size={16} />
        </button>
      )}
      {visible && (
        <>
          <span className="bridge-react b-a">
            NAD⁺ <ArrowRight size={16} />
          </span>
          <span className="bridge-react b-b">
            CoA-SH <ArrowRight size={16} />
          </span>
          <span className="bridge-react b-c">E1 · 脱羧</span>
          <span className="bridge-react b-d">E2 · 转移乙酰基</span>
          <span className="bridge-react b-e">E3 · 再氧化</span>
        </>
      )}
      {!s && (
        <button className="to-tca nopan nodrag" onClick={() => go('tca', 'T01')}>
          进入 TCA <ArrowRight size={16} />
        </button>
      )}
      {!s ? (
        <div className="cofactor-guide">
          <div className="cofactor-row">
            {roles.map((v, i) => (
              <button
                key={v.factor}
                className="nopan nodrag"
                aria-pressed={i === index}
                onClick={() => choose(i)}
              >
                {mets[v.factor].short}
              </button>
            ))}
            <button className="nopan nodrag" onClick={() => show('challenge')}>
              练习分工 <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="role-text">
            <b>
              {item.part} · {termName(mets[item.factor], m.lang)}
            </b>
            <span>{item.task}</span>
          </div>
        </div>
      ) : (
        <div className="bridge-prompt">
          {visible ? enzyme('P01').zh : '连接反应'}
          <small>{visible ? reference(r) : '按当前计量口径作答'}</small>
        </div>
      )}
    </>
  )
}

export function Membrane() {
  const { active, session } = useApp()
  if (!canReveal(session, 'T06') || !active('regulation')) return null
  return (
    <g>
      <path d="M76 583C105 741 201 694 220 705" fill="none" stroke="#1e3548" strokeWidth="25" />
      <path
        d="M76 583C105 741 201 694 220 705"
        fill="none"
        stroke="#42617e"
        strokeWidth="19"
        strokeDasharray="2 6"
      />
      <text x="32" y="735" fill="#94b7d8" fontSize="15" textAnchor="start">
        内膜 · II
      </text>
    </g>
  )
}
export function TransportNote() {
  return (
    <p className="transport-note">
      <ArrowDown size={15} />
      胞质形成的丙酮酸需转运至线粒体基质，转运不计作反应。
    </p>
  )
}

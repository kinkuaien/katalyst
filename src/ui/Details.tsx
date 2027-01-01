import {
  ArrowRight,
  ArrowLeftRight,
  Minus,
  Plus,
  LockKeyhole,
  PanelRightClose,
  MapPin,
  BookOpen,
  GitBranch,
  X,
  Zap,
  FlaskConical,
  SlidersHorizontal,
} from 'lucide-react'
import { useApp, pad } from './context'
import { StepNav, Source, Tag, Icon } from './Common'
import {
  equation,
  enzyme,
  reaction,
  balance,
  mets,
  termName,
  paths,
  signed,
  reference,
  tally,
  scopeTitle,
} from '../domain/catalog'
import type { Step } from '../domain/types'
import { TransportNote } from '../map/PathExtras'
import { Carbon, Jump } from '../map/Diagram'
import { layouts } from '../map/layout'

// Reuse the actual diagram coordinates to orient the reader after panning.
// Kept out of exercises, including the post-answer explanation.
function StepTrace({ step }: { step: Step }) {
  const { path, active } = useApp()
  const layout = layouts[path.id]
  const edge = layout.edges[step.code]
  if (!edge || path.steps.length < 2) return null
  const key = active('regulation') && reaction(step).regulations.length > 0
  return (
    <svg
      className="step-trace"
      viewBox={[-12, -12, layout.w + 24, layout.h + 24].join(' ')}
      aria-hidden="true"
      fill="none"
    >
      <g stroke="currentColor" strokeWidth="15" strokeLinecap="round">
        {Object.values(layout.edges).map(({ d }, i) => (
          <path key={i} d={d.join(' ')} />
        ))}
      </g>
      {layout.nodes.map(({ key, x, y }) => (
        <circle key={key} cx={x} cy={y} r="29" fill="currentColor" />
      ))}
      <g fill={key ? 'var(--print-key)' : 'var(--mint)'}>
        <circle cx={edge.x} cy={edge.y} r="73" opacity=".18" />
        <circle cx={edge.x} cy={edge.y} r="44" stroke="var(--pane)" strokeWidth="13" />
      </g>
    </svg>
  )
}

export function SectionContent({ step, condensed = false }: { step: Step; condensed?: boolean }) {
  const { m, session } = useApp()
  const scope = session?.scope ?? m.scope
  const r = reaction(step)
  const [input, dir, output] = equation(step, scope)
  const net = balance([step], scope)
  const e = enzyme(step)
  const repeat = scope === 'glucose' ? step.runs : 1
  const tokens = Object.keys(net).filter(
    (k) => ['atp', 'nadh', 'fadh', 'gtp', 'co2'].includes(k) && net[k] !== 0,
  )
  return (
    <>
      <div className="detail-heading">
        {!condensed && !session && <StepTrace step={step} />}
        <div className="step-kicker">
          <span>{step.code}</span>
          {r.reversible ? (
            <Tag>
              <ArrowLeftRight />
              可逆
            </Tag>
          ) : (
            <Tag tone="amber">
              <LockKeyhole />
              基本不可逆
            </Tag>
          )}
        </div>
        <h2>{e.short}</h2>
        <h3>{termName(e, m.lang)}</h3>
        {m.lang === 'bi' && <p className="english">{e.en}</p>}
      </div>
      <section className="equation">
        <div className="meta-row">
          <span>反应式</span>
          <span>课堂简式{repeat > 1 ? ' · × ' + repeat : ''}</span>
        </div>
        <div className="chem-line" data-equation>
          <span>{input}</span>
          <strong>{dir}</strong>
          <span>{output}</span>
        </div>
        <div className="row flow-names">
          <span>{step.inputs.map((k) => termName(mets[k], m.lang)).join(' + ')}</span>
          {r.reversible ? <ArrowLeftRight size={18} /> : <ArrowRight size={18} />}
          <span>{step.outputs.map((k) => termName(mets[k], m.lang)).join(' + ')}</span>
        </div>
      </section>
      <div className="facts">
        <div>
          <span>
            <Zap size={15} />
            本步收支
          </span>
          <b>
            {tokens.length
              ? tokens.map((k) => (
                  <span className={k} key={k}>
                    {signed(net[k])} {mets[k].short}
                    {k === 'fadh' ? ' 当量' : ''}
                  </span>
                ))
              : '无直接变化'}
          </b>
        </div>
        <div>
          <span>
            <MapPin size={15} />
            发生位置
          </span>
          <b>{r.compartment}</b>
        </div>
        {r.factors.length > 0 && (
          <div>
            <span>
              <FlaskConical size={15} />
              辅助因子
            </span>
            <b>{r.factors.map((k) => mets[k].short).join('、')}</b>
          </div>
        )}
      </div>
      <section className="explain">
        <h4>{r.action}</h4>
        <p>{r.significance}</p>
      </section>
      {r.via && (
        <details className="inner-steps">
          <summary>展开顺乌头酸中间体</summary>
          <p>
            {mets[step.inputs[0]].zh} ⇌ {mets[r.via.met].zh} + H₂O
          </p>
          <small>脱水 · Rhea {r.via.first}</small>
          <p>
            {mets[r.via.met].zh} + H₂O ⇌ {mets[step.outputs[0]].zh}
          </p>
          <small>加水 · Rhea {r.via.second}</small>
        </details>
      )}
      {r.roles && (
        <details className="inner-steps">
          <summary>五种辅助因子的分工</summary>
          {r.roles.map((v) => (
            <p key={v.factor}>
              <b>
                {v.part} · {mets[v.factor].short}
              </b>
              　{v.task}
            </p>
          ))}
        </details>
      )}
      {r.regulations.length > 0 && (
        <section className="reg-list">
          <h4>
            <SlidersHorizontal size={15} />
            关键调控
          </h4>
          {r.regulations.map((g) => (
            <div key={g.id} className={g.sign}>
              <div className="regulator">
                {g.sign === 'up' ? <Plus /> : <Minus />}
                <b>{g.label}</b>
                <span>{g.sign === 'up' ? '激活' : '抑制'}</span>
              </div>
              <p>{g.note}</p>
            </div>
          ))}
        </section>
      )}
      <Source r={r} />
      {step.code === 'P01' && !condensed && (
        <>
          <TransportNote />
          <Jump to="tca">进入三羧酸循环</Jump>
        </>
      )}
      {step.code === 'T01' && !condensed && <Jump to="bridge">查看乙酰辅酶 A 的来源</Jump>}
      {!condensed && step.code === 'G10' && <Jump to="bridge">进入丙酮酸氧化</Jump>}
    </>
  )
}
export function Comparison({ step }: { step: Step }) {
  if (step.code !== 'G03') return null
  return (
    <div className="comparison">
      {[paths.glycolysis.steps[0], step].map((s, i) => (
        <div key={s.id}>
          <span>
            {s.code} · {enzyme(s).zh}
          </span>
          <b>
            {i ? 'F6P' : '葡萄糖'} <ArrowRight size={13} /> {mets[s.outputs[0]].short}
          </b>
          <span>磷酸化位置 C{i ? 1 : 6}</span>
          <small>{reference(reaction(s))}</small>
        </div>
      ))}
    </div>
  )
}
function Substance() {
  const { m, revise, go } = useApp()
  const term = mets[m.focus!]
  return (
    <>
      <div className="substance">
        <Carbon n={term.carbon} />
        <h2>{termName(term, m.lang)}</h2>
        <p>
          {term.en} · {term.short}
        </p>
        <p>主链碳数 {term.carbon}</p>
      </div>
      {(['outputs', 'inputs'] as const).map((key) => {
        const linked = Object.values(paths).flatMap((p) =>
          p.steps.filter((s) => s[key].includes(term.id)).map((s) => ({ s, p })),
        )
        return (
          <section key={key} className="related">
            <h4 className={key === 'outputs' ? 'makes' : 'uses'}>
              <GitBranch size={16} />
              {key === 'outputs' ? '生成它的反应' : '消耗它的反应'}
            </h4>
            {!linked.length && <p>当前收录范围内没有对应反应。</p>}
            {linked.map(({ s, p }) => (
              <button key={s.id} onClick={() => go(p.id, s.code)}>
                <span>
                  <small>
                    {p.zh} · {s.code} · {reaction(s).compartment}
                  </small>
                  <b>{enzyme(s).zh}</b>
                </span>
                <ArrowRight size={18} />
              </button>
            ))}
          </section>
        )
      })}
      <p className="hint">按当前通路的主方向列出。可逆反应也可沿反向进行。</p>
      <button
        className="wide secondary"
        onClick={() =>
          revise((d) => {
            delete d.focus
          })
        }
      >
        返回反应详情
      </button>
    </>
  )
}
function Overview() {
  const { m, path, select } = useApp()
  const scope = path.id === 'glycolysis' ? 'glucose' : m.scope
  const total = tally(path, path.steps.length, scope)
  return (
    <section className="overview">
      <h2>{path.zh}</h2>
      <p>{path.overview}</p>
      <h4>{scopeTitle(path, scope)}</h4>
      <div className="facts">
        {path.counts.map((k) => (
          <div key={k}>
            <span>
              {mets[k].short}
              {k === 'fadh' ? ' 当量' : ''}
            </span>
            <b>{signed(total[k] ?? 0)}</b>
          </div>
        ))}
      </div>
      <p>播放从零开始。右侧收支会随所选反应变化。</p>
      <button className="secondary wide" onClick={() => select(path.steps[0].code)}>
        查看第 1 步
      </button>
      <p className="hint">
        {m.scope === 'unit' && path.id === 'glycolysis'
          ? '单次模式只改变本步数据。糖酵解的累计值始终按每分子葡萄糖计算。'
          : '同一反应按实际执行次数计入。'}
      </p>
    </section>
  )
}
export function Details() {
  const { m, path, step, setPanel, small, show } = useApp()
  const reset = m.selected[path.id] === 'reset'
  return (
    <aside className="inspector details" aria-label="通路详情">
      <div className="inspector-top">
        <span>{m.focus ? '代谢物' : reset ? '通路概览' : '反应详情'}</span>
        {!m.focus && !reset && (
          <>
            <span className="mono">
              {pad(path.steps.indexOf(step) + 1)} / {pad(path.steps.length)}
            </span>
            <StepNav />
          </>
        )}
        <Icon label="收起详情" onClick={() => setPanel(false)}>
          {small ? <X /> : <PanelRightClose />}
        </Icon>
      </div>
      <div className="inspector-body" key={m.focus ?? m.selected[path.id]}>
        {m.focus ? <Substance /> : reset ? <Overview /> : <SectionContent step={step} />}
        {!m.focus && (
          <button className="secondary wide exercise" onClick={() => show('challenge')}>
            <BookOpen size={17} />
            专项练习
          </button>
        )}
      </div>
    </aside>
  )
}

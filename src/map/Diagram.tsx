import { Check, LockKeyhole, CircleAlert, CornerDownRight } from 'lucide-react'
import type { CSSProperties } from 'react'
import { RingCenter, BridgeNotes, Membrane } from './PathExtras'
import { poolMark, regulation } from './marks'
import { routes } from '../data/routes'
import { layouts } from './layout'
import type { Position, Link, Place } from './layout'
import {
  steps,
  enzyme,
  mets,
  paths,
  balance,
  reaction,
  termName,
  stepFor,
  signed,
  label,
} from '../domain/catalog'
import { fields, pendingErrors, sessionProducts } from '../domain/grading'
import { productParts } from '../data/sugars'
import { canReveal, examActive } from '../domain/session'
import { useApp } from '../ui/context'

const at = ({ x, y }: Place): CSSProperties => ({ left: x, top: y })
export function Carbon({ n }: { n: number }) {
  const points =
    n === 6
      ? [
          [5, 12],
          [14, 6],
          [23, 12],
          [23, 22],
          [14, 28],
          [5, 22],
        ]
      : n === 5
        ? [
            [4, 14],
            [14, 6],
            [24, 14],
            [20, 26],
            [8, 26],
          ]
        : n === 4
          ? [
              [4, 21],
              [11, 11],
              [18, 21],
              [25, 11],
            ]
          : n === 3
            ? [
                [4, 21],
                [14, 12],
                [24, 21],
              ]
            : n === 2
              ? [
                  [7, 21],
                  [21, 12],
                ]
              : [[14, 16]]
  return (
    <svg className="carbon" aria-hidden="true" width="33" height="34" viewBox="0 0 29 34">
      <polyline
        points={(n > 4 ? [...points, points[0]] : points).map((p) => p.join(',')).join(' ')}
        stroke="currentColor"
        strokeWidth="1.7"
        fill="none"
        opacity=".78"
      />
      {points.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="3.25"
          fill="currentColor"
          stroke="var(--molecule)"
          strokeWidth=".85"
        />
      ))}
    </svg>
  )
}
function Molecule({ n, compact }: { n: Position; compact: boolean }) {
  const { m, path, session: s, active, select, revise, setPanel, play } = useApp()
  const molecule = mets[n.met]
  const end = n.met === path.end
  const start = n.met === path.start
  const isReviewTarget =
    s?.mode === 'review' &&
    s.keys.some((k) => k.endsWith(':products') && stepFor(k).outputs.includes(n.met))
  const role = path.anchor && start ? 'entry' : 'products'
  const answering =
    s &&
    n.from &&
    stepFor(s.current)?.code === n.from &&
    !examActive(s) &&
    s.cards[s.current].usedBank &&
    !s.cards[s.current].success &&
    fields(s, s.current).includes(role)
  const index = role === 'products' && answering ? stepFor(s.current).outputs.indexOf(n.met) : undefined
  const producer =
    s && !examActive(s) && n.from
      ? s.keys.find((k) => stepFor(k)?.code === n.from && pendingErrors(s.cards[k]).includes(role))
      : undefined
  const mark =
    s && producer
      ? sessionProducts(s, producer, role).slots[
          role === 'entry' ? 0 : stepFor(producer).outputs.indexOf(n.met)
        ]
      : undefined
  const chosen = mark
    ? mark.value || '未填'
    : answering
      ? productParts(s.cards[s.current].draft[role])[index ?? 0]
      : ''
  const visible =
    !mark &&
    !answering &&
    !isReviewTarget &&
    (!s ||
      (s.mode === 'single'
        ? s.singleTarget !== 'products' || (!!path.anchor && start) || !n.from || canReveal(s, n.from)
        : (path.anchor ? n.met === path.anchor : path.id === 'bridge' ? start : start || end) ||
          !n.from ||
          canReveal(s, n.from)))
  const focus = m.focus === n.met
  const code = m.selected[path.id]
  const current = !s && !m.focus && steps[code]
  // GAP appears both immediately after the split and in the combined pool.
  const outgoing = current && current.outputs.includes(n.met) && (n.from === code || path.anchor === n.met)
  const incoming = current && current.inputs.includes(n.met) && (n.met !== 'gap' || n.key === 'pool')
  const unit = (s?.scope ?? m.scope) === 'unit'
  const qty = unit && !n.key.includes('pool') ? 1 : (n.count ?? 1)
  const name = termName(molecule, m.lang)
  const special = start || end
  const tight = n.narrow || compact
  const title = visible
    ? (qty > 1 ? qty + ' × ' : '') + name + (m.lang === 'bi' ? ' · ' + molecule.en : '')
    : path.anchor && start
      ? '环外底物空位'
      : '第 ' + Number(n.from?.slice(1)) + ' 步产物空位'
  const choose = () => {
    play(false)
    if (s) {
      const k = n.from && s.keys.find((v) => stepFor(v)?.code === n.from)
      if (k) select(k)
      else setPanel(true)
      return
    }
    revise((d) => {
      d.focus = focus ? undefined : n.met
    })
    if (!document.querySelector('[data-full-map]')) setPanel(true)
  }
  return (
    <button
      type="button"
      data-position={
        visible && !s
          ? start
            ? 'start'
            : end
              ? 'end'
              : n.met === path.anchor
                ? 'anchor'
                : 'intermediate'
          : undefined
      }
      data-node={visible ? n.key : 'slot-' + n.from}
      data-mark={mark ? (mark.correct ? 'right' : 'wrong') : undefined}
      data-session-slot={answering ? role : undefined}
      data-product-index={index}
      data-rack-slot={answering ? 'product' : undefined}
      disabled={!!s && (!n.from || !s.keys.some((v) => stepFor(v)?.code === n.from))}
      className={[
        'metabolite',
        'nodrag',
        'nopan',
        special ? 'terminal' : '',
        !s ? poolMark(n.met) : '',
        focus ? 'focus' : '',
        outgoing ? 'reaction-out' : incoming ? 'reaction-in' : '',
        n.narrow ? 'narrow' : '',
        !visible ? 'masked' : '',
      ].join(' ')}
      style={at(n)}
      aria-label={
        visible ? undefined : (mark ? chosen + (mark.correct ? ' 正确' : ' 有误') : '?') + ' · ' + title
      }
      aria-description={
        visible ? title + (active('carbon') ? '，' + molecule.carbon + ' 碳骨架' : '') : undefined
      }
      title={visible ? title : undefined}
      onClick={choose}
    >
      {visible ? (
        <>
          {active('carbon') && !n.narrow && !compact && <Carbon n={molecule.carbon} />}
          <span className="mol-text">
            <strong className={name.length > 10 || (name.length >= 8 && qty > 1) ? 'long' : ''}>
              {qty > 1 && <b className="qty">{qty} × </b>}
              {tight && (!special || m.lang === 'en')
                ? molecule.short
                : m.lang === 'en' && name.length > 14
                  ? molecule.short
                  : name}
            </strong>
            {!compact && !n.narrow && (
              <small>
                {m.lang === 'bi'
                  ? molecule.en.length > 23
                    ? molecule.short
                    : molecule.en
                  : m.lang === 'en' && name.length > 14
                    ? molecule.en
                    : molecule.short}
              </small>
            )}
            {n.narrow && !compact && m.lang !== 'en' && <small>{molecule.zh}</small>}
          </span>
        </>
      ) : (
        <span className="blank-mol">
          {chosen ? <span className="placed-term">{chosen}</span> : '?'}
          {mark && (
            <span aria-hidden="true" className="slot-verdict">
              {mark.correct ? '✓' : '×'}
            </span>
          )}
        </span>
      )}
    </button>
  )
}
type EdgeProps = { code: string; link: Link; compact: boolean; expanded: boolean }
function useEdge(code: string) {
  const { m, session: s, step } = useApp()
  const key = s?.keys.find((k) => stepFor(k)?.code === code)
  const c = (key && s?.cards[key]) || undefined
  const focus = m.focus && !s
  const selected =
    m.selected[s?.path ?? m.path] !== 'reset' &&
    !focus &&
    (s ? stepFor(s.current)?.code === code : step.code === code)
  const visible = canReveal(s, code) || (s?.mode === 'single' && s.singleTarget === 'products')
  const onlyName = !!s && s.mode === 'single' && key
  const errors = s && !examActive(s) ? pendingErrors(c) : []
  const status = c?.success ? 'solved' : errors.length ? 'mistake' : c?.spent ? 'filled' : ''
  const relation = focus
    ? steps[code].inputs.includes(m.focus!)
      ? 'uses'
      : steps[code].outputs.includes(m.focus!)
        ? 'makes'
        : 'muted'
    : ''
  return { s, key, selected, visible, status, relation, onlyName, errors }
}
function Arrows({ code, link }: EdgeProps) {
  const { selected, relation, visible, onlyName, s, errors } = useEdge(code)
  const wrongDirection = errors.includes('direction')
  const { active } = useApp()
  const shown = visible || onlyName
  const color = !shown ? 'quiet' : !s && active('regulation') && regulation(code) ? 'key' : 'base'
  const start = shown && reaction(code).reversible ? 'url(#arrow-' + color + ')' : undefined
  return (
    <g
      className={'wires ' + relation + ' ' + (selected ? 'lit' : '')}
      data-mark={wrongDirection ? 'wrong' : undefined}
      stroke={wrongDirection ? 'var(--rose)' : 'var(--wire-' + color + ')'}
      fill="none"
      strokeWidth={selected ? 2.9 : 1.9}
    >
      {selected &&
        shown &&
        link.d.map((d, i) => <path key={'wash-' + i} d={d} strokeWidth={12} opacity={0.12} />)}
      {link.d.map((d, i) => (
        <path
          key={i}
          d={d}
          markerEnd={shown ? 'url(#arrow-' + color + ')' : undefined}
          markerStart={i === 0 ? start : undefined}
          strokeDasharray={shown ? undefined : '5 5'}
        />
      ))}
    </g>
  )
}
function Badge({ code, link, compact, expanded }: EdgeProps) {
  const { m, select, active, path } = useApp()
  const { s, key, selected, visible, status, relation, onlyName, errors } = useEdge(code)
  const r = reaction(code),
    e = enzyme(code)
  const shown = visible || onlyName
  const answering =
    !!s &&
    !!key &&
    key === s.current &&
    !visible &&
    !examActive(s) &&
    s.cards[key].usedBank &&
    !s.cards[key].success &&
    fields(s, key).includes('enzyme')
  const enzymeError = errors.includes('enzyme')
  const amounts = path.counts.filter((k) => errors.includes(k))
  const issues = [
    errors.includes('direction') && '方向',
    amounts.length > 1 ? '收支' : amounts.length ? (mets[amounts[0]]?.short ?? label(amounts[0])) : '',
  ]
    .filter(Boolean)
    .join('·')
  const chosen = s && key && (answering || enzymeError) ? s.cards[key].draft.enzyme : ''
  const values = balance([steps[code]], s?.scope ?? m.scope)
  const energy = path.counts.filter(
    (k) =>
      values[k] &&
      (k === 'atp' || k === 'gtp'
        ? active('energy')
        : k === 'nadh' || k === 'fadh'
          ? active('redox')
          : active('carbon')),
  )
  const isKey = !s && visible && r.regulations.length > 0 && active('regulation')
  const initial = Number(code.slice(1))
  const title =
    (path.steps.length === 1 ? '连接反应' : '第 ' + initial + ' 步') +
    (visible ? ' · ' + termName(e, m.lang) + ' · ' + e.short : '') +
    (status === 'solved'
      ? ' 已完成'
      : status === 'mistake'
        ? ' 请检查' + errors.map(label).join('、')
        : status === 'filled'
          ? ' 已填'
          : '')
  const body = !visible
    ? status === 'solved'
      ? '已完成'
      : status === 'mistake'
        ? '待纠正'
        : status === 'filled'
          ? '已填写'
          : '待填写'
    : e.short
  return (
    <button
      type="button"
      data-step={code}
      data-mark={status === 'mistake' ? 'wrong' : undefined}
      data-rack-slot={answering ? 'enzyme' : undefined}
      data-session-slot={answering ? 'enzyme' : undefined}
      aria-description={title}
      aria-pressed={selected}
      title={title}
      onClick={() => select(key ?? code)}
      disabled={!!s && !key}
      style={at(link)}
      className={[
        'edge-hit',
        'nodrag',
        'nopan',
        link.side,
        relation,
        status,
        selected ? 'selected' : '',
        isKey ? 'key-step' : '',
      ].join(' ')}
    >
      <span className="number">
        {status === 'solved' ? (
          <Check size={19} />
        ) : status === 'mistake' ? (
          <CircleAlert size={19} />
        ) : (
          code.slice(1)
        )}
      </span>
      {(!compact || !s) && (
        <span className={'enz ' + (!visible ? 'obscure' : '')}>
          <span
            data-mark={enzymeError ? 'wrong' : undefined}
            className={chosen ? 'placed-term' : undefined}
          >
            {enzymeError && '× '}
            {chosen || (enzymeError ? '酶未填' : body)}
          </span>
          {issues && (
            <span className="count-errors" data-mark="wrong">
              × {issues}
            </span>
          )}
          {isKey && <LockKeyhole size={13} strokeWidth={2.2} aria-label="基本不可逆" />}
          {visible && !compact && (expanded || !s) && !link.tight && <small>{termName(e, m.lang)}</small>}
          {isKey && !compact && <em className="regulation">{regulation(code)}</em>}
        </span>
      )}
      {shown && energy.length > 0 && (!compact || !s) && (
        <span className="tokens">
          {energy.map((k) => (
            <span key={k} className={'token ' + k}>
              {signed(values[k])} {mets[k].short}
            </span>
          ))}
        </span>
      )}
    </button>
  )
}
function GlycolysisLinks() {
  const { study, go } = useApp()
  const branches = [
    ['丙酮酸氧化', 382, 40, 'M466 40H446'],
    ['糖原合成', 381, 170, 'M283 172H320'],
    ['磷酸戊糖途径 · 氧化阶段', 381, 218, 'M307 172V218H315'],
    ['磷酸戊糖途径 · 非氧化阶段', 431, 568, 'M357 568H370'],
  ] as const
  return (
    <>
      <svg className="gly-outlets" viewBox="0 0 760 752" aria-hidden="true">
        {branches.map(([name, , , d]) => (
          <path key={name} d={d} />
        ))}
      </svg>
      {branches.map(([name, x, y]) => {
        const route = routes.find((r) => r.name === name)!
        const label = name
          .replace('磷酸戊糖途径 · 氧化阶段', '磷酸戊糖氧化')
          .replace('磷酸戊糖途径 · 非氧化阶段', '戊糖碳重排')
        return (
          <button
            type="button"
            key={name}
            className="map-outlet nopan nodrag"
            style={{ left: x, top: y }}
            onClick={() => (route.full ? go(route.full) : study(route.key))}
            title={name}
            aria-label={label + ' ↗ · ' + name}
          >
            {label} ↗
          </button>
        )
      })}
    </>
  )
}

export function Diagram({ zoom }: { zoom: number }) {
  const { path, session: s } = useApp()
  const layout = layouts[path.id]
  const props = (code: string): EdgeProps => ({
    code,
    link: layout.edges[code],
    compact: zoom < 0.6,
    expanded: zoom > 1.32,
  })
  const masked = s && path.id === 'glycolysis' && !canReveal(s, 'G05') && s.mode !== 'single'
  return (
    <div
      className={'diagram ' + path.id + (zoom < 0.6 ? ' compact' : '') + (masked ? ' blind' : '')}
      style={
        { width: layout.w, height: layout.h, '--hit': Math.max(54, 44 / zoom) + 'px' } as CSSProperties
      }
    >
      {!s && (
        <svg width={layout.w} height={layout.h} aria-hidden="true" className="lesson-fields">
          {path.id === 'glycolysis' ? (
            <>
              <rect x={10} y={4} width={326} height={460} rx={26} fill="var(--honey)" />
              <rect x={10} y={472} width={326} height={271} rx={26} fill="var(--ice)" />
              <rect x={408} y={4} width={342} height={739} rx={26} fill="var(--tea)" />
              <g textAnchor="middle" fontSize={zoom < 0.6 ? 22 : 17} fontWeight={650}>
                <text x={48} y={51} fill="var(--amber)">
                  投入
                </text>
                <text x={48} y={505} fill="var(--blue)">
                  裂解
                </text>
                <text x={704} y={364} fill="var(--mint)">
                  产能
                </text>
              </g>
            </>
          ) : path.id === 'bridge' ? (
            <>
              <rect x={21} y={10} width={758} height={131} rx={22} fill="var(--ice)" />
              <rect x={27} y={164} width={746} height={534} rx={20} fill="var(--tea)" />
            </>
          ) : path.anchor ? (
            <circle cx={421} cy={443} r={135} fill="var(--tea)" />
          ) : null}
        </svg>
      )}
      {!s && zoom >= 0.6 && path.id === 'glycolysis' && <GlycolysisLinks />}
      {path.id === 'bridge' && <BridgeNotes />}
      {path.anchor && <RingCenter />}
      <svg width={layout.w} height={layout.h} aria-hidden="true" className="connections">
        <defs>
          {['base', 'key', 'quiet', 'matter'].map((k) => (
            <marker
              key={k}
              id={'arrow-' + k}
              markerWidth="10"
              markerHeight="10"
              refX="8"
              refY="5"
              orient="auto-start-reverse"
              markerUnits="userSpaceOnUse"
            >
              <path d="M0 1 10 5 0 9 1.5 5Z" fill={'var(--wire-' + k + ')'} />
            </marker>
          ))}
        </defs>
        {path.anchor && <Membrane />}
        {path.id === 'glycolysis' && (
          <path
            d="M284 597V648Q284 663 269 663H209Q184 663 184 676"
            fill="none"
            stroke="var(--wire-base)"
            strokeWidth="1.9"
            strokeDasharray={masked ? '5 5' : undefined}
            markerEnd={masked ? undefined : 'url(#arrow-base)'}
          />
        )}
        {path.steps.map((t) => (
          <Arrows key={t.code} {...props(t.code)} />
        ))}
      </svg>
      {layout.nodes.map((n) => (
        <Molecule key={n.key} n={n} compact={zoom < 0.6} />
      ))}
      {path.steps.map((t) => (
        <Badge key={t.code} {...props(t.code)} />
      ))}
    </div>
  )
}
export function Jump({ to, children }: { to: string; children: string }) {
  const { go } = useApp()
  if (!paths[to]) return null
  return (
    <button className="jump" onClick={() => go(to, paths[to].steps[0].code)}>
      <CornerDownRight />
      {children}
    </button>
  )
}

import { readingScale } from './FlowStops'
import type { ChoiceBoard } from './useChoiceBoard'
import type { CSSProperties } from 'react'
import { useViewportStore } from '@xyflow/react'
import { molecule, type SugarStep } from '../data/sugars'
import { stepFeedback } from '../domain/rebuild'
import type { Language, MapDrill, SugarRound } from '../domain/types'
import { pad, useApp } from '../ui/context'
import { screenPens, controlPoint, changeType, poolMark } from './marks'
import { Carbon } from './Diagram'
import { compactOutlet } from './plans/outlets'
import { inkPath, outletPath, type Box, type RouteLayout } from './plans/geometry'

export const layerOptions = ['全部', '酶与过程', '辅因子', '只看底物'] as const
export function CarbonBalance({ step }: { step: SugarStep }) {
  const atoms = (ids: string[]) => ids.map((id) => molecule(id).carbon + 'C').join(' + ')
  return (
    <p className="balance-reading" aria-label="碳数核对">
      <span>{step.runs > 1 ? '每次' : '碳数'}</span>
      <b>
        {atoms(step.inputs)} {step.rev ? '⇌' : '→'} {atoms(step.outputs)}
      </b>
      {step.runs > 1 && <span>× {step.runs}</span>}
    </p>
  )
}
export function term(id: string, lang: Language) {
  const mol = molecule(id)
  return lang === 'en'
    ? mol.en || mol.short
    : lang === 'zh' || mol.zh === mol.short
      ? mol.zh
      : mol.zh + ' · ' + mol.short
}
export function masks(map: RouteLayout, name: string, round?: SugarRound, kind?: MapDrill) {
  const pending = round?.order.slice(round.index) ?? []
  const feedback = map.gates.map((_, i) => (round ? stepFeedback(name, round, i, kind) : undefined))
  const fields = feedback.map((item) => item?.hidden ?? [])
  const slots = map.pools.map((p) => {
    // A shared pool belongs to the step being answered, even when another
    // producer is still pending. Keep a cycle's starting point readable until
    // it becomes the product of the active closing reaction.
    const current = pending[0]
    if (current !== undefined && p.madeBy.includes(current)) return fields[current][1] ? current : undefined
    if (p.anchor && (!kind || kind === 'pair')) return undefined
    const error = p.madeBy.find((i) => feedback[i]?.wrong[1])
    if (error !== undefined) return error
    return p.madeBy.find((i) => fields[i][1])
  })
  const products = slots.map((step, pool) => {
    if (step === undefined) return
    const review = feedback[step]?.products
    if (!review) return
    const parts = review.slots.filter(
      (_, j) => map.gates[step].outputs[j] === (map.pools[pool].copyOf ?? pool),
    )
    const wrong = parts.some((part) => !part.correct)
    return { mark: wrong ? 'wrong' : 'right', text: parts.map((part) => part.value || '未填').join(' + ') }
  })
  const mistakes = feedback.map((f) => !!f?.wrong.some(Boolean))
  return { pending, fields, slots, feedback, products, mistakes }
}
const at = (box: Box): CSSProperties => ({ left: box.x, top: box.y, width: box.w, height: box.h })

// Allow for variable-width Latin labels and a second line when the box is
// narrow. The dimensions of a port never depend on the visibility of a cue.
const letters = (s: string) =>
  Array.from(s).reduce((n, c) => n + (/[-. ·,]/.test(c) ? 0.42 : /[ -~]/.test(c) ? 0.72 : 1.02), 0)
function poolType(s: string, width: number, zoom: number, sub: boolean): CSSProperties {
  const preferred = Math.min(zoom < 0.44 && !sub ? 30 : 25, Math.max(18.5, 14.5 / zoom))
  const line = width / letters(s)
  if (line >= (sub ? 13 : 18) || s.length <= 8) return { fontSize: Math.min(preferred, line) }
  return { fontSize: Math.max(10.5, Math.min(sub ? 14 : 20, line * 1.72)), textWrap: 'balance' }
}

// The dedicated drawing uses React Flow coordinates directly. Only the
// captions at the viewport edge need to update during a pan, never the map.
function OutletCaption({ outlet }: { outlet: RouteLayout['outlets'][number] }) {
  const { box, label } = outlet
  const short = compactOutlet(label)
  const edge = useViewportStore(({ transform: [x, , z], width }) => {
    const left = x + (box.x - box.w / 2) * z
    const right = left + box.w * z
    if (left >= 0 && right <= width) return ''
    // At high zoom both edges of the same label can be offscreen.
    if (left < 0 && right > width) return Math.round((width - left - right) / (2 * z))
    // Borrow space only on the side with the 34-unit dotted connector.
    const extend = left < 0 === outlet.side < 0
    const space = (Math.min(right, width) - Math.max(0, left)) / z + (extend ? 16 : 0)
    if (space < 37) return 'off-edge'
    const align = left < 0 ? 'align-right ' : 'align-left '
    return align + (extend ? 'extend ' : '') + (space >= short.width + 4 ? 'wrap' : 'arrow')
  })
  const mode = typeof edge === 'number' ? 'wrap' : edge
  const wrap = mode.endsWith('wrap')
  return (
    <span
      className={'outlet-caption ' + mode}
      style={{
        width: wrap ? short.width : undefined,
        transform: typeof edge === 'number' ? 'translateX(' + edge + 'px)' : undefined,
      }}
    >
      <span>{wrap ? short.text : label}</span>
      <span aria-hidden="true">↗</span>
    </span>
  )
}

type DrawingProps = {
  board?: ChoiceBoard
  map: RouteLayout
  active: number
  practice: boolean
  steps: SugarStep[]
  jump: (i: number) => void
  reveal: (b: Box) => void
  layer: string
  lang: Language
  mask: ReturnType<typeof masks>
  zoom: number
  carbon: boolean
  follow?: (key: string, step: number) => void
  markerPrefix?: string
  highlight?: boolean
}
export function RouteDrawing({
  map,
  active,
  steps,
  practice,
  jump,
  reveal,
  layer,
  lang,
  mask,
  zoom,
  carbon,
  follow,
  markerPrefix = 'route-arrow-',
  highlight = false,
  board,
}: DrawingProps) {
  const { study } = useApp()
  const palette = highlight ? { ...screenPens, base: 'var(--mint)' } : screenPens
  const compact = zoom < 0.72
  const numbers = map.traceCarbon && !practice && layer === '碳数图'
  const extensions = !practice && !numbers && layer !== '只看底物'
  const outlets = practice || compact || layer !== '全部' ? [] : map.outlets
  const { pending, fields, slots, feedback, products } = mask
  const names = map.pools.map((p, i) => {
    const masked = slots[i] !== undefined
    // Masked positions contain no molecule name, tooltip or carbon glyph.
    const mol = !masked ? molecule(p.id) : undefined
    const label = mol && (lang === 'en' ? mol.en || mol.short : mol.zh)
    const short =
      mol &&
      label &&
      (((!!follow || letters(label) > 10) &&
        compact &&
        lang !== 'zh' &&
        letters(mol.short) < letters(label)) ||
        (zoom < 0.44 && lang !== 'zh' && mol.short.length < label.length) ||
        label.length > 18 ||
        (lang === 'en' && label.length > 14))
        ? mol.short
        : label
    const skeleton =
      mol && carbon && !map.traceCarbon && !compact && mol.carbon > 0 && short && short.length < 9
    const sub =
      mol &&
      lang === 'bi' &&
      mol.short !== short &&
      short &&
      short.length < 11 &&
      mol.short.length < 20 &&
      (!compact || map.traceCarbon || zoom >= 0.58)
    const counted = map.traceCarbon && carbon && !practice && p.count > 1
    const count = !counted && p.count > 1 ? p.count + ' × ' : ''
    const extra = !practice && carbon && map.traceCarbon && mol?.carbon ? mol.carbon + 'C' : ''
    const info = [sub && mol?.short, counted ? extra + ' × ' + p.count : extra, !practice && p.hint]
      .filter(Boolean)
      .join(' · ')
    const width = p.box.w - (skeleton ? 53 : 14)
    const size = short ? poolType(count + short, width, zoom, !!info) : {}
    const subSize = info ? Math.min(zoom >= 0.83 ? 14.5 : 19, width / letters(info)) : undefined
    return { mol, label, short, skeleton, info, size, subSize, count }
  })
  const selected = map.gates[active]
  const input = selected?.inputs ?? [],
    output = selected?.outputs ?? []
  const next = (options: number[]) => {
    const possible = [...new Set(options)].filter((i) => !practice || pending.includes(i))
    const pos = possible.indexOf(active)
    return possible[pos + 1] ?? possible[0]
  }
  const regulated = (i: number) =>
    !practice && layer !== '只看底物' && layer !== '辅因子' && controlPoint(steps[i]) !== undefined
  return (
    <div
      className={'route-drawing' + (compact ? ' small-scale' : '')}
      data-carbon-trace={(map.traceCarbon && !practice) || undefined}
      data-numbers={numbers ? (zoom < readingScale ? 'compact' : 'full') : undefined}
      data-level={zoom < 0.44 ? 'overview' : compact ? 'compact' : 'full'}
      style={
        {
          width: map.width,
          height: map.height,
          '--overview-line': Math.max(2.4, 1.35 / zoom) + 'px',
          '--step-hit': Math.max(5, Math.min(16, 22 / zoom - 20)) + 'px',
        } as CSSProperties
      }
    >
      {!practice && (
        <svg width={map.width} height={map.height} className="compartments" aria-hidden="true">
          {map.compartments.map(({ outline, title }, i) => {
            const d = outline.map((p) => p.join(',')).join(' ')
            return (
              <g key={i}>
                <title>{title}</title>
                <polyline points={d} stroke="var(--wire-control)" strokeWidth={5} />
                <polyline points={d} stroke="var(--paper)" strokeWidth={2} />
              </g>
            )
          })}
        </svg>
      )}
      {map.zones.map((z, i) => (
        <div
          key={i}
          className={'map-zone' + (!practice && /线粒体|基质|内膜/.test(z.title) ? ' matrix-label' : '')}
          style={at(z.box)}
          data-tone={practice ? undefined : z.tone}
          aria-hidden="true"
        >
          {z.tag && (
            <span
              style={{
                ...at(z.tag),
                left: z.tag.x - z.box.x + z.box.w / 2,
                top: z.tag.y - z.box.y + z.box.h / 2,
              }}
            >
              {practice ? '区域 ' + pad(i + 1) : z.title}
            </span>
          )}
        </div>
      ))}
      <svg className="connections" aria-hidden="true" width={map.width} height={map.height}>
        <defs>
          {Object.entries(palette).map(([k, c]) => (
            <marker
              key={k}
              id={markerPrefix + k}
              viewBox="0 0 12 12"
              refX={11}
              refY={6}
              markerWidth="12"
              markerHeight="12"
              orient="auto-start-reverse"
              markerUnits="userSpaceOnUse"
            >
              <path d="M0 1.4 L11 6 L0 10.6 L2 6 Z" fill={c} />
            </marker>
          ))}
        </defs>
        {outlets.map((o) => (
          <path
            key={o.key}
            d={outletPath(o)}
            stroke="var(--print-meta)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
        ))}
        {selected &&
          (highlight || !practice) &&
          map.lines.map((line, i) =>
            (highlight || line.step === active) && line.kind === 'material' ? (
              <path
                key={'wash-' + i}
                d={inkPath(line)}
                fill="none"
                stroke={regulated(line.step) ? palette.key : 'var(--mint)'}
                strokeWidth={line.step === active ? 12 : 8}
                opacity={highlight && line.step === active ? 0.22 : 0.13}
                strokeLinecap="round"
              />
            ) : null,
          )}
        {map.lines.map((line, i) => {
          if (line.reading && !extensions) return null
          const { step, port, kind } = line
          const selected = step === active
          const concealed = step >= 0 && fields[step][2]
          const paint = kind !== 'material' ? kind : concealed ? 'quiet' : regulated(step) ? 'key' : 'base'
          const marker = 'url(#' + markerPrefix + paint + ')'
          const wrongDirection = kind === 'material' && feedback[step]?.wrong[2]
          return (
            <path
              key={i}
              className={
                'route-wire ' +
                kind +
                (line.reading ? ' extension' : '') +
                (selected ? ' lit' : '') +
                (concealed ? ' hidden-direction' : '')
              }
              data-mark={wrongDirection ? 'wrong' : undefined}
              d={inkPath(line)}
              fill="none"
              stroke={wrongDirection ? 'var(--rose)' : palette[paint]}
              markerEnd={port >= 0 && !concealed ? marker : undefined}
              markerStart={
                line.reading === 'both' || (port < 0 && !concealed && steps[step].rev) ? marker : undefined
              }
            />
          )
        })}
      </svg>
      {outlets.map((o) => (
        <button
          type="button"
          key={o.key}
          className="map-outlet nopan nodrag"
          style={at(o.box)}
          aria-label={
            o.label +
            ' · ' +
            term(o.id, lang) +
            ' · 查看' +
            (o.label === o.name ? '' : o.name) +
            '第 ' +
            (o.step + 1) +
            ' 步'
          }
          onFocus={(e) => {
            if (e.target.matches(':focus-visible')) reveal(o.box)
          }}
          title={o.name + ' · 第 ' + (o.step + 1) + ' 步'}
          onClick={() => (follow ? follow(o.key, o.step) : study(o.key, 'explore', o.step))}
        >
          {follow ? (
            <>
              {o.label}
              <span aria-hidden="true">↗</span>
            </>
          ) : (
            <OutletCaption outlet={o} />
          )}
        </button>
      ))}
      {!practice &&
        !compact &&
        !numbers &&
        map.notes.map(
          (note, i) =>
            note &&
            regulated(i) && (
              <span className="map-regulator" key={i} style={at(note.box)}>
                <small>{pad(i + 1)}</small>
                {note.text}
              </span>
            ),
        )}
      {map.pools.map((p, i) => {
        const slot = slots[i],
          masked = slot !== undefined
        const answer = p.copyOf ?? i
        const target = slot ?? next([...p.usedBy, ...p.madeBy])
        const selected = input.includes(i) || output.includes(answer)
        const product = products[i]
        const picked = product?.text || (masked ? board?.preview(slot, 'product', answer) : '')
        const title = masked
          ? '第 ' + (slot + 1) + ' 步产物空位'
          : (p.count > 1 ? p.count + ' × ' : '') + term(p.id, lang)
        const { mol, label, short, skeleton, info, size, subSize, count } = names[i]
        return (
          <button
            type="button"
            key={i}
            data-pool={i}
            data-copy={p.copyOf}
            data-atoms={numbers ? mol?.carbon : undefined}
            data-position={
              practice
                ? undefined
                : p.anchor
                  ? 'anchor'
                  : !p.madeBy.length
                    ? 'start'
                    : !p.usedBy.length
                      ? 'end'
                      : undefined
            }
            data-mark={product?.mark}
            data-rack-slot={board && masked ? 'product' : undefined}
            data-rack-step={board ? slot : undefined}
            data-rack-pool={board && masked ? answer : undefined}
            data-armed={board?.armed?.pool === answer || undefined}
            className={[
              'map-pool',
              !practice ? poolMark(p.id, p.usedBy.length > 1) : '',
              'nopan',
              'nodrag',
              masked ? 'empty' : !p.madeBy.length || !p.usedBy.length || p.anchor ? 'boundary' : '',
              selected ? 'highlight' : '',
              output.includes(answer) ? 'destination' : '',
            ].join(' ')}
            aria-label={
              masked
                ? pad(slot + 1) +
                  (picked ? ' ' + picked + ' · ' : ' ? · ') +
                  (product ? (product.mark === 'wrong' ? '产物有误 · ' : '产物正确 · ') : '') +
                  title
                : undefined
            }
            aria-description={!masked && (numbers || short !== label) ? title : undefined}
            title={title}
            disabled={target === undefined}
            tabIndex={-1}
            onClick={(e) => {
              if (masked && board?.tap(e.currentTarget, 'product')) return
              if (target !== undefined) jump(target)
            }}
            style={at(p.box)}
          >
            {masked ? (
              <>
                <span className="slot-number">{pad(slot + 1)}</span>
                {product && (
                  <span aria-hidden="true" className="slot-verdict">
                    {product.mark === 'wrong' ? '×' : '✓'}
                  </span>
                )}
                {picked ? (
                  <span className="draft-piece">{picked}</span>
                ) : (
                  <span className="blank-sign">?</span>
                )}
              </>
            ) : numbers && mol ? (
              <span className="pool-name">
                <strong>
                  {mol.carbon}C{p.count > 1 && ' × ' + p.count}
                </strong>
                <span>{letters(mol.short) > 9 && p.hint ? p.hint : mol.short}</span>
              </span>
            ) : (
              mol &&
              short && (
                <>
                  {skeleton &&
                    (mol.carbon <= 6 ? (
                      <Carbon n={mol.carbon} />
                    ) : (
                      <span className="pool-carbon">C{mol.carbon}</span>
                    ))}
                  <span className={'pool-name' + (short.length > 8 ? ' longer' : '')}>
                    <strong style={size}>
                      {count}
                      {short}
                    </strong>
                    {info && <span style={{ fontSize: subSize }}>{info}</span>}
                  </span>
                </>
              )
            )}
          </button>
        )
      })}
      {extensions &&
        map.continuations.map(({ box, title, via }) => (
          <span className="map-endnote" key={title} style={at(box)}>
            <strong>{title}</strong>
            <span>{via}</span>
          </span>
        ))}
      {!practice &&
        layer === '全部' &&
        map.summaries.map(({ box, heading, balance, result }) => (
          <span className="map-summary" key={heading} style={at(box)}>
            <span>{heading}</span>
            <strong>{balance}</strong>
            <span>{result}</span>
          </span>
        ))}
      {map.repeats.map(({ box, step }) => (
        <button
          key={step}
          type="button"
          className="map-repeat nopan nodrag"
          data-repeat-active={step === active || undefined}
          data-mark={feedback[step]?.wrong[0] ? 'wrong' : undefined}
          data-rack-step={board && pending.includes(step) ? step : undefined}
          data-rack-slot={
            board && pending.includes(step)
              ? [fields[step][0] && 'enzyme', fields[step][4] && 'flow'].filter(Boolean).join(' ') ||
                undefined
              : undefined
          }
          aria-label={'第 ' + (step + 1) + ' 步的另一份'}
          style={at(box)}
          tabIndex={-1}
          disabled={practice && !pending.includes(step)}
          onClick={(e) => {
            if (board?.tap(e.currentTarget, fields[step][0] && board.tab !== 'flow' ? 'enzyme' : 'flow'))
              return
            jump(step)
          }}
        >
          <span className="gate-number">{pad(step + 1)}</span>
        </button>
      ))}
      {map.gates.map((gate, i) => {
        const s = steps[i],
          label = map.labels[i],
          hidden = fields[i]
        const review = feedback[i]
        const wrong = review?.wrong ?? []
        const extra = !!review?.products?.extra
        const secondary = [
          wrong[2] && '方向',
          wrong[3] && '次数',
          wrong[4] && '辅因子',
          extra && '产物多填',
        ]
          .filter(Boolean)
          .join('·')
        const gateError = wrong[0] || !!secondary
        const errors = [wrong[0] && '酶或过程', wrong[1] && !extra && '产物', secondary]
          .filter(Boolean)
          .join('、')
        const current = active === i
        const open = !practice || pending.includes(i)
        const solved = practice && !hidden.some(Boolean)
        const showCat = layer !== '只看底物' && layer !== '辅因子'
        const showFlow = layer !== '只看底物' && layer !== '酶与过程'
        const offered =
          board && open ? [hidden[0] && 'enzyme', hidden[4] && 'flow'].filter(Boolean).join(' ') : ''
        const chosenCat = hidden[0] && board?.preview(i, 'enzyme')
        const chosenFlow = hidden[4] && board?.preview(i, 'flow')
        const enzyme = wrong[0]
          ? chosenCat || review?.enzyme || '酶未填'
          : hidden[0]
            ? chosenCat || '待填'
            : s.cat[0]
        const flow =
          hidden[4] || hidden[1] || (!follow && showCat && !practice && s.flow === '无净辅因子变化')
            ? ''
            : s.flow
        const visible = showCat ? enzyme : flow
        const name =
          '第 ' +
          (i + 1) +
          ' 步' +
          (practice ? (solved ? ' · 已揭示' : ' · 待重建') : showCat ? ' · ' + enzyme : '')
        const details = [name, showFlow && flow, errors && '请检查' + errors].filter(Boolean).join(' · ')
        const concise =
          showCat &&
          s.cat[1] &&
          !hidden[0] &&
          s.cat[1].length < enzyme.length &&
          (zoom < 1.35 || (!follow && letters(enzyme) * 11 > (label?.w ?? 172))) &&
          ((compact && letters(enzyme) * 20 > (label?.w ?? 172)) ||
            letters(enzyme) * 14 > (label?.w ?? 172))
        // Keep feedback on direction/quantity separate from a corrected enzyme
        // whenever there is room for both lines on a fitted drawing.
        const oneLine = secondary && label && (label.h < 40 || zoom < 0.52)
        const action = !practice && showCat && gate.action
        const brief = !practice && showCat && !follow && (numbers || zoom < 1.15) && gate.brief
        const caption = oneLine
          ? [wrong[0] && '酶', secondary].filter(Boolean).join('·')
          : numbers && gate.action
            ? gate.action
            : brief
              ? brief
              : concise
                ? s.cat[1]
                : visible
        const second =
          oneLine || numbers
            ? ''
            : secondary ||
              (showFlow &&
                showCat &&
                label &&
                (follow || (!compact && label.h >= 42) || (map.traceCarbon && label.h >= 40)) &&
                (chosenFlow ||
                  (action && !follow
                    ? compact || flow === '不消耗 ATP'
                      ? action
                      : action + ' · ' + flow.replace('需 ', '')
                    : flow)))
        const color = changeType(flow)
        const firstMark = !!(wrong[0] || oneLine)
        const primaryText = firstMark ? '× ' + caption : caption
        const secondaryText = secondary && second ? '× ' + second : second
        const accessible = [
          pad(i + 1),
          primaryText,
          secondaryText,
          oneLine && enzyme,
          practice && (errors ? '请检查' + errors : solved ? '已揭示' : '待重建'),
        ]
          .filter(Boolean)
          .join(' ')
        const weight = (v: string) => Array.from(v).reduce((n, c) => n + (/[ -~]/.test(c) ? 0.66 : 1.02), 0)
        const size = (v: string, em: number) =>
          label && v
            ? Math.max(
                follow ? 5 : 11,
                Math.min(
                  em,
                  secondary && second
                    ? (label.h - 2) / 2.4
                    : follow && second
                      ? (label.h - 1) / 2.2
                      : Infinity,
                  (label.w - 2) / weight(v),
                ),
              )
            : undefined
        const fontSize = size(primaryText, compact ? 22 : 16.5)
        const style = label
          ? {
              ...at(label),
              left: label.x - gate.box.x + gate.box.w / 2,
              top: label.y - gate.box.y + gate.box.h / 2,
            }
          : undefined
        return (
          <button
            type="button"
            key={i}
            data-id={i}
            data-mark={gateError ? 'wrong' : undefined}
            data-rack-slot={offered || undefined}
            data-rack-step={offered ? i : undefined}
            data-armed={(board?.armed?.step === i && board.armed.field !== 'product') || undefined}
            aria-current={current ? 'step' : undefined}
            className={[
              'route-node',
              'map-gate',
              regulated(i) ? 'control-step' : '',
              !showCat && showFlow ? color : '',
              'nopan',
              'nodrag',
              current ? 'active-step' : '',
              solved ? 'revealed' : '',
              hidden.some(Boolean) ? 'unsolved' : '',
            ].join(' ')}
            style={at(gate.box)}
            title={details}
            aria-label={practice ? accessible : undefined}
            aria-description={concise || brief ? s.cat[0] : undefined}
            disabled={!open}
            onFocus={(e) => {
              if (current && e.target.matches(':focus-visible')) reveal(gate.box)
            }}
            tabIndex={current && open ? 0 : -1}
            onClick={(e) => {
              if (
                offered &&
                board?.tap(
                  e.currentTarget,
                  hidden[0] && (board.tab !== 'flow' || !hidden[4]) ? 'enzyme' : 'flow',
                )
              )
                return
              jump(i)
            }}
          >
            <span className="gate-number">{pad(i + 1)}</span>
            {label && visible && (
              // The label extends beyond the numbered button. Recreate just the label
              // when its answer changes so iOS repaints it without losing button focus.
              <span
                key={practice ? JSON.stringify([caption, second, firstMark, secondary]) : undefined}
                className="gate-caption"
                aria-hidden={practice || undefined}
                style={style}
              >
                <strong data-mark={firstMark ? 'wrong' : undefined} style={{ fontSize }}>
                  {primaryText}
                </strong>
                {second && (
                  <span
                    data-mark={secondary ? 'wrong' : undefined}
                    className={color}
                    style={{ fontSize: size(secondaryText || '', compact ? 18 : 14) }}
                  >
                    {secondaryText}
                  </span>
                )}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

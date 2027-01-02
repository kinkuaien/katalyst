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
import { printExtent, inkPath, outletPath, type Box, type RouteLayout } from './plans/geometry'

export const layerOptions = ['全部', '酶与过程', '辅因子', '只看底物'] as const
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
    const parts = review.slots.filter((_, j) => map.gates[step].outputs[j] === pool)
    const wrong = parts.some((part) => !part.correct)
    return { mark: wrong ? 'wrong' : 'right', text: parts.map((part) => part.value || '未填').join(' + ') }
  })
  const mistakes = feedback.map((f) => !!f?.wrong.some(Boolean))
  return { pending, fields, slots, feedback, products, mistakes }
}
const at = (box: Box): CSSProperties => ({ left: box.x, top: box.y, width: box.w, height: box.h })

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
  const outlets = practice || compact || layer !== '全部' ? [] : map.outlets
  const { pending, fields, slots, feedback, products } = mask
  const extents = new Map<Box, ReturnType<typeof printExtent>>()
  const names = map.pools.map((p, i) => {
    const masked = slots[i] !== undefined
    // Masked positions contain no molecule name, tooltip or carbon glyph.
    const mol = !masked ? molecule(p.id) : undefined
    const label = mol && (lang === 'en' ? mol.en || mol.short : mol.zh)
    const short =
      mol &&
      label &&
      ((!!follow && compact && mol.short.length < label.length) ||
        (zoom < 0.47 && lang !== 'zh') ||
        label.length > 18 ||
        (lang === 'en' && label.length > 14))
        ? mol.short
        : label
    const skeleton = mol && carbon && !compact && mol.carbon > 0 && short && short.length < 10
    const sub =
      mol &&
      lang === 'bi' &&
      mol.short !== short &&
      short &&
      short.length < 10 &&
      mol.short.length < 20 &&
      !compact

    if (mol && short)
      extents.set(
        p.box,
        printExtent((p.count > 1 ? p.count + ' × ' : '') + short, sub ? mol.short : '', !!skeleton),
      )
    return { mol, label, short, skeleton, sub }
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
      style={
        {
          width: map.width,
          height: map.height,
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
            d={outletPath(o, extents)}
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
                d={inkPath(line, extents)}
                fill="none"
                stroke={regulated(line.step) ? palette.key : 'var(--mint)'}
                strokeWidth={line.step === active ? 12 : 8}
                opacity={highlight && line.step === active ? 0.22 : 0.13}
                strokeLinecap="round"
              />
            ) : null,
          )}
        {map.lines.map((line, i) => {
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
                'route-wire ' + kind + (selected ? ' lit' : '') + (concealed ? ' hidden-direction' : '')
              }
              data-mark={wrongDirection ? 'wrong' : undefined}
              d={inkPath(line, extents)}
              fill="none"
              stroke={wrongDirection ? 'var(--rose)' : palette[paint]}
              markerEnd={port >= 0 && !concealed ? marker : undefined}
              markerStart={port < 0 && !concealed && steps[step].rev ? marker : undefined}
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
        const target = slot ?? next([...p.usedBy, ...p.madeBy])
        const selected = input.includes(i) || output.includes(i)
        const product = products[i]
        const picked = product?.text || (masked ? board?.preview(slot, 'product', i) : '')
        const title = masked
          ? '第 ' + (slot + 1) + ' 步产物空位'
          : (p.count > 1 ? p.count + ' × ' : '') + term(p.id, lang)
        const { mol, label, short, skeleton, sub } = names[i]
        return (
          <button
            type="button"
            key={i}
            data-pool={i}
            data-mark={product?.mark}
            data-rack-slot={board && masked ? 'product' : undefined}
            data-rack-step={board ? slot : undefined}
            data-rack-pool={board && masked ? i : undefined}
            data-armed={board?.armed?.pool === i || undefined}
            className={[
              'map-pool',
              !practice ? poolMark(p.id, p.usedBy.length > 1) : '',
              'nopan',
              'nodrag',
              masked ? 'empty' : !p.madeBy.length || !p.usedBy.length || p.anchor ? 'boundary' : '',
              selected ? 'highlight' : '',
              output.includes(i) ? 'destination' : '',
            ].join(' ')}
            aria-label={
              masked
                ? pad(slot + 1) +
                  (picked ? ' ' + picked + ' · ' : ' ? · ') +
                  (product ? (product.mark === 'wrong' ? '产物有误 · ' : '产物正确 · ') : '') +
                  title
                : undefined
            }
            aria-description={!masked && short !== label ? title : undefined}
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
                    <strong>
                      {p.count > 1 ? p.count + ' × ' : ''}
                      {short}
                    </strong>
                    {sub && <span>{mol.short}</span>}
                  </span>
                </>
              )
            )}
          </button>
        )
      })}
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
          (!follow || zoom < 1.35) &&
          (compact || enzyme.length * 14 > (label?.w ?? 172))
        const oneLine = secondary && label && (label.h < 40 || compact)
        const caption = oneLine
          ? [wrong[0] && '酶', secondary].filter(Boolean).join('·')
          : concise
            ? s.cat[1]
            : visible
        const second = oneLine
          ? ''
          : secondary ||
            (showFlow &&
              showCat &&
              label &&
              (follow || (label.h >= 42 && !compact)) &&
              (chosenFlow || flow))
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
                Math.min(em, follow && second ? (label.h - 1) / 2.2 : Infinity, (label.w - 2) / weight(v)),
              )
            : undefined
        const fontSize = size(primaryText, compact ? 16 : 14)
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
            aria-description={concise ? s.cat[0] : undefined}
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
                    style={follow ? { fontSize: size(secondaryText || '', 13) } : undefined}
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

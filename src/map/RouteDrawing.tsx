import type { CSSProperties } from 'react'
import { molecule, type SugarStep } from '../data/sugars'
import { hiddenFields } from '../domain/rebuild'
import type { Language, MapDrill, SugarRound } from '../domain/types'
import { pad } from '../ui/context'
import { Carbon } from './Diagram'
import type { Box, RouteLayout } from './plans/geometry'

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
  const fields = map.gates.map((_, i) => (round ? hiddenFields(name, round, i, kind) : []))
  const slots = map.pools.map((p) => {
    // The anchor starts a cycle and must be available as input. A product-only
    // question on the closing reaction still hides that same occurrence.
    if (p.anchor && !kind) return undefined
    return p.madeBy.find((i) => fields[i][1])
  })
  return { pending, fields, slots }
}
const at = (box: Box): CSSProperties => ({ left: box.x, top: box.y, width: box.w, height: box.h })
const palette = {
  base: '#7592ac',
  current: '#66efd0',
  signal: '#f2bc70',
  carrier: '#b69af1',
  context: '#87b8e8',
  quiet: '#506577',
}

type DrawingProps = {
  map: RouteLayout
  active: number
  practice: boolean
  steps: SugarStep[]
  jump: (i: number) => void
  layer: string
  lang: Language
  mask: ReturnType<typeof masks>
  zoom: number
  carbon: boolean
}
export function RouteDrawing({
  map,
  active,
  steps,
  practice,
  jump,
  layer,
  lang,
  mask,
  zoom,
  carbon,
}: DrawingProps) {
  const compact = zoom < 0.72
  const { pending, fields, slots } = mask
  const selected = map.gates[active]
  const input = selected.inputs,
    output = selected.outputs
  const next = (options: number[]) => {
    const possible = [...new Set(options)].filter((i) => !practice || pending.includes(i))
    const pos = possible.indexOf(active)
    return possible[pos + 1] ?? possible[0]
  }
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
      {map.zones.map((z, i) => (
        <div key={i} className={'map-zone zone-' + z.tone} style={at(z.box)} aria-hidden="true">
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
              id={'route-arrow-' + k}
              viewBox="0 0 12 12"
              refX={11}
              refY={6}
              markerWidth="12"
              markerHeight="12"
              orient="auto-start-reverse"
              markerUnits="userSpaceOnUse"
            >
              <path d="M1 1 L11 6 L1 11 L4 6 Z" fill={c} />
            </marker>
          ))}
        </defs>
        {map.lines.map((line, i) => {
          const { step, port, kind } = line
          const selected = step === active
          const concealed = step >= 0 && fields[step][2]
          const paint = kind !== 'material' ? kind : selected ? 'current' : concealed ? 'quiet' : 'base'
          const marker = 'url(#route-arrow-' + paint + ')'
          return (
            <path
              key={i}
              className={'route-wire ' + kind + (selected ? ' lit' : '')}
              d={line.path}
              fill="none"
              stroke={palette[paint]}
              markerEnd={port >= 0 && !concealed ? marker : undefined}
              markerStart={port < 0 && !concealed && steps[step].rev ? marker : undefined}
            />
          )
        })}
      </svg>
      {map.pools.map((p, i) => {
        const slot = slots[i],
          masked = slot !== undefined
        const target = slot ?? next([...p.usedBy, ...p.madeBy])
        const selected = input.includes(i) || output.includes(i)
        const title = masked
          ? '第 ' + (slot + 1) + ' 步产物空位'
          : (p.count > 1 ? p.count + ' × ' : '') + term(p.id, lang)
        // Masked positions contain no molecule name, tooltip or carbon glyph.
        const mol = !masked ? molecule(p.id) : undefined
        const label = mol && (lang === 'en' ? mol.en || mol.short : mol.zh)
        const short =
          mol &&
          label &&
          ((zoom < 0.47 && lang !== 'zh') || label.length > 18 || (lang === 'en' && label.length > 14))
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
        return (
          <button
            type="button"
            key={i}
            data-pool={i}
            className={[
              'map-pool',
              'nopan',
              'nodrag',
              masked ? 'empty' : !p.madeBy.length || !p.usedBy.length || p.anchor ? 'boundary' : '',
              selected ? 'highlight' : '',
              output.includes(i) ? 'destination' : '',
            ].join(' ')}
            aria-label={masked ? pad(slot + 1) + ' ? · ' + title : undefined}
            aria-description={!masked && short !== label ? title : undefined}
            title={title}
            disabled={target === undefined}
            tabIndex={-1}
            onClick={() => target !== undefined && jump(target)}
            style={at(p.box)}
          >
            {masked ? (
              <>
                <span className="slot-number">{pad(slot + 1)}</span>
                <span className="blank-sign">?</span>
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
        const current = active === i
        const open = !practice || pending.includes(i)
        const solved = practice && !hidden.some(Boolean)
        const showCat = layer !== '只看底物' && layer !== '辅因子'
        const showFlow = layer !== '只看底物' && layer !== '酶与过程'
        const enzyme = hidden[0] ? '待填' : s.cat[0]
        const flow = hidden[4] || hidden[1] ? '' : s.flow
        const visible = showCat ? enzyme : flow
        const name =
          '第 ' +
          (i + 1) +
          ' 步' +
          (practice ? (solved ? ' · 已揭示' : ' · 待重建') : showCat ? ' · ' + enzyme : '')
        const details = [name, showFlow && flow].filter(Boolean).join(' · ')
        const concise =
          showCat &&
          s.cat[1] &&
          !hidden[0] &&
          s.cat[1].length < enzyme.length &&
          (compact || enzyme.length * 14 > (label?.w ?? 172))
        const caption = concise ? s.cat[1] : visible
        const second = showFlow && showCat && label && label.h >= 42 && !compact && flow
        const accessible = [pad(i + 1), caption, second, practice && (solved ? '已揭示' : '待重建')]
          .filter(Boolean)
          .join(' ')
        const weight = Array.from(caption).reduce((n, c) => n + (/[ -~]/.test(c) ? 0.63 : 1), 0)
        const fontSize =
          label && weight ? Math.max(11, Math.min(compact ? 16 : 14, (label.w - 2) / weight)) : undefined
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
            aria-current={current ? 'step' : undefined}
            className={[
              'route-node',
              'map-gate',
              'nopan',
              'nodrag',
              current ? 'active-step' : '',
              solved ? 'revealed' : '',
              hidden.some(Boolean) ? 'unsolved' : '',
            ].join(' ')}
            style={at(gate.box)}
            title={details}
            aria-label={accessible}
            aria-description={concise ? s.cat[0] : undefined}
            disabled={!open}
            tabIndex={current && open ? 0 : -1}
            onClick={() => jump(i)}
          >
            <span>{pad(i + 1)}</span>
            {label && visible && (
              <span className="gate-caption" aria-hidden="true" style={style}>
                <strong style={{ fontSize }}>{caption}</strong>
                {second && <span>{flow}</span>}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

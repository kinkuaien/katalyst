import fs from 'node:fs'
import path from 'node:path'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { program } from '../src/domain/catalog'
import { sourceLabel } from '../src/data/lessons'
import { routes } from '../src/data/routes'
import { molecule, sugars } from '../src/data/sugars'
import { rearrangement, ReturnFlow, returnCaption } from '../src/map/PentoseReturn'
import { NetworkPage } from '../src/map/NetworkPage'
import { ink, pens, changeType, controlPoint, poolMark } from '../src/map/marks'
import { planFor } from '../src/map/plans'
import { arrange, inkPath, outletPath } from '../src/map/plans/geometry'

// Portable pages contain only vector geometry and selectable text. No HTML
// foreignObject, client scripts, data from a study session or remote fonts.
const pad = (i: number) => String(i + 1).padStart(2, '0')
const units = (s: string) => Array.from(s).reduce((n, c) => n + (/[ -~]/.test(c) ? 0.62 : 1.02), 0)
const fit = (s: string, w: number, size: number) => Math.min(size, Math.floor((10 * w) / units(s)) / 10)
function wrap(s: string, limit: number) {
  const result: string[] = []
  let row = ''
  for (const token of s.match(/[a-zA-Z0-9₀-₉⁺⁻.-]+|./gu) ?? []) {
    if (row && units(row + token) > limit) {
      result.push(row.trim())
      row = ''
    }
    row += token
  }
  if (row.trim()) result.push(row.trim())
  return result
}

function Sheet({ route }: { route: (typeof routes)[number] }) {
  const plan = arrange(planFor(route))
  const mainWidth = Math.ceil(Math.max(738, plan.width - plan.x1 + 50))
  const paired = route.name === rearrangement
  const w = mainWidth + (paired ? 450 : 0)
  const header = 137,
    footer = header + plan.height - plan.y1 + 14
  const number = (i: number) => pad(i) + '　'
  const notes: string[] = []
  const gates = plan.gates.map((g, i) => {
    const { box: b } = g,
      label = plan.labels[i]!,
      s = plan.steps[i]
    const key = controlPoint(s) !== undefined
    const full = s.cat[0]
    const compact = s.cat[1]
    const name =
      g.brief || (fit(full, label.w, 16) < 12 && compact && units(compact) < units(full) ? compact : full)
    const flow = s.flow === '无净辅因子变化' ? '' : s.flow
    const change = g.action
      ? g.action + (flow === '不消耗 ATP' ? '' : ' · ' + flow.replace('需 ', ''))
      : flow
    const show = change && label.h >= 35 && fit(change, label.w, 14) >= 11.5
    const details = number(i) + full + (flow ? '　' + flow : '')
    if ((flow && !show) || name !== full || fit(name, label.w, 16) < 11.5) notes.push(details)
    const text = fit(name, label.w, 16) < 10.5 ? '见图注 ' + pad(i) : name
    const color = key ? ink.key : ink.base
    return (
      <g key={i} data-reaction={i + 1}>
        <title>{details}</title>
        <circle cx={b.x} cy={b.y} r="16" stroke={color} strokeWidth={1.4} fill="white" />
        <text x={b.x} y={b.y + 5} fontSize={15} fill={color}>
          {pad(i)}
        </text>
        <text
          x={label.x}
          y={label.y + (show ? -4 : 5)}
          fontSize={fit(text, label.w, 16)}
          fontWeight={key ? 720 : 500}
          fill={color}
        >
          {text}
        </text>
        {show && (
          <text
            x={label.x}
            y={label.y + 14}
            fontSize={fit(change, label.w, 14)}
            fill={changeType(flow) === 'energy' ? ink.flow : ink.material}
          >
            {change}
          </text>
        )}
      </g>
    )
  })
  const net = wrap('总收支　' + sugars[route.key].net, (w - 88) / 17)
  const reading = wrap(sourceLabel(route.name) + '　' + route.reading.takeaway, (w - 88) / 16)
  const rows = [...net, ...reading, ...notes.flatMap((n) => wrap(n, (w - 88) / 16))]
  const h = Math.ceil(footer + rows.length * 27 + 48)
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={w}
      height={h}
      viewBox={'0 0 ' + w + ' ' + h}
      textAnchor="middle"
      fontFamily="Arial, PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif"
      fill={ink.base}
    >
      <title>{route.name}</title>
      <desc>{plan.story}</desc>
      <defs>
        {Object.entries(pens).map(([k, c]) => (
          <marker
            key={k}
            id={'a-' + k}
            markerUnits="userSpaceOnUse"
            viewBox="0 0 12 12"
            markerWidth={12}
            markerHeight={12}
            orient="auto-start-reverse"
            refX={11}
            refY={6}
          >
            <path d="M0 1.4L11 6 0 10.6 2 6Z" fill={c} />
          </marker>
        ))}
      </defs>
      <rect width={w} height={h} fill="#f9fcfb" />
      <text x={w / 2} y="46" fontSize={30} fontWeight="700" fill="#123e48">
        {route.name}
      </text>
      <text x={w / 2} y="79" fontSize={16} fill={ink.quiet}>
        {[route.chapter, plan.steps.length + ' 步', route.location].join('　·　')}
      </text>
      <text x={w / 2} y="112" fontSize="15">
        <tspan fill={ink.key}>关键酶　</tspan>
        <tspan fill={ink.base}>→ 单向　↔ 可逆　</tspan>
        <tspan fill={ink.signal}>↑ 激活　⊣ 抑制　</tspan>
        <tspan fill={ink.flow}>能量与还原当量　</tspan>
        <tspan fill={ink.branch}>分流　</tspan>
        <tspan fill={ink.shared}>跨通路　</tspan>
        <tspan fill={ink.signal}>↗ 关联通路</tspan>
      </text>
      <g transform={'translate(' + (mainWidth - plan.width - plan.x1) / 2 + ' ' + (header - plan.y1) + ')'}>
        {plan.zones.map(({ box: b, tone }, i) => (
          <rect
            key={i}
            x={b.x - b.w / 2}
            y={b.y - b.h / 2}
            width={b.w}
            height={b.h}
            rx={20}
            opacity={0.43}
            fill={
              { jade: '#e1f4ef', blue: '#e5f0fb', violet: '#f1eafa', amber: '#fff3da', rose: '#fdebe9' }[
                tone
              ]
            }
          />
        ))}
        {plan.compartments.map(({ outline, title }, i) => (
          <g key={i} fill="none">
            <title>{title}</title>
            <polyline points={outline.map((p) => p.join(',')).join(' ')} stroke="#ae4242" strokeWidth={5} />
            <polyline points={outline.map((p) => p.join(',')).join(' ')} stroke="white" strokeWidth={2} />
          </g>
        ))}
        {plan.zones.map(
          ({ tag: b, title }, i) =>
            b && (
              <g key={i}>
                <rect x={b.x - b.w / 2} y={b.y - b.h / 2} width={b.w} height={b.h} fill="#edf0f1" />
                <text
                  x={b.x}
                  y={b.y + 4.5}
                  fontSize={fit(title, b.w - 5, 13)}
                  fill={/线粒体|基质|内膜/.test(title) ? ink.key : ink.quiet}
                >
                  {title}
                </text>
              </g>
            ),
        )}
        {plan.lines.map((line, i) => {
          const { kind, step, port } = line
          const pen =
            kind !== 'material' ? kind : controlPoint(plan.steps[step]) !== undefined ? 'key' : 'base'
          const marker = 'url(#a-' + pen + ')'
          return (
            <path
              key={i}
              d={inkPath(line)}
              stroke={pens[pen]}
              strokeWidth={1.9}
              fill="none"
              strokeDasharray={kind === 'material' ? undefined : '5 5'}
              markerEnd={port >= 0 ? marker : undefined}
              markerStart={
                line.reading === 'both' || (port < 0 && plan.steps[step].rev) ? marker : undefined
              }
            />
          )
        })}
        {plan.outlets.map((o) => {
          const { box: b } = o
          const label = o.label + ' ↗'
          return (
            <g key={o.key} data-outlet={o.key}>
              <title>{molecule(o.id).zh + ' · ' + o.name + ' · 第 ' + (o.step + 1) + ' 步'}</title>
              <path d={outletPath(o)} stroke={ink.quiet} strokeWidth={1.5} strokeDasharray="4 4" />
              <text x={b.x} y={b.y + 5} fontSize={fit(label, b.w - 7, 15)} fill="#594916">
                {label}
              </text>
              <line
                x1={b.x - b.w / 2 + 4}
                x2={b.x + b.w / 2 - 4}
                y1={b.y + 10}
                y2={b.y + 10}
                stroke="#b48823"
                strokeWidth={1.5}
              />
            </g>
          )
        })}
        {plan.pools.map(({ id, box: b, count, usedBy, madeBy, anchor, hint }, i) => {
          const mol = molecule(id),
            title = (!plan.traceCarbon && count > 1 ? count + ' × ' : '') + mol.zh
          const origin = anchor || !madeBy.length
          const end = !usedBy.length
          const mark = poolMark(id, usedBy.length > 1)
          const rows = fit(title, b.w, 19) < 14 ? wrap(title, b.w / 15) : [title]
          const meta = [
            mol.zh !== mol.short && mol.short,
            plan.traceCarbon && mol.carbon && mol.carbon + 'C' + (count > 1 ? ' × ' + count : ''),
            hint,
          ]
            .filter(Boolean)
            .join(' · ')
          if (rows.length === 1 && meta) rows.push(meta)
          return (
            <g key={i}>
              <rect
                x={b.x - b.w / 2}
                y={b.y - b.h / 2}
                width={b.w}
                height={b.h}
                rx={11}
                fill={origin ? '#fff2d9' : end ? '#e4f0fe' : '#e9f2f4'}
                stroke={origin ? '#ccac70' : end ? '#88afd6' : '#d9e8ea'}
              />
              {rows.map((v, j) => (
                <text
                  key={j}
                  x={b.x}
                  y={b.y + (j - (rows.length - 1) / 2) * 20 + 5}
                  fontWeight={j ? 480 : 650}
                  fontSize={fit(v, b.w - 11, j ? 14 : 19)}
                  fill={j ? ink.quiet : mark ? ink[mark] : ink.base}
                >
                  {v}
                </text>
              ))}
            </g>
          )
        })}
        {plan.summaries.map(({ box: b, heading, balance, result }) => (
          <g key={heading} fill={ink.quiet}>
            <text x={b.x} y={b.y - 28} fontSize={fit(heading, b.w - 8, 18)}>
              {heading}
            </text>
            <text x={b.x} y={b.y + 7} fontSize={fit(balance, b.w - 8, 23)} fontWeight={660} fill={ink.flow}>
              {balance}
            </text>
            <text x={b.x} y={b.y + 38} fontSize={fit(result, b.w - 8, 18)}>
              {result}
            </text>
          </g>
        ))}
        {plan.continuations.map(({ box: b, title, via }) => (
          <g key={title} fill={ink.material}>
            <rect
              x={b.x - b.w / 2}
              y={b.y - b.h / 2}
              width={b.w}
              height={b.h}
              rx={10}
              fill="#f1f8fe"
              stroke={ink.material}
              strokeDasharray="5 4"
            />
            <text x={b.x} y={b.y - 4} fontSize={fit(title, b.w - 12, 17)} fontWeight={650}>
              {title}
            </text>
            <text x={b.x} y={b.y + 17} fontSize={fit(via, b.w - 12, 14)}>
              {via}
            </text>
          </g>
        ))}
        {plan.repeats.map(({ box: b, step }) => (
          <g key={step}>
            <circle cx={b.x} cy={b.y} r="16" stroke={ink.base} strokeWidth={1.4} fill="white" />
            <text x={b.x} y={b.y + 5} fontSize={15}>
              {pad(step)}
            </text>
          </g>
        ))}
        {gates}
        {plan.notes.map((n, i) => {
          if (!n) return null
          const { box: b, text } = n
          const msg = pad(i) + ' ' + text
          return (
            <g key={i}>
              <rect x={b.x - b.w / 2} y={b.y - b.h / 2} width={b.w} height={b.h} fill="#fff7d5" />
              <text x={b.x} y={b.y + 4} fontSize={fit(msg, b.w - 4, 13)} fill={ink.signal}>
                {msg}
              </text>
            </g>
          )
        })}
      </g>
      {paired && (
        <>
          <line x1={mainWidth} x2={mainWidth} y1={header + 24} y2={footer - 26} stroke="#bddbd7" />
          <text x={mainWidth + 225} y={header + 53} fill={ink.flow} fontWeight="600" fontSize={20}>
            {returnCaption}
          </text>
          <g transform={'translate(' + (mainWidth + 20) + ' ' + (header + 76) + ') scale(1.35)'}>
            <ReturnFlow print />
          </g>
          <text x={mainWidth + 225} y={header + 628} fontSize={16} fill={ink.quiet}>
            虚线汇总 2 + 1 + 2 份 6-磷酸果糖
          </text>
        </>
      )}
      {rows.map((row, i) => (
        <text
          key={i}
          x="40"
          y={footer + 26 + i * 27}
          textAnchor="start"
          fill={i < net.length ? ink.base : ink.quiet}
          fontSize={i < net.length ? 17 : 15}
        >
          {row}
        </text>
      ))}
    </svg>
  )
}
const dir = 'artifacts/maps/' + program
fs.mkdirSync(dir, { recursive: true })
function write(file: string, page: ReactElement) {
  const svg = renderToStaticMarkup(page)
  if (!svg.startsWith('<svg ') || /<(?:script|foreignObject|image)|href=/.test(svg))
    throw Error('矢量图含额外依赖')
  fs.writeFileSync(file, '<?xml version="1.0" encoding="UTF-8"?>\n' + svg + '\n')
}
write('artifacts/' + program + '.svg', <NetworkPage />)
for (const [i, route] of routes.entries())
  write(path.join(dir, pad(i) + ' ' + route.name + '.svg'), <Sheet route={route} />)
console.log(program, '代谢关系总图及 ' + routes.length + ' 张通路详图，SVG')

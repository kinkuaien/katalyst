import { memo } from 'react'
import type { Memory } from '../domain/types'
import { routes } from '../data/routes'
import { ink as paperInk, screenInk } from './marks'
import { network, boundary, pageSize, typography } from './network'
const { width, height } = pageSize
const symbols = ['base', 'key', 'flow', 'material', 'signal', 'shared', 'quiet'] as const
const screenType = {
  title: screenInk.key,
  chapter: screenInk.key,
  location: screenInk.key,
  molecule: screenInk.base,
  enzyme: screenInk.base,
  entry: 'var(--ink)',
  note: screenInk.quiet,
  aside: screenInk.quiet,
  branch: screenInk.branch,
  shared: screenInk.shared,
  key: screenInk.key,
  signal: screenInk.signal,
  flow: screenInk.flow,
  material: screenInk.material,
} satisfies Record<keyof typeof typography, string>
type Options = {
  training?: Memory
  selected?: string
  open?: (key: string) => void
  locate?: (key: string) => void
}

// All text and pens are native SVG, so the same drawing remains sharp when
// magnified or viewed as a standalone vector page.
export const NetworkPage = memo(function NetworkPage({ selected, open, locate, training }: Options) {
  const ink = open ? screenInk : paperInk
  const surface = open ? 'var(--paper)' : 'white'
  return (
    <svg
      className="network-sheet"
      xmlns="http://www.w3.org/2000/svg"
      viewBox={'0 0 ' + width + ' ' + height}
      width={width}
      height={height}
      fontFamily="Arial, PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif"
      textAnchor="middle"
      role="group"
      aria-label="物质代谢关系导图"
    >
      <title>物质代谢关系导图</title>
      <desc>
        {training
          ? '练习中已隐藏反应细节。选择通路继续原位作答，绿色下划线显示本轮完整重建进度。'
          : '以糖酵解和三羧酸循环为主线，左侧连接脂质，右侧连接氨基酸和核苷酸。箭头概括主要反应，产物和区室细节见各通路。'}
      </desc>
      <defs>
        {!training &&
          symbols.map((k) => (
            <marker
              key={k}
              id={'network-' + k}
              markerWidth="13"
              markerHeight="13"
              markerUnits="userSpaceOnUse"
              viewBox="0 0 13 13"
              refX={12}
              refY={6.5}
              orient="auto-start-reverse"
            >
              <path d="M0 1L13 6.5 0 12 2 6.5Z" fill={ink[k]} />
            </marker>
          ))}
      </defs>
      <rect width={width} height={height} fill={open ? 'transparent' : surface} />
      <g fill="none" aria-hidden="true">
        <path d={boundary} stroke={open ? 'var(--wire-control)' : '#ae4242'} strokeWidth={7} />
        <path d={boundary} stroke={surface} strokeWidth={3} />
        {network.lines.map(({ d, color, both, dotted, end }, i) => {
          const marker = 'url(#network-' + color + ')'
          return (
            <path
              key={i}
              className="network-line"
              d={d}
              stroke={training ? 'var(--wire-faint)' : ink[color]}
              strokeWidth={training ? 1.9 : color === 'key' ? 2.6 : dotted ? 1.7 : 2}
              strokeLinejoin="round"
              strokeDasharray={dotted ? '5 5' : undefined}
              markerStart={!training && both ? marker : undefined}
              markerEnd={!training && end ? marker : undefined}
            />
          )
        })}
      </g>
      {network.labels.map(({ x, y, text, style, key }, i) => {
        if (training && !key) {
          if (i < 3)
            text = ['代谢通路重建', '选择通路，放大后在原位作答', '绿色下划线表示本轮完整重建进度'][i]
          else if (style === 'molecule' || style === 'branch' || style === 'shared')
            return (
              <rect
                key={i}
                aria-hidden="true"
                x={x - 18}
                y={y - 6}
                width={36}
                height={12}
                rx="6"
                fill="var(--wire-faint)"
              />
            )
          else return null
        }
        const round = key ? training?.sugarRounds?.[key] : undefined
        const [size, weight, printColour] = typography[style]
        const color = open ? screenType[style] : printColour
        const span = Math.ceil(([...text].reduce((n, c) => n + (/[ -~]/.test(c) ? 0.57 : 1), 0) * size) / 2)
        const entry = key ? routes.find((r) => r.key === key) : undefined
        const focused = !!key && key === selected
        const label = (
          <text x={x} y={y + size * 0.34} fontSize={size} fontWeight={weight} fill={color}>
            {text}
          </text>
        )
        if (key && entry)
          return (
            <g
              key={key}
              role={open ? 'button' : undefined}
              tabIndex={open ? 0 : undefined}
              className="network-link nopan nodrag"
              data-route-key={key}
              aria-label={
                text +
                ' · 放大' +
                entry.name +
                '分步详图' +
                (round ? ' · 重建 ' + round.index + '/' + round.order.length : '')
              }
              aria-current={focused ? 'location' : undefined}
              onClick={() => open?.(key)}
              onFocus={(e) => {
                if (e.target.matches(':focus-visible')) locate?.(key)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  open?.(key)
                }
              }}
            >
              <title>{entry.name + ' · ' + entry.steps.length + ' 步'}</title>
              <rect
                x={x - span - 6}
                y={y - 18}
                width={span * 2 + 12}
                height={37}
                rx={6}
                fill={!open ? 'transparent' : focused ? 'var(--mark)' : 'var(--honey)'}
                fillOpacity={focused ? 1 : 0.54}
                stroke={focused ? 'var(--marker)' : 'none'}
                strokeWidth={2}
              />
              <path
                d={'M' + (x - span) + ' ' + (y + 14) + 'h' + 2 * span}
                stroke={open ? 'var(--marker)' : '#aa801b'}
                strokeWidth={2.3}
              />
              {round && (
                <path
                  d={
                    'M' + (x - span) + ' ' + (y + 14) + 'h' + (2 * span * round.index) / round.order.length
                  }
                  stroke="var(--mint)"
                  strokeWidth={4}
                />
              )}
              {label}
            </g>
          )
        return (
          <g key={i}>
            {style === 'aside' && (
              <rect
                x={x - span - 7}
                y={y - 14}
                width={span * 2 + 14}
                height={28}
                fill={open ? 'var(--soft)' : '#ecf0f1'}
              />
            )}
            {label}
          </g>
        )
      })}
    </svg>
  )
})

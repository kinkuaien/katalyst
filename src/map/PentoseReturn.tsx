import { lessonKey, sugars, molecule } from '../data/sugars'
import { screenInk, ink } from './marks'

// Two runs of the non-oxidative stage leave two trioses. The four
// reactions that reunite them already live in the gluconeogenesis plan.
export const rearrangement = '磷酸戊糖途径 · 非氧化阶段'
const back = sugars[lessonKey('糖异生')].steps.slice(11, 15)
export const returnCaption = '6 份五碳糖怎样再生 5 份 G6P？'
const trace =
  '两组重排各得两份 6-磷酸果糖和一份 3-磷酸甘油醛。其中一份 3-磷酸甘油醛异构化为磷酸二羟丙酮，和另一份缩合成果糖-1,6-二磷酸，水解后多得一份 6-磷酸果糖。五份 6-磷酸果糖可异构化为五份 6-磷酸葡萄糖。'

export function ReturnFlow({ print = false }: { print?: boolean }) {
  const palette = print ? ink : screenInk
  const pentose = palette.signal,
    triose = palette.branch,
    hexose = palette.flow
  const pool = (x: number, y: number, id: string, n: number, w: number) => {
    const term = molecule(id)
    const color = term.carbon === 5 ? pentose : term.carbon === 3 ? triose : hexose
    return (
      <g data-count={n} data-carbon={term.carbon}>
        <rect x={x - w / 2} y={y - 13} width={w} height={26} rx={6} fill={color} fillOpacity={0.1} />
        <text x={x} y={y + 5} fontSize={14} fontWeight={650} fill={color}>
          {n > 1 ? n + ' ' : ''}
          {term.short}
        </text>
      </g>
    )
  }
  const arrow = (x: number, y: number, dy: number, rev = false) => (
    <g stroke={palette.quiet} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${x} ${y}v${dy}m-3.5 -5 3.5 5 3.5 -5`} />
      {rev && <path d={`M${x - 3.5} ${y + 5}l3.5 -5 3.5 5`} />}
    </g>
  )
  return (
    <g data-pentose-return="" textAnchor="middle" fill={palette.base} fontSize={13}>
      {pool(67, 17, 'ru', 3, 90)}
      {pool(237, 17, 'ru', 3, 90)}
      <g stroke={palette.quiet} strokeWidth={1.4} fill="none">
        <path d="M67 32V40H33V43M67 40H100V43M237 32V40H208V43M237 40H271V43" />
        <path d="M208 83V145Q208 151 202 151H100" />
        <path
          d="M33 83V278Q33 284 39 284H265Q271 284 271 278V83M100 273V284"
          strokeDasharray="4 3"
          stroke={hexose}
        />
      </g>
      {[33, 100, 208, 271].map((x) => (
        <g key={x}>{arrow(x, 43, 7)}</g>
      ))}
      {pool(33, 66, 'f6p', 2, 61)}
      {pool(100, 66, 'gap', 1, 54)}
      {pool(208, 66, 'gap', 1, 54)}
      {pool(271, 66, 'f6p', 2, 61)}
      {arrow(100, 82, 26, back[0].rev)}
      {pool(100, 124, 'dhap', 1, 63)}
      {arrow(100, 140, 26, back[1].rev)}
      {pool(100, 182, 'f16bp', 1, 74)}
      {arrow(100, 198, 41, back[2].rev)}
      {pool(100, 255, 'f6p', 1, 60)}
      <g textAnchor="start">
        <text x={110} y={100} fontSize={12.5}>
          {back[0].cat[0]}
        </text>
        <text x={113} y={168}>
          {back[1].cat[0]}
        </text>
        <text x={113} y={215} fill={palette.key}>
          {back[2].cat[0]}
        </text>
        <text x={113} y={233} fill={palette.material}>
          {back[2].flow}
        </text>
        <text x={141} y={260} fill={hexose}>
          又得 1 份
        </text>
      </g>
      <path d="M152 284v11" fill="none" stroke={hexose} strokeWidth={1.4} strokeDasharray="4 3" />
      {pool(152, 309, 'f6p', 5, 86)}
      <text x={85} y={314} fill={palette.quiet}>
        合计
      </text>
      {arrow(152, 325, 28, back[3].rev)}
      <text x={165} y={344} textAnchor="start">
        {back[3].cat[0]}
      </text>
      {pool(152, 369, 'g6p', 5, 86)}
      <text x={208} y={374} textAnchor="start" fill={hexose}>
        共 30 个碳
      </text>
    </g>
  )
}

export function PentoseReturn() {
  return (
    <details
      className="pentose-return"
      onToggle={(event) => {
        const container = event.currentTarget
        if (container.open) container.scrollIntoView({ block: 'nearest' })
      }}
    >
      <summary>{returnCaption}</summary>
      <svg role="img" viewBox="0 0 304 387" aria-label={trace}>
        <ReturnFlow />
      </svg>
      <p>虚线汇总两组各自生成的两份 F6P 和中间新合成的一份。碳总数保持不变。</p>
    </details>
  )
}

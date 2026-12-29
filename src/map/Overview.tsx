import { useState } from 'react'
import { useApp } from '../ui/context'
import { ModalBox } from '../ui/Common'
import { ledger, metrics, ranges } from '../domain/ledger'
import { paths, enzyme, reaction, signed, label } from '../domain/catalog'
import type { Step } from '../domain/types'
import type { ReactNode } from 'react'

type Point = [number, number]
const positions: Point[] = [
  [78, 102],
  [78, 158],
  [78, 214],
  [140, 255],
  [212, 290],
  [282, 255],
  [338, 214],
  [338, 158],
  [338, 102],
  [397, 67],
]
const center = [894, 180],
  radius = 119
const ring = paths.tca.steps.map((_, i): Point => {
  const angle = -Math.PI + (Math.PI * i) / 4
  return [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)]
})
function Group({ id, on, children }: { id: string; on: boolean; children: ReactNode }) {
  const { go } = useApp()
  function node(t: Step, xy: Point) {
    const [x, y] = xy
    return (
      <g
        key={t.code}
        className={'mini-step ' + (reaction(t).regulations.length ? 'regulated' : '')}
        role="button"
        data-code={t.code}
        aria-label={t.code.slice(1) + ' · ' + paths[id].zh + ' · ' + enzyme(t).zh}
        tabIndex={0}
        onClick={() => go(id, t.code)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            go(id, t.code)
          }
        }}
      >
        <title>{enzyme(t).zh + ' · ' + (reaction(t).reversible ? '可逆' : '基本不可逆')}</title>
        <circle cx={x} cy={y} r="26" fill="transparent" />
        <circle cx={x} cy={y} r="16" />
        <text x={x} y={y + 5}>
          {t.code.slice(1)}
        </text>
      </g>
    )
  }
  return (
    <g className={'overview-part ' + (on ? 'current' : 'prior')} data-route={id}>
      {children}
      {paths[id].steps.map((t, i) =>
        node(t, id === 'glycolysis' ? positions[i] : id === 'bridge' ? [602, 180] : ring[i]),
      )}
    </g>
  )
}

export function Overview() {
  const { m, path, go } = useApp()
  const [rangeId, choose] = useState(path.anchor ? (m.scope === 'glucose' ? 'twice' : 'once') : 'all')
  const selected = ranges.find((v) => v.id === rangeId)!
  const active = (id: string) => selected.ids.includes(id)
  const total = ledger(rangeId)
  return (
    <ModalBox title="葡萄糖氧化全图" extra="overview-dialog">
      <div className="diagram-scroller">
        <svg
          viewBox="0 0 1080 357"
          className="overview-map"
          aria-label="糖酵解经丙酮酸氧化进入三羧酸循环，点编号定位反应"
        >
          <defs>
            <marker
              id="over-arrow"
              viewBox="0 0 10 10"
              markerWidth="5"
              markerHeight="5"
              refX="8"
              refY="5"
              orient="auto"
            >
              <path d="M0 0L10 5L0 10Z" fill="var(--print-ink)" />
            </marker>
            <marker
              id="key-arrow"
              viewBox="0 0 10 10"
              markerWidth="5"
              markerHeight="5"
              refX="8"
              refY="5"
              orient="auto"
            >
              <path d="M0 0L10 5L0 10Z" fill="var(--print-key)" />
            </marker>
          </defs>
          <rect x="530" y="7" width="542" height="343" className="mitochondrial" />
          <rect x="535" y="12" width="532" height="333" className="mitochondrial" />
          <g className="map-locations">
            <text x="216" y="25">
              胞质
            </text>
            <text x="693" y="35">
              线粒体
            </text>
          </g>
          <Group id="glycolysis" on={active('glycolysis')}>
            <path
              className="overview-flow"
              d="M78 70V206Q78 255 137 255H285Q338 255 338 202V111Q338 67 386 67H461"
            />
            <path className="overview-flow" d="M140 255Q212 327 284 255" />
            <path className="overview-flow key-path" d="M78 80V132" />
            <path className="overview-flow key-path" d="M78 186V234" />
            <path className="overview-flow key-path" d="M374 67H447" />
            <text className="stage-sub" x={133} y={107}>
              HK
            </text>
            <text className="stage-sub" x={142} y={216}>
              PFK-1
            </text>
            <text className="stage-sub" x={399} y={110}>
              PK
            </text>
            <text x="78" y="56">
              葡萄糖
            </text>
            <text className="stage-name" x="210" y="159">
              糖酵解
            </text>
            <text className="stage-sub" x="210" y="186">
              10 步
            </text>
            <text className="stage-sub" x="210" y="338">
              两支三碳骨架汇合
            </text>
          </Group>
          <text x="478" y="51">
            丙酮酸
          </text>
          <path
            d="M466 67H488Q550 67 550 129V158"
            stroke="var(--print-blue)"
            strokeWidth="2.4"
            fill="none"
            strokeDasharray="5 5"
            markerEnd="url(#over-arrow)"
          />
          <text x="452" y="119" className="stage-sub">
            跨膜
          </text>
          <Group id="bridge" on={active('bridge')}>
            <text className="stage-name" x="624" y="127">
              丙酮酸氧化
            </text>
            <path className="overview-flow key-path" d="M550 180H750" />
            <path d="M602 202V245" className="overview-flow" />
            <text className="stage-sub" x="606" y="270">
              CO₂ + NADH
            </text>
            <text x="704" y="166">
              乙酰辅酶 A
            </text>
          </Group>
          <Group id="tca" on={active('tca')}>
            <path className="overview-flow" d="M775 180A119 119 0 1 1 776 202" />
            <path className="overview-flow key-path" d="M775 180Q775 153 783 140" />
            <path className="overview-flow key-path" d="M852 69Q894 52 936 69" />
            <path className="overview-flow key-path" d="M953 77Q991 98 1005 137" />
            <text className="stage-name" x="894" y="174">
              TCA
            </text>
            <text className="stage-sub" x="894" y="202">
              8 步闭环
            </text>
            <text x="771" y="247" className="stage-sub">
              草酰乙酸
            </text>
          </Group>
        </svg>
      </div>
      <div className="overview-jump">
        {Object.values(paths).map((p) => (
          <button className="link" key={p.id} onClick={() => go(p.id)}>
            {p.zh} ↗
          </button>
        ))}
        <small>点编号查看对应反应</small>
      </div>
      <h3>净收支</h3>
      <div className="ranges" role="group" aria-label="统计范围">
        {ranges.map((x) => (
          <button key={x.id} data-range={x.id} aria-pressed={rangeId === x.id} onClick={() => choose(x.id)}>
            {x.title}
          </button>
        ))}
      </div>
      <p className="muted">{selected.detail}</p>
      <div className="ledger" aria-live="polite">
        {metrics.map((k) => (
          <div key={k} data-total={k}>
            <span>{label(k)}</span>
            <b className={k}>{signed(total[k] ?? 0)}</b>
          </div>
        ))}
      </div>
      <p className="fine">
        GTP 单列。复合体 II 的电子转移只计 FADH₂ 当量。统计截至循环，不折算氧化磷酸化产生的 ATP。
      </p>
    </ModalBox>
  )
}

import { ArrowUpRight, Map as MapIcon, Network } from 'lucide-react'
import { molecule } from '../data/sugars'
import { paths } from '../domain/catalog'
import { ModalBox } from '../ui/Common'
import { useApp } from '../ui/context'
import { connections, poolMark, screenInk as ink } from './marks'

export function MapTools() {
  const { show } = useApp()
  return (
    <div className="map-tools">
      <button onClick={() => show('mapkey')} title="通路图例">
        <MapIcon size={16} />
        图例
      </button>
      <button onClick={() => show('network')} title="代谢关系总图" aria-label="查看代谢关系总图">
        <Network size={16} />
        总图
      </button>
    </div>
  )
}

const entries = [
  ['⟶', '沿箭头读反应。单向箭头表示按图示方向进行。', ink.base],
  ['⟷', '双向箭头表示可逆反应。', ink.base],
  ['关键酶 ⟶', '红箭头和粗体酶名标出关键调控步骤。', ink.key],
  ['↑   ⊣', '金色标记中，↑ 表示激活，⊣ 表示抑制。', ink.signal],
  ['−1 ATP', '绿色标记表示能量或还原当量的变化。负号表示消耗。', ink.flow],
  ['+ CO₂', '蓝色小字表示物质变化或辅因子参与。', ink.material],
  ['丙酮酸', '蓝色物质名表示可分流到不同反应。', ink.branch],
  ['乳酸', '紫色物质名表示不同通路之间的衔接点。分流点优先标蓝。', ink.shared],
  ['线粒体', '红色双线围出线粒体相关区域。内膜反应和组织位置见图中标注。', ink.key],
  ['┄┄┄', '虚线表示转接、耦联或关联支路。重建时也用虚线隐藏方向。', ink.quiet],
  ['高亮', '在总图点反应线可突出整条通路。放大后逐步显示分子名、酶和辅因子。', 'var(--mint)'],
  ['↗', '点通路名可放大通路。↗ 指向同一物质在其他通路中的位置。', ink.signal],
  ['胞质', '分区底色和标题标明反应所处的部位或阶段。', ink.quiet],
  [
    '起点 / 终点',
    '分步图中浅金底标出入口或循环起点，浅蓝底标出终点。选中反应的底物与产物会高亮。',
    ink.base,
  ],
  [
    '5C × 3',
    '五碳糖共三份。戊糖重排中两个 02 对应同一步，填一处就能同步两处。在地图图层中选「碳数图」可追踪碳数变化。',
    ink.flow,
  ],
  [
    '虚线框',
    '蓝色虚线框补充课件里的反应去向，不增加重建题目。缩小查看全图后，点阶段名可放大到该段。',
    ink.material,
  ],
]
export function MapKey() {
  return (
    <ModalBox title="通路图例" extra="map-key" scrollable>
      <dl>
        {entries.map(([mark, text, color]) => (
          <div key={mark}>
            <dt style={{ color }}>{mark}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <p>点物质或编号查看反应。原位重建会隐藏与题目有关的标记，反应位置保持不变。</p>
      <p>拖选重建时，把酶和辅因子变化拖到编号旁，把产物拖入问号框。也可点卡片再点空位，核对前可撤回。</p>
    </ModalBox>
  )
}

export function Junctions({
  routeKey,
  ids,
  follow,
}: {
  routeKey: string
  ids: string[]
  follow?: (key: string, step: number) => void
}) {
  const { study, go } = useApp()
  const links = [...new Set(ids)]
    .filter((id) => poolMark(id))
    .flatMap((id) => connections(id, routeKey).map((c) => ({ id, ...c })))
  if (!links.length) return null
  return (
    <div className="map-links">
      <h4>关联通路</h4>
      {links
        .filter((c, i) => links.findIndex((l) => l.route === c.route) === i)
        .map(({ route, id, step }) => (
          <button
            key={route.key}
            onClick={() => {
              if (follow) follow(route.key, step)
              else if (route.full) {
                const target = paths[route.full].steps.find((s) => [...s.inputs, ...s.outputs].includes(id))
                go(route.full, target?.code)
              } else study(route.key, 'explore', step)
            }}
          >
            <span>{molecule(id).short}</span>
            {route.name}
            <ArrowUpRight size={14} />
          </button>
        ))}
    </div>
  )
}

import { sourceLabel } from '../data/lessons'
import { Stage3D } from './Stage3D'
import { CarbonScene } from './CarbonScene'
import { SugarLab } from './SugarLab'
import { prefix, baseName } from '../data/detail'
import { sugars } from '../data/sugars'
import { routes } from '../data/routes'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react'
import { data, enzyme, mets, reaction } from '../domain/catalog'
import { useApp } from '../ui/context'
import { ModalBox } from '../ui/Common'

const route = data.pathways.flatMap((path) => path.steps.map((step) => ({ path, step })))
const hints: Record<string, string> = {
  G01: '先花一个 ATP，在第六个碳上挂磷酸。带电的糖不容易离开细胞。',
  G02: '把羰基从 C1 移到 C2，给后面的三碳对半切做准备。',
  G03: '再花一个 ATP。这次加在 C1，两端都有磷酸，糖进入糖酵解的承诺步骤。',
  G04: '在 C3 和 C4 之间切开。两半各有三个碳，但只有 GAP 能直接进入下一步。',
  G05: '把另一半 DHAP 也变成 GAP。从下一步起，每分子葡萄糖对应两份反应。',
  G06: '先收下 NADH。新磷酸来自无机磷酸，这一步没有花 ATP。',
  G07: '把 C1 上的磷酸交给 ADP。两份反应生成两个 ATP，刚好收回前面的投入。',
  G08: '记住位置变化，磷酸从 C3 搬到 C2，碳数不变。',
  G09: '脱去一分子水，形成 PEP，为最后一次转移磷酸做准备。',
  G10: 'PEP 把磷酸交给 ADP，留下丙酮酸。每分子葡萄糖到这里净得两个 ATP。',
  P01: '丙酮酸进入线粒体基质。三个碳走掉一个，剩下的两个以乙酰基的形式搭上 CoA。',
  T01: '四碳草酰乙酸接住二碳乙酰基，合成六碳柠檬酸。记住这个四碳受体，最后还会见到它。',
  T02: '先脱水，再加水。羟基换了位置，六个碳都保留。',
  T03: '第一轮脱羧，六碳变五碳，同时得到 NADH。此处不追踪具体碳原子来源。',
  T04: '再少一个碳，再得一个 NADH。四碳的琥珀酰基接上 CoA。',
  T05: '释放 CoA，生成 GTP。这是本轮循环中直接生成核苷三磷酸的一步。',
  T06: '镜头移到内膜。琥珀酸脱氢形成双键，电子通过复合体 II 交给泛醌，生成 QH₂。',
  T07: '给双键加水，引入羟基，为最后的氧化做准备。',
  T08: '羟基氧化成羰基，再得一个 NADH。草酰乙酸回来了，可以接住下一份乙酰基。',
}
function Scene({ index }: { index: number }) {
  const { step, path } = route[index]
  const out = [...step.outputs, ...(reaction(step).products.some(([id]) => id === 'co2') ? ['co2'] : [])]
  const hue = path.id === 'glycolysis' ? '#61f2cb' : path.id === 'bridge' ? '#ffc478' : '#ac9aff'
  return (
    <Stage3D inputs={step.inputs} outputs={out} place={reaction(step).compartment}>
      <CarbonScene step={step} out={out} hue={hue} path={path} lookup={(id) => mets[id]} />
    </Stage3D>
  )
}
export function Journey() {
  const [extra, open] = useState('')
  const [mode, switchMode] = useState<'map' | 'tour' | 'practice'>('tour')
  const { step: current, go } = useApp()
  const [index, set] = useState(() =>
    Math.max(
      0,
      route.findIndex((x) => x.step.code === current.code),
    ),
  )
  const [missed, remember] = useState<number[]>([])
  const [slot, shuffle] = useState(() => Math.floor(Math.random() * 3))
  const [quiz, toggle] = useState(false)
  const [answer, pick] = useState('')
  const { step, path } = route[index],
    r = reaction(step),
    e = enzyme(step)
  const move = (i: number) => {
    shuffle(Math.floor(Math.random() * 3))
    set(i)
    pick('')
  }
  const reveal = !quiz || answer === e.id
  const options = [0, 1, 3].map((offset) => enzyme(route[(index + offset) % route.length].step))
  const ordered = options.slice(slot).concat(options.slice(0, slot))
  const energy = [
    ...r.reactants.map(([id]) => (['atp', 'water', 'pi'].includes(id) ? '消耗 ' + mets[id].short : '')),
    ...r.products.map(([id]) =>
      ['atp', 'gtp', 'nadh', 'qh2', 'water'].includes(id) ? '生成 ' + mets[id].short : '',
    ),
  ].filter(Boolean)
  if (extra)
    return (
      <ModalBox title="分子之旅" extra="course">
        <SugarLab
          name={extra}
          sugar={sugars[extra]}
          pages={sourceLabel(baseName(extra))}
          mode={mode}
          switchMode={switchMode}
          back={() => open('')}
        />
      </ModalBox>
    )
  return (
    <ModalBox title="串联演示" extra="journey">
      <div className="chapters">
        {data.pathways.map((p) => (
          <button
            key={p.id}
            aria-pressed={path === p}
            onClick={() => move(route.findIndex((x) => x.path === p))}
          >
            {p.zh}
          </button>
        ))}
      </div>
      <select
        className="sugar-picker"
        value=""
        aria-label="更多通路"
        onChange={(e) => {
          switchMode('tour')
          open(e.target.value)
        }}
      >
        <option value="" disabled>
          快速预览 · 切换通路
        </option>
        {[...new Set(routes.map((r) => r.chapter))].map((chapter) => (
          <optgroup key={chapter} label={chapter}>
            {routes
              .filter((r) => r.chapter === chapter)
              .map((r) => (
                <option key={r.name} value={r.key}>
                  {r.name} · {r.steps.length} 步
                </option>
              ))}
          </optgroup>
        ))}
        <optgroup label="旧版续练 · 保留原记录">
          {routes
            .filter((r) => r.key.startsWith(prefix) && sugars[r.name])
            .map((r) => (
              <option key={r.name} value={r.name}>
                旧版 · {r.name}
              </option>
            ))}
        </optgroup>
      </select>
      <div className="scene" key={index}>
        <div className="tour-meta">
          <span>
            {step.code}　{r.compartment}
          </span>
          <span>
            {index + 1} / {route.length}
          </span>
        </div>
        <Scene index={index} />
        <h3>{r.action}</h3>
        <div className="tour-meta">
          <span>青色底物 · 金色产物 · 非真实构型</span>
          <strong>{energy.join(' · ')}</strong>
        </div>
      </div>
      <button
        className="ghost"
        onClick={() => {
          switchMode('tour')
          open(routes.find((r) => r.full === path.id)!.key)
        }}
      >
        展开本通路 · {routes.find((r) => r.full === path.id)?.steps.length} 步
      </button>
      <div className="tour-question">
        <b>{quiz ? '哪种酶催化这一步？' : '催化酶'}</b>
        <button
          aria-pressed={quiz}
          onClick={() => {
            toggle(!quiz)
            pick('')
          }}
        >
          {quiz ? '退出自测' : '遮住酶名自测'}
        </button>
      </div>
      {reveal ? (
        <div aria-live="polite">
          <strong>
            {quiz ? '答对了 · ' : ''}
            {e.zh} · {e.short}
          </strong>
          <p>{hints[step.code]}</p>
        </div>
      ) : (
        <>
          <div className="chapters">
            {ordered.map((o) => (
              <button
                key={o.id}
                onClick={() => {
                  if (o.id !== e.id && !missed.includes(index)) remember([...missed, index])
                  if (o.id === e.id && !answer) remember(missed.filter((i) => i !== index))
                  pick(o.id)
                }}
                disabled={answer === o.id}
              >
                {o.short}
              </button>
            ))}
          </div>
          <p role="status">{answer ? '再试一次。' + r.clue : '先在脑中说出酶名，再选缩写。'}</p>
        </>
      )}
      {missed.length > 0 && (
        <button
          className="tour-retry"
          onClick={() => {
            toggle(true)
            move(missed[0])
          }}
        >
          重试本轮错题 · {missed.length} 步
        </button>
      )}
      <div className="tour-nav">
        <button disabled={!index} onClick={() => move(index - 1)}>
          <ArrowLeft size={16} />
          上一步
        </button>
        <button onClick={() => go(path.id, step.code)}>定位地图</button>
        <button className="primary" onClick={() => move((index + 1) % route.length)}>
          {index === route.length - 1 ? (
            <>
              从头看
              <RotateCcw size={16} />
            </>
          ) : (
            <>
              下一步
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </div>
    </ModalBox>
  )
}

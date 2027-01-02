import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ReactFlow, ViewportPortal } from '@xyflow/react'
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Orbit,
  Minus,
  Plus,
  Maximize,
  LocateFixed,
  Atom,
} from 'lucide-react'
import { PentoseReturn, rearrangement } from './PentoseReturn'
import { sourceLabel } from '../data/lessons'
import type { routes } from '../data/routes'
import { sugars, molecule } from '../data/sugars'
import { chooseQuestion, mapRound, recordRound } from '../domain/rebuild'
import type { MapDrill } from '../domain/types'
import { useApp, pad } from '../ui/context'
import { Icon } from '../ui/Common'
import { pending } from '../domain/session'
import { MapTools, Junctions } from './MapKey'
import { MapFullscreen } from './MapFullscreen'
import { MapFocus, DetailsToggle } from './MapFocus'
import { ReactionDetails } from './ReactionDetails'
import { useChoiceBoard } from './useChoiceBoard'
import { PracticeMode, SugarLab } from './SugarLab'
import { planFor } from './plans'
import { arrange } from './plans/geometry'
import { carbonScale, FlowStops, LessonSteps, readingScale } from './FlowStops'
import { RouteLocator } from './RouteLocator'
import { CarbonBalance, RouteDrawing, layerOptions, masks } from './RouteDrawing'
import { useRouteCamera, minZoom, maxZoom } from './useRouteCamera'

type Route = (typeof routes)[number]
export function DedicatedMap({ route, practice }: { route: Route; practice: boolean }) {
  const { m, study, revise, modal, active, go, show } = useApp()
  const { key, name } = route
  const draft = route.full && pending(m, route.full)
  const sugar = sugars[key],
    steps = sugar.steps
  const map = useMemo(() => arrange(planFor(route)), [route])
  const [playing, play] = useState(false)
  const [hidden, hide] = useState(false)
  const [chosen, choose] = useState<string>(layerOptions[0])
  const layer = chosen === '碳数图' && !map.traceCarbon ? '全部' : chosen
  const origin = m.study?.step ?? 0
  const kind = practice ? m.study?.drill : undefined
  const round = mapRound(m, key, steps.length, origin, kind)
  const { order, index } = round
  const done = practice && index === order.length
  const current = practice ? (order[index] ?? order.at(-1)!) : origin
  const step = steps[current]
  const mask = masks(map, key, practice ? round : undefined, kind)
  const { box, size, zoom, flow, setFlow, setZoom, save, frame, hold, reveal } = useRouteCamera(
    key,
    map,
    current,
    practice,
  )
  const board = useChoiceBoard(key, map, round, kind, origin, practice, hold)
  const aside = useRef<HTMLElement>(null)
  const single = kind === 'enzyme' || kind === 'products'
  const choices = practice && !single ? mask.pending.toSorted((a, b) => a - b) : steps.map((_, i) => i)
  const at = choices.indexOf(current)
  function setKind(target?: MapDrill, i = current) {
    revise((d) => {
      const r = mapRound(d, key, steps.length, i, target)
      const step = target && target !== 'pair' ? i : (r.order[r.index] ?? r.order.at(-1)!)
      d.study = { key, mode: 'practice', step, ...(target ? { drill: target } : {}) }
    })
  }
  const overview = !practice && zoom < (layer === '碳数图' ? carbonScale : readingScale)
  function changeLayer(next: string) {
    choose(next)
    if (next === '碳数图' && zoom < carbonScale) frame(current)
  }
  function inPlace(i: number) {
    play(false)
    if (overview) return jump(i)
    if (i === current) return
    hold(i)
    jump(i)
  }
  function jump(i: number, auto = false) {
    if (!auto) play(false)
    if (i === undefined || !steps[i]) return
    if (i === current) {
      frame(i)
      return
    }
    if (!practice) study(key, 'explore', i)
    else if (single) setKind(kind, i)
    else if (mask.pending.includes(i)) {
      revise((d) => recordRound(d, key, chooseQuestion(round, i), kind))
    }
  }
  useLayoutEffect(() => {
    if (aside.current) aside.current.scrollTop = 0
    if (practice) play(false)
  }, [current, practice, kind, done])
  useEffect(() => {
    if (!playing || modal || practice) return
    const id = setTimeout(() => {
      if (current + 1 === steps.length) play(false)
      else jump(current + 1, true)
    }, 3000)
    return () => clearTimeout(id)
  }, [playing, current, modal, practice])
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        modal ||
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target as HTMLElement).closest('input,textarea,select,[contenteditable],button:not(.map-gate)')
      )
        return
      const offset = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (offset && at >= 0 && choices[at + offset] !== undefined) {
        e.preventDefault()
        jump(choices[at + offset])
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })
  const inputs = map.gates[current].inputs
    .map((i) => {
      const hidden = mask.slots[i]
      return hidden === undefined ? molecule(map.pools[i].id).zh : '第 ' + (hidden + 1) + ' 步的产物'
    })
    .join(' + ')
  const chapter = map.chapters.findLastIndex((c) => c.start <= current)
  const help = map.lines.some((l) => l.kind !== 'material')
  const carbon = active('carbon')
  return (
    <main
      className="route-body course dedicated-map"
      data-chosen={board.selected?.field}
      data-trace={map.traceCarbon || undefined}
      data-overview={overview || undefined}
      data-mode={practice ? 'practice' : 'explore'}
    >
      <div className="route-heading">
        <h2>{name}</h2>
        <div className="map-head-end">
          <small>
            {steps.length} 步 ·{' '}
            {route.reading.scope === '主线'
              ? route.chapter
              : route.reading.scope === '相关'
                ? '含补充机制'
                : '补充学习'}
          </small>
          {route.full && !practice && (
            <button className="return-main" onClick={() => go(route.full!)}>
              主图
            </button>
          )}
          {practice ? (
            <button className="return-main network-practice" onClick={() => show('network')}>
              总图重建
            </button>
          ) : (
            <MapTools />
          )}
          <MapFocus />
          <MapFullscreen target={box} />
          {!practice && <DetailsToggle id="route-inspector" hidden={hidden} toggle={() => hide(!hidden)} />}
        </div>
      </div>
      <div className="route-explore">
        <section className="route-stage" aria-label="反应地图">
          <div className="route-controls">
            <Icon
              label={practice ? '上一空' : '上一步'}
              disabled={at <= 0}
              onClick={() => jump(choices[at - 1])}
            >
              <ChevronLeft size={18} />
            </Icon>
            <select
              aria-label={practice ? '跳到未完成的步骤' : '选择步骤'}
              value={current}
              disabled={!choices.length}
              onChange={(e) => jump(+e.target.value)}
            >
              {choices.length ? (
                choices.map((i) => (
                  <option key={i} value={i}>
                    {practice
                      ? '第 ' +
                        (i + 1) +
                        ' 步' +
                        (mask.mistakes[i]
                          ? ' · × 待改'
                          : i === current
                            ? ' · 当前'
                            : round.drafts?.[i]
                              ? ' · 已存草稿'
                              : '')
                      : i + 1 + ' / ' + steps.length + '　' + route.steps[i].from}
                  </option>
                ))
              ) : (
                <option value={current}>已完成本组步骤</option>
              )}
            </select>
            <Icon
              label={practice ? '下一空' : '下一步'}
              disabled={at < 0 || at === choices.length - 1}
              onClick={() => jump(choices[at + 1])}
            >
              <ChevronRight size={18} />
            </Icon>
            {practice ? (
              <PracticeMode kind={kind} length={steps.length} setKind={setKind} />
            ) : (
              <>
                <Icon
                  label={playing ? '暂停演示' : '播放演示'}
                  onClick={() => {
                    if (!playing && current === steps.length - 1) jump(0)
                    play(!playing)
                  }}
                >
                  {playing ? <Pause size={16} /> : <Play size={16} />}
                </Icon>
                <select aria-label="地图图层" value={layer} onChange={(e) => changeLayer(e.target.value)}>
                  {layerOptions.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                  {map.traceCarbon && <option>碳数图</option>}
                </select>
                <Icon
                  label="碳骨架"
                  disabled={layer === '碳数图'}
                  aria-pressed={carbon || layer === '碳数图'}
                  className="carbon-switch"
                  onClick={() =>
                    revise((d) => {
                      d.layers = carbon ? d.layers.filter((x) => x !== 'carbon') : [...d.layers, 'carbon']
                    })
                  }
                >
                  <Atom size={17} />
                </Icon>
              </>
            )}
          </div>
          <div
            className={'map-box fixed-map' + (practice ? ' rebuild-graph' : '')}
            ref={box}
            role="region"
            aria-label="专用地图，拖动空白处平移，双指缩放，点按编号选步"
          >
            <ReactFlow
              nodes={[]}
              edges={[]}
              minZoom={minZoom}
              maxZoom={maxZoom}
              zoomOnDoubleClick={false}
              onInit={setFlow}
              onMove={(_, v) => setZoom(v.zoom)}
              onMoveEnd={(event, v) => {
                if (event) save(v)
              }}
              panOnDrag
              zoomOnPinch
              preventScrolling
              nodesFocusable={false}
              edgesFocusable={false}
              nodesDraggable={false}
              elementsSelectable={false}
              attributionPosition="bottom-left"
              deleteKeyCode={null}
              selectionKeyCode={null}
            >
              <ViewportPortal>
                <RouteDrawing
                  map={map}
                  active={current}
                  practice={practice}
                  steps={steps}
                  jump={inPlace}
                  reveal={reveal}
                  layer={practice ? '全部' : layer}
                  lang={m.lang}
                  mask={mask}
                  board={board.enabled ? board : undefined}
                  zoom={zoom}
                  carbon={carbon}
                />
                {overview && (
                  <div style={{ position: 'absolute', left: map.x1, top: map.y1 }}>
                    <FlowStops map={map} current={current} go={jump} zoom={zoom} {...size} />
                  </div>
                )}
              </ViewportPortal>
              {!overview && (
                <RouteLocator
                  mistakes={practice ? mask.mistakes : undefined}
                  map={map}
                  current={current}
                  choices={choices}
                  {...size}
                  locate={jump}
                />
              )}
            </ReactFlow>
          </div>
          <div className="route-foot">
            {map.chapters.length > 1 ? (
              <select
                aria-label="跳转分段"
                value={chapter}
                disabled={!choices.length}
                onChange={(e) => {
                  const j = +e.target.value
                  const possible = choices.filter(
                    (i) => i >= map.chapters[j].start && i < (map.chapters[j + 1]?.start ?? steps.length),
                  )
                  if (possible.length) jump(Math.min(...possible))
                }}
              >
                {map.chapters.map((c, j) => {
                  const end = map.chapters[j + 1]?.start ?? steps.length
                  return (
                    <option
                      key={c.start}
                      value={j}
                      disabled={!choices.some((i) => i >= c.start && i < end)}
                    >
                      {pad(c.start + 1)}–{pad(end)} {practice ? '' : c.title}
                    </option>
                  )
                })}
              </select>
            ) : (
              <span>{practice ? '点空位或编号作答' : '点编号或分子选步'}</span>
            )}
            <div className="route-zoom">
              <Icon
                label="缩小"
                disabled={zoom <= minZoom}
                onClick={() => flow?.zoomOut().then(() => save(flow.getViewport()))}
              >
                <Minus size={17} />
              </Icon>
              <span>{Math.round(zoom * 100)}%</span>
              <Icon
                label="放大"
                disabled={zoom >= maxZoom}
                onClick={() => flow?.zoomIn().then(() => save(flow.getViewport()))}
              >
                <Plus size={17} />
              </Icon>
              <Icon label="查看全图" onClick={() => frame()}>
                <Maximize size={17} />
              </Icon>
              <Icon label="定位当前步骤" onClick={() => frame(current)}>
                <LocateFixed size={18} />
              </Icon>
            </div>
          </div>
        </section>
        <aside
          id="route-inspector"
          hidden={!practice && hidden}
          className="route-info"
          ref={aside}
          aria-label={practice ? '原位重建' : '反应详情'}
        >
          {practice && draft && route.full && (
            <button className="sugar-line" onClick={() => go(route.full!)}>
              继续原主图练习 · {draft.current}
            </button>
          )}
          {practice ? (
            <SugarLab
              embedded
              name={key}
              pages={sourceLabel(name)}
              sugar={sugar}
              mode="practice"
              mapPractice={{ round, kind, origin, inputs, jump, setKind, board }}
              switchMode={(x) => study(key, x === 'map' ? 'explore' : x)}
              back={() => study(key)}
            />
          ) : (
            <>
              <ReactionDetails step={step} index={current} />
              {map.traceCarbon && <CarbonBalance step={step} />}
              {name === rearrangement && <PentoseReturn />}
              <button className="primary" onClick={() => study(key, 'tour', current)}>
                <Orbit size={17} />
                观看这一步
              </button>
              <section className="lesson-summary">
                <h4>{sourceLabel(name)}</h4>
                <p>{route.reading.takeaway}</p>
              </section>
              <LessonSteps map={map} current={current} go={jump} />
              <Junctions routeKey={key} ids={[...step.outputs, ...step.inputs]} />
              <div className="map-guide">
                <h4>读图提示</h4>
                <p>{map.story}</p>
                {help && (
                  <div className="guide-key">
                    {map.lines.some((l) => l.kind === 'signal') && (
                      <span className="signal">调节或耦联</span>
                    )}
                    {map.lines.some((l) => l.kind === 'carrier') && (
                      <span className="carrier">转接或再利用</span>
                    )}
                    {map.lines.some((l) => l.kind === 'context') && (
                      <span className="context">关联支路</span>
                    )}
                  </div>
                )}
              </div>
              <details>
                <summary>通路总收支</summary>
                <p>{sugar.net}</p>
              </details>
            </>
          )}
        </aside>
      </div>
    </main>
  )
}

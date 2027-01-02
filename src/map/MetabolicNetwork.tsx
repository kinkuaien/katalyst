import { sourceLabel } from '../data/lessons'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ReactFlow, ReactFlowProvider, ViewportPortal } from '@xyflow/react'
import {
  Network,
  Highlighter,
  Maximize,
  Minus,
  Plus,
  LocateFixed,
  ChevronLeft,
  ChevronRight,
  Waypoints,
  ScanEye,
  PencilLine,
} from 'lucide-react'
import { routes } from '../data/routes'
import { sugars, molecule } from '../data/sugars'
import { chooseQuestion, focusNetwork, mapRound, markRevealed, recordRound } from '../domain/rebuild'
import type { MapDrill } from '../domain/types'
import { useApp, pad } from '../ui/context'
import { Icon, ModalBox, ThemeKey } from '../ui/Common'
import { atlasMax, atlasMin, detailScale, siteFor } from './networkLayout'
import { Junctions } from './MapKey'
import { MapFullscreen } from './MapFullscreen'
import { DetailsToggle } from './MapFocus'
import { ReactionDetails } from './ReactionDetails'
import { NetworkSurface, NetworkLocator, ZoomLevel } from './NetworkSurface'
import { CarbonBalance, masks } from './RouteDrawing'
import { PentoseReturn, rearrangement } from './PentoseReturn'
import { LessonSteps } from './FlowStops'
import { PracticeMode, SugarLab } from './SugarLab'
import { useNetworkCamera, type Frame } from './useNetworkCamera'

import { useChoiceBoard } from './useChoiceBoard'

const chapters = [...new Set(routes.map((r) => r.chapter))]
export function MetabolicNetwork() {
  const { m, revise, saving } = useApp()
  const pos = m.network!
  const { key, step: origin, drill: kind, detail } = pos
  const site = siteFor(key)
  const { route, map } = site
  const practice = pos.mode === 'practice'
  const sugar = sugars[key],
    steps = sugar.steps
  const round = mapRound(m, key, steps.length, origin, kind)
  const current = practice ? (round.order[round.index] ?? round.order.at(-1)!) : origin
  const step = steps[current]
  const mask = masks(map, key, practice ? round : undefined, kind)
  const single = kind === 'enzyme' || kind === 'products'
  const choices = practice && !single ? mask.pending.toSorted((a, b) => a - b) : steps.map((_, i) => i)
  const at = choices.indexOf(current)
  const [hidden, hide] = useState(false)
  const [highlight, setHighlight] = useState(true)
  // The camera can also change routes when zooming into another name.
  useLayoutEffect(() => setHighlight(true), [key])
  const camera = useNetworkCamera(pos, site, current, highlight)
  const board = useChoiceBoard(key, map, round, kind, origin, practice && !!detail, () => {
    camera.intent.current = 'hold'
  })
  const v = pos.view
  const whole = !!(detail && v && site.width * v.zoom <= v.w + 1 && site.height * v.zoom <= v.h + 1)
  const aside = useRef<HTMLElement>(null)
  const inputs = map.gates[current].inputs
    .map((i) => {
      const slot = mask.slots[i]
      return slot === undefined ? molecule(map.pools[i].id).zh : '第 ' + (slot + 1) + ' 步的产物'
    })
    .join(' + ')

  function navigate(frame: Frame, target = key, i?: number) {
    const same = target === key
    const step = i ?? (same ? current : (m.mapViews?.[target]?.step ?? 0))
    camera.intent.current = frame
    revise((d) => {
      const n = d.network!
      n.detail = frame !== 'paper' && frame !== 'label' && frame !== 'trace'
      if (!same || !practice) {
        focusNetwork(d, target, step)
        return
      }
      if (i === undefined) return
      if (single) n.step = step
      else if (mask.pending.includes(step) && step !== current)
        recordRound(d, key, chooseQuestion(round, step), kind, origin)
    })
  }
  function open(target: string, i?: number) {
    navigate('step', target, i)
  }
  function jump(i: number) {
    if (i !== undefined) open(key, i)
  }
  function setKind(drill?: MapDrill, i = current) {
    const r = mapRound(m, key, steps.length, i, drill)
    const next = r.order[r.index] ?? r.order.at(-1)!
    camera.intent.current = next === current ? 'hold' : 'step'
    revise((d) => {
      d.network!.step = drill && drill !== 'pair' ? i : next
      if (drill) d.network!.drill = drill
      else {
        delete d.network!.drill
        if (d.network!.drills) delete d.network!.drills[key]
      }
    })
  }
  function changeMode(toPractice: boolean) {
    if (practice === toPractice) return
    hide(false)
    const again = mapRound(m, key, steps.length, current)
    const next = toPractice ? (again.order[again.index] ?? again.order.at(-1)!) : current
    const readable = (pos.view?.zoom ?? 0) * site.scale >= detailScale
    camera.intent.current = detail && readable && current === next ? 'hold' : 'step'
    revise((d) => {
      if (practice) markRevealed(d, pos)
      d.network = { ...pos, mode: toPractice ? 'practice' : 'explore', step: next, detail: true }
      delete d.network.drill
    })
  }

  useLayoutEffect(() => {
    if (aside.current) aside.current.scrollTop = 0
  }, [key, current, practice, kind, round.index])
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      if (
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')
      )
        return
      const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (delta && at >= 0 && choices[at + delta] !== undefined) {
        e.preventDefault()
        jump(choices[at + delta])
      }
    }
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  })
  const surface = {
    site,
    highlight,
    board: board.enabled ? board : undefined,
    ...camera.size,
    touching: camera.touching,
    current,
    choices,
    mask,
    open,
    pick: (k: string, i: number) => navigate('hold', k, i),
    reveal: camera.reveal,
    locate: (k: string) => navigate('label', k),
    trace: (k: string) => {
      setHighlight(true)
      if (k !== key) navigate('trace', k)
    },
  }
  const actions = (
    <>
      <Network size={22} className="network-symbol" aria-hidden="true" />
      <span className="network-status" role="status">
        {saving}
      </span>
      <ThemeKey />
      <MapFullscreen target={camera.box} />
      <div className="network-modes" role="group" aria-label="总图学习方式">
        <button aria-pressed={!practice} onClick={() => changeMode(false)}>
          <ScanEye size={16} />
          浏览
        </button>
        <button aria-pressed={practice} onClick={() => changeMode(true)}>
          <PencilLine size={15} />
          原位重建
        </button>
      </div>
    </>
  )
  return (
    <ReactFlowProvider>
      <ModalBox title="代谢关系总图" extra="network-dialog" actions={actions}>
        <div className="network-tools">
          <select aria-label="在总图定位通路" value={key} onChange={(e) => open(e.target.value)}>
            {chapters.map((ch) => (
              <optgroup key={ch} label={ch}>
                {routes
                  .filter((r) => r.chapter === ch)
                  .map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <div className="network-frames" role="group" aria-label="显示范围">
            <button
              aria-label="全图 · 总图适配屏幕"
              aria-pressed={!detail}
              onClick={() => navigate('paper')}
            >
              <Maximize size={15} />
              全图
            </button>
            <button aria-label="查看整条通路" aria-pressed={whole} onClick={() => navigate('route')}>
              <Waypoints size={16} />
              通路
            </button>
            <button
              className="network-go"
              aria-pressed={detail && !whole}
              aria-label={'定位当前步骤 · 第 ' + (current + 1) + ' 步'}
              onClick={() => jump(current)}
            >
              <LocateFixed size={16} />第 {current + 1} 步
            </button>
            <button
              type="button"
              className="network-focus"
              aria-pressed={highlight}
              aria-label="高亮当前通路"
              title={highlight ? '取消高亮，显示全部通路' : '高亮当前通路，淡化其他通路'}
              onClick={() => setHighlight((on) => !on)}
            >
              <Highlighter size={15} />
              <span>高亮</span>
            </button>
            {detail && !practice && (
              <DetailsToggle id="network-inspector" hidden={hidden} toggle={() => hide(!hidden)} />
            )}
          </div>
          <span className="network-hint">
            {practice
              ? board.enabled
                ? kind === 'pair'
                  ? '把酶拖到编号旁，产物拖进问号框'
                  : kind === 'enzyme'
                    ? '把酶拖到编号旁'
                    : kind === 'products'
                      ? '把产物拖进问号框'
                      : '酶和辅因子拖到编号旁，产物拖入问号框'
                : '点空位作答，缩小后仍保留遮挡'
              : detail
                ? v && v.zoom * site.scale < detailScale
                  ? '点通路中的反应可放大到该步'
                  : '点分子或编号选步，沿 ↗ 查看关联通路'
                : '点线高亮通路，点名称查看分步'}
          </span>
          <div className="network-camera">
            <Icon label="缩小总图" onClick={() => camera.zoomBy(1 / 1.65)}>
              <Minus size={16} />
            </Icon>
            <ZoomLevel />
            <Icon label="放大总图" onClick={() => camera.zoomBy(1.65)}>
              <Plus size={16} />
            </Icon>
          </div>
        </div>
        <div className="network-stage" data-chosen={board.selected?.field} data-mode={pos.mode}>
          <div className="network-map" ref={camera.box} role="region" aria-label="可缩放的代谢关系图">
            <ReactFlow
              nodes={[]}
              edges={[]}
              minZoom={atlasMin}
              maxZoom={atlasMax}
              onInit={camera.attach}
              panOnDrag
              zoomOnPinch
              zoomOnDoubleClick={false}
              preventScrolling
              noPanClassName="route-locator"
              paneDragThreshold={4}
              onMove={camera.track}
              onMoveEnd={(event, v) => {
                if (event) camera.settle(v)
              }}
              nodesFocusable={false}
              edgesFocusable={false}
              nodesDraggable={false}
              elementsSelectable={false}
              selectionKeyCode={null}
              deleteKeyCode={null}
            >
              <ViewportPortal>
                <NetworkSurface {...surface} />
              </ViewportPortal>
              {detail && <NetworkLocator {...surface} />}
            </ReactFlow>
          </div>
          {detail && (
            <div id="network-inspector" hidden={!practice && hidden} className="network-rail">
              <div className="network-steps">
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
                        {pad(i + 1) +
                          ' / ' +
                          pad(steps.length) +
                          (practice
                            ? mask.mistakes[i]
                              ? ' · × 待改'
                              : round.drafts?.[i]
                                ? ' · 已存草稿'
                                : ''
                            : '　' + route.steps[i].from)}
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
                {practice && <PracticeMode kind={kind} length={steps.length} setKind={setKind} />}
              </div>
              <aside
                className="route-info network-info"
                aria-label={practice ? '总图原位重建' : '总图反应详情'}
                ref={aside}
              >
                {practice ? (
                  <SugarLab
                    key={key}
                    embedded
                    name={key}
                    pages={sourceLabel(route.name)}
                    sugar={sugar}
                    mode="practice"
                    mapPractice={{ round, kind, origin, inputs, jump, setKind, board }}
                    switchMode={() => changeMode(false)}
                    back={() => changeMode(false)}
                  />
                ) : (
                  <>
                    <ReactionDetails step={step} index={current} />
                    {map.traceCarbon && <CarbonBalance step={step} />}
                    {route.name === rearrangement && <PentoseReturn />}
                    <Junctions routeKey={key} ids={[...step.outputs, ...step.inputs]} follow={open} />
                    <details>
                      <summary>读图提示与通路总收支</summary>
                      <p>{map.story}</p>
                      <p>{sourceLabel(route.name)}</p>
                      <p>{route.reading.takeaway}</p>
                      <LessonSteps map={map} current={current} go={jump} />
                      <p>{sugar.net}</p>
                    </details>
                  </>
                )}
              </aside>
            </div>
          )}
        </div>
      </ModalBox>
    </ReactFlowProvider>
  )
}

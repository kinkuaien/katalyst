import { MapFullscreen } from './MapFullscreen'
import { pendingErrors } from '../domain/grading'
import { observeCanvas } from './observeCanvas'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ReactFlow, ViewportPortal } from '@xyflow/react'
import type { ReactFlowInstance, Viewport } from '@xyflow/react'
import {
  Atom,
  Orbit,
  Zap,
  SlidersHorizontal,
  Minus,
  Plus,
  Maximize,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  SkipBack,
  PanelRightOpen,
  ArrowLeftRight,
  Layers3,
  Droplets,
  MapPin,
  ScanSearch,
  ChevronRight,
  LockKeyhole,
  Timer,
  Check,
} from 'lucide-react'
import { routes } from '../data/routes'
import { MapTools } from './MapKey'
import { MapFocus, useMapDismiss } from './MapFocus'
import { Diagram } from './Diagram'
import { layouts } from './layout'
import { useApp, pad, modeName } from '../ui/context'
import { Icon } from '../ui/Common'
import {
  adjacent,
  scopeTitle,
  tally,
  mets,
  signed,
  stepFor,
  enzyme,
  equation,
  termName,
} from '../domain/catalog'
import { examActive, filled } from '../domain/session'
import type { Layer, View } from '../domain/types'

// Portrait phones have room for a larger overview. Let a short landscape
// fit both ends of the route even with the playback bar visible.
const minZoom = 0.13
const layers = [
  ['carbon', '碳骨架', Atom],
  ['energy', '能量', Zap],
  ['redox', '还原当量', Droplets],
  ['regulation', '调控', SlidersHorizontal],
] as const
function AtlasTop({ box }: { box: React.RefObject<HTMLDivElement | null> }) {
  const { m, path, session: s, panel, setPanel, show, study } = useApp()
  const lesson = routes.find((r) => r.full === path.id)!
  return (
    <div className="atlas-top">
      <div className="atlas-title">
        {s ? (
          <div className="practice-head">
            <span>{modeName(s, path)}</span>
            <progress
              aria-label="答题进度"
              value={s.keys.filter((k) => (examActive(s) ? filled(s, k) : s.cards[k].success)).length}
              max={s.keys.length}
            />
            <span className="mono">
              {s.keys.filter((k) => (examActive(s) ? filled(s, k) : s.cards[k].success)).length} /{' '}
              {s.keys.length}
            </span>
            {s.endAt && (
              <span className="exam-tag">
                <Timer size={15} />
                {s.handed ? '已交卷' : '限时'}
              </span>
            )}
          </div>
        ) : (
          <div className="path-title">
            <h1>{m.lang === 'en' ? path.en : path.zh}</h1>
            {m.lang === 'bi' && <span className="en">{path.en}</span>}
            <span className="location">
              <MapPin size={13} />
              {path.location}
            </span>
          </div>
        )}
        <div className="row">
          {s ? (
            <button className="ghost quit" onClick={() => show('exit')}>
              结束练习
            </button>
          ) : (
            <>
              <button className="tour-open" aria-label="串联演示" onClick={() => show('journey')}>
                <Orbit size={17} />
                <span>串联</span>演示
              </button>
              <button
                className="detail-open"
                aria-label="分步详图"
                onClick={() => study(lesson.key, 'explore', m.mapViews?.[lesson.key]?.step ?? 0)}
              >
                <ScanSearch size={17} />
                <span>分步</span>详图
              </button>
              <MapTools />
            </>
          )}
          {!s && <MapFocus />}
          <MapFullscreen target={box} />
          {!panel && (
            <Icon label="打开侧栏" onClick={() => setPanel(true)}>
              <PanelRightOpen />
            </Icon>
          )}
        </div>
      </div>
    </div>
  )
}

/** Wide canvases show the switches inline. On smaller ones the same controls
 * open above the footer, without resizing the map or changing its viewport. */
function ReadingTools() {
  const { m, path, revise, active } = useApp()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useMapDismiss(open, () => {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  })
  useEffect(() => {
    if (!open) return
    const dismiss = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const resize = () => {
      if (!trigger.current?.offsetWidth) setOpen(false)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(trigger.current!)
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('focusin', dismiss, true)
    return () => {
      observer.disconnect()
      document.removeEventListener('pointerdown', dismiss, true)
      document.removeEventListener('focusin', dismiss, true)
    }
  }, [open])
  const toggle = (k: Layer) =>
    revise((d) => {
      d.layers = active(k) ? d.layers.filter((x) => x !== k) : [...d.layers, k]
    })
  return (
    <div className="reading-tools">
      <div className="layer-bar" ref={root}>
        <button
          ref={trigger}
          className="layer-toggle"
          aria-expanded={open}
          aria-controls="map-layers"
          onClick={() => setOpen(!open)}
        >
          <Layers3 size={16} />
          图层
          {m.layers.length !== layers.length && <b>{m.layers.length}</b>}
        </button>
        <div id="map-layers" role="group" aria-label="图层">
          {layers.map(([key, name, I]) => (
            <button key={key} aria-pressed={active(key)} data-layer={key} onClick={() => toggle(key)}>
              <I size={16} />
              {name}
              <Check size={14} className="layer-check" />
            </button>
          ))}
        </div>
      </div>
      <div className="legend">
        {active('regulation') && (
          <span>
            <LockKeyhole size={13} />
            基本不可逆
          </span>
        )}
        <span>⇌ 可逆</span>
      </div>
      <button
        className="scope"
        aria-label={scopeTitle(path, m.scope) + ' · 切换计量口径'}
        onClick={() =>
          revise((d) => {
            d.scope = d.scope === 'glucose' ? 'unit' : 'glucose'
          })
        }
      >
        {scopeTitle(path, m.scope)}
        <ArrowLeftRight size={14} />
      </button>
    </div>
  )
}
function Playback() {
  const { step, path, m, select, playing, play, revise } = useApp()
  const reset = m.selected[path.id] === 'reset'
  const i = reset ? 0 : path.steps.indexOf(step) + 1
  const perUnit = m.scope === 'unit' && path.id !== 'glycolysis'
  const total = tally(path, i, perUnit ? 'unit' : 'glucose')
  return (
    <div className="playback">
      <div className="row player">
        <Icon
          label="复位"
          onClick={() => {
            play(false)
            revise((d) => {
              d.selected[path.id] = 'reset'
              delete d.focus
            })
          }}
        >
          <RotateCcw />
        </Icon>
        <Icon label="回退" disabled={i <= 1} onClick={() => select(adjacent(path, step.code, -1), false)}>
          <SkipBack />
        </Icon>
        <Icon label={playing ? '暂停' : '播放'} className="play" onClick={() => play(!playing)}>
          {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </Icon>
        <Icon
          label="前进"
          disabled={i === path.steps.length}
          onClick={() => select(reset ? path.steps[0].code : adjacent(path, step.code, 1), false)}
        >
          <SkipForward />
        </Icon>
        <span className="mono count">
          {pad(i)} <span>/ {pad(path.steps.length)}</span>
        </span>
      </div>
      <div
        className="live-balance"
        aria-label={path.id === 'glycolysis' ? '每分子葡萄糖累计收支' : '累计收支'}
      >
        <span>{m.scope === 'glucose' ? '累计' : perUnit ? '累计' : '每糖累计'}</span>
        {path.counts.map((k) => (
          <b key={k} className={k}>
            {signed(total[k] ?? 0)} {mets[k].short}
          </b>
        ))}
      </div>
    </div>
  )
}
function PracticeNav() {
  const { session: s, select } = useApp()
  if (!s) return null
  return (
    <div className="practice-nav">
      {s.keys.map((k, i) => (
        <button
          data-index={k}
          key={k}
          aria-current={s.current === k ? 'step' : undefined}
          className={s.cards[k].success ? 'solved' : pendingErrors(s.cards[k]).length ? 'mistake' : ''}
          aria-label={
            k === 'sum'
              ? 'Σ · 核对总账'
              : '练习 ' + (s.mode === 'review' || s.mode === 'drill' ? i + 1 : stepFor(k).code.slice(1))
          }
          onClick={() => select(k)}
        >
          {s.cards[k].success ? (
            <Check size={17} />
          ) : k === 'sum' ? (
            'Σ'
          ) : s.mode === 'review' || s.mode === 'drill' ? (
            i + 1
          ) : (
            stepFor(k).code.slice(1)
          )}
        </button>
      ))}
    </div>
  )
}
// On a portrait phone the inspector is initially closed. Use the spare
// vertical space to identify the currently highlighted reaction.
function CurrentStep() {
  const { m, path, step, session, small, panel, setPanel } = useApp()
  if (!small || panel || session || m.focus || m.selected[path.id] === 'reset') return null
  const catalyst = enzyme(step)
  return (
    <button className="step-peek" onClick={() => setPanel(true)} title="展开当前反应详情">
      <span className="step-code">{step.code.slice(1)}</span>
      <span>
        <strong>{termName(catalyst, m.lang)}</strong>
        <span>{equation(step, m.scope).join(' ')}</span>
      </span>
      <ChevronRight size={17} />
    </button>
  )
}
export function Atlas() {
  const { path, session: s, m, revise, select } = useApp()
  const layout = layouts[path.id]
  const [flow, setFlow] = useState<ReactFlowInstance>()
  const [zoom, setZoom] = useState(1)
  const box = useRef<HTMLDivElement>(null)
  const past = useRef<View | undefined>(m.views[path.id])
  // Keyboard height belongs to the current edit, never to the saved map.
  const beforeEdit = useRef<View | undefined>(undefined)
  const adjusting = useRef(false)
  const full = useRef(false)
  const selectedCode = useRef(m.selected[path.id])
  selectedCode.current = m.selected[path.id]
  const fit = useCallback(
    (restore = false) => {
      const region = box.current
      if (!region || !flow || !region.clientWidth || !region.clientHeight) return
      const w = region.clientWidth,
        h = region.clientHeight
      const filling = region.hasAttribute('data-full-map')
      const keepScale = filling || full.current
      full.current = filling
      const original = beforeEdit.current
      if (restore && original && Math.abs(original.w - w) < 100) {
        if (h < original.h - 28) {
          adjusting.current = true
          const anchor = layout.edges[selectedCode.current]
          const z = original.zoom
          const move = (offset: number, coord: number, span: number) => {
            const margin = Math.min(108, span * 0.44)
            const pos = offset + coord * z
            return offset + Math.max(margin, Math.min(span - margin, pos)) - pos
          }
          const target = {
            x: anchor ? move(original.x, anchor.x, w) : original.x,
            y: anchor ? move(original.y, anchor.y, h) : original.y,
            zoom: z,
          }
          setZoom(z)
          void flow.setViewport(target)
          return
        }
        if (adjusting.current) {
          adjusting.current = false
          beforeEdit.current = undefined
          past.current = original
          setZoom(original.zoom)
          void flow.setViewport({ x: original.x, y: original.y, zoom: original.zoom })
          return
        }
      } else if (original) {
        beforeEdit.current = undefined
        adjusting.current = false
      }
      // In a compact session the bank shares the screen with the diagram.
      // Frame the current gate and all its branches, then restore the saved
      // overview when the bank closes.
      const code = selectedCode.current
      const gate = layout.edges[code]
      if (
        !filling &&
        restore &&
        gate &&
        region.closest('.small .study-main')?.querySelector('.session-choices')
      ) {
        const targets = [gate, ...layout.nodes.filter((p) => p.from === code)]
        const bounds = (k: 'x' | 'y', pad: number) => {
          const values = targets.map((t) => t[k])
          const low = Math.min(...values),
            high = Math.max(...values)
          return { center: (high + low) / 2, span: high - low + 2 * pad }
        }
        const x = bounds('x', 100),
          y = bounds('y', 95)
        const zoom = Math.max(0.28, Math.min(1.15, w / x.span, h / y.span))
        setZoom(zoom)
        void flow.setViewport({ zoom, x: w / 2 - x.center * zoom, y: h / 2 - y.center * zoom })
        return
      }
      const fitted = (width: number, height: number) =>
        Math.max(minZoom, Math.min(1.42, (width - 12) / layout.w, (height - 10) / layout.h))
      const z = fitted(w, h)
      let target = { x: (w - layout.w * z) / 2, y: (h - layout.h * z) / 2, zoom: z }
      const saved = past.current
      if (saved && restore) {
        const oldFit = fitted(saved.w, saved.h)
        if (
          Math.abs(saved.zoom - oldFit) > 0.02 ||
          Math.abs(saved.x - (saved.w - layout.w * saved.zoom) / 2) > 2 ||
          Math.abs(saved.y - (saved.h - layout.h * saved.zoom) / 2) > 2
        ) {
          const ratio = keepScale ? 1 : Math.max(minZoom / saved.zoom, Math.min(3 / saved.zoom, z / oldFit))
          target = {
            x: (saved.x - saved.w / 2) * ratio + w / 2,
            y: (saved.y - saved.h / 2) * ratio + h / 2,
            zoom: saved.zoom * ratio,
          }
        }
      }
      setZoom(target.zoom)
      void flow.setViewport(target)
    },
    [flow, layout],
  )
  useLayoutEffect(() => {
    const region = box.current
    if (!region || !flow) return
    const onFocus = (event: FocusEvent) => {
      if (
        event.target instanceof HTMLInputElement &&
        event.target.hasAttribute('data-answer') &&
        !adjusting.current
      )
        beforeEdit.current = { ...flow.getViewport(), w: region.clientWidth, h: region.clientHeight }
    }
    const onBlur = () => {
      if (!adjusting.current) beforeEdit.current = undefined
    }
    document.addEventListener('focusin', onFocus)
    document.addEventListener('focusout', onBlur)
    const stop = observeCanvas(region, () => fit(true))
    return () => {
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('focusout', onBlur)
      stop()
    }
  }, [flow, fit])
  function save(v: Viewport) {
    const region = box.current
    if (
      !region?.clientWidth ||
      !region.clientHeight ||
      adjusting.current ||
      (!region.hasAttribute('data-full-map') &&
        region.closest('.small .study-main')?.querySelector('.session-choices'))
    )
      return
    const view = { ...v, w: region.clientWidth, h: region.clientHeight }
    past.current = view
    revise((d) => {
      d.views[path.id] = view
    })
  }
  return (
    <main className="atlas">
      <AtlasTop box={box} />
      <div className="map-box" ref={box} role="region" aria-label="通路图，双指缩放，拖动空白处平移">
        <ReactFlow
          nodes={[]}
          edges={[]}
          minZoom={minZoom}
          maxZoom={3}
          zoomOnDoubleClick={false}
          onInit={setFlow}
          onMove={(_, v) => setZoom(v.zoom)}
          onMoveEnd={(_, v) => save(v)}
          onPaneClick={() => {
            if (m.focus) select(m.selected[path.id], false)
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
            <Diagram zoom={zoom} />
          </ViewportPortal>
        </ReactFlow>
      </div>
      <CurrentStep />
      <div className="canvas-footer">
        {s ? <PracticeNav /> : <Playback />}
        <div className="zoom-controls">
          <Icon label="缩小" onClick={() => flow?.zoomOut()}>
            <Minus />
          </Icon>
          <button
            className="zoom-label"
            aria-label={Math.round(zoom * 100) + '% · 恢复适配比例'}
            onClick={() => fit()}
          >
            {Math.round(zoom * 100)}%
          </button>
          <Icon label="放大" onClick={() => flow?.zoomIn()}>
            <Plus />
          </Icon>
          <Icon label="全图适配" onClick={() => fit()}>
            <Maximize />
          </Icon>
        </div>
      </div>
      {s ? (
        <div className="legend">
          <span>点编号可跳步</span>
          <span>自动保存草稿</span>
        </div>
      ) : (
        <ReadingTools />
      )}
    </main>
  )
}
